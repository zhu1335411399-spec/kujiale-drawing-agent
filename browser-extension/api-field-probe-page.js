// Reversible, allowlisted table-field experiment. Never publishes or writes via read tools.
globalThis.__drawingApiFieldProbe = async function(o) {
  if(o.domain==='sheet-read')return globalThis.__drawingInspectSheetConfig(o);
  const sheet=o.domain==='sheet',sectionKey=sheet?'Kdc_PageConfigSetting':'Kdc_TableConfigSetting';
  let sheetTarget;
  const out={status:'blocked',executed:false,saved:false,published:false,restored:false};
  const clone=v=>JSON.parse(JSON.stringify(v));
  const canonical=v=>v&&typeof v==='object'?Array.isArray(v)?v.map(canonical):Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
  const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  const generic=o.field!==undefined;
  const field=generic?o.field:'title';
  const parse=v=>{
    if(typeof v!=='string')throw Error('Explicit string-encoded field values required');
    if(sheet){if(field!=='numberPrefix'||!/^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(v))throw Error('Unsupported sheet field or prefix');return v;}
    if(field==='title'){if(!v.trim()||v.length>100)throw Error('Nonempty bounded title required');return v;}
    if(field==='rowHeight'){if(!/^\d+(\.\d+)?$/.test(v)||!Number.isFinite(Number(v))||Number(v)<=0||Number(v)>100)throw Error('Probe row height must be greater than 0 and at most 100 mm');return Number(v);}
    if(['showTitle','showHeader'].includes(field)){if(!['true','false'].includes(v))throw Error('Boolean field values must be true or false');return v==='true';}
    throw Error('Unsupported table field');
  };
  let expectedValue,replacementValue;
  const key=(sheet?'drawingSheetFieldProbe:':'drawingApiFieldProbe:')+o.requestId;
  let receipt=JSON.parse(sessionStorage.getItem(key)||'null');
  const put=()=>sessionStorage.setItem(key,JSON.stringify(receipt));
  const binding=JSON.stringify([location.origin,o.expectedCustomerName,o.expectedConfigName,...(sheet?[o.nodeId,o.nodeName]:[o.tableId,o.tableName]),...(generic?[field,o.expectedValue,o.replacementValue]:[o.expectedTitle,o.replacementTitle])]);
  const target=data=>{const rows=sheet?data.folderConfigs.filter(x=>x.id===sheetTarget.linkedId):data.viewConfigs.filter(x=>x.id===o.tableId&&x.name===o.tableName);if(rows.length!==1)throw Error('Exact table ID/name not unique');return rows[0];};
  const changed=data=>{const next=clone(data);target(next)[field]=replacementValue;return next;};
  const infoVersion=root=>root.jsonData.jsonInfos.find(x=>x.id===sectionKey)?.version;
  const rootWithoutTableVersion=root=>{const next=clone(root.jsonData);next.jsonInfos.find(x=>x.id===sectionKey).version='[table-version]';return next;};
  try {
    if(!['inspect','write','verify','restore'].includes(o.action)||!/^[A-Za-z0-9_-]{8,100}$/.test(o.requestId||''))throw Error('Supported action and request ID required');
    expectedValue=parse(generic?o.expectedValue:o.expectedTitle);replacementValue=parse(generic?o.replacementValue:o.replacementTitle);
    if(expectedValue===replacementValue)throw Error('Distinct explicit original and replacement values required');
    if(receipt&&receipt.binding!==binding)throw Error('Receipt target changed');
    const ctx=await globalThis.__drawingResolveApiContext(o);
    const root=await ctx.readRoot(),table=sheet?await ctx.readPage(root):await ctx.readTable(root);
    if(sheet){
      const nodes=await ctx.readNodes(root),matches=nodes.data.pageTree.filter(n=>n.id===o.nodeId&&n.name===o.nodeName&&n.folder===true);
      if(nodes.record.configClass!==25||table.record.configClass!==23||matches.length!==1)throw Error('Exact unique folder target and section classes required');
      sheetTarget=matches[0];if(!sheetTarget.linkedId||!Array.isArray(table.data.folderConfigs))throw Error('Existing linked folder configuration required');
    }
    const actual=target(table.data);
    if(o.action==='inspect') {
      if(receipt)return{...out,status:'api-probe-receipt-observed',phase:receipt.phase,field,actualValue:actual[field],actualTitle:actual.title,requestId:o.requestId};
      if(!Object.hasOwn(actual,field)||actual[field]!==expectedValue)throw Error('Original field value changed or absent');
      const backupSize=JSON.stringify({root,table}).length;
      if(backupSize>(sheet?750000:180000))throw Error('Backup exceeds bounded receipt size: '+backupSize);
      receipt={binding,phase:'prepared',originalRoot:root,originalTable:table.data,originalTableRecord:table.record,customerId:ctx.customerId,basicId:ctx.basicId,expectedStatus:ctx.initialStatus,createdAt:Date.now()};put();
      return{...out,status:'api-probe-prepared',requestId:o.requestId,originalTitle:actual.title,...(!generic?{replacementTitle:o.replacementTitle}:{}),originalValue:actual[field],replacementValue,field:(sheet?'folderConfigs.':'viewConfigs.')+field,...(sheet?{nodeId:o.nodeId,nodeName:o.nodeName,linkedId:sheetTarget.linkedId}:{tableId:o.tableId,tableName:o.tableName}),customerBasicBindingMatched:true,...(sheet?{configClass:table.record.configClass}:{tableClass:table.record.configClass}),readbackFromServer:true};
    }
    if(!receipt)throw Error('Prepare a server snapshot first');
    if(receipt.customerId!==ctx.customerId||receipt.basicId!==ctx.basicId)throw Error('Receipt customer/configuration IDs changed');
    const verify=()=>{
      const restored=receipt.phase.startsWith('restore');
      const expected=restored?receipt.originalTable:changed(receipt.originalTable);
      const expectedVersion=restored?receipt.restoreDetailId:receipt.writeDetailId;
      if(!expectedVersion||String(infoVersion(root))!==String(expectedVersion)||!equal(table.data,expected)||!equal(rootWithoutTableVersion(root),rootWithoutTableVersion(receipt.originalRoot)))throw Error('Server readback differs beyond the target field/version reference');
      receipt.phase=restored?'restored':'write-verified';receipt.lastReadbackAt=Date.now();receipt.lastRoot=root;put();
      return{...out,status:restored?'api-probe-restored':'api-probe-write-verified',saved:true,restored,readbackFromServer:true,onlyTargetBusinessFieldChanged:true,otherRootFieldsUnchanged:true,requestId:o.requestId,field,actualValue:actual[field],actualTitle:actual.title,phase:receipt.phase};
    };
    if(o.action==='verify')return verify();
    const restoring=o.action==='restore';
    const visible=n=>!!n.getClientRects().length;
    if([...document.querySelectorAll('[role="dialog"],.ant-modal-content')].some(visible))throw Error('Close configuration dialogs before API writes');
    const saves=[...document.querySelectorAll('button')].filter(visible).filter(n=>(n.innerText||n.textContent||'').replace(/\s/g,'')==='保存');
    if(saves.length!==1||saves[0].disabled)throw Error('Unique enabled configuration save control required');
    const allowed=restoring?'write-verified':'prepared';
    if(receipt.phase!==allowed)throw Error('Write already attempted or receipt phase changed; verify before any further action');
    const expected=restoring?changed(receipt.originalTable):receipt.originalTable;
    const expectedRoot=restoring?receipt.lastRoot:receipt.originalRoot;
    if(!equal(table.data,expected)||!equal(root,expectedRoot))throw Error('Concurrent server configuration change detected');
    if(!equal(rootWithoutTableVersion(root),rootWithoutTableVersion(receipt.originalRoot)))throw Error('Unrelated root changes detected');
    const next=restoring?clone(receipt.originalTable):changed(receipt.originalTable);
    if(actual[field]!==(restoring?replacementValue:expectedValue))throw Error('Expected current field value changed');
    const prefix=restoring?'restore':'write';
    const post=async(data,configClass,nodeKey,version)=>{ctx.guard();const body={configClass,jsonData:data,customerAccountId:ctx.customerId,basicConfigId:ctx.basicId};if(version.schemaVersion)body.schemaVersion=version.schemaVersion;if(version.releaseVersion)body.releaseVersion=version.releaseVersion;const r=await ctx.client.post('/construction-cms/api/net-config?'+new URLSearchParams({k:nodeKey,publish:'false'}),body,{timeout:12000});ctx.guard();if(r?.status!==200||r?.data?.success!==true||!r.data.data?.userConfigId)throw Error('Save response not acknowledged; inspect receipt, do not retry');return r.data.data;};
    receipt.phase=prefix+'-detail-attempted';put();out.executed=true;
    const detail=await post(next,sheet?23:24,sectionKey,table.record);
    receipt[prefix+'DetailId']=String(detail.userConfigId);receipt.phase=prefix+'-detail-saved';put();
    const recheck=await ctx.readRoot();
    if(!equal(recheck,root))throw Error('Root changed while saving detail; no root overwrite');
    const rootData=clone(root.jsonData);rootData.jsonInfos.find(x=>x.id===sectionKey).version=String(detail.userConfigId);
    receipt.phase=prefix+'-root-attempted';put();
    const rootResult=await post(rootData,10,'Kdc_DrawingConfig',root);
    receipt[prefix+'RootId']=String(rootResult.userConfigId);receipt.phase=prefix+'-root-acknowledged';put();
    return{...out,status:'api-probe-save-acknowledged',requestId:o.requestId,phase:receipt.phase,saved:false,restored:false,requiresIndependentReadback:true,detailVersionAdvanced:String(infoVersion(root))!==String(detail.userConfigId)};
  }catch(e){return{...out,error:e.message,requestId:o.requestId,phase:receipt?.phase||null,recovery:'Use the same request ID to inspect/verify; do not replay writes.'};}
};

// Server directory resolution never relies on a rendered virtual-tree name alone.
globalThis.__drawingInspectSheetConfig=async function(o){
 const out={status:'blocked',executed:false,saved:false,published:false};
 try{
  const ctx=await globalThis.__drawingResolveApiContext(o),root=await ctx.readRoot();
  const page=await ctx.readPage(root),nodes=await ctx.readNodes(root);
  if(page.record.configClass!==23||nodes.record.configClass!==25||!Array.isArray(nodes.data.pageTree)||!Array.isArray(page.data.pageConfigs)||!Array.isArray(page.data.folderConfigs))throw Error('Sheet/node schema or class mismatch');
  const all=nodes.data.pageTree.filter(n=>(!o.nodeId||n.id===o.nodeId)&&(!o.query||n.name?.includes(o.query)));
  const offset=o.offset??0,limit=o.limit??10;
  if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>50)throw Error('Bounded pagination required');
  const items=all.slice(offset,offset+limit).map(n=>{
   const records=(n.folder?page.data.folderConfigs:page.data.pageConfigs).filter(p=>p.id===n.linkedId);
   const p=records.length===1?records[0]:null;
   const configs=(p?.conditionConfigs||[]).flatMap(c=>(c.configs||[]).map(v=>v.config).filter(Boolean));
   const old=p?.layoutConfigs||[],modern=configs.length>0;
   return{nodeId:n.id,name:n.name,kind:n.folder?'folder':'sheet',parentId:n.parentId,linkedId:n.linkedId,checked:nodes.data.pageCheckedKeys?.includes(n.linkedId),recordMatchCount:records.length,
    ...(n.folder?{numberPrefix:p?.numberPrefix,drawingRatioConfig:p?.drawingRatioConfig}:{layoutMode:modern?(old.length?'mixed':'new'):(old.length?'legacy':'none'),
     modernLayouts:configs.map(c=>({templateId:c.layout?.templateId,regionBindings:c.regionBindings,auxiliaryBindings:c.auxiliaryBindings})),legacyLayouts:old.map(l=>({id:l.id,pageLayoutDataId:l.pageLayoutDataId,viewportList:l.viewportList,auxiliaryCells:l.auxiliaryCells})),displayCompass:p?.displayCompass})};
  });
  ctx.guard();return{...out,status:'sheet-config-observed',readbackFromServer:true,customerBasicBindingMatched:true,serverModifiedAt:root.gmtModified,total:all.length,offset,items,complete:offset===0&&items.length===all.length,nextOffset:offset+items.length<all.length?offset+items.length:null,limitation:'Legacy fields may coexist with modern conditions. Active editor mode and template parameters require UI evidence; absent folder overrides do not mean absent folders.'};
 }catch(e){return{...out,error:e.message};}
};
