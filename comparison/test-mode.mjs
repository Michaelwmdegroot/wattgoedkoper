import {syntheticContract} from './fixtures.mjs';
// This module is used only by the explicitly labelled local synthetic test route.
export function testMode(now){
 const {snapshot,approval,contract}=syntheticContract(now);
 return {snapshot,approval,contractFor(id){return {...contract,quote_id:id,quote_total_minor:800000,
  recurring:approval.prices['price-Q1'].recurring}}};
}
