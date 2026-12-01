// Fixed same-origin configuration APIs, using the observed application's codec.
globalThis.__drawingResolveApiContext = async function(o = {}) {
  const text=n=>(n?.innerText||n?.textContent||'').trim().replace(/\s+/g,' ');
  const status=()=>text(document.querySelector('[class*="TopBarRightComponent-configDesc"]'));
  if(location.origin!=='https://www.kujiale.com'||!location.pathname.startsWith('/pub/saas/workbench/construction/drawing_config/config/'))throw Error('Production base configuration page required');
  const initialStatus=status(),href=location.href;
  const customer=/来自于\s*(.*?)\s+\d{4}-\d{2}-\d{2}/.exec(initialStatus)?.[1]?.trim();
  if(!customer||customer==='你的账号')throw Error('Explicit loaded customer source required');
  const names=[...document.querySelectorAll('.ant-select-selection-item')].filter(n=>n.getClientRects().length).map(n=>n.getAttribute('title')||text(n));
  const configName=o.expectedConfigName||names[0];
  if(!configName||names.filter(n=>n===configName).length!==1)throw Error('Unique visible base configuration required');
  if(o.expectedCustomerName&&customer!==o.expectedCustomerName)throw Error('Customer source changed');
  if(o.expectedStatus&&initialStatus!==o.expectedStatus)throw Error('Visible configuration version changed');
  const identity=()=>{const s=window.g_sessionAccount;return{accountId:s?.obsAccountId,userId:s?.obsUserId,rootAccountId:s?.obsRootAccount?.obsAccountId};};
  const session=identity();if(Object.values(session).some(v=>!v))throw Error('Session identity unavailable');
  const proxy=window.proxy;
  const proxyMatches=proxy?.location?.href===href&&proxy.document?.querySelector('[class*="TopBarRightComponent-configDesc"]')===document.querySelector('[class*="TopBarRightComponent-configDesc"]');
  const runtime=typeof window.pubCmnPackages?.['@qunhe/tools-common']==='function'?window:proxyMatches?proxy:null;
  const pkg=runtime?.pubCmnPackages?.['@qunhe/tools-common'];
  if(typeof pkg!=='function'||typeof pkg.keys!=='function')throw Error('Application HTTP package unavailable in bound sandbox');
  const resolve=base=>{const key=['','.js','.jsx','.ts','.tsx','/index.js','/index.ts'].map(s=>base+s).find(k=>pkg.keys().includes(k));if(!key)throw Error('Observed application module missing: '+base);return pkg(key);};
  const http=resolve('./http'),wasm=resolve('./lang/VigenereCipher').default?.wasmModule;
  if(typeof http.getClient!=='function'||!wasm?.decrypt||!wasm?.compress)throw Error('HTTP client or WASM codec unavailable');
  const guard=()=>{if(location.href!==href||status()!==initialStatus||JSON.stringify(identity())!==JSON.stringify(session))throw Error('Page, visible version or session changed during API operation');};
  const client=http.getClient([{request:{beforeSend(r){guard();r.headers={...r.headers,'x-tool-name':'diy',...session,'content-type':'text/plain','x-response-use-gzip':'true'};r.params={...(r.params||{}),compress:1};if(r.data&&!r.__dataEncrypted){const raw=JSON.stringify(r.data);r.headers['x-raw-data-length']=raw.length;r.headers['x-use-gzip']='true';r.data=wasm.unpackToString(wasm.encrypt(wasm.base64Encode(wasm.compress(wasm.packString(raw)))));r.__dataEncrypted=true;}return r;}},response:{afterReceive(r){if(typeof r.data==='string'){const decrypted=wasm.decrypt(wasm.packString(r.data));const decoded=r.headers['x-response-use-gzip']?wasm.decompress(wasm.base64Decode(decrypted)):decrypted;r.data=JSON.parse(wasm.unpackToString(decoded));}return r;}}}]);
  performance.setResourceTimingBufferSize?.(4000);
  const observed=performance.getEntriesByType('resource').map(e=>new URL(e.name,location.origin));
  let accountUrl=observed.filter(u=>u.origin===location.origin&&u.pathname==='/construction-cms/api/basicConfig/get'&&u.searchParams.has('customerAccountId')).at(-1);
  let bindingEvidence='observed-request';
  const cacheKey='drawingApiCustomerBindingV1';
  if(!accountUrl){
    const candidates=[];try{const saved=JSON.parse(sessionStorage.getItem(cacheKey)||'null');if(saved?.origin===location.origin&&saved.customer===customer&&saved.configName===configName)candidates.push(saved.customerId);}catch{}
    for(let i=0;i<sessionStorage.length;i++){const key=sessionStorage.key(i);if(!key?.startsWith('drawingApiFieldProbe:'))continue;try{const saved=JSON.parse(sessionStorage.getItem(key));const b=JSON.parse(saved.binding);if(b[0]===location.origin&&b[1]===customer&&b[2]===configName&&String(saved.originalRoot?.accountId)===String(saved.customerId)&&String(saved.originalRoot?.basicConfigId)===String(saved.basicId))candidates.push(String(saved.customerId));}catch{}}
    const unique=[...new Set(candidates)].filter(v=>/^\d+$/.test(v));
    if(unique.length!==1)throw Error('Load the intended customer once to establish its observed API target');
    accountUrl=new URL('/construction-cms/api/basicConfig/get',location.origin);accountUrl.searchParams.set('customerAccountId',unique[0]);bindingEvidence='verified-session-binding';
  }
  const customerId=accountUrl.searchParams.get('customerAccountId');
  accountUrl.searchParams.set('create','false');
  const listResponse=await client.get(accountUrl.pathname+accountUrl.search,{timeout:12000});guard();
  const list=Array.isArray(listResponse?.data)?listResponse.data:listResponse?.data?.data;
  const configs=Array.isArray(list)?list.filter(x=>x.basicName===configName):[];
  if(configs.length!==1||!configs[0].id)throw Error('Customer API list does not uniquely match visible configuration');
  const basicId=String(configs[0].id);
  const settingsUrl='/construction-cms/api/net-config/setting?'+new URLSearchParams({customerAccountId:customerId,basicConfigId:basicId,newest:'true'});
  const readRoot=async()=>{guard();const r=await client.get(settingsUrl,{timeout:12000});guard();const rows=r?.data?.data;if(r?.status!==200||r?.data?.success!==true||!Array.isArray(rows)||rows.length!==1)throw Error('Unique successful root response required');const root=rows[0];if(String(root.accountId)!==customerId||String(root.basicConfigId)!==basicId||!root.jsonData?.jsonInfos)throw Error('Server customer/base configuration binding mismatch');sessionStorage.setItem(cacheKey,JSON.stringify({origin:location.origin,customer,configName,customerId,basicId}));return root;};
  const readTable=async root=>{const info=root.jsonData.jsonInfos.filter(x=>x.id==='Kdc_TableConfigSetting');if(info.length!==1||!info[0].version)throw Error('Unique versioned table configuration required');const r=await client.post('/construction-cms/api/net-config/list/v1',{queryConfigs:[{configId:info[0].version,nodeKey:info[0].id}],rootConfigId:root.configId},{timeout:12000});guard();const rows=r?.data?.data;if(r?.status!==200||!Array.isArray(rows)||rows.length!==1)throw Error('Unique successful table response required');const record=rows[0];if(String(record.accountId)!==customerId||String(record.configId)!==String(info[0].version)||record.configClass!==24)throw Error('Table record ownership/version/class mismatch');const data=typeof record.compressJsonData==='string'?JSON.parse(wasm.unpackToString(wasm.decompress(wasm.base64Decode(wasm.packString(record.compressJsonData))))):record.jsonData||record.compressJsonData;if(!Array.isArray(data?.viewConfigs)||!Array.isArray(data?.definitions))throw Error('Decoded table schema mismatch');return{data,record,info:info[0]};};
  const readSection=async(root,nodeKey)=>{if(!['Kdc_PageConfigSetting','Kdc_NodeConfig'].includes(nodeKey))throw Error('Unsupported section');const info=root.jsonData.jsonInfos.filter(x=>x.id===nodeKey);if(info.length!==1||!info[0].version)throw Error('Unique versioned page configuration required');const r=await client.post('/construction-cms/api/net-config/list/v1',{queryConfigs:[{configId:info[0].version,nodeKey:info[0].id}],rootConfigId:root.configId},{timeout:12000});guard();const rows=r?.data?.data;if(r?.status!==200||!Array.isArray(rows)||rows.length!==1)throw Error('Unique page response required');const record=rows[0];if(String(record.accountId)!==customerId||String(record.configId)!==String(info[0].version))throw Error('Page record ownership/version mismatch');const data=typeof record.compressJsonData==='string'?JSON.parse(wasm.unpackToString(wasm.decompress(wasm.base64Decode(wasm.packString(record.compressJsonData))))):record.jsonData||record.compressJsonData;return{data,record,info:info[0]};};
  return{client,guard,readRoot,readTable,readPage:root=>readSection(root,'Kdc_PageConfigSetting'),readNodes:root=>readSection(root,'Kdc_NodeConfig'),customerId,basicId,customer,configName,initialStatus,href,bindingEvidence};
};
