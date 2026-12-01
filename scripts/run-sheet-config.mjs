// Fixed existing local MCP endpoint; never retries a business submission.
import fs from 'node:fs';
import {validateCall} from '../mcp/tools.mjs';
const [action,file]=process.argv.slice(2);
if(!['read','inspect','write','verify','restore'].includes(action)||!file)throw Error('Usage: node scripts/run-sheet-config.mjs read|inspect|write|verify|restore PARAMETER_FILE');
const name=action==='read'?'drawing_inspect_sheet_config':'drawing_sheet_field_probe';
const args=validateCall(name,{...JSON.parse(fs.readFileSync(file,'utf8')),...(action==='read'?{}:{action})});
const r=await fetch('http://127.0.0.1:8788/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),signal:AbortSignal.timeout(35000)});
if(!r.ok)throw Error('MCP HTTP '+r.status+'; inspect the same receipt before further writes');
const value=await r.json();if(value.error)throw Error(value.error.message);
for(const item of value.result?.content||[])if(item.type==='text')console.log(item.text);
if(value.result?.isError)process.exitCode=1;
