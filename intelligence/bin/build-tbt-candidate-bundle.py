#!/usr/bin/env python3
"""Stage observed TBT configurations as unapproved local drafts. Never grants reviews."""
import argparse, collections, hashlib, json, os, re, subprocess
from pathlib import Path
from decimal import Decimal

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--private-dir',default=str(Path.home()/'.codex/private-wg0042'))
    ap.add_argument('--tbt-checkout',required=True)
    a=ap.parse_args()
    d=Path(a.private_dir).resolve(); root=Path(__file__).resolve().parents[2]
    if d==root or root in d.parents or d.stat().st_mode&0o077: raise SystemExit('Private 0700 directory required')
    tbt=Path(a.tbt_checkout).resolve()
    rev=subprocess.check_output(['git','-C',str(tbt),'rev-parse','HEAD'],text=True).strip()
    if not re.fullmatch('[a-f0-9]{40}',rev):raise SystemExit('Invalid source revision')
    base=tbt/'docs/hyxi-aura-v3-sigenergy-neo'
    master=json.loads((base/'04-neo-migration-master.json').read_text())
    owner=json.loads((base/'15-owner-release-evidence.json').read_text())
    neo={r['sku']:r for r in master}; decisions={r['sku']:r for r in owner['neo']}
    runtime=json.loads((d/'runtime-audit.json').read_text())
    rules=json.loads((root/'intelligence/targeted-source-review.json').read_text())['technical_rules']
    if runtime['schema']!='wg-tbt-runtime/1' or runtime['currency']!='EUR' or not runtime['prices_include_tax']:raise SystemExit('Tax contract mismatch')
    digest=lambda v:hashlib.sha256(json.dumps(v,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:20]
    version=digest([runtime,rev]); date=runtime['checked_at'][:10]
    records=[]; added=set(); manifests=[]; skipped=[]
    def add(t,r):
        key=(t,r.get('id'))
        if key in added:return
        added.add(key);records.append({'type':t,'record':r})
    def ident(prefix,v):return prefix+'-'+digest(v)
    def js(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
    add('category',{'id':'tbt-battery','label':'Thuisbatterij'})
    add('provider',{'id':'tbt-provider','name':'Thuisbatterij Team','relationship':'tbt'})
    sid='tbt-runtime-'+version
    nid='tbt-neo-source-'+rev[:16]
    add('source',{'id':sid,'source_type':'tbt-runtime','locator':'https://thuisbatterijteam.nl','document_version':version,'rights_status':'unknown','document_status':'unknown'})
    add('source',{'id':nid,'source_type':'tbt-document','locator':'https://github.com/Michaelwmdegroot/thuisbatterijteam','document_version':rev,'rights_status':'unknown','document_status':'unknown'})
    for r in runtime['rows']:
        sku=r.get('sku'); pid=r['id']; brand=r.get('brand')
        if r.get('aura_release') is True and brand in ('HYXi Power','HYXI'):brand='HYXI'
        if not sku or not re.fullmatch(r'[-.A-Z0-9]{3,80}',sku):skipped.append(pid);continue
        if r.get('aura_release') is True:
            s=r['aura_spec']; model=s.get('inverter_model_reference'); module=s.get('module_model')
            series=r.get('series'); modules=s.get('module_count'); phase=s.get('phase'); power=s.get('inverter_kw')
            source=sid; source_ref='Woo '+pid+' / AURA runtime contract '+str(r.get('aura_master'))
            specs={'nominal_kwh':s.get('nominal_kwh'),'usable_kwh':s.get('usable_kwh')}
            scope=r.get('scope'); scope_type='standard-installation' if scope and 'standaardinstallatie' in scope.lower() and 'inbegrepen' in scope.lower() else 'custom'
            includes=[scope] if scope else []; excludes=['Uitsluitingen afzonderlijk bevestigen']
        elif brand=='Sigenergy' and r.get('neo_owner_marker') is True and sku in neo and sku in decisions:
            n=neo[sku];o=decisions[sku]
            if not (o.get('disposition')=='APPROVED_PENDING_ACCEPTANCE' and o.get('owner_technical_confirmation') is True and o.get('owner_commercial_confirmation') is True and
                    Decimal(str(n['commercial_capacity_kwh']))==Decimal(str(r['capacity_display_kwh'])) and
                    Decimal(str(n['module_count']))==Decimal(str(r['modules'])) and
                    Decimal(str(n['phase']))==Decimal(str(r['phase'])) and
                    Decimal(str(n['power_value']))==Decimal(str(r['inverter_kw']))):
                skipped.append(pid);continue
            series=n['series'];model='SigenStor '+series;module=n['module_model'];modules=n['module_count'];phase=n['phase'];power=n['power_value']
            source=nid;source_ref='04-neo-migration-master.json / '+sku+'; 15-owner-release-evidence.json'
            specs={'nominal_kwh':o.get('nominal_capacity_kwh')}
            scope_type='standard-installation' if o.get('standard_installation_included') is True else 'unknown'
            includes=['Standaardinstallatie volgens TBT-eigenaarverklaring'] if scope_type=='standard-installation' else []
            excludes=['Uitsluitingen afzonderlijk bevestigen']
        else:skipped.append(pid);continue
        try:
            modules=int(modules);phase=int(phase);power=float(power);gross=Decimal(r['gross'])
            if not model or not module or not series or modules<1 or phase not in (1,3) or power<=0 or gross<=0 or gross!=Decimal(r['price']) or r['tax_status']!='taxable' or r['tax_class']!='' or r['on_sale']:
                raise ValueError()
        except (ValueError,TypeError,KeyError):skipped.append(pid);continue
        rule=rules.get(brand,{})
        module_rule=next((v for k,v in rule.get('modules',{}).items() if k.casefold()==module.casefold()),None)
        cross={'status':'not-checked','source':rule.get('source'),'note':rule.get('status')}
        if module_rule and rule.get('module_range',[0,0])[0]<=modules<=rule.get('module_range',[0,0])[1]:
            matches=[]
            for field in ('nominal_kwh','usable_kwh'):
                if field in module_rule and specs.get(field) is not None:
                    matches.append(Decimal(str(specs[field]))==Decimal(str(module_rule[field]))*modules)
            inverter_ok=brand!='HYXI' or model in rule.get('inverters',[])
            cross['status']='source-conflict' if False in matches else 'module-values-match' if matches and inverter_ok else 'partial'
            cross['module_range_supported']=True
            cross['inverter_family_listed']=inverter_ok if brand=='HYXI' else None
        bid=ident('tbt-brand',brand);fid=ident('tbt-family',[brand,series])
        mid=ident('tbt-model',[brand,model]);cid=ident('tbt-config',sku)
        eid=ident('tbt-evidence',[version,pid]);component=ident('tbt-component',[brand,module])
        add('brand',{'id':bid,'name':brand})
        add('family',{'id':fid,'brand_id':bid,'category_id':'tbt-battery','name':series})
        # The AURA reference identifies an inverter. System model identity remains a review gate.
        add('model',{'id':mid,'family_id':fid,'model_number':model,'generation':'TBT identity pending review','region':'NL'})
        add('configuration',{'id':cid,'model_id':mid,'region':'NL','data_mode':'market'})
        add('component',{'id':component,'kind':'battery','model_number':module})
        records.append({'type':'configuration_component','record':{'configuration_id':cid,'component_id':component,'quantity':modules}})
        add('evidence',{'id':eid,'source_id':source,'location_ref':source_ref,'checked_at':date})
        add('compatibility',{'id':ident('tbt-compat',sku),'configuration_id':cid,'component_id':component,'evidence_id':eid})
        facts={**specs,'modules':modules,'inverter_kw':power,'phase':phase,'module_type':module}
        fact_ids=[]
        for field,val in facts.items():
            if val is None:continue
            if field in ('nominal_kwh','usable_kwh'):val=float(val)
            f=ident('tbt-fact',[sku,field]);fact_ids.append(f)
            add('fact',{'id':f,'subject_type':'configuration','subject_id':cid,'field_name':field,'value_json':js(val),'quality':'verified','evidence_id':eid,'derivation_json':None,'supersedes_id':None})
        scopeid=ident('tbt-scope',sku);listing=ident('tbt-listing',sku);price=ident('tbt-price',[version,sku])
        add('scope',{'id':scopeid,'scope_type':scope_type,'inclusions_json':js(includes),'exclusions_json':js(excludes)})
        add('listing',{'id':listing,'configuration_id':cid,'provider_id':'tbt-provider','external_id':pid,'sku':sku})
        meta={'checked_at':date,'kind':'regular','availability':'unknown','region':'NL','original_display':str(gross),
              'installations':'custom' if scope_type=='custom' else 'standard','one_off':[],'recurring':[],'conditions':[],'components':[]}
        add('price',{'id':price,'listing_id':listing,'scope_id':scopeid,'evidence_id':eid,'amount_minor':int(gross*100),
                     'currency':'EUR','tax_basis':'incl','observed_at':date,'payload_json':js(meta),'supersedes_id':None})
        manifests.append({'woo_id':pid,'sku':sku,'brand':brand,'configuration_id':cid,'fact_ids':fact_ids,'price_ids':[price],'warranty_ids':[],
                          'source_kind':'TBT AURA runtime' if r.get('aura_release') else 'TBT NEO master en eigenaarverklaring',
                          'source_reference':source_ref,'model_reference':model,'module_model':module,'modules':modules,
                          'phase':phase,'inverter_kw':power,'nominal_kwh':specs.get('nominal_kwh'),
                          'usable_kwh':specs.get('usable_kwh'),'scope_type':scope_type,'price_minor':int(gross*100),
                          'tax_basis':'incl','availability':'unknown',
                          'manufacturer_crosscheck':cross,
                          'blockers':['Bronrechten en bronversie bevestigen','Exacte systeemidentiteit en componentcompatibiliteit beoordelen',
                                      'Installatiescope en uitsluitingen bevestigen','Commerciële leverbaarheid en garantie beoordelen',
                                      'Menselijke vrijgave vereist']})
    bundle={'schema':'wi-editorial-import/1','version':'tbt-candidates-'+version,'records':records}
    result={'schema':'wg-tbt-proposed-manifest/1','checked_at':runtime['checked_at'],'status':'draft-only',
            'entries':manifests,'unmapped_woo_ids':skipped,'source_revision':rev}
    live={r['id']:r for r in runtime['rows']}
    catalog=[]
    for m in manifests:
        r=live[m['woo_id']]
        facts={}
        for field in ('nominal_kwh','usable_kwh','modules','phase','inverter_kw'):
            if m.get(field) is not None:
                facts[field]={'value':float(m[field]),'quality':'source-observed','source_id':m['source_kind'],
                              'location':m['source_reference'],'checked_at':date,'source_locator':'https://thuisbatterijteam.nl'}
        catalog.append({'identity':{'id':m['configuration_id'],'brand':m['brand'],'model_number':m['model_reference'],'family':r['series']},
          'woo_id':m['woo_id'],'sku':m['sku'],'facts':facts,
          'components':[{'model_number':m['module_model'],'quantity':m['modules'],'evidence_id':m['source_kind']}],
          'warranties':[],'prices':[{'amount_minor':m['price_minor'],'tax_basis':'incl','scope':m['scope_type'],
             'review':'observed','checked_at':date,'source_version':version,'availability':'unknown',
             'provider':'Thuisbatterij Team','installations_included':[],'installations_excluded':['Afzonderlijk bevestigen']}]
        })
    def write(name,obj):
        p=d/name;tmp=d/(name+'.tmp')
        fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
        with os.fdopen(fd,'w') as f:json.dump(obj,f,ensure_ascii=False,indent=2);f.write('\n')
        os.chmod(tmp,0o600);os.replace(tmp,p)
    write('candidate-bundle.json',bundle);write('proposed-manifest.json',result)
    write('review-catalog.json',{'schema':'wg-tbt-review-catalog/1','mode':'draft-only','checked_at':runtime['checked_at'],'items':catalog})
    print(json.dumps({'draft_configurations':len(manifests),'unmapped':len(skipped),'records':len(records),'approved':0}))
if __name__=='__main__':main()
