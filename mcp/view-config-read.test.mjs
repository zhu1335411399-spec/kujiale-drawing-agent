import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createProtocol} from './protocol.mjs';
import {tools as definitions} from './tools.mjs';
const source=fs.readFileSync(new URL('../browser-extension/view-config-read-page.js',import.meta.url),'utf8');
function fixture(){
 let clicks=0;
 const node=(value='',attrs={})=>({innerText:value,id:attrs.id,getClientRects:()=>[{}],getAttribute:k=>attrs[k]??null,querySelectorAll:()=>[],closest:()=>null,click(){clicks++;}});
 const view=node('墙体定位',{title:'view-201'}),category=node('户型尺寸',{title:'AutoHouseType'}),status=node('当前 「基础配置」未发布来自于 Customer 2026-01-01 12:00:00'),config=node('Config',{title:'Config'});
 const list=node('',{id:'tabs-panel-viewList'}),panel=node('自定义设置 标注对象 编辑标注对象',{id:'tabs-panel-2'}),label=node('自定义设置'),switchNode=node('',{'aria-checked':'true'});switchNode.parentElement=label;switchNode.disabled=false;
 list.querySelectorAll=s=>s==='.ant-tree-node-selected .ant-tree-title [title]'||s==='.ant-tree-title [title]'?[view]:[];
 panel.querySelectorAll=s=>s==='.ant-tree-node-selected .ant-tree-title [title]'||s==='.ant-tree-title [title]'?[category]:s==='[role="switch"]'?[switchNode]:[];
 const tab=node('视图标注',{id:'tabs-tab-2'}),document={querySelector:()=>status,querySelectorAll:s=>s==='.ant-select-selection-item'?[config]:s==='[role="tabpanel"]'?[list,panel]:s==='[role="tab"]'?[tab]:[]};
 const box={document,location:{origin:'https://www.kujiale.com',pathname:'/pub/saas/workbench/construction/drawing_config/config/view'},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>f()};vm.runInNewContext(source,box);
 const args={expectedConfigName:'Config',expectedCustomerName:'Customer',expectedStatus:status.innerText,viewId:'view-201',viewName:'墙体定位',tab:'annotations',categoryId:'AutoHouseType',categoryName:'户型尺寸',action:'inspect'};
 return{box,args,view,category,list,panel,status,switchNode,run:action=>box.__drawingInspectViewConfig({...args,action}),clicks:()=>clicks};
}
test('view inspection scopes the view and category trees independently and never toggles settings',async()=>{
 const f=fixture(),r=await f.run('inspect');assert.equal(r.status,'view-config-observed');assert.equal(r.customization.enabled,true);assert.equal(r.customization.inheritanceSource,'not-verified');assert.equal(r.switches[0].checked,'true');assert.equal(r.target.categories[0].id,'AutoHouseType');assert.equal(r.writesExecuted,false);assert.equal(f.clicks(),0);
});
test('wrong source, version, view, category or origin is rejected before navigation',async()=>{
 for(const change of [f=>f.args.expectedCustomerName='Other',f=>f.args.expectedStatus='Old',f=>f.args.viewId='other',f=>f.args.categoryId='other',f=>f.box.location.origin='https://beta.kujiale.com']){const f=fixture();change(f);assert.equal((await f.run('inspect')).status,'blocked');assert.equal(f.clicks(),0);}
});
test('read-only navigation selects only the unique observed category',async()=>{
 const f=fixture();assert.equal((await f.run('select-category')).status,'view-config-observed');assert.equal(f.clicks(),1);
 const g=fixture(),query=g.panel.querySelectorAll;g.panel.querySelectorAll=s=>s==='.ant-tree-title [title]'?[g.category,g.category]:query(s);assert.match((await g.run('select-category')).error,/Unique visible/);assert.equal(g.clicks(),0);
});
test('a missing status permits only view selection and must be verified immediately afterwards',async()=>{
 const f=fixture();f.status.innerText='';assert.equal((await f.run('select-view')).status,'blocked');assert.equal(f.clicks(),1);
 const g=fixture();g.status.innerText='';assert.equal((await g.run('open-tab')).status,'blocked');assert.equal(g.clicks(),0);
});
test('view inspection MCP has no edit actions and routes through the existing fixed adapter',async()=>{
 const calls=[],dispatch=createProtocol({page:async(id,op,args)=>{calls.push({id,op,args});return {status:'view-config-observed',writesExecuted:false};}});
 const args={...fixture().args,pageId:'fixture'},call=argumentsValue=>dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_inspect_view_config',arguments:argumentsValue}});
 const result=await call(args);assert.ok(!result.error);assert.ok(!result.result.isError);assert.equal(calls[0].op,'dimension-reference');assert.equal(calls[0].args.viewSettingsInspection,true);
 for(const bad of [{...args,action:'toggle-custom'},{...args,changes:{checked:false}},{...args,script:'x()'}])assert.equal((await call(bad)).error.code,-32602);
 assert.equal(calls.length,1);assert.equal(definitions.find(t=>t.name==='drawing_inspect_view_config').annotations.readOnlyHint,true);
});
