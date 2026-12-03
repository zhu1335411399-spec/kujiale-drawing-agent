import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createProtocol} from './protocol.mjs';

const script=readFileSync(new URL('../browser-extension/frontend-identity-page.js',import.meta.url),'utf8');
function fixture({proof=true,open=false}={}){
 const clicks=[],body={children:[],textContent:'',getAttribute:()=>null,dispatchEvent(){}};let menuOpen=open;
 const node=(label,x=100)=>({tagName:'DIV',id:'',children:[],parentElement:body,innerText:label,isConnected:true,
  getAttribute:()=>null,getClientRects:()=>[{}],getBoundingClientRect:()=>({x,y:20,width:50,height:20}),
  contains(n){return this===n||this.children.some(c=>c.contains(n));},classList:{contains:()=>false},
  querySelector:()=>null,querySelectorAll:()=>[],closest:()=>null,
  dispatchEvent(){},click(){clicks.push(label);if(label==='settings-arrow')menuOpen=true;}});
 const hidden=node('设置'),settings=node('设置'),drop=node('settings-arrow',160),entry=node('施工图纸',220);
 const update=node('更新配置 有更新',300),template=node('切换施工图模板',400);
 const edit=node('编辑视图',500),layout=node('布局图纸',600);edit.id='drawings-edit-views';layout.id='drawings-generate-sheets';layout.classList.contains=c=>c==='selected';
 settings.closest=s=>s==='.tuipro-secondary-toolbar-icon-wrapper'?{querySelector:()=>drop}:null;
 const nodes=()=>[hidden,settings,drop,edit,layout,...(menuOpen?[update,template]:[])];
 const document={body,title:'Fixture design',documentElement:{},querySelectorAll(s){
  if(s.startsWith('[id='))return[edit,layout];
  if(s.startsWith('span,div,a,button'))return nodes();
  return[];
 },elementFromPoint(x){return nodes().find(n=>n!==hidden&&n.getBoundingClientRect().x+25===x)||body;}};
 const location={origin:'https://www.kujiale.com',hostname:'www.kujiale.com',protocol:'https:',port:'',pathname:'/tool/h5/bim',href:'https://www.kujiale.com/tool/h5/bim'};
 const box={URL,document,location,performance:{timeOrigin:10},navigator:{userAgent:'Chrome/120 Edg/120'},innerWidth:1200,innerHeight:800,window:{},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>f(),MouseEvent:class{constructor(type){this.type=type;}}};
 if(proof)box.__drawingAccountDisplayProof={url:location.href,documentEpoch:10,checkedAt:Date.now()-60000,companyDisplayName:'Fixture company'};
 vm.runInNewContext(script,box);
 return{box,clicks,run:args=>box.__drawingReadFrontendIdentity({expectedBrowser:'Edge',expectedCompanyName:'Fixture company',expectedTitle:'Fixture design',action:'hover',drawingTask:'inspect',navigationTask:'open-settings',...args})};
}

test('settings targets the exposed dropdown arrow, and an already open menu is not toggled',async()=>{
 const f=fixture();const r=await f.run();assert.equal(r.navigationOutcome,'observed');assert.deepEqual(f.clicks,['settings-arrow']);assert.equal(r.accountEvidence.stale,true);assert.equal(r.accountEvidence.scope,'navigation-only');assert.equal(r.workspace.stage,'drawing-layout');assert.equal(r.workspace.templateVerified,false);
 const again=await f.run();assert.equal(again.navigationExecuted,false);assert.equal(again.navigationOutcome,'observed');assert.deepEqual(f.clicks,['settings-arrow']);
});
test('unmatched account, changed document, and unsupported actions never click',async()=>{
 for(const prepare of [f=>{delete f.box.__drawingAccountDisplayProof;},f=>{f.box.performance.timeOrigin=11;},f=>{f.box.__drawingAccountDisplayProof.companyDisplayName='Other company';}]){
  const f=fixture();prepare(f);assert.equal((await f.run()).status,'identity-read-failed');assert.deepEqual(f.clicks,[]);
 }
 for(const navigationTask of ['update-configuration','open-template-selector','save','publish']){const f=fixture();assert.equal((await f.run({navigationTask})).status,'identity-read-failed');assert.deepEqual(f.clicks,[]);}
});
test('MCP rejects unsupported navigation and reports an unconfirmed outcome as an error',async()=>{
 let calls=0;const dispatch=createProtocol({page:async()=>{calls++;return{status:'frontend-navigation-observed',navigationOutcome:'unconfirmed'};}});
 const args={pageId:'fixture-page',expectedBrowser:'Edge',expectedCompanyName:'Fixture company',expectedTitle:'Fixture design',action:'open-settings'};
 const r=await dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_frontend_navigation',arguments:args}});assert.equal(r.result.isError,true);
 const bad=await dispatch({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'drawing_frontend_navigation',arguments:{...args,action:'open-template-selector'}}});assert.equal(bad.error.code,-32602);assert.equal(calls,1);
});

test('single-sheet ratio dispatch binds a fixed UI operation and validates write inputs',async()=>{
 const calls=[];
 const dispatch=createProtocol({page:async(...args)=>{calls.push(args);return{status:'ratio-unconfirmed',confirmationAttempted:true};}});
 const params={pageId:'fixture-page',expectedBrowser:'Edge',expectedTitle:'Fixture design',sheetPath:['Folder','Sheet'],action:'apply',documentEpoch:12.5,requestId:'ratio-test-01',expectedRatio:'1:50',targetRatio:'1:75'};
 const invoke=async args=>dispatch({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'drawing_frontend_sheet_ratio',arguments:args}});
 for(const invalid of [{sheetPath:['Folder']},{targetRatio:'1:50'},{documentEpoch:'12.5'},{action:'inspect'},{requestId:'bad'}]){
   assert.equal((await invoke({...params,...invalid})).error.code,-32602);
 }
 assert.equal(calls.length,0);
 const result=await invoke(params);
 assert.equal(result.result.isError,true);
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],'fixture-page');
 assert.equal(calls[0][1],'frontend-identity');
 assert.equal(calls[0][2].ratioTask,'apply');
 assert.deepEqual(calls[0][2].sheetPath,['Folder','Sheet']);
 assert.equal(calls[0][2].cacheResult,false);
});

function ratioFixture({mutateSibling=false,initial=['50','50'],workspace='layout',layoutSwitchWorks=true}={}){
 let modal=null, confirms=0, layoutClicks=0, data=[...initial], stage=workspace;
 const node=(innerText,click=()=>{})=>({innerText,click,getAttribute:()=>null});
 const tabBar={};
 const layout={...node('布局图纸',()=>{layoutClicks++;if(layoutSwitchWorks)stage='layout';}),parentElement:tabBar,classList:{contains:()=>stage==='layout'}};
 const editor={...node('编辑视图'),parentElement:tabBar,classList:{contains:()=>stage==='editor'}};
 class Input {
   constructor(value){this.value=value;this.committed=value;}
   get value(){return this.raw;}
   set value(value){this.raw=value;}
   getAttribute(name){return name==='value'?this.committed:null;}
   focus(){}
   dispatchEvent(){this.committed=this.value;if(mutateSibling)modal.inputs[1].value='90';}
   blur(){}
 }
 function open(){
   const inputs=data.map(value=>new Input(value));
   const cancel=node('取消',()=>{modal=null;});
   const confirm=node('确认',()=>{confirms++;data=inputs.map(input=>input.value);modal=null;});
   modal={inputs,querySelectorAll:()=>[cancel,confirm]};
 }
 const icon={querySelector:()=>({getAttribute:()=> '#icon-piliangtiaozhengbili'}),getAttribute:()=>null,closest(){return this;},click:open};
 const document={title:'Fixture design',querySelectorAll(selector){
   if(selector==='svg')return stage==='layout'?[icon]:[];
   if(selector==='[id="drawings-generate-sheets"]')return stage==='design'?[]:[layout];
   if(selector==='[id="drawings-edit-views"]')return stage==='design'?[]:[editor];
   return modal?[modal]:[];
 }};
 let now=0;
 const box={URL,TextEncoder,crypto:webcrypto,document,window:{},location:{href:'https://yun.kujiale.com/tool/h5/bim?designid=fixture',origin:'https://yun.kujiale.com'},performance:{timeOrigin:10},setTimeout:f=>{now+=100;f();},Date:{now:()=>now},HTMLInputElement:Input,Event:class{},MouseEvent:class{constructor(type){this.type=type;}}};
 vm.runInNewContext(script,box);
 box.__drawingRatioInput=async (node,kind,value)=>{
   if(kind==='fill'){node.value=value;node.dispatchEvent();}
   else node.click();
 };
 function ratioRows(){
   return [{data:{name:'Folder',depth:0,paper:'A3',ratio:null},expander:node('')},...modal.inputs.map((input,i)=>({input,leaf:true,data:{name:i?'Sibling':'Sheet',depth:1,paper:'A3',ratio:input.value?`1:${input.value}`:null,ratioText:input.value?'1:':'1: 请设置'}}))];
 }
 const args={expectedTitle:'Fixture design',sheetPath:['Folder','Sheet'],ratioTask:'apply',documentEpoch:10,requestId:'ratio-test-01',expectedRatio:'1:50',targetRatio:'1:75'};
 const run=options=>box.__drawingFrontendRatio({options:{...args,...options},browser:'Edge',visible:()=>true,exposed:()=>true,text:n=>n===modal?'批量设置比例':n.innerText,ratioRows});
 return {run,box,get confirms(){return confirms;},get layoutClicks(){return layoutClicks;},get data(){return data;}};
}

test('ratio opens Layout Drawings from the editor before opening and confirming the ratio dialog',async()=>{
 const f=ratioFixture({workspace:'editor'});
 const result=await f.run();
 assert.equal(result.status,'ratio-verified');
 assert.equal(result.layoutOpenedByTool,true);
 assert.equal(f.layoutClicks,1);
 assert.equal(f.confirms,1);
 assert.equal((await f.run({ratioTask:'inspect'})).currentRatio,'1:75');
 assert.equal(f.layoutClicks,1);
});

test('ratio never confirms on missing or unsuccessful layout navigation',async()=>{
 for(const options of [{workspace:'design'},{workspace:'editor',layoutSwitchWorks:false}]){
   const f=ratioFixture(options);
   const result=await f.run();
   assert.equal(result.status,'ratio-blocked');
   assert.equal(result.confirmationAttempted,false);
   assert.equal(f.confirms,0);
 }
});

test('sheet ratio confirms once, verifies a fresh dialog and restores with a new request',async()=>{
 const f=ratioFixture();
 assert.equal((await f.run({ratioTask:'inspect'})).currentRatio,'1:50');
 assert.equal((await f.run()).status,'ratio-verified');
 assert.equal((await f.run()).status,'ratio-verified');
 assert.equal(f.confirms,1);
 assert.deepEqual(f.data,['75','50']);
 assert.equal((await f.run({requestId:'ratio-restore-01',expectedRatio:'1:75',targetRatio:'1:50'})).verified,true);
 assert.equal(f.confirms,2);
 assert.deepEqual(f.data,['50','50']);
});

test('sheet ratio stops before confirmation on stale context, wrong original or sibling change',async()=>{
 const f=ratioFixture({mutateSibling:true});
 for(const value of [{documentEpoch:9},{expectedRatio:'1:40'},{}]){
   const result=await f.run(value);
   assert.equal(result.status,'ratio-blocked');
   assert.equal(result.confirmationAttempted,false);
 }
 assert.equal(f.confirms,0);
 assert.deepEqual(f.data,['50','50']);
});

test('folder ratio uses one confirmation and restores a mixed numeric baseline per sheet',async()=>{
 const f=ratioFixture({initial:['50','35']});
 const folder={scope:'folder',sheetPath:['Folder']};
 const original=await f.run({...folder,ratioTask:'inspect'});
 const applied=await f.run({...folder,expectedSheets:original.currentSheets,targetRatio:'1:75'});
 assert.equal(applied.status,'ratio-verified');
 assert.equal(applied.changedSheets,2);
 assert.deepEqual(f.data,['75','75']);
 const restored=await f.run({...folder,requestId:'ratio-folder-restore',expectedSheets:applied.currentSheets,targetRatio:undefined,targetSheets:original.currentSheets});
 assert.equal(restored.status,'ratio-verified');
 assert.deepEqual(f.data,['50','35']);
 assert.equal(f.confirms,2);
});

test('folder ratio blocks a blank baseline and reopening requires a fresh document for the same saved design',async()=>{
 const f=ratioFixture({initial:['50','']});
 const folder={scope:'folder',sheetPath:['Folder']};
 const original=await f.run({...folder,ratioTask:'inspect'});
 const blocked=await f.run({...folder,expectedSheets:original.currentSheets,targetRatio:'1:75'});
 assert.match(blocked.error,/cannot be safely restored/);
 assert.equal(f.confirms,0);
 const verify={ratioTask:'verify-reopened',designRef:original.designRef};
 assert.equal((await f.run(verify)).persistenceVerified,false);
 f.box.performance.timeOrigin=11;
 assert.equal((await f.run(verify)).persistenceVerified,true);
 f.box.location.href='https://yun.kujiale.com/tool/h5/bim?designid=other';
 assert.equal((await f.run(verify)).persistenceVerified,false);
});

test('explicit folder option preserves a displayed unset ratio through batch apply and restore',async()=>{
 const f=ratioFixture({initial:['45','']});
 const folder={scope:'folder',sheetPath:['Folder']};
 const original=await f.run({...folder,ratioTask:'inspect'});
 const applied=await f.run({...folder,keepUnset:true,expectedSheets:original.currentSheets,targetRatio:'1:50'});
 assert.equal(applied.status,'ratio-verified');
 assert.equal(applied.keptUnset.length,1);
 assert.deepEqual(f.data,['50','']);
 const restored=await f.run({...folder,keepUnset:true,requestId:'ratio-folder-restore',expectedSheets:applied.currentSheets,targetRatio:undefined,targetSheets:original.currentSheets.filter(row=>row.ratio!==null)});
 assert.equal(restored.status,'ratio-verified');
 assert.deepEqual(f.data,['45','']);
});
