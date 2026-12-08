import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createProtocol} from './protocol.mjs';
import {tools as definitions} from './tools.mjs';
const source=fs.readFileSync(new URL('../browser-extension/view-config-read-page.js',import.meta.url),'utf8');
test('the configuration bundle includes the current view inspector',()=>{
 const bundle=fs.readFileSync(new URL('../browser-extension/customer-load-page.js',import.meta.url),'utf8');
 assert.ok(bundle.includes(source));
});
function fixture(){
 let clicks=0;
 const node=(value='',attrs={})=>({innerText:value,id:attrs.id,getClientRects:()=>[{}],getAttribute:k=>attrs[k]??null,querySelectorAll:()=>[],closest:()=>null,click(){clicks++;}});
 const view=node('墙体定位',{title:'view-201'}),category=node('户型尺寸',{title:'AutoHouseType'}),status=node('当前 「基础配置」未发布来自于 Customer 2026-01-01 12:00:00'),config=node('Config',{title:'Config'});
 const list=node('',{id:'tabs-panel-viewList'}),panel=node('自定义设置 标注对象 编辑标注对象',{id:'tabs-panel-2'}),label=node('自定义设置'),switchNode=node('',{'aria-checked':'true'});switchNode.parentElement=label;switchNode.disabled=false;
 list.querySelectorAll=s=>s==='.ant-tree-node-selected .ant-tree-title [title]'||s==='.ant-tree-title [title]'?[view]:[];
 panel.querySelectorAll=s=>s==='.ant-tree-node-selected .ant-tree-title [title]'||s==='.ant-tree-title [title]'?[category]:s==='[role="switch"]'?[switchNode]:[];
 const account=node('Test Company'),tab=node('视图标注',{id:'tabs-tab-2'}),document={querySelector:()=>status,querySelectorAll:s=>s==='.ant-select-selection-item'?[config]:s==='[class*="LogoBlock-ep-name"]'?[account]:s==='[role="tabpanel"]'?[list,panel]:s==='[role="tab"]'?[tab]:[]};
 const box={document,location:{origin:'https://www.kujiale.com',pathname:'/pub/saas/workbench/construction/drawing_config/config/view'},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>f()};vm.runInNewContext(source,box);
 const args={expectedConfigName:'Config',expectedCustomerName:'Customer',expectedStatus:status.innerText,viewId:'view-201',viewName:'墙体定位',tab:'annotations',categoryId:'AutoHouseType',categoryName:'户型尺寸',action:'inspect'};
 return{box,args,view,category,list,panel,status,account,switchNode,run:action=>box.__drawingInspectViewConfig({...args,action}),clicks:()=>clicks};
}
test('view inspection scopes the view and category trees independently and never toggles settings',async()=>{
 const f=fixture(),r=await f.run('inspect');assert.equal(r.status,'view-config-observed');assert.equal(r.customization.enabled,true);assert.equal(r.customization.inheritanceSource,'not-verified');assert.equal(r.switches[0].checked,'true');assert.equal(r.target.categories[0].id,'AutoHouseType');assert.equal(r.writesExecuted,false);assert.equal(f.clicks(),0);
});
test('wrong source, version, view, category or origin is rejected before navigation',async()=>{
 for(const change of [f=>f.args.expectedCustomerName='Other',f=>f.args.expectedStatus='Old',f=>f.args.viewId='other',f=>f.args.categoryId='other',f=>f.box.location.origin='https://beta.kujiale.com']){const f=fixture();change(f);assert.equal((await f.run('inspect')).status,'blocked');assert.equal(f.clicks(),0);}
});
test('an explicitly bound Beta page uses the visible account when the source says self',async()=>{
 const f=fixture();
 f.box.location.origin='https://beta.kujiale.com';
 f.status.innerText=f.status.innerText.replace('Customer','你的账号');
 Object.assign(f.args,{expectedOrigin:f.box.location.origin,expectedStatus:f.status.innerText,expectedCustomerName:f.account.innerText});
 const result=await f.run('inspect');
 assert.equal(result.status,'view-config-observed');assert.equal(result.target.origin,f.args.expectedOrigin);assert.equal(result.configVersionObserved,true);assert.equal(f.clicks(),0);
 f.args.expectedStatus=f.status.innerText='当前 「基础配置」未发布来自于 你的账号';
 const withoutVersion=await f.run('inspect');
 assert.equal(withoutVersion.status,'view-config-observed');assert.equal(withoutVersion.configVersionObserved,false);
 f.account.innerText='Different company';
 assert.match((await f.run('select-view')).error,/source\/version/);assert.equal(f.clicks(),0);
 f.account.innerText=f.args.expectedCustomerName;
 const query=f.box.document.querySelectorAll;
 f.box.document.querySelectorAll=s=>s==='[class*="LogoBlock-ep-name"]'?[f.account,f.account]:query(s);
 assert.match((await f.run('select-view')).error,/source\/version/);assert.equal(f.clicks(),0);
});
test('read-only navigation selects only the unique observed category',async()=>{
 const f=fixture();assert.equal((await f.run('select-category')).status,'view-config-observed');assert.equal(f.clicks(),1);
 const g=fixture(),query=g.panel.querySelectorAll;g.panel.querySelectorAll=s=>s==='.ant-tree-title [title]'?[g.category,g.category]:query(s);assert.match((await g.run('select-category')).error,/Unique visible/);assert.equal(g.clicks(),0);
});
test('annotation detail navigation selects the mode once and leaves configuration switches alone',async()=>{
 const f=fixture();const query=f.panel.querySelectorAll;let selected=false,clicks=0;
 const input={get checked(){return selected;},disabled:false};
 const mode={innerText:'详细设置',getClientRects:()=>[{}],querySelector:()=>input,click(){selected=true;clicks++;}};
 f.panel.querySelectorAll=s=>s==='label'?[mode]:query(s);
 assert.equal((await f.run('open-annotation-details')).status,'view-config-observed');
 assert.equal((await f.run('open-annotation-details')).writesExecuted,false);
 assert.equal(clicks,1);assert.equal(f.clicks(),0);
});
test('a missing status permits only view selection and must be verified immediately afterwards',async()=>{
 const f=fixture();f.status.innerText='';assert.equal((await f.run('select-view')).status,'blocked');assert.equal(f.clicks(),1);
 const g=fixture();g.status.innerText='';assert.equal((await g.run('open-tab')).status,'blocked');assert.equal(g.clicks(),0);
});
test('view inspection MCP has no edit actions and routes through the existing fixed adapter',async()=>{
 const calls=[],dispatch=createProtocol({page:async(id,op,args)=>{calls.push({id,op,args});return {status:'view-config-observed',writesExecuted:false};}});
 const args={...fixture().args,pageId:'fixture',expectedOrigin:'https://beta.kujiale.com'},call=argumentsValue=>dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_inspect_view_config',arguments:argumentsValue}});
 const result=await call(args);assert.ok(!result.error);assert.ok(!result.result.isError);assert.equal(calls[0].op,'dimension-reference');assert.equal(calls[0].args.viewSettingsInspection,true);
 assert.equal(calls[0].args.expectedOrigin,args.expectedOrigin);
 for(const bad of [{...args,action:'toggle-custom'},{...args,changes:{checked:false}},{...args,script:'x()'},{...args,expectedOrigin:'https://yun-beta.kujiale.com'}])assert.equal((await call(bad)).error.code,-32602);
 assert.equal(calls.length,1);assert.equal(definitions.find(t=>t.name==='drawing_inspect_view_config').annotations.readOnlyHint,true);
});
