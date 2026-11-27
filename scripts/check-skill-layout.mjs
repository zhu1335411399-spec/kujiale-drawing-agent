import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tools} from '../mcp/tools.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.join(root,'skills');
const expected={
 'kujiale-drawing-bridge':['capabilities.md','connection-http.md','routes.md','tools.md','workflow.md'],
 'drawing-config-target':['customer-load.md'],
 'drawing-line-style-workflow':['line-style-create.md','line-style-edit.md','line-styles.md'],
 'drawing-annotation-workflow':['annotation-styles.md','annotation-write.md','dimension-reference-workflow.md','view-config-inheritance.md'],
 'drawing-object-workflow':['object-config.md'],
 'drawing-frontend-validation':['frontend-capture.md','frontend-identity.md','frontend-sync.md']
};
const errors=[];
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const list=dir=>walk(dir).map(f=>path.relative(dir,f).replaceAll('\\','/')).sort();
const entrances=fs.readdirSync(source,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort();
if(JSON.stringify(entrances)!==JSON.stringify(Object.keys(expected).sort()))errors.push('Unexpected skill entrance set');
let links=0;
function checkLinks(file){
 const text=fs.readFileSync(file,'utf8');
 for(const m of text.matchAll(/\[[^\]\n]*\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)){
  const target=m[1];if(/^[a-z]+:|^#|^\//i.test(target))continue;
  const bare=target.split(/[?#]/)[0];if(!bare)continue;links++;
  if(!fs.existsSync(path.resolve(path.dirname(file),bare)))errors.push(path.relative(root,file)+': broken link '+target);
 }
}
for(const [name,refs] of Object.entries(expected)){
 const directory=path.join(source,name),entry=path.join(directory,'SKILL.md');
 if(!fs.existsSync(entry)){errors.push('Missing '+name+'/SKILL.md');continue;}
 const text=fs.readFileSync(entry,'utf8'),meta=/^---\r?\nname: ([a-z0-9-]+)\r?\ndescription: ([^\r\n]+)\r?\n---/.exec(text);
 if(!meta||meta[1]!==name||!meta[2].trim())errors.push('Invalid frontmatter '+name);
 if(text.split('\n').length>500)errors.push('Oversized entrance '+name);
 const references=path.join(directory,'references');
 if(!fs.existsSync(references)||JSON.stringify(fs.readdirSync(references).sort())!==JSON.stringify([...refs].sort()))errors.push('Reference ownership mismatch '+name);
 for(const mirror of ['.agents/skills','.claude/skills']){
  const destination=path.join(root,mirror,name);if(!fs.existsSync(destination)){errors.push('Missing mirror '+mirror+'/'+name);continue;}
  const canonicalFiles=list(directory),mirrorFiles=list(destination);if(JSON.stringify(canonicalFiles)!==JSON.stringify(mirrorFiles))errors.push('Mirror paths differ '+mirror+'/'+name);
  for(const relative of canonicalFiles){const target=path.join(destination,relative);if(!fs.existsSync(target)||!fs.readFileSync(path.join(directory,relative)).equals(fs.readFileSync(target)))errors.push('Mirror content differs '+mirror+'/'+name+'/'+relative);}
 }
}
for(const prefix of ['skills','.agents/skills','.claude/skills'])for(const f of walk(path.join(root,prefix)).filter(f=>f.endsWith('.md')))checkLinks(f);
for(const f of ['README.md','docs/skill-and-tool-map.md'])checkLinks(path.join(root,f));
const index=fs.readFileSync(path.join(source,'kujiale-drawing-bridge/references/tools.md'),'utf8');
const indexed=[...index.matchAll(/`(drawing_[a-z0-9_]+)`/g)].map(m=>m[1]);
if(indexed.length!==tools.length||new Set(indexed).size!==tools.length||tools.some(t=>!indexed.includes(t.name)))errors.push('Tool index does not match registered tools');
const result={entrances:entrances.length,referenceFiles:Object.values(expected).reduce((n,a)=>n+a.length,0),mirrors:2,tools:tools.length,linksChecked:links,errors};
console.log(JSON.stringify(result,null,2));if(errors.length)process.exitCode=1;
