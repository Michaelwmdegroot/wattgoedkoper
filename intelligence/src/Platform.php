<?php
declare(strict_types=1);

namespace WattGoedkoper\Intelligence;

use PDO;
use RuntimeException;
use Throwable;
require_once __DIR__."/Fields.php";
require_once __DIR__."/Price.php";
require_once __DIR__."/ReleasePolicy.php";

/** Local editorial store. No HTTP, production credentials or source writes. */
final class Platform {
    use ReleasePolicy;
    public function __construct(private PDO $db) {
        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        if ($db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite') $db->exec('PRAGMA foreign_keys=ON');
    }

    public static function canonical(mixed $value): string {
        $sort = function(mixed $v) use (&$sort): mixed {
            if (!is_array($v)) return $v;
            if (!array_is_list($v)) ksort($v, SORT_STRING);
            return array_map($sort, $v);
        };
        return json_encode($sort($value), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function publicLocator(string $locator): bool {
        if($locator==='fixture:demo')return true;
        $url=parse_url($locator);
        return is_array($url)&&($url['scheme']??'')==='https'&&isset($url['host'])&&!isset($url['user'])&&!isset($url['pass'])&&!isset($url['query'])&&!isset($url['fragment'])&&!preg_match('/[@<>\x00-\x20]/',$locator);
    }
    private function publicText(mixed $v): void {
        if(is_array($v)){foreach($v as $k=>$x){$this->publicText((string)$k);$this->publicText($x);}return;}
        if(!is_string($v))return;
        if(strlen($v)>500||preg_match('/[<>@\x00-\x1f]|(?:\+\d[\d ()-]{7,})|(?:\b\d{10,}\b)|https?:/i',$v))throw new RuntimeException('Onveilige publieke tekst');
    }
    private function insert(string $table, array $row): void {
        // Table and column names are supplied exclusively by internal methods.
        $columns = array_keys($row);
        $sql = 'INSERT INTO '.$table.' ('.implode(',', $columns).') VALUES ('.implode(',', array_fill(0, count($row), '?')).')';
        $this->db->prepare($sql)->execute(array_values($row));
    }
    private function one(string $sql, array $args): array {
        $stmt=$this->db->prepare($sql); $stmt->execute($args);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: [];
    }
    private function audit(string $type, string $subject, array $detail, string $at): void {
        $this->insert('wi_audit', ['id'=>bin2hex(random_bytes(16)), 'event_type'=>$type, 'subject_id'=>$subject, 'occurred_at'=>$at, 'detail_json'=>self::canonical($detail)]);
    }
    public function review(string $id, string $type, string $subject, string $decision, string $reviewer, string $at): void {
        if (!in_array($decision,['draft','review','approved','rejected','withdrawn'],true) || $reviewer==='') throw new RuntimeException('Ongeldig reviewbesluit');
        $stamp=(new \DateTimeImmutable($at))->setTimezone(new \DateTimeZone('UTC'));
        $last=$this->one('SELECT decided_at FROM wi_review WHERE subject_type=? AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1',[$type,$subject]);
        if($last){
            $previous=new \DateTimeImmutable($last['decided_at']);
            if($stamp==$previous)$stamp=$previous->modify('+1 microsecond');
        }
        $at=$stamp->format('Y-m-d\TH:i:s.u\Z');
        $this->insert('wi_review',['id'=>$id,'subject_type'=>$type,'subject_id'=>$subject,'decision'=>$decision,'reviewer'=>$reviewer,'decided_at'=>$at]);
        $this->audit('review',$subject,['review_id'=>$id,'decision'=>$decision],$at);
    }

    public function attachComponent(array $row,string $actor,string $at): void {
        if(array_diff(array_keys($row),['configuration_id','component_id','quantity'])||!is_string($row['configuration_id']??null)||!is_string($row['component_id']??null)||!is_numeric($row['quantity']??null)||!ctype_digit((string)$row['quantity'])||(int)$row['quantity']<1||(int)$row['quantity']>1000)throw new RuntimeException('Ongeldig componentaantal');
        $this->insert('wi_configuration_component',['configuration_id'=>$row['configuration_id'],'component_id'=>$row['component_id'],'quantity'=>(int)$row['quantity']]);
        $this->audit('configuration-component',$row['configuration_id'],['component_id'=>$row['component_id'],'quantity'=>(int)$row['quantity'],'actor'=>$actor],$at);
    }

    /** Append a draft using a fixed column contract. Existing rows are never overwritten. */
    public function draft(string $type, array $row, string $reviewer, string $at): void {
        $dataMode='market';
        if($type==='configuration'&&array_key_exists('data_mode',$row)){
            $dataMode=$row['data_mode'];unset($row['data_mode']);
            if(!in_array($dataMode,['market','synthetic'],true))throw new RuntimeException('Ongeldige datamodus');
        }
        $contracts=[
            'brand'=>['id','name'], 'category'=>['id','label'],
            'family'=>['id','brand_id','category_id','name'],
            'model'=>['id','family_id','model_number','generation','region'],
            'configuration'=>['id','model_id','region'],
            'component'=>['id','kind','model_number'],
            'alias'=>['id','model_id','alias','kind'],
            'provider'=>['id','name','relationship'],
            'source'=>['id','source_type','locator','document_version','rights_status','document_status'],
            'evidence'=>['id','source_id','location_ref','checked_at'],
            'fact'=>['id','subject_type','subject_id','field_name','value_json','quality','evidence_id','derivation_json','supersedes_id'],
            'scope'=>['id','scope_type','inclusions_json','exclusions_json'],
            'listing'=>['id','configuration_id','provider_id','external_id','sku'],
            'price'=>['id','listing_id','scope_id','evidence_id','amount_minor','currency','tax_basis','observed_at','payload_json','supersedes_id'],
            'compatibility'=>['id','configuration_id','component_id','evidence_id'],
            'warranty'=>['id','configuration_id','terms_json','evidence_id'],
            'observation'=>['id','source_id','external_id','title','amount_minor','sale_minor','currency','tax_basis','scope_type','availability','observed_at','payload_json']
        ];
        if(!isset($contracts[$type])||array_diff(array_keys($row),$contracts[$type])||!isset($row['id'])||!preg_match('/^[a-zA-Z0-9._-]{1,96}$/D',(string)$row['id']))throw new RuntimeException('Ongeldig concept');
        $nullable=['value_json','derivation_json','supersedes_id','amount_minor','sale_minor'];
        $clean=[];
        foreach($contracts[$type] as $column){
            $v=$row[$column]??null;
            if($v===null){if(!in_array($column,$nullable,true))throw new RuntimeException('Verplicht veld ontbreekt');}
            elseif(!is_scalar($v)||strlen((string)$v)>4096)throw new RuntimeException('Ongeldig veld');
            if($v!==null&&str_ends_with($column,'_json')){json_decode((string)$v,true,512,JSON_THROW_ON_ERROR);}
            $clean[$column]=$v;
        }
        if($type==='fact'&&!Fields::valid((string)$clean['field_name'],$clean['value_json']===null?null:json_decode($clean['value_json'],true,512,JSON_THROW_ON_ERROR),(string)$clean['quality']))throw new RuntimeException('Veldwaarde ongeldig');
        if($type==='fact'&&(($clean['quality']==='unknown'||$clean['quality']==='not_applicable')&&$clean['value_json']!==null || $clean['quality']==='derived'&&$clean['derivation_json']===null))throw new RuntimeException('Ongeldige afleiding of onbekende waarde');
        if($type==='fact'&&!in_array($clean['quality'],['verified','derived','unknown','conflict','not_applicable'],true))throw new RuntimeException('Ongeldige kwaliteit');
        if($type==='listing'){
            $same=$this->one('SELECT configuration_id FROM wi_listing WHERE sku=? AND configuration_id<>? LIMIT 1',[$clean['sku'],$clean['configuration_id']]);
            if($same)throw new RuntimeException('SKU gekoppeld aan andere configuratie');
        }
        if($type==='fact'||$type==='price'){
            if($clean['supersedes_id']!==null){
                $prev=$this->one('SELECT * FROM wi_'.$type.' WHERE id=?',[$clean['supersedes_id']]);
                $keys=$type==='fact'?['subject_type','subject_id','field_name']:['listing_id','scope_id'];
                foreach($keys as $k)if(!$prev||$prev[$k]!==$clean[$k])throw new RuntimeException('Revisie verwijst naar ander onderwerp');
            }
        }
        if($type==='price'&&(!filter_var($clean['amount_minor'],FILTER_VALIDATE_INT)||$clean['amount_minor']<1||$clean['currency']!=='EUR'||!in_array($clean['tax_basis'],['incl','excl','unknown'],true)))throw new RuntimeException('Ongeldige prijs');
        if($type==='observation'){
            foreach(['amount_minor','sale_minor'] as $k)if($clean[$k]!==null&&(!ctype_digit((string)$clean[$k])||(int)$clean[$k]<1))throw new RuntimeException('Ongeldige observatieprijs');
            if($clean['currency']!=='EUR'||!in_array($clean['tax_basis'],['incl','excl','unknown'],true)||!in_array($clean['scope_type'],['material','standard-installation','custom','unknown'],true)||!in_array($clean['availability'],['available','backorder','unavailable','unknown','hold'],true)||!preg_match('/^\d{4}-\d{2}-\d{2}/',(string)$clean['observed_at'])||preg_match('/@|<|>|https?:/i',(string)$clean['title']))throw new RuntimeException('Ongeldige observatie');
            $meta=json_decode((string)$clean['payload_json'],true,512,JSON_THROW_ON_ERROR);
            if(!is_array($meta)||array_diff(array_keys($meta),['brand','source_version','release_status','scope_note']))throw new RuntimeException('Ongeldige observatiemetadata');
            foreach($meta as $v)if(!is_string($v)||strlen($v)>160||str_contains($v,'@'))throw new RuntimeException('Ongeldige observatiemetadata');
        }
        if($type==='source'&&(!in_array($clean['rights_status'],['unknown','approved','blocked'],true)||!in_array($clean['document_status'],['preliminary','final','unknown'],true)))throw new RuntimeException('Ongeldige bron');
        $own=!$this->db->inTransaction();
        if($own)$this->db->beginTransaction();
        try{
            $this->insert('wi_'.$type,$clean);
            if($type==='configuration')$this->insert('wi_identity_domain',['configuration_id'=>$clean['id'],'data_mode'=>$dataMode]);
            $this->review(bin2hex(random_bytes(16)),$type,(string)$clean['id'],'draft',$reviewer,$at);
            $this->audit('draft',(string)$clean['id'],['type'=>$type],$at);
            $own&&$this->db->commit();
        }catch(Throwable $e){if($own&&$this->db->inTransaction())$this->db->rollBack();throw $e;}
    }

    /** Snapshot input is a reviewed list of exact configuration IDs and fact IDs. */
    public function release(string $id, array $manifest, string $reviewId, string $at, string $mode='market'): array {
        if(!in_array($mode,['market','synthetic'],true))throw new RuntimeException('Ongeldige datamodus');
        $this->db->beginTransaction();
        try {
            $review=$this->one('SELECT * FROM wi_review WHERE id=?',[$reviewId]);
            $this->requireApproved('release',$id);
            if (($review['decision']??'')!=='approved' || ($review['subject_type']??'')!=='release' || ($review['subject_id']??'')!==$id) throw new RuntimeException('Vrijgavebesluit ontbreekt');
            $items=[];
            foreach ($manifest as $entry) {
                $config=$this->one('SELECT c.id,c.region,m.model_number,m.generation,b.name AS brand FROM wi_configuration c JOIN wi_model m ON m.id=c.model_id JOIN wi_family f ON f.id=m.family_id JOIN wi_brand b ON b.id=f.brand_id WHERE c.id=?',[$entry['configuration_id']??'']);
                if($config&&($this->one('SELECT data_mode FROM wi_identity_domain WHERE configuration_id=?',[$config['id']])['data_mode']??'')!==$mode)throw new RuntimeException('Configuratie uit andere datamodus');
                if (!$config || isset($items[$config['id']])) throw new RuntimeException('Onbekende of dubbele configuratie');
                $identity=$this->one('SELECT c.model_id,m.family_id,f.brand_id FROM wi_configuration c JOIN wi_model m ON m.id=c.model_id JOIN wi_family f ON f.id=m.family_id WHERE c.id=?',[$config['id']]);
                foreach (['configuration'=>$config['id'],'model'=>$identity['model_id'],'family'=>$identity['family_id'],'brand'=>$identity['brand_id']] as $type=>$subject) {
                    $decision=$this->one('SELECT decision FROM wi_review WHERE subject_type=? AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1',[$type,$subject]);
                    if (($decision['decision']??'')!=='approved') throw new RuntimeException('Identiteit niet goedgekeurd');
                }
                $facts=[];
                foreach ($entry['fact_ids']??[] as $factId) {
                    $fact=$this->one('SELECT f.*,e.source_id,s.rights_status,s.document_status,s.document_version,s.locator,e.location_ref,e.checked_at FROM wi_fact f JOIN wi_evidence e ON e.id=f.evidence_id JOIN wi_source s ON s.id=e.source_id WHERE f.id=?',[$factId]);
                    if (!$fact || $fact['subject_type']!=='configuration' || $fact['subject_id']!==$config['id'] || !in_array($fact['quality'],['verified','derived','unknown','not_applicable'],true) || $fact['rights_status']!=='approved' || $fact['document_status']!=='final') throw new RuntimeException('Feit niet vrijgeefbaar');
                    $value=$fact['value_json']===null?null:json_decode($fact['value_json'],true,512,JSON_THROW_ON_ERROR);
                    if(!Fields::valid($fact['field_name'],$value,$fact['quality'])||$fact['quality']==='derived'&&$fact['derivation_json']===null)throw new RuntimeException('Ongeldig feit');
                    $this->requireSource($fact['source_id'],$mode);
                    if(!$this->publicLocator($fact['locator']))throw new RuntimeException('Bronlocatie niet publiek projecteerbaar');
                    $this->requireTechnicalDate($fact['checked_at'],$at,$mode);
                    $this->requireEffective('wi_fact',$factId);
                    $approval=$this->one("SELECT * FROM wi_review WHERE subject_type='fact' AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1",[$factId]);
                    if (($approval['decision']??'')!=='approved' || isset($facts[$fact['field_name']])) throw new RuntimeException('Feit niet goedgekeurd of dubbel');
                    $facts[$fact['field_name']]=['value'=>$fact['value_json']===null?null:json_decode($fact['value_json'],true,512,JSON_THROW_ON_ERROR),'quality'=>$fact['quality'],'evidence_id'=>$fact['evidence_id'],'source_id'=>$fact['source_id'],'source_version'=>$fact['document_version'],'source_locator'=>$fact['locator'],'location'=>$fact['location_ref'],'checked_at'=>$fact['checked_at'],'fact_id'=>$factId];
                }
                $this->publicText($config);
                // Source URLs are validated separately by publicLocator; only values are free text.
                foreach($facts as $fact){
                    unset($fact['source_locator']);
                    $this->publicText($fact);
                }
                if (!$facts) throw new RuntimeException('Geen gecontroleerde feiten');
                ksort($facts);
                $components=[];
                $q=$this->db->prepare('SELECT c.id,c.kind,c.model_number,cc.quantity FROM wi_configuration_component cc JOIN wi_component c ON c.id=cc.component_id WHERE cc.configuration_id=? ORDER BY c.id');
                $q->execute([$config['id']]);
                foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $component) {
                    $decision=$this->one("SELECT decision FROM wi_review WHERE subject_type='component' AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1",[$component['id']]);
                    $rule=$this->one('SELECT r.id,r.evidence_id,s.rights_status,s.document_status FROM wi_compatibility r JOIN wi_evidence e ON e.id=r.evidence_id JOIN wi_source s ON s.id=e.source_id WHERE r.configuration_id=? AND r.component_id=?',[$config['id'],$component['id']]);
                    $approval=$rule?$this->one("SELECT decision FROM wi_review WHERE subject_type='compatibility' AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1",[$rule['id']]):[];
                    if(($decision['decision']??'')!=='approved'||($approval['decision']??'')!=='approved'||$rule['rights_status']!=='approved'||$rule['document_status']!=='final')throw new RuntimeException('Componentcompatibiliteit niet bewezen');
                    $this->requireEvidence($rule['evidence_id'],$at,$mode);
                    $components[]=$component+['compatibility_id'=>$rule['id'],'evidence_id'=>$rule['evidence_id']];
                }
                $aliases=[];$aliasRecords=[];
                foreach ($entry['alias_ids']??[] as $aliasId) {
                    $alias=$this->one('SELECT * FROM wi_alias WHERE id=?',[$aliasId]);
                    $approval=$this->one("SELECT decision FROM wi_review WHERE subject_type='alias' AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1",[$aliasId]);
                    $model=$this->one('SELECT model_id FROM wi_configuration WHERE id=?',[$config['id']]);
                    if (!$alias || $alias['model_id']!==$model['model_id'] || ($approval['decision']??'')!=='approved') throw new RuntimeException('Alias niet goedgekeurd');
                    $aliases[]=$alias['alias'];$aliasRecords[]=['id'=>$aliasId,'alias'=>$alias['alias']];
                }
                sort($aliases,SORT_STRING);
                $prices=[];
                foreach ($entry['price_ids']??[] as $priceId) {
                    $price=$this->one('SELECT p.*,l.configuration_id,l.sku,v.name AS provider,v.relationship,s.scope_type,e.source_id,src.rights_status,src.document_status,src.locator,src.document_version FROM wi_price p JOIN wi_listing l ON l.id=p.listing_id JOIN wi_provider v ON v.id=l.provider_id JOIN wi_scope s ON s.id=p.scope_id JOIN wi_evidence e ON e.id=p.evidence_id JOIN wi_source src ON src.id=e.source_id WHERE p.id=?',[$priceId]);
                    $approval=$this->one("SELECT decision FROM wi_review WHERE subject_type='price' AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1",[$priceId]);
                    if (!$price || $price['configuration_id']!==$config['id'] || $price['rights_status']!=='approved' || ($approval['decision']??'')!=='approved' || $price['currency']!=='EUR' || !in_array($price['tax_basis'],['incl','excl'],true) || $price['amount_minor']<=0) throw new RuntimeException('Prijs niet vrijgeefbaar');
                    $this->requireEffective('wi_price',$priceId);
                    $this->requireSource($price['source_id'],$mode);
                    $listing=$this->one('SELECT provider_id,scope_id FROM wi_price JOIN wi_listing ON wi_listing.id=wi_price.listing_id WHERE wi_price.id=?',[$priceId]);
                    $this->requireApproved('listing',$price['listing_id']);
                    $this->requireApproved('technical',$price['listing_id']);
                    $this->requireApproved('commercial',$price['listing_id']);
                    $this->requireApproved('provider',$listing['provider_id']);
                    $this->requireApproved('scope',$listing['scope_id']);
                    $meta=json_decode($price['payload_json'],true,512,JSON_THROW_ON_ERROR);
                    $locator=$price['locator'];
                    $url=parse_url($locator);
                    $publicLocator=$this->publicLocator($locator);
                    if(!$publicLocator||!Price::valid($meta)||$price['document_status']!=='final'||$meta['region']!==$config['region'])throw new RuntimeException('Prijsmetadata ongeldig');
                    if(strtotime($price['observed_at'])>strtotime($meta['checked_at']??'')||!$this->currentPrice($meta,$price['relationship'],$at))throw new RuntimeException('Prijs niet actueel of niet beschikbaar');
                    $scope=$this->one('SELECT * FROM wi_scope WHERE id=?',[$listing['scope_id']]);
                    $this->publicText(json_decode($scope['inclusions_json'],true,512,JSON_THROW_ON_ERROR));
                    $this->publicText(json_decode($scope['exclusions_json'],true,512,JSON_THROW_ON_ERROR));
                    $prices[]=['installations_included'=>json_decode($scope['inclusions_json'],true,512,JSON_THROW_ON_ERROR),'installations_excluded'=>json_decode($scope['exclusions_json'],true,512,JSON_THROW_ON_ERROR),'metadata'=>$meta,'source_locator'=>$price['locator'],'source_version'=>$price['document_version'],'id'=>$priceId,'sku'=>$price['sku'],'amount_minor'=>(int)$price['amount_minor'],'currency'=>$price['currency'],'tax_basis'=>$price['tax_basis'],'scope'=>$price['scope_type'],'observed_at'=>$price['observed_at'],'checked_at'=>$meta['checked_at']??null,'valid_until'=>$meta['valid_until']??null,'kind'=>$meta['kind']??'regular','category'=>$price['relationship'],'region'=>$config['region'],'availability'=>$meta['availability']??'unknown','review'=>'approved','release'=>'released','source_rights'=>'approved','source_id'=>$price['source_id'],'provider'=>$price['provider']];
                }
                usort($prices,fn($a,$b)=>strcmp($a['id'],$b['id']));
                $listings=$this->approvedListings($config['id']);
                if($mode==='market'&&!$components)throw new RuntimeException('Componenten en compatibiliteit ontbreken');
                $warranties=[];
                foreach($entry['warranty_ids']??[] as $wid){
                    $w=$this->one('SELECT w.*,e.source_id FROM wi_warranty w JOIN wi_evidence e ON e.id=w.evidence_id WHERE w.id=?',[$wid]);
                    if(!$w||$w['configuration_id']!==$config['id'])throw new RuntimeException('Garantie ongeldig');
                    $this->requireApproved('warranty',$wid);$this->requireEvidence($w['evidence_id'],$at,$mode);
                    $this->publicText(json_decode($w['terms_json'],true,512,JSON_THROW_ON_ERROR));
                    $warranties[]=['id'=>$wid,'terms'=>json_decode($w['terms_json'],true,512,JSON_THROW_ON_ERROR),'source_id'=>$w['source_id']];
                }
                $items[$config['id']]=['listings'=>$listings,'skus'=>array_column($listings,'sku'),'warranties'=>$warranties,'alias_records'=>$aliasRecords,'identity'=>$config,'facts'=>$facts,'components'=>$components,'aliases'=>$aliases,'prices'=>$prices];
            }
            if (!$items) throw new RuntimeException('Lege release');
            ksort($items);
            $payload=['data_mode'=>$mode,'schema_version'=>'wi-catalog/1','release_id'=>$id,'created_at'=>$at,'released_at'=>$at,'review_id'=>$reviewId,'configurations'=>array_values($items)];
            $json=self::canonical($payload);
            $checksum=hash('sha256',$json);
            $this->insert('wi_release',['id'=>$id,'schema_version'=>'wi-catalog/1','created_at'=>$at,'released_at'=>$at,'checksum'=>$checksum,'snapshot_json'=>$json,'review_id'=>$reviewId]);
            $this->audit('release',$id,['checksum'=>$checksum],$at);
            $this->db->commit();
            return ['checksum'=>$checksum,'snapshot'=>$payload];
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $e;
        }
    }

    public function export(string $releaseId): string {
        $r=$this->one('SELECT checksum,snapshot_json FROM wi_release WHERE id=?',[$releaseId]);
        if (!$r || !hash_equals($r['checksum'],hash('sha256',$r['snapshot_json']))) throw new RuntimeException('Release-integriteit ongeldig');
        return $r['snapshot_json'];
    }
}
