<?php
declare(strict_types=1);
namespace WattGoedkoper\Intelligence;

use RuntimeException;
use PDO;

/** Shared editorial gates. Historic snapshots are immutable; current views are projected separately. */
trait ReleasePolicy {
    private function decision(string $type,string $id): string {
        return $this->one('SELECT decision FROM wi_review WHERE subject_type=? AND subject_id=? ORDER BY decided_at DESC,id DESC LIMIT 1',[$type,$id])['decision']??'';
    }
    private function requireApproved(string $type,string $id): void {
        if ($this->decision($type,$id)!=='approved') throw new RuntimeException('Laatste beoordeling niet goedgekeurd: '.$type);
    }
    private function requireSource(string $id,string $mode): void {
        $s=$this->one('SELECT * FROM wi_source WHERE id=?',[$id]);
        if(!$s||$s['rights_status']!=='approved'||$s['document_status']!=='final')throw new RuntimeException('Bronrechten of versie ontbreken');
        $this->requireApproved('source',$id);
        $demo=$s['source_type']==='synthetic'||str_starts_with($s['locator'],'fixture:');
        if(($mode==='synthetic')!==$demo)throw new RuntimeException('Demo en marktdata mogen niet worden gemengd');
    }
    private function requireEffective(string $table,string $id): void {
        $q=$this->db->prepare('SELECT id FROM '.$table.' WHERE supersedes_id=?');
        $q->execute([$id]);
        foreach($q->fetchAll(PDO::FETCH_COLUMN) as $next) {
            $type=$table==='wi_fact'?'fact':'price';
            if($this->one("SELECT id FROM wi_review WHERE subject_type=? AND subject_id=? AND decision='approved' LIMIT 1",[$type,$next]))throw new RuntimeException('Record vervangen door goedgekeurde revisie');
        }
    }
    private function requireTechnicalDate(string $checked,string $at,string $mode): void {
        $date=strtotime($checked);$now=strtotime($at);
        if(!$date||!$now||$date>$now||($mode==='market'&&$now-$date>180*86400))throw new RuntimeException('Technische broncontrole niet actueel');
    }
    private function requireEvidence(string $id,string $at,string $mode): array {
        $e=$this->one('SELECT * FROM wi_evidence WHERE id=?',[$id]);
        if(!$e)throw new RuntimeException('Onderbouwing ontbreekt');
        $this->requireSource($e['source_id'],$mode);
        $this->requireTechnicalDate($e['checked_at'],$at,$mode);
        return $e;
    }
    private function currentPrice(array $meta,string $category,string $at): bool {
        $now=strtotime($at);$checked=strtotime($meta['checked_at']??'');
        if(!$now||!$checked||$checked>$now||($meta['availability']??'')!=='available')return false;
        if(!empty($meta['valid_until'])&&$now>=strtotime($meta['valid_until']))return false;
        $age=($meta['kind']??'')==='sale'?72*3600:($category==='tbt'?7:30)*86400;
        return $now-$checked<=$age;
    }

    /** Recheck a historical snapshot against current editorial decisions before serving it. */
    public function currentExport(string $id,string $at): string {
        $this->requireApproved('release',$id);
        $payload=json_decode($this->export($id),true,512,JSON_THROW_ON_ERROR);
        $mode=$payload['data_mode']??'synthetic';
        foreach($payload['configurations'] as &$item){
            $cid=$item['identity']['id'];
            if(($this->one('SELECT data_mode FROM wi_identity_domain WHERE configuration_id=?',[$cid])['data_mode']??'')!==$mode)throw new RuntimeException('Datamodus ongeldig');
            $identity=$this->one('SELECT c.model_id,m.family_id,f.brand_id FROM wi_configuration c JOIN wi_model m ON m.id=c.model_id JOIN wi_family f ON f.id=m.family_id WHERE c.id=?',[$cid]);
            foreach(['configuration'=>$cid,'model'=>$identity['model_id']??'','family'=>$identity['family_id']??'','brand'=>$identity['brand_id']??''] as $type=>$subject)
                $this->requireApproved($type,$subject);
            foreach($item['facts'] as $key=>$fact){
                try{$this->requireApproved('fact',$fact['fact_id']);$this->requireSource($fact['source_id'],$mode);$this->requireTechnicalDate($fact['checked_at'],$at,$mode);$this->requireEffective('wi_fact',$fact['fact_id']);}
                catch(RuntimeException){unset($item['facts'][$key]);}
            }
            $item['prices']=array_values(array_filter($item['prices'],function($p)use($mode,$at){
                try{
                    $this->requireApproved('price',$p['id']);$this->requireEffective('wi_price',$p['id']);
                    $this->requireSource($p['source_id'],$mode);
                    $r=$this->one('SELECT listing_id,scope_id,payload_json FROM wi_price WHERE id=?',[$p['id']]);
                    $this->requireApproved('listing',$r['listing_id']);
                    $this->requireApproved('technical',$r['listing_id']);$this->requireApproved('commercial',$r['listing_id']);
                    $this->requireApproved('scope',$r['scope_id']);
                    $l=$this->one('SELECT provider_id FROM wi_listing WHERE id=?',[$r['listing_id']]);
                    $this->requireApproved('provider',$l['provider_id']);
                    return $this->currentPrice(json_decode($r['payload_json'],true,512,JSON_THROW_ON_ERROR),$p['category'],$at);
                }catch(RuntimeException){return false;}
            }));
            $approved=$this->approvedListings($cid);
            $item['alias_records']=array_values(array_filter($item['alias_records']??[],fn($a)=>$this->decision('alias',$a['id'])==='approved'));
            $item['aliases']=array_column($item['alias_records'],'alias');
            $item['listings']=array_values(array_filter($item['listings']??[],fn($l)=>in_array($l,$approved,true)));
            $item['skus']=array_column($item['listings'],'sku');
            $item['components']=array_values(array_filter($item['components']??[],function($c)use($cid,$mode,$at){
                try {
                    $this->requireApproved('component',$c['id']);
                    $this->requireApproved('compatibility',$c['compatibility_id']);
                    $rule=$this->one('SELECT r.evidence_id,cc.quantity FROM wi_compatibility r JOIN wi_configuration_component cc ON cc.configuration_id=r.configuration_id AND cc.component_id=r.component_id WHERE r.id=? AND r.configuration_id=? AND r.component_id=?',[$c['compatibility_id'],$cid,$c['id']]);
                    if(!$rule||$rule['evidence_id']!==$c['evidence_id']||(int)$rule['quantity']!==(int)$c['quantity'])return false;
                    $this->requireEvidence($rule['evidence_id'],$at,$mode);return true;
                }catch(RuntimeException){return false;}
            }));
            $item['warranties']=array_values(array_filter($item['warranties']??[],function($w)use($cid,$mode,$at){
                try{
                    $this->requireApproved('warranty',$w['id']);
                    $row=$this->one('SELECT * FROM wi_warranty WHERE id=? AND configuration_id=?',[$w['id'],$cid]);
                    if(!$row)return false;
                    $e=$this->requireEvidence($row['evidence_id'],$at,$mode);
                    return $e['source_id']===$w['source_id'];
                }catch(RuntimeException){return false;}
            }));
        }
        unset($item);
        return self::canonical($payload);
    }
    private function approvedListings(string $cid): array {
        $q=$this->db->prepare('SELECT id,provider_id,sku FROM wi_listing WHERE configuration_id=? ORDER BY id');$q->execute([$cid]);
        return array_values(array_filter($q->fetchAll(PDO::FETCH_ASSOC),fn($l)=>$this->decision('listing',$l['id'])==='approved'&&$this->decision('provider',$l['provider_id'])==='approved'));
    }

    /** Append a complete ordered import bundle atomically. No approvals are imported. */
    public function importBundle(array $bundle,string $actor,string $at): array {
        if(($bundle['schema']??'')!=='wi-editorial-import/1'||!is_string($bundle['version']??null)||!preg_match('/^[a-zA-Z0-9._-]{1,80}$/D',$bundle['version'])||!is_array($bundle['records']??null)||count($bundle['records'])>2000)throw new RuntimeException('Ongeldig importcontract');
        $hash=hash('sha256',self::canonical($bundle));
        $existing=$this->one('SELECT result_json FROM wi_import WHERE source_version=? AND checksum=?',[$bundle['version'],$hash]);
        if($existing)return ['state'=>'unchanged','checksum'=>$hash];
        $this->db->beginTransaction();
        try{
            $count=0;
            foreach($bundle['records'] as $record){
                if(!is_array($record)||!is_array($record['record']??null))throw new RuntimeException('Ongeldige importregel');
                if(($record['type']??'')==='configuration_component'){
                    $r=$record['record'];$quantity=$r['quantity']??null;
                    if(!is_int($quantity)||$quantity<1||$quantity>1000||!is_string($r['configuration_id']??null)||!is_string($r['component_id']??null))throw new RuntimeException('Ongeldig componentaantal');
                    $this->insert('wi_configuration_component',['configuration_id'=>$r['configuration_id'],'component_id'=>$r['component_id'],'quantity'=>$quantity]);
                }else $this->draft((string)($record['type']??''),$record['record'],$actor,$at);
                $count++;
            }
            $this->insert('wi_import',['id'=>bin2hex(random_bytes(16)),'source_version'=>$bundle['version'],'checksum'=>$hash,'result_json'=>self::canonical(['state'=>'review','count'=>$count])]);
            $this->audit('import',$bundle['version'],['checksum'=>$hash,'count'=>$count],$at);
            $this->db->commit();return ['state'=>'review','checksum'=>$hash,'count'=>$count];
        }catch(\Throwable $e){if($this->db->inTransaction())$this->db->rollBack();throw $e;}
    }
}
