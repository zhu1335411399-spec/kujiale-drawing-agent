import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateCall} from './tools.mjs';
const source=fs.readFileSync(new URL('../browser-extension/api-field-probe-page.js',import.meta.url),'utf8');
function setup(){
 const original={viewConfigs:[{id:'table-123',name:'Table',title:'Original',rowHeight:8,showTitle:true,showHeader:true},{id:'table-456',title:'Untouched'}],definitions:[],unknown:{keep:true}};
 let root={configId:'r1',jsonData:{jsonInfos:[{id:'Kdc_TableConfigSetting',version:'v1'},{id:'Other',version:'x1'}],nodes:[{id:'node'}],version:{modifyDate:'original'}}},data=structuredClone(original),count=0,failRoot=false;
 const records=new Map([['v1',structuredClone(data)]]),requests=[];
 const memory=new Map(),ctx={location:{origin:'https://www.kujiale.com'},sessionStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},__drawingResolveApiContext:async()=>({customerId:'customer',basicId:'config',initialStatus:'status',guard(){},readRoot:async()=>structuredClone(root),readTable:async()=>({data:structuredClone(data),record:{schemaVersion:'1',releaseVersion:'1'}}),client:{async post(url,body){requests.push({url,body:structuredClone(body)});const id='v'+(++count+1);if(body.configClass===24)records.set(id,structuredClone(body.jsonData));else{if(failRoot)throw Error('Unknown root result');root={configId:id,jsonData:structuredClone(body.jsonData)};data=structuredClone(records.get(body.jsonData.jsonInfos[0].version));}return{status:200,data:{success:true,data:{userConfigId:id}}};}}})};
 ctx.document={querySelectorAll:s=>s==='button'?[{innerText:'保存',getClientRects:()=>[{}]}]:[]};ctx.URLSearchParams=URLSearchParams;vm.createContext(ctx);vm.runInContext(source,ctx);
 const args={pageId:'page',expectedCustomerName:'Customer',expectedConfigName:'Config',expectedStatus:'status',requestId:'test_receipt_001',tableId:'table-123',tableName:'Table',expectedTitle:'Original',replacementTitle:'Temporary'};
 return{call:(action,overrides={})=>ctx.__drawingApiFieldProbe({...args,...overrides,action}),requests,memory,args,root:()=>root,data:()=>data,changeRoot(){root.jsonData.nodes.push({id:'concurrent'});},changeOther(){data.unknown.keep=false;},failRoot(){failRoot=true;}};
}
test('API title round trip changes one business field and only its root version pointer',async()=>{const s=setup();assert.equal((await s.call('inspect')).status,'api-probe-prepared');assert.equal((await s.call('write')).status,'api-probe-save-acknowledged');assert.equal((await s.call('verify')).saved,true);assert.equal(s.data().viewConfigs[0].title,'Temporary');assert.equal(s.data().viewConfigs[0].rowHeight,8);assert.equal(s.data().viewConfigs[1].title,'Untouched');assert.equal((await s.call('restore')).status,'api-probe-save-acknowledged');assert.equal((await s.call('verify')).restored,true);assert.equal(s.data().viewConfigs[0].title,'Original');assert.equal(s.requests.length,4);assert.ok(s.requests.every(r=>new URL(r.url,'https://www.kujiale.com').searchParams.get('publish')==='false'));assert.deepEqual(s.root().jsonData.nodes,[{id:'node'}]);});
test('concurrent server root change blocks before any save',async()=>{const s=setup();await s.call('inspect');s.changeRoot();assert.match((await s.call('write')).error,/Concurrent/);assert.equal(s.requests.length,0);});
test('unknown root save outcome is recorded and cannot be replayed',async()=>{const s=setup();await s.call('inspect');s.failRoot();assert.equal((await s.call('write')).phase,'write-root-attempted');assert.match((await s.call('write')).error,/already attempted/);assert.equal(s.requests.length,2);assert.equal((await s.call('verify')).saved,false);});
test('tool rejects arbitrary fields and invalid experiment identities',()=>{const s=setup();assert.throws(()=>validateCall('drawing_api_field_probe',{...s.args,action:'write',changes:{rowHeight:10}}),/Unknown argument/);assert.throws(()=>validateCall('drawing_api_field_probe',{...s.args,action:'write',tableId:'anything'}),/Exact observed/);});
for(const [field,expectedValue,replacementValue] of [['rowHeight','8','9'],['showTitle','true','false'],['showHeader','true','false'],['title','Original','New title']]){
 test('allowlisted '+field+' changes only its field and restores all business JSON',async()=>{
  const s=setup(),before=structuredClone(s.data()),p={field,expectedValue,replacementValue};
  assert.equal((await s.call('inspect',p)).status,'api-probe-prepared');
  assert.equal((await s.call('write',p)).status,'api-probe-save-acknowledged');
  const v=await s.call('verify',p);assert.equal(v.saved,true);
  const next=structuredClone(before);next.viewConfigs[0][field]=field==='rowHeight'?9:field==='title'?'New title':false;
  assert.deepEqual(s.data(),next);
  assert.equal((await s.call('restore',p)).status,'api-probe-save-acknowledged');
  assert.equal((await s.call('verify',p)).restored,true);assert.deepEqual(s.data(),before);
 });
}
test('table field tool rejects type confusion, equivalent numbers and arbitrary fields before writes',async()=>{
 const s=setup(),{expectedTitle,replacementTitle,...base}=s.args;
 const args={...base,action:'write',field:'rowHeight',expectedValue:'8',replacementValue:'9'};
 assert.equal(validateCall('drawing_table_field_probe',args).field,'rowHeight');
 for(const p of [{replacementValue:'8.0'},{replacementValue:'0'},{replacementValue:'101'},{replacementValue:9},{field:'__proto__'},{field:'showTitle',expectedValue:'true',replacementValue:'0'}])assert.throws(()=>validateCall('drawing_table_field_probe',{...args,...p}));
 assert.equal((await s.call('inspect',{field:'__proto__',expectedValue:'a',replacementValue:'b'})).status,'blocked');assert.equal(s.requests.length,0);
});
test('field receipt cannot be rebound and unrelated changes block restoration',async()=>{
 const s=setup(),p={field:'rowHeight',expectedValue:'8',replacementValue:'9'};
 await s.call('inspect',p);
 assert.match((await s.call('write',{...p,replacementValue:'10'})).error,/Receipt target/);
 await s.call('write',p);await s.call('verify',p);s.changeOther();
 assert.match((await s.call('restore',p)).error,/Concurrent/);assert.equal(s.requests.length,2);
});
