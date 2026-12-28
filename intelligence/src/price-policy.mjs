export const POLICY=Object.freeze({tbt:7,external:30,saleHours:72,technical:180});
const day=86400000;
export function priceState(p,now,policy=POLICY){
 if(!p||!Number.isSafeInteger(p.amount_minor)||p.amount_minor<=0||p.currency!=='EUR'||!['incl','excl'].includes(p.tax_basis))return 'unconfirmed';
 if(p.review!=='approved'||p.release!=='released'||p.source_rights!=='approved')return 'unconfirmed';
 if(p.withdrawn||['unavailable','out_of_stock','withdrawn','hold'].includes(p.availability))return 'withdrawn';
 if(p.availability!=='available')return 'unconfirmed';
 const time=Date.parse(now),checked=Date.parse(p.checked_at),observed=Date.parse(p.observed_at);
 if(![time,checked,observed].every(Number.isFinite)||checked>time||observed>checked)return 'unconfirmed';
 const expires=p.valid_until?Date.parse(p.valid_until):Infinity;
 if(Number.isNaN(expires)||time>=expires)return 'stale';
 const age=p.kind==='sale'?policy.saleHours*3600000:(p.category==='tbt'?policy.tbt:policy.external)*day;
 return time-checked>age?'stale':'current';
}
export function grossMinor(amount,basis,rateBps){
 if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Ongeldig bedrag');
 if(basis==='incl')return amount;
 if(basis!=='excl'||!Number.isSafeInteger(rateBps)||rateBps<0||rateBps>10000)throw Error('Onbekende btw-basis');
 const value=(BigInt(amount)*BigInt(10000+rateBps)+5000n)/10000n;
 if(value>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Bedrag te groot');return Number(value);
}
export function comparable(a,b){
 return !!a&&!!b&&['scope','tax_basis','currency','region'].every(k=>a[k]&&a[k]===b[k])&&a.scope!=='unknown';
}
