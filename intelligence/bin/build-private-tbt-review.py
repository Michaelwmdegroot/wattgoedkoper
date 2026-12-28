#!/usr/bin/env python3
"""Build a local-only, non-approved review from sanitized read-only Woo exports."""
import argparse, collections, datetime, hashlib, json, os, re
from decimal import Decimal, InvalidOperation
from pathlib import Path

def cents(value):
    if not isinstance(value,str) or not re.fullmatch(r'\d{1,8}(?:\.\d{1,2})?',value):
        return None
    return int(Decimal(value)*100)

def write_private(path, data):
    tmp=path.with_suffix(path.suffix+'.tmp')
    fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
    with os.fdopen(fd,'w') as f: json.dump(data,f,ensure_ascii=False,indent=2);f.write('\n')
    os.chmod(tmp,0o600);os.replace(tmp,path)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--directory',default=str(Path.home()/'.codex/private-wg0042'))
    d=Path(parser.parse_args().directory).resolve()
    root=Path(__file__).resolve().parents[2]
    if d==root or root in d.parents: raise SystemExit('Private directory must be outside repository')
    d.mkdir(parents=True,exist_ok=True,mode=0o700)
    if d.stat().st_mode & 0o077: raise SystemExit('Private directory must have mode 0700')
    feed=json.loads((d/'public-feed.json').read_text())
    woo=json.loads((d/'woo-meta.json').read_text())
    meta=collections.defaultdict(dict)
    for r in woo['meta']:
        meta[str(r['post_id'])][r['meta_key']]=r['meta_value']
    posts={str(p['ID']):p for p in woo['posts']}
    version=hashlib.sha256(json.dumps([feed,woo],sort_keys=True).encode()).hexdigest()[:20]
    sid='source-woo-'+version
    records=[{'type':'source','record':{'id':sid,'source_type':'tbt-public','locator':feed['source'],'document_version':version,'rights_status':'unknown','document_status':'unknown'}}]
    rows=[]; seen=set(); skus=collections.defaultdict(list)
    for f in feed['rows']:
        ident=f.get('item_id','')
        match=re.fullmatch(r'tbt-wc-(\d{1,20})',ident)
        if not match or ident in seen: raise SystemExit('Invalid or duplicate feed identity')
        seen.add(ident); pid=match[1];m=meta[pid]; post=posts.get(pid,{})
        sku=m.get('_sku') or None
        if sku: skus[sku].append(pid)
        raw=f.get('price','')
        fm=re.fullmatch(r'(\d{1,8}\.\d{2}) EUR',raw)
        fc=cents(fm[1]) if fm else None
        wc=cents(m.get('_price'))
        stock={'instock':'available','outofstock':'unavailable','onbackorder':'backorder'}.get(m.get('_stock_status'),'unknown')
        sale=cents(m.get('_sale_price'))
        release={k:m.get('_tbt_aura_'+k+'_release') for k in ['technical','commercial','asset','publication']}
        missing=[]
        if not sku: missing.append('Exacte SKU ontbreekt')
        if not m.get('_tbt_catalog_series'): missing.append('Exacte modelidentiteit en serie onbevestigd')
        if not m.get('_tbt_catalog_modules'): missing.append('Componentaantallen onbevestigd')
        if not m.get('_tbt_aura_installation_scope'): missing.append('Installatiescope en uitsluitingen onbevestigd')
        if not all(v=='approved' for v in release.values()): missing.append('Technisch/commercieel/publicatiebesluit verifiëren')
        if not m.get('_tbt_aura_release_fingerprint'): missing.append('Releasefingerprint niet geverifieerd')
        else: missing.append('Releasefingerprint onafhankelijk herberekenen')
        missing.extend(['Bronrechten en actuele vrijgave eigenaar bevestigen','Fabrikantbewijs en garantie per configuratie controleren'])
        if fc is None or wc is None or fc!=wc: missing.append('Feed en Woo-prijs verschillen of ontbreken')
        if m.get('_tax_status')!='taxable' or m.get('_tax_class')!='': missing.append('Btw-basis onbevestigd')
        if stock!='available': missing.append('Beschikbaarheid niet bewezen')
        row={'id':pid,'sku':sku,'brand':f['brand'],'title':post.get('post_title') or f['title'],
             'series':m.get('_tbt_catalog_series') or None,'modules':m.get('_tbt_catalog_modules') or None,
             'capacity_display_kwh':m.get('_tbt_catalog_capacity_kwh_source') or None,
             'inverter_kw':m.get('_tbt_catalog_inverter_kw_source') or None,'phase':m.get('_tbt_catalog_phase_source') or None,
             'woo_minor':wc,'feed_minor':fc,'sale_minor':sale,'regular_minor':cents(m.get('_regular_price')),
             'stock':stock,'feed_stock':f.get('availability'),'backorders':m.get('_backorders'),
             'tax_basis':'incl' if m.get('_tax_status')=='taxable' and m.get('_tax_class')=='' else 'unknown',
             'scope':m.get('_tbt_aura_installation_scope') or None,'release':release,
             'release_owner_marker':bool(m.get('_tbt_neo_owner_release_record')),
             'status':'review-blocked','actions':missing}
        rows.append(row)
        oid='woo-obs-'+version+'-'+pid
        records.append({'type':'observation','record':{'id':oid,'source_id':sid,'external_id':ident,
          'title':row['title'][:240], 'amount_minor':wc,'sale_minor':sale,'currency':'EUR',
          'tax_basis':row['tax_basis'],'scope_type':'unknown','availability':stock,
          'observed_at':woo['checked_at'][:10],
          'payload_json':json.dumps({'brand':f['brand'],'source_version':version,'release_status':'unconfirmed','scope_note':'Concept; controleer bronrechten en configuratie'},ensure_ascii=False)}})
    if set(posts)!={r['id'] for r in rows}: raise SystemExit('Woo/feed identity mismatch')
    runtime_path=d/'runtime-audit.json'
    if runtime_path.exists():
        runtime=json.loads(runtime_path.read_text())
        live={r['id']:r for r in runtime['rows']}
        if set(live)!={r['id'] for r in rows}:raise SystemExit('Runtime identity mismatch')
        for r in rows:
            v=live[r['id']]
            if (v['sku'] or None)!=r['sku'] or cents(v['gross'])!=r['woo_minor']:raise SystemExit('Runtime price or SKU changed; refresh source export')
            r['runtime']={'checked_at':runtime['checked_at'],'aura_release':v['aura_release'],
                          'neo_owner_marker':v['neo_owner_marker'],'sale_from':v['sale_from'],'sale_to':v['sale_to'],
                          'stock':v['stock'],'tax_aware_gross':True,'showroom_scope':v.get('showroom_scope')}
            if v['aura_release'] is True:
                r['actions']=[a for a in r['actions'] if a not in ('Releasefingerprint onafhankelijk herberekenen','Releasefingerprint niet geverifieerd','Technisch/commercieel/publicatiebesluit verifiëren')]
                r['actions'].append('TBT runtime bevestigt actuele AURA-release en fingerprint; onafhankelijke compatibiliteit en rechten beoordelen')
    for row in rows:
        if row['sku'] and len(skus[row['sku']])>1: row['actions'].append('Dubbele SKU-mapping');row['status']='mapping-conflict'
    review={'schema':'wg-tbt-private-review/1','checked_at':woo['checked_at'],'feed_checked_at':feed['checked_at'],
            'source':feed['source'],'version':version,'rows':rows,
            'summary':dict(collections.Counter(r['brand'] for r in rows)),
            'candidates':['93','3320','3287']}
    write_private(d/'review.json',review)
    write_private(d/'import-bundle.json',{'schema':'wi-editorial-import/1','version':'woo-live-'+version,'records':records})
    print(json.dumps({'records':len(rows),'brands':review['summary'],'approved':0,'version':version}))
if __name__=='__main__':main()
