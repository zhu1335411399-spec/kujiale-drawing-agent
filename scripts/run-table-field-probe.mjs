// Fixed existing localhost MCP gateway. No retries or arbitrary business URLs.
import fs from 'node:fs';
import {validateCall} from '../mcp/tools.mjs';
const [action,parameterFile]=process.argv.slice(2);
if(!['inspect','write','verify','restore'].includes(action)||!parameterFile)throw Error('Usage: node scripts/run-table-field-probe.mjs inspect|write|verify|restore PARAMETER_FILE.json');
const args=validateCall('drawing_table_field_probe',{...JSON.parse(fs.readFileSync(parameterFile,'utf8')),action});
const response=await fetch('http://127.0.0.1:8788/mcp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_table_field_probe',arguments:args}}),signal:AbortSignal.timeout(35000)});
if(!response.ok)throw Error('MCP HTTP '+response.status+'; inspect the same receipt before further writes');
const result=await response.json();
if(result.error)throw Error(result.error.message);
for(const item of result.result?.content||[])if(item.type==='text')console.log(item.text);
if(result.result?.isError)process.exitCode=1;
