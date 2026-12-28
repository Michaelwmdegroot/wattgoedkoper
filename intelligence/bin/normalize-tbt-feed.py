#!/usr/bin/env python3
"""Read public CSV from stdin, emit only the allowlisted review fields."""
import csv, datetime, json, re, sys
SOURCE='https://www.thuisbatterijteam.nl/openai-product-feed.csv'
rows=[]
for r in csv.DictReader(sys.stdin):
    if r.get('brand') not in ('AlphaESS','Sigenergy','HYXI') or not re.fullmatch(r'tbt-wc-[1-9][0-9]{0,19}',r.get('item_id','')): continue
    title=r.get('title','')[:240]
    if re.search(r'[@<>]|https?:|\+\d[\d ()-]{7,}',title,re.I): title='Product '+r['item_id']
    rows.append({k:(title if k=='title' else r.get(k,'')) for k in ('item_id','title','brand','availability','price','sale_price','is_ads_eligible')})
if len({r['item_id'] for r in rows})!=len(rows) or not rows: raise SystemExit('Invalid feed')
json.dump({'source':SOURCE,'checked_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'rows':rows},sys.stdout,ensure_ascii=False)
sys.stdout.write('\n')
