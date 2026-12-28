const gallery=document.querySelector('#gallery');
for(const [name,label] of [['catalog','Catalogus'],['brands','Merken'],['detail-demo-1','Productdetail en configuratie'],['compare','Vergelijking'],['comparison-filled','Ingevulde vergelijking'],['chooser','Keuzehulp'],['identification','Productherkenning'],['review-queue','Beoordelingswachtrij'],['price-management','Prijsbeheer'],['release-management','Releasebeheer']]){
 for(const width of [390,1440]){
  const article=document.createElement('article');article.className='product';
  const h=document.createElement('h2');h.textContent=label+' · '+width+' px';
  const a=document.createElement('a');a.href='/docs/visual-review/wg-004/'+name+'-'+width+'.png';
  const img=document.createElement('img');img.src=a.href;img.alt=h.textContent;img.style.cssText='max-width:100%;height:auto';img.loading='lazy';
  a.append(img);article.append(h,a);gallery.append(article);
 }
}

for(const width of [390,1440]){
 const article=document.createElement('article');article.className='product';
 const h=document.createElement('h2');h.textContent='Echte bronreview · '+width+' px';
 const a=document.createElement('a');a.href='/docs/visual-review/wg-004.1/market-review-'+width+'.png';
 const img=document.createElement('img');img.src=a.href;img.alt=h.textContent;img.style.cssText='max-width:100%;height:auto';img.loading='lazy';
 a.append(img);article.append(h,a);gallery.append(article);
}
