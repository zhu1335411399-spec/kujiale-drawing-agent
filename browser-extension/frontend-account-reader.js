import {pageRole} from './pages.js';
import {readFrontendIdentity} from './frontend-identity.js';
import {readFrontendPageState} from './frontend-page-state.js';

export function homeScope(value) {
 try {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.port || !['www.kujiale.com','beta.kujiale.com'].includes(url.hostname)) return null;
  const route = url.pathname;
  const workbench = /^\/pub\/saas\/workbench(?:\/|$)/.test(route) && !route.includes('/construction/');
  return workbench || route === '/' || /^\/home-render\/?$/.test(route) ? url.hostname : null;
 } catch { return null; }
}

// Read only account fields already exposed to the signed-in page.
export function readPageAccountSession() {
 const account = window.g_sessionAccount;
 const clean = value => typeof value === 'string' && value.trim().length <= 200 ? value.trim() : '';
 const accountId = clean(account?.obsAccountId);
 const name = clean(account?.obsAccountName);
 return { href: location.href, accountId, name };
}

// Read an open avatar menu without triggering a clipboard or account action.
export function readVisibleWorkbenchAccount() {
 const visible = node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible';
 const emailPattern = /^(?:邮箱\s*[:：]?\s*)?([A-Z0-9.!#$%&'+/=?^_{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+)$/i;
 const idPattern = /^ID\s*[:：]\s*([A-Za-z0-9]{6,40})\s*(?:复制\s*ID)?$/i;
 const labels = [...document.querySelectorAll('button,a,span,div')].filter(node =>
  node.childElementCount === 0 && visible(node) && /^复制\s*ID$/.test(node.textContent.trim())
 );
 const unique = new Map();
 for (const label of labels) {
  let captured = null;
  for (let group = label.parentElement, depth = 0; group && depth < 6; group = group.parentElement, depth++) {
   if (group === document.body) break;
   const lines = group.innerText.trim().split(/\n+/).map(line => line.trim()).filter(Boolean);
   if (lines.length > 8) break;
   const ids = [...new Set(lines.map(line=>idPattern.exec(line)?.[1]).filter(Boolean))];
   const emails = [...new Set(lines.map(line=>emailPattern.exec(line)?.[1]).filter(Boolean))];
   if (ids.length > 1 || emails.length > 1) break;
   const index = lines.findIndex(line => idPattern.test(line));
   if (index < 1) continue;
   const name = lines[index - 1];
   if (name.length > 120 || /^(商家|企业|个人|邮箱|复制\s*ID)$/.test(name)) continue;
   const accountId = ids[0] || null;
   const email = emails[0] || null;
   if (captured && (captured.name !== name || captured.accountId !== accountId)) break;
   captured = {name,accountId,email};
   if (email) break;
  }
  if (captured) unique.set(JSON.stringify(captured),captured);
 }
 if (unique.size || location.pathname !== '/pub/saas/workbench/index') {
  return {href:location.href,account:unique.size===1?[...unique.values()][0]:null};
 }

 // The company homepage also displays the signed-in account in its benefits card.
 // Use the card surrounding an exact email leaf, never email text from the whole page.
 const cards = new Map();
 const emailLeaves = [...document.querySelectorAll('span,div,p,a')].filter(node =>
  node.childElementCount === 0 && visible(node) && emailPattern.test(node.textContent.trim())
 );
 for (const leaf of emailLeaves) {
  const email = emailPattern.exec(leaf.textContent.trim())[1];
  for (let group = leaf.parentElement, depth = 0; group && group !== document.body && depth < 8; group = group.parentElement, depth++) {
   const lines = group.innerText.trim().split(/\n+/).map(line => line.trim()).filter(Boolean);
   if (lines.length > 12) break;
   if (!lines.some(line => /^我的核豆(?:\s|\d|[:：]|$)/.test(line))) continue;
   const index = lines.findIndex(line => emailPattern.exec(line)?.[1] === email);
   if (index < 1 || lines.filter(line => emailPattern.test(line)).length !== 1) break;
   const name = lines[index - 1];
   if (name.length <= 120 && !/^(商家|企业|个人|邮箱|账号)$/.test(name)) {
    const account = {name,accountId:null,email,source:'workbench-account-card'};
    cards.set(JSON.stringify(account),account);
   }
   break;
  }
 }
 return {href:location.href,account:cards.size===1?[...cards.values()][0]:null};
}

let shared;
export function frontendAccountReader(){return shared||(shared=createFrontendAccountReader());}

// One worker owns account detection for popup and sidepanel. Never schedules automatic retries.
export function createFrontendAccountReader({api=chrome,browser=()=>navigator.userAgent.includes('Edg/')?'Edge':'Chrome',identity=readFrontendIdentity,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,budgetMs=6500,cacheFreshMs=30000}={}){
 const pending=new Map(),memory=new Map(),versions=new Map(),disposers=[];
 const key=id=>'frontendAccountV2:'+id;
 const unavailable=(reason,message,state={})=>({status:'identity-unconfirmed',reason,message,companyDisplayName:null,visibleAccountId:null,identityVerified:false,saved:false,published:false,readAt:new Date(now()).toISOString(),...state});
 const bounded=async(work,ms)=>{let timer;try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimer(()=>reject(Error('Account read timed out')),ms);})]);}finally{clearTimer(timer);}};
 async function probe(tabId){
  const tab=await api.tabs.get(tabId);const scope=pageRole(tab.url)==='design'?'design':homeScope(tab.url)?'home':null;if(!scope||tab.discarded)throw Error('目标不是可访问的设计页，或页面已休眠');
  const [r]=await api.scripting.executeScript({target:{tabId},func:readFrontendPageState});
  if(!r?.result||!Number.isFinite(r.result.documentEpoch)||(await api.tabs.get(tabId)).url!==tab.url)throw Error('设计页正在跳转，请稍后手动更新');
  return{...r.result,scope,fullUrl:tab.url,...(scope==='home'?{workspace:{stage:'home',drawingOpen:false,templateVerified:false,configurationUpdated:false,effectVerified:false}}:{})};
 }
 async function readSession(tab, scope, valid) {
  try {
   const [probe] = await api.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:readPageAccountSession});
   const value = probe?.result;
   if (!valid() || !value?.accountId || !value.name || value.href !== tab.url) return null;
   const current = await api.tabs.get(tab.id);
   if (current.discarded || current.url !== tab.url || !valid()) return null;
   return {
    status:'identity-read', companyDisplayName:value.name, visibleAccountId:null, sessionAccountId:value.accountId,
    source:'page-session', identityScope:scope, accountSourceTabId:tab.id, accountSourceUrl:new URL(tab.url).origin+new URL(tab.url).pathname,
    identityVerified:false, saved:false, published:false, readAt:new Date(now()).toISOString()
   };
  } catch { return null; }
 }

 async function readHomeMenu(tab,valid){
  try {
   if (!valid()) return null;
   const [probe] = await api.scripting.executeScript({target:{tabId:tab.id},func:readVisibleWorkbenchAccount});
   const {account,href} = probe?.result || {};
   if (!account || href !== tab.url || (await api.tabs.get(tab.id)).url !== tab.url || !valid()) return null;
   const {origin,pathname} = new URL(tab.url);
   return {
    status:'identity-read',companyDisplayName:account.name,visibleAccountId:account.accountId || null,
    accountEmail:account.email || null,
    source:account.source || 'workbench-avatar-menu',identityScope:'home',accountSourceTabId:tab.id,accountSourceUrl:origin+pathname,
    identityVerified:false,saved:false,published:false,readAt:new Date(now()).toISOString()
   };
  } catch { return null; }
 }

 async function detect(tabId,state,valid){
  if (state.scope==='home') {
   const menu = await readHomeMenu({id:tabId,url:state.fullUrl},valid);
   if (menu) return {...menu,workspace:state.workspace};
   const session = await readSession({id:tabId,url:state.fullUrl},'home',valid);
   if (session) return {...session,workspace:state.workspace};
   return unavailable('home-session-unavailable','请展开公司主页右上角头像菜单后刷新账号。',{workspace:state.workspace});
  }
  const current = await readSession({id:tabId,url:state.fullUrl},state.scope,valid);
  if (current) return {...current,workspace:state.workspace};
  let workbenchCheck = 'not-checked';
  if (api.tabs.query && valid()) {
   const designHost = new URL(state.fullUrl).hostname;
   const host = designHost.includes('beta') ? 'beta.kujiale.com' : 'www.kujiale.com';
   const homes = (await api.tabs.query({url:'https://'+host+'/*'}).catch(()=>[])).filter(tab=>!tab.discarded&&homeScope(tab.url)===host);
   workbenchCheck = !homes.length ? 'no-workbench-tab' : homes.length > 8 ? 'too-many-workbench-tabs' : 'no-readable-avatar-menu';
   if (homes.length && homes.length <= 8) {
    const menus = (await Promise.all(homes.map(tab=>readHomeMenu(tab,valid)))).filter(Boolean);
    if (menus.length===1) return {...menus[0],workspace:state.workspace,message:'账号来自工作台，设计方案身份需另行核对。'};
    if (menus.length>1) workbenchCheck = 'multiple-readable-avatar-menus';
   }
   if (homes.length===1) {
    const home = await readSession(homes[0],'home',valid);
    if (home) return {...home,workspace:state.workspace,message:'账号来自同一浏览器的酷家乐主页，设计方案身份需另行核对。'};
   }
  }
  if (!valid()) throw Error('Detection expired before avatar inspection');
  const inspected=await identity({chromeApi:api,tabId,args:{action:'inspect',expectedBrowser:browser(),cacheResult:false}});
  if(!valid())throw Error('Detection expired before avatar hover');
  const candidates=(inspected.frames||[]).flatMap(f=>(f.avatarCandidates||[]).filter(a=>a.accountAvatar===true||a.avatarKey?.includes('tuipro-topbar-fixed-avatar')).map(a=>({frameId:f.frameId,avatarKey:a.avatarKey})));
  if(candidates.length!==1)return unavailable(candidates.length?'avatar-ambiguous':'avatar-not-visible',candidates.length?'检测到多个账号入口，请保持目标设计页显示后手动更新':'未识别到可见账号头像；无需进入施工图才能检测账号，请确认设计页已加载后手动更新',{workspace:state.workspace});
  const value=await identity({chromeApi:api,tabId,args:{action:'hover',expectedBrowser:browser(),...candidates[0],cacheResult:false}});
  if(value.status==='identity-read-failed')return unavailable('account-read-failed',value.error||'账号读取失败，请手动更新',{workspace:state.workspace});
  return{...value,workspace:state.workspace,...(!value.companyDisplayName?{reason:'account-label-unavailable',workbenchCheck,message:'设计页未返回账号名称。可在同一浏览器的酷家乐公司主页展开头像菜单，再刷新账号。'}:{})};
 }
 async function wakeWorkbench(tabId){
  const tab=await api.tabs.get(tabId);
  if(!tab.discarded||!homeScope(tab.url)||new URL(tab.url).pathname!=='/pub/saas/workbench/index')return false;
  const activated=await api.tabs.update(tabId,{active:true});
  if(activated?.discarded){
   const stillSleeping=await api.tabs.get(tabId);
   if(stillSleeping.url!==tab.url||!stillSleeping.active)throw Error('工作台已切换，停止唤醒');
   if(stillSleeping.discarded)await api.tabs.reload(tabId);
  }
  for(let attempt=0;attempt<55;attempt++){
   const current=await api.tabs.get(tabId);
   if(current.url!==tab.url||!current.active)throw Error('工作台已切换，停止唤醒');
   if(!current.discarded&&current.status==='complete')return true;
   await new Promise(resolve=>setTimer(resolve,200));
  }
  throw Error('工作台唤醒后尚未加载完成');
 }
 async function read(tabId,{force=false,wake=false}={}){
  if(!Number.isInteger(tabId)||typeof force!=='boolean')throw Error('Invalid account read request');
  let awakened=false;
  if(wake){try{awakened=await wakeWorkbench(tabId);}catch(e){return unavailable('workbench-wake-unconfirmed',e.message);}}
  let state;try{state=await bounded(probe(tabId),Math.min(budgetMs,3000));}catch(e){return unavailable('page-unavailable',e.message);}
  if(state.ready==='loading'||!state.hasContent)return unavailable('page-loading','设计页尚未加载完成，稍后点击更新账号信息',{workspace:state.workspace});
  const token=tabId+':'+state.documentEpoch,existing=pending.get(token);if(existing)return existing.reply;
  let cached=memory.get(tabId);if(!cached){cached=(await api.storage.session.get(key(tabId)))[key(tabId)];}
  if(pending.has(token))return pending.get(token).reply;
  if(cached&&cached.documentEpoch===state.documentEpoch&&cached.url===state.url&&!force){memory.set(tabId,cached);return{...cached.value,workspace:state.workspace,cached:true,stale:now()-cached.checkedAt>=cacheFreshMs};}
  const version=versions.get(tabId)||0,ticket={expired:false},valid=()=>!ticket.expired&&(versions.get(tabId)||0)===version;
  const work=(async()=>{
   try{
    const value=await detect(tabId,state,valid);if(!valid())return unavailable('page-changed','检测已结束或页面已变化，本次结果不再使用',{workspace:state.workspace});const after=await probe(tabId);
    if(!valid()||after.documentEpoch!==state.documentEpoch||after.fullUrl!==state.fullUrl)return unavailable('page-changed','页面已变化，本次结果已丢弃，请手动更新',{workspace:after.workspace});
    const entry={documentEpoch:state.documentEpoch,url:state.url,checkedAt:now(),value:{...value,documentEpoch:state.documentEpoch,cached:false,stale:false}};
    if(value.identityScope==='home'&&state.scope==='design')return entry.value;
    memory.set(tabId,entry);await api.storage.session.set({[key(tabId)]:entry}).catch(()=>{});return entry.value;
   }catch(e){const value=unavailable('account-read-failed',e.message,{workspace:state.workspace,documentEpoch:state.documentEpoch});if(valid()){const entry={documentEpoch:state.documentEpoch,url:state.url,checkedAt:now(),value};memory.set(tabId,entry);await api.storage.session.set({[key(tabId)]:entry}).catch(()=>{});}return value;}
  })();
  ticket.reply=bounded(work,budgetMs).catch(async()=>{ticket.expired=true;const value=unavailable('timeout','账号检测超时，已停止等待；不会循环重试，可稍后手动更新',{workspace:state.workspace,documentEpoch:state.documentEpoch});if((versions.get(tabId)||0)===version){const entry={documentEpoch:state.documentEpoch,url:state.url,checkedAt:now(),value};memory.set(tabId,entry);await api.storage.session.set({[key(tabId)]:entry});}return value;});
  pending.set(token,ticket);
  void work.finally(()=>{if(pending.get(token)===ticket)pending.delete(token);});
  return awakened?{...await ticket.reply,workbenchAwakened:true}:ticket.reply;
 }
 function invalidate(tabId){versions.set(tabId,(versions.get(tabId)||0)+1);memory.delete(tabId);void api.storage.session.remove([key(tabId),'frontendIdentity:'+tabId]).catch(()=>{});}
 function listen(event,fn){event?.addListener(fn);disposers.push(()=>event?.removeListener?.(fn));}
 listen(api.tabs.onRemoved,id=>invalidate(id));listen(api.tabs.onReplaced,(added,removed)=>{invalidate(removed);invalidate(added);});
 listen(api.tabs.onUpdated,(id,c)=>{if('url'in c||c.status==='loading'||c.discarded)invalidate(id);});
 return{read,invalidate,dispose(){for(const remove of disposers)remove();for(const ticket of pending.values())ticket.expired=true;pending.clear();memory.clear();}};
}
