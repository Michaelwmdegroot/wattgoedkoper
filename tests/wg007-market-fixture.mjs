// Test-only contract. Never included in the release artifact.
import {syntheticContract,fixture} from '../comparison/fixtures.mjs';
import {catalogAlternatives} from '../comparison/engine.mjs';
import {buildReport} from '../dist-wg007/offertecheck/runtime/report.mjs';
import {writeFile} from 'node:fs/promises';
const now=new Date().toISOString();
const {snapshot,approval,contract}=syntheticContract(now);
const alternatives=catalogAlternatives(snapshot,approval,now,'synthetic-test');
const {offers,situation}=fixture('equivalent',now,1);
snapshot.data_mode='market';approval.mode='market';
for(const a of alternatives){a.mode='market';a.g2_approved=true;}
const quoteContract={...contract,mode:'market',status:'approved',recurring:approval.prices['price-Q1'].recurring,valid_until:new Date(Date.now()+86400000).toISOString()};
const market={snapshot,approval,quoteContracts:{[contract.configuration_id]:quoteContract}};
const report=buildReport(offers,{now,situation,alternatives,models:[contract.model]});
await writeFile(process.argv[2],JSON.stringify({market,report}));
