import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createProtocol} from './protocol.mjs';
const script=fs.readFileSync(new URL('../browser-extension/dimension-reference-page.js',import.meta.url),'utf8');
function fixture(){
 let reference='Original',opened=false,clicks=0,saves=0,dialog=false,version='2026-01-01 12:00:00',reloads=0;
 const session=new Map(),node=(value='')=>({innerText:value,getClientRects:()=>[{}],getAttribute:()=>null,querySelector:()=>null,querySelectorAll:()=>[],dispatchEvent(){},click(){}});
 const selected=node('Plan');selected.getAttribute=k=>k==='title'?'view-fixture':null;
 const status=node();Object.defineProperty(status,'innerText',{get:()=>`当前 「基础配置」未发布来自于 Customer ${version}`});
 const config=node('Config');config.getAttribute=k=>k==='title'?'Config':null;
 const label=node();Object.defineProperty(label,'innerText',{get:()=>reference});label.getAttribute=k=>k==='title'?reference:null;
 const selector=node();selector.click=()=>{opened=true;};
 const select=node();select.querySelector=s=>s==='.ant-select-selector'?selector:s==='.ant-select-selection-item'?label:null;
 const cell=node('户型尺寸'),row=node();row.getAttribute=k=>k==='data-row-key'?'AutoHouseType':null;row.querySelector=s=>s==='td'?cell:null;row.querySelectorAll=s=>s==='.ant-select'?[select]:[];
 const panel=node();panel.id='rc-tabs-1-panel-2';panel.getAttribute=k=>k==='id'?panel.id:null;panel.querySelectorAll=s=>s==='tr[data-row-key]'?[row]:[];
 const option=node('Replacement');option.getAttribute=k=>k==='title'?'Replacement':k==='data-option-index'?'0':null;option.click=()=>{clicks++;reference='Replacement';opened=false;};
 const dropdown=node();dropdown.querySelectorAll=s=>s==='.ant-select-item-option'?[option]:[];
 const confirm=node('确认将基础配置Config保存在Customer?'),save=node('保存');save.disabled=false;save.click=()=>{saves++;if(!dialog)dialog=true;else{dialog=false;version='2026-01-01 12:01:00';}};confirm.querySelectorAll=s=>s==='button'?[save]:[];confirm.contains=n=>n===confirm;
 const document={body:node(),querySelector:()=>status,querySelectorAll:s=>s==='.ant-select-selection-item'?[config]:s==='.ant-tree-node-selected .ant-tree-title [title]'?[selected]:s==='[role="tabpanel"]'?[panel]:s==='button'?[save]:s==='.ant-select-dropdown'?(opened?[dropdown]:[]):s==='.ant-select-item-option'?(opened?[option]:[]):s==='[role="dialog"],.ant-modal-content'?(dialog?[confirm]:[]):[]};
 const box={document,location:{origin:'https://www.kujiale.com',pathname:'/pub/saas/workbench/construction/drawing_config/config/view',reload(){reloads++;}},performance:{timeOrigin:1},sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>f(),MouseEvent:class{},Event:class{}};
 vm.runInNewContext(script,box);
 const args={expectedConfigName:'Config',expectedCustomerName:'Customer',expectedStatus:status.innerText,requestId:'reference_fixture',scope:'view',viewId:'view-fixture',viewName:'Plan',categoryId:'AutoHouseType',categoryName:'户型尺寸',expectedReferenceName:'Original',replacementName:'Replacement'};
 return{box,args,selected,option,dropdown,session,row,panel,cell,run:action=>box.__drawingDimensionReference({...args,action}),counts:()=>({clicks,saves,reloads}),setReference:v=>reference=v};
}
test('empty title decorations do not hide the selected real tree ID',async()=>{
 const f=fixture(),query=f.box.document.querySelectorAll;
 f.box.document.querySelectorAll=s=>s==='.ant-tree-node-selected .ant-tree-title [title]'?[{...f.selected,getAttribute:()=>''},f.selected]:query(s);
 assert.equal((await f.run('inspect')).target.viewId,'view-fixture');
});
test('picker-only interruption can resume the same receipt without repeating a selection',async()=>{
 const f=fixture(),query=f.dropdown.querySelectorAll;f.dropdown.querySelectorAll=()=>[];
 assert.equal((await f.run('replace')).phase,'picker-open-attempted');assert.equal(f.counts().clicks,0);
 f.dropdown.querySelectorAll=query;assert.equal((await f.run('replace')).status,'dimension-reference-verified');assert.equal(f.counts().clicks,1);
});
test('wheel-controlled virtual pickers are scanned from the beginning and returned safely',async()=>{
 const f=fixture();let top=0;const holder={scrollHeight:200,clientHeight:100,get scrollTop(){return top;},set scrollTop(v){},getBoundingClientRect:()=>({top:0}),dispatchEvent(e){if(e.type==='wheel')top=Math.max(0,Math.min(100,top+e.deltaY));}};
 f.box.WheelEvent=class{constructor(type,options){this.type=type;Object.assign(this,options);}};
 f.dropdown.querySelector=()=>holder;f.option.getBoundingClientRect=()=>({top:0});f.option.getAttribute=k=>k==='title'?(top===0?'Replacement':'Other'):null;
 assert.equal((await f.run('replace')).status,'dimension-reference-verified');assert.equal(f.counts().clicks,1);
});
test('additional dimension categories require a real dimension ancestor and preserve exact IDs',async()=>{
 for(const dimension of [true,false]){
  const f=fixture();f.args.categoryId='AutoFurniture';f.args.categoryName='家具尺寸';f.row.getAttribute=k=>k==='data-row-key'?'AutoFurniture':null;f.cell.innerText='家具尺寸';f.row.className='ant-table-row-level-1';f.row.closest=()=>f.panel;
  const parent={...f.row,className:'ant-table-row-level-0',getAttribute:k=>k==='data-row-key'?(dimension?'DimensionFolder':'LeaderFolder'):null,querySelector:()=>({innerText:dimension?'尺寸标注':'引线标注'})};
  f.panel.querySelectorAll=s=>s==='tr[data-row-key]'?[parent,f.row]:[];
  const r=await f.run('replace');assert.equal(r.status,dimension?'dimension-reference-verified':'blocked');assert.equal(f.counts().clicks,dimension?1:0);
 }
});
test('navigation uses observed ID/name ancestry and rejects a different branch',async()=>{
 const f=fixture();let navigation=0;f.args.treePath=[{id:'root',name:'Views'},{id:'view-fixture',name:'Plan'}];
 const rootLabel={...f.selected,innerText:'Views',getAttribute:k=>k==='title'?'root':null},leafLabel={...f.selected,closest:()=>({click(){navigation++;}})};
 const treeNode=(label,depth)=>({...f.row,querySelector:s=>s==='.ant-tree-switcher_open'?{}:null,querySelectorAll:s=>s==='.ant-tree-title [title]'?[label]:s==='.ant-tree-indent-unit'?Array(depth).fill(f.row):[]});
 const root=treeNode(rootLabel,0),leaf=treeNode(leafLabel,1),tab={...f.row,id:'tabs-tab-2',click(){navigation++;}},query=f.box.document.querySelectorAll;
 f.box.document.querySelectorAll=s=>s==='.ant-tree-treenode'?[root,leaf]:s==='[role="tab"]'?[tab]:query(s);
 assert.equal((await f.run('open-target')).status,'dimension-reference-target-opened');assert.equal(navigation,2);
 f.args.treePath[0].name='Other';assert.equal((await f.run('open-target')).status,'blocked');assert.equal(navigation,2);assert.equal(f.counts().clicks,0);
});
test('replace/save/fresh-document verify preserves exact target and never repeats a write',async()=>{
 const f=fixture();assert.equal((await f.run('inspect')).target.referenceName,'Original');
 const edited=await f.run('replace');assert.equal(edited.status,'dimension-reference-verified');assert.equal(edited.saved,false);
 assert.equal((await f.run('replace')).status,'reference-request-already-used');assert.equal(f.counts().clicks,1);
 assert.equal((await f.run('save')).status,'dimension-reference-reload-scheduled');assert.equal(f.counts().saves,2);
 assert.equal((await f.run('save')).status,'awaiting-fresh-page');assert.equal(f.counts().saves,2);
 f.box.performance.timeOrigin=2;const saved=await f.run('verify');assert.equal(saved.saved,true);assert.equal(saved.persistedReadback,true);assert.equal(saved.published,false);
});
test('source, origin, view, row and original mismatches fail before replacement',async()=>{
 for(const mutate of [f=>f.box.location.origin='https://beta.kujiale.com',f=>f.args.expectedCustomerName='Other',f=>f.args.viewId='other-view',f=>f.args.categoryId='other-row',f=>f.args.expectedReferenceName='Changed']){
  const f=fixture();mutate(f);assert.equal((await f.run('replace')).status,'blocked');assert.equal(f.counts().clicks,0);
 }
});
test('duplicate option names and concurrent changes do not select or save',async()=>{
 const f=fixture();f.dropdown.querySelectorAll=()=>[f.option,f.option];assert.match((await f.run('replace')).error,/Duplicate/);assert.equal(f.counts().clicks,0);
 const g=fixture();await g.run('replace');g.setReference('Concurrent edit');assert.equal((await g.run('save')).status,'blocked');assert.equal(g.counts().saves,0);
});
test('virtual picker scans stable content positions and catches same names on different pages',async()=>{
 for(const duplicate of [false,true]){
  const f=fixture(),holder={scrollTop:0,scrollHeight:200,clientHeight:100,dispatchEvent(){},getBoundingClientRect:()=>({top:0})};
  f.dropdown.querySelector=()=>holder;f.option.getBoundingClientRect=()=>({top:0});
  f.option.getAttribute=k=>k==='title'?(holder.scrollTop===0||duplicate?'Replacement':'Other'):null;
  const result=await f.run('replace');assert.equal(f.counts().clicks,duplicate?0:1);assert.equal(result.status,duplicate?'blocked':'dimension-reference-verified');
 }
});
test('a receipt cannot be reused for another view or replacement',async()=>{
 const f=fixture();await f.run('replace');f.args.viewName='Other';assert.equal((await f.run('save')).status,'blocked');assert.equal(f.counts().saves,0);
});
test('MCP rejects invalid fields and routes fixed reference actions through the existing gateway',async()=>{
 const calls=[],dispatch=createProtocol({page:async(pageId,op,args)=>{calls.push({pageId,op,args});return {status:'dimension-reference-observed'};}});
 const args={...fixture().args,pageId:'fixture',action:'inspect'};
 const call=argumentsValue=>dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_dimension_reference',arguments:argumentsValue}});
 assert.ok(!(await call(args)).error);assert.equal(calls[0].op,'dimension-reference');assert.equal(calls[0].args.styleDomain,'dimension-reference');
 for(const bad of [{...args,viewId:''},{...args,requestId:'x'},{...args,scope:'annotation'},{...args,action:'publish'},{...args,script:'alert(1)'}])assert.equal((await call(bad)).error.code,-32602);
 assert.equal(calls.length,1);
});
test('an old extension cannot fall through into the customer-load dialog',async()=>{
 const dispatch=createProtocol({page:async()=>{throw Error('Unsupported readonly operation');}});
 const r=await dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_dimension_reference',arguments:{...fixture().args,pageId:'fixture',action:'inspect'}}});
 const value=JSON.parse(r.result.content[0].text);assert.equal(value.status,'extension-reload-required');assert.equal(value.executed,false);assert.equal(r.result.isError,true);
});
test('dimension color indices are creation-only, bounded, and category-specific',async()=>{
 let calls=0;const dispatch=createProtocol({page:async(id,operation,args)=>{if(operation==='dimension-reference'&&args.action==='capabilities')return {dimensionColorsVersion:1};calls++;return {status:'annotation-fields-verified'};}});
 const args={pageId:'fixture',expectedCustomerName:'Customer',expectedConfigName:'Config',requestId:'color_fixture_01',name:'Example',annotationKind:'dimension',dimensionColors:{dimensionLineLight:'1',extensionLineLight:'1'}};
 const call=a=>dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_create_annotation_style',arguments:a}});
 assert.ok(!(await call(args)).error);
 for(const bad of [{...args,annotationKind:'text'},{...args,dimensionColors:{dimensionLineLight:'256'}},{...args,dimensionColors:{fontSize:'4'}},{...args,dimensionColors:[]}])assert.equal((await call(bad)).error.code,-32602);
 assert.equal(calls,1);
});
test('old color adapter stops before creating an uncolored style',async()=>{
 const calls=[],dispatch=createProtocol({page:async(id,op)=>{calls.push(op);throw Error('Unsupported readonly operation');}});
 const r=await dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_create_annotation_style',arguments:{pageId:'fixture',expectedCustomerName:'Customer',expectedConfigName:'Config',requestId:'color_fixture_02',name:'Example',annotationKind:'dimension',dimensionColors:{dimensionLineLight:'1'}}}});
 assert.equal(JSON.parse(r.result.content[0].text).status,'extension-reload-required');assert.deepEqual(calls,['dimension-reference']);
});
