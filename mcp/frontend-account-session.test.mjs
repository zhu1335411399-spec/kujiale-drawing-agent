import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrontendAccountReader,readVisibleWorkbenchAccount} from '../browser-extension/frontend-account-reader.js';
import vm from 'node:vm';

const design = {id:7,url:'https://yun.kujiale.com/tool/h5/bim'};
const home = {id:8,url:'https://www.kujiale.com/home-render'};
function setup({homeTabs=[home], designSession=false, openMenu=false}={}) {
 const calls=[], cache={};
 const api={
  tabs:{get:async id=>id===7?design:(homeTabs.find(tab=>tab.id===id)||home),query:async()=>homeTabs},
  scripting:{executeScript:async ({target,world,func})=>{
   const tab=target.tabId===7?design:(homeTabs.find(tab=>tab.id===target.tabId)||home);
   calls.push([target.tabId,world]);
   if(func?.name==='readVisibleWorkbenchAccount'&&openMenu&&tab.id===8)return [{result:{href:tab.url,account:{name:'Fixture company',accountId:'FIXTURE01'}}}];
   if(world==='MAIN') return [{result:tab===home||designSession?{href:tab.url,name:'Fixture company',accountId:'fixture-id'}:{href:tab.url}}];
   return [{result:{documentEpoch:10,url:tab.url,ready:'complete',hasContent:true,workspace:{stage:'design'}}}];
  }},
  storage:{session:{get:async()=>cache,set:async v=>Object.assign(cache,v)}}
 };
 const reader=createFrontendAccountReader({api,identity:async()=>({frames:[]})});
 return {reader,calls,cache};
}

test('design session wins without reading or hovering another tab',async()=>{
 const {reader,calls}=setup({designSession:true});
 const value=await reader.read(7);
 assert.equal(value.identityScope,'design');
 assert.equal(value.sessionAccountId,'fixture-id');
 assert.equal(value.visibleAccountId,null);
 assert.deepEqual(calls.filter(([,world])=>world==='MAIN'),[[7,'MAIN']]);
 reader.dispose();
});

test('homepage evidence is scoped to its source and never cached as design identity',async()=>{
 const {reader,cache}=setup();
 const value=await reader.read(7);
 assert.equal(value.identityScope,'home');
 assert.equal(value.accountSourceTabId,8);
 assert.equal(value.workspace.stage,'design');
 assert.equal(cache['frontendAccountV2:7'],undefined);
 assert.equal((await reader.read(8)).workspace.stage,'home');
 reader.dispose();
});

test('multiple home tabs do not select an arbitrary account',async()=>{
 const {reader,calls}=setup({homeTabs:[home,{...home,id:9}]});
 assert.equal((await reader.read(7)).status,'identity-unconfirmed');
 assert.deepEqual(calls.filter(([,world])=>world==='MAIN'),[[7,'MAIN']]);
 reader.dispose();
});

test('an open workbench avatar menu supplies homepage evidence',async()=>{
 const workbench={...home,url:'https://www.kujiale.com/pub/saas/workbench/apps/manage'};
 const {reader}=setup({homeTabs:[workbench],openMenu:true});
 const value=await reader.read(7);
 assert.equal(value.source,'workbench-avatar-menu');
 assert.equal(value.visibleAccountId,'FIXTURE01');
 assert.equal(value.identityScope,'home');
 reader.dispose();
});

test('email comes from the visible avatar account block, not other page text',()=>{
 const body={innerText:'Unrelated contact\nsupport@example.test'};
 const block={innerText:'Fixture company\nID: FIXTURE01 复制ID',parentElement:body};
 const copy={childElementCount:0,textContent:'复制ID',parentElement:block,getClientRects:()=>[{}]};
 const other={...copy,textContent:'support@example.test',parentElement:body};
 const read=()=>JSON.parse(JSON.stringify(vm.runInNewContext('('+readVisibleWorkbenchAccount.toString()+')()',{
  document:{body,querySelectorAll:()=>[copy,other]},
  location:{href:home.url},getComputedStyle:()=>({visibility:'visible'})
 }))).account;
 assert.equal(read().email,null);
 block.innerText+='\n邮箱： owner@example.test';
 assert.deepEqual(read(),{name:'Fixture company',accountId:'FIXTURE01',email:'owner@example.test'});
});

test('company homepage reads a visible account card without opening the avatar menu', () => {
 const body = {};
 const card = {innerText:'Fixture company\nowner@example.test\n钻石VIP\n我的核豆 450\n查看',parentElement:body};
 const contact = {innerText:'Support\nsupport@example.test',parentElement:body};
 const leaf = (textContent, parentElement) => ({childElementCount:0,textContent,parentElement,getClientRects:()=>[{}]});
 const nodes = [leaf('owner@example.test',card),leaf('support@example.test',contact)];
 const location = {href:'https://www.kujiale.com/pub/saas/workbench/index',pathname:'/pub/saas/workbench/index'};
 const read = () => JSON.parse(JSON.stringify(vm.runInNewContext('('+readVisibleWorkbenchAccount.toString()+')()',{
  document:{body,querySelectorAll:()=>nodes},location,getComputedStyle:()=>({visibility:'visible'}),
 }))).account;
 assert.deepEqual(read(), {name:'Fixture company',accountId:null,email:'owner@example.test',source:'workbench-account-card'});
 nodes.push(leaf('other@example.test',{innerText:'Other company\nother@example.test\n我的核豆 12',parentElement:body}));
 assert.equal(read(), null);
 nodes.pop();
 location.pathname='/pub/saas/workbench/apps/manage';
 assert.equal(read(), null);
});

test('an explicit read wakes only the selected sleeping company homepage', async () => {
 const url='https://www.kujiale.com/pub/saas/workbench/index';
 let tab={id:8,url,discarded:true,active:false,status:'unloaded'};
 const activated=[],reloaded=[];
 const api={tabs:{get:async()=>tab,update:async(id,args)=>{activated.push([id,args]);tab={...tab,active:true};return tab;},
  reload:async id=>{reloaded.push(id);tab={...tab,discarded:false,status:'complete'};}},
  scripting:{executeScript:async ({func})=>[{result:func.name==='readFrontendPageState'?{documentEpoch:20,ready:'complete',hasContent:true}:{href:url,account:{name:'Fixture company'}}}]},
  storage:{session:{get:async()=>({}),set:async()=>{}}}};
 const reader=createFrontendAccountReader({api});
 assert.equal((await reader.read(8)).reason,'page-unavailable');
 assert.deepEqual(activated,[]);
 assert.equal((await reader.read(8,{force:true,wake:true})).workbenchAwakened,true);
 assert.deepEqual(activated,[[8,{active:true}]]);
 assert.deepEqual(reloaded,[8]);
 tab={...tab,url:'https://www.kujiale.com/pub/saas/workbench/apps/manage',discarded:true};
 assert.equal((await reader.read(8,{force:true,wake:true})).reason,'page-unavailable');
 assert.equal(activated.length,1);
 reader.dispose();
});
