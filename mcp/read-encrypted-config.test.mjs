import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {readEncryptedConfig} from '../browser-extension/read-encrypted-config.js';
const code=fs.readFileSync(new URL('../browser-extension/api-config-runtime-page.js',import.meta.url),'utf8');
function fixture({wrongOwner=false}={}){
 const url='https://www.kujiale.com/pub/saas/workbench/construction/drawing_config/config/table';
 const statusNode={innerText:'当前 「基础配置」未发布来自于 Customer 2026-01-01 00:00:00'};
 const document={querySelector:()=>statusNode,querySelectorAll:()=>[{getClientRects:()=>[{}],getAttribute:()=> 'Config'}]};
 const calls=[],root={configId:'root',accountId:wrongOwner?'other':'9',basicConfigId:'5',gmtModified:123,jsonData:{jsonInfos:[{id:'Kdc_TableConfigSetting',version:'detail'}]}};
 const data={viewConfigs:[{id:'table-123',name:'Table',title:'Original',definitionID:'d',rowHeight:8}],definitions:[{id:'d',fields:[{},{},{},{}]}]};
 const wasm=Object.fromEntries(['packString','unpackToString','encrypt','decrypt','compress','decompress','base64Encode','base64Decode'].map(k=>[k,v=>v]));
 const pkg=k=>k==='./http'?{getClient(plugins){const request=(method,path,payload)=>{const r=plugins[0].request.beforeSend({headers:{},data:payload});calls.push({method,path,request:r});return r;};return{async get(path){request('GET',path);if(path.includes('basicConfig/get')){assert.equal(new URL(path,url).searchParams.get('create'),'false');return{status:200,data:[{basicName:'Config',id:'5'}]};}return{status:200,data:{success:true,data:[root]}};},async post(path,payload){request('POST',path,payload);assert.equal(path,'/construction-cms/api/net-config/list/v1');return{status:200,data:{data:[{configClass:24,accountId:'9',configId:'detail',jsonData:data}]}};}};}}:{default:{wasmModule:wasm}};
 pkg.keys=()=>['./http','./lang/VigenereCipher'];
 const proxy={location:{href:url},document:{querySelector:()=>statusNode},pubCmnPackages:{'@qunhe/tools-common':pkg}};
 const ctx={URL,URLSearchParams,document,location:{href:url,origin:'https://www.kujiale.com',pathname:'/pub/saas/workbench/construction/drawing_config/config/table'},performance:{getEntriesByType:()=>[{name:'https://www.kujiale.com/construction-cms/api/basicConfig/get?customerAccountId=9&create=true'}]},window:{proxy,pubCmnPackages:{react:{}},g_sessionAccount:{obsAccountId:'operator',obsUserId:'user',obsRootAccount:{obsAccountId:'operator-root'}}}};
 vm.createContext(ctx);vm.runInContext(code,ctx);return{ctx,calls,statusNode};
}
test('reads customer root and table through the same-document sandbox without depending on historical root-ID uniqueness',async()=>{const s=fixture(),ctx=await s.ctx.__drawingResolveApiContext({expectedCustomerName:'Customer',expectedConfigName:'Config'});const root=await ctx.readRoot(),table=await ctx.readTable(root);assert.equal(table.data.viewConfigs[0].title,'Original');assert.equal(s.calls.length,3);assert.ok(s.calls.every(x=>x.request.headers['content-type']==='text/plain'));assert.equal(s.calls[2].request.headers['x-use-gzip'],'true');assert.deepEqual(JSON.parse(s.calls[2].request.data).queryConfigs,[{configId:'detail',nodeKey:'Kdc_TableConfigSetting'}]);s.statusNode.innerText+=' changed';assert.throws(()=>ctx.guard(),/version/);});
test('server owner mismatch blocks table query',async()=>{const s=fixture({wrongOwner:true}),ctx=await s.ctx.__drawingResolveApiContext();await assert.rejects(ctx.readRoot(),/binding mismatch/);assert.equal(s.calls.filter(x=>x.method==='POST').length,0);});
test('public reader returns bounded titles without raw account IDs or full payloads',async()=>{const s=fixture(),previous=globalThis.__drawingResolveApiContext;globalThis.__drawingResolveApiContext=s.ctx.__drawingResolveApiContext;try{const r=await readEncryptedConfig();assert.equal(r.configurationParsed,true);assert.equal(r.customerBasicBindingMatched,true);assert.equal(r.tables[0].columnCount,4);assert.equal(r.saved,false);assert.equal(r.identityVerified,false);assert.equal(r.customerId,undefined);assert.equal(r.legacyData,undefined);}finally{globalThis.__drawingResolveApiContext=previous;}});
