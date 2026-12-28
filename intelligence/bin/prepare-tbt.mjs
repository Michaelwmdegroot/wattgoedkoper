import {readFile,writeFile} from 'node:fs/promises';
import {tbtDraftBundle} from '../src/tbt-bundle.mjs';
const [feedPath,mappingPath,optionsPath,output]=process.argv.slice(2);
if(!output)throw Error('Gebruik: node intelligence/bin/prepare-tbt.mjs feed.json mapping.json options.json output.json');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const result=tbtDraftBundle(await read(feedPath),await read(mappingPath),await read(optionsPath));
await writeFile(output,JSON.stringify(result.bundle,null,2)+'\n');
console.log(JSON.stringify({blocked:result.blocked,withdrawalCandidates:result.withdrawalCandidates,complete:result.complete},null,2));
