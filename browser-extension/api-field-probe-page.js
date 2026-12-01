// Reversible, allowlisted table-field experiment. Never publishes or writes via read tools.
globalThis.__drawingApiFieldProbe = async function(o) {
  const out={status:'blocked',executed:false,saved:false,published:false,restored:false};
  const clone=v=>JSON.parse(JSON.stringify(v));
  const canonical=v=>v&&typeof v==='object'?Array.isArray(v)?v.map(canonical):Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
  const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  const generic=o.field!==undefined;
  const field=generic?o.field:'title';
  const parse=v=>{
    if(typeof v!=='string')throw Error('Explicit string-encoded field values required');
    if(field==='title'){if(!v.trim()||v.length>100)throw Error('Nonempty bounded title required');return v;}
    if(field==='rowHeight'){if(!/^\d+(\.\d+)?$/.test(v)||!Number.isFinite(Number(v))||Number(v)<=0||Number(v)>100)throw Error('Probe row height must be greater than 0 and at most 100 mm');return Number(v);}
    if(['showTitle','showHeader'].includes(field)){if(!['true','false'].includes(v))throw Error('Boolean field values must be true or false');return v==='true';}
    throw Error('Unsupported table field');
  };
  let expectedValue,replacementValue;
  const key='drawingApiFieldProbe:'+o.requestId;
  let receipt=JSON.parse(sessionStorage.getItem(key)||'null');
  const put=()=>sessionStorage.setItem(key,JSON.stringify(receipt));
  const binding=JSON.stringify([location.origin,o.expectedCustomerName,o.expectedConfigName,o.tableId,o.tableName,...(generic?[field,o.expectedValue,o.replacementValue]:[o.expectedTitle,o.replacementTitle])]);
  const target=data=>{const rows=data.viewConfigs.filter(x=>x.id===o.tableId&&x.name===o.tableName);if(rows.length!==1)throw Error('Exact table ID/name not unique');return rows[0];};
  const changed=data=>{const next=clone(data);target(next)[field]=replacementValue;return next;};
  const infoVersion=root=>root.jsonData.jsonInfos.find(x=>x.id==='Kdc_TableConfigSetting')?.version;
  const rootWithoutTableVersion=root=>{const next=clone(root.jsonData);next.jsonInfos.find(x=>x.id==='Kdc_TableConfigSetting').version='[table-version]';return next;};
  try {
    if(!['inspect','write','verify','restore'].includes(o.action)||!/^[A-Za-z0-9_-]{8,100}$/.test(o.requestId||''))throw Error('Supported action and request ID required');
    expectedValue=parse(generic?o.expectedValue:o.expectedTitle);replacementValue=parse(generic?o.replacementValue:o.replacementTitle);
    if(expectedValue===replacementValue)throw Error('Distinct explicit original and replacement values required');
    if(receipt&&receipt.binding!==binding)throw Error('Receipt target changed');
    const ctx=await globalThis.__drawingResolveApiContext(o);
    const root=await ctx.readRoot(),table=await ctx.readTable(root);
    const actual=target(table.data);
    if(o.action==='inspect') {
      if(receipt)return{...out,status:'api-probe-receipt-observed',phase:receipt.phase,field,actualValue:actual[field],actualTitle:actual.title,requestId:o.requestId};
      if(!Object.hasOwn(actual,field)||actual[field]!==expectedValue)throw Error('Original field value changed or absent');
      if(JSON.stringify({root,table}).length>180000)throw Error('Backup exceeds bounded receipt size');
      receipt={binding,phase:'prepared',originalRoot:root,originalTable:table.data,originalTableRecord:table.record,customerId:ctx.customerId,basicId:ctx.basicId,expectedStatus:ctx.initialStatus,createdAt:Date.now()};put();
      return{...out,status:'api-probe-prepared',requestId:o.requestId,originalTitle:actual.title,...(!generic?{replacementTitle:o.replacementTitle}:{}),originalValue:actual[field],replacementValue,field:'viewConfigs.'+field,tableId:o.tableId,tableName:o.tableName,customerBasicBindingMatched:true,tableClass:table.record.configClass,readbackFromServer:true};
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
    const detail=await post(next,24,'Kdc_TableConfigSetting',table.record);
    receipt[prefix+'DetailId']=String(detail.userConfigId);receipt.phase=prefix+'-detail-saved';put();
    const recheck=await ctx.readRoot();
    if(!equal(recheck,root))throw Error('Root changed while saving detail; no root overwrite');
    const rootData=clone(root.jsonData);rootData.jsonInfos.find(x=>x.id==='Kdc_TableConfigSetting').version=String(detail.userConfigId);
    receipt.phase=prefix+'-root-attempted';put();
    const rootResult=await post(rootData,10,'Kdc_DrawingConfig',root);
    receipt[prefix+'RootId']=String(rootResult.userConfigId);receipt.phase=prefix+'-root-acknowledged';put();
    return{...out,status:'api-probe-save-acknowledged',requestId:o.requestId,phase:receipt.phase,saved:false,restored:false,requiresIndependentReadback:true,detailVersionAdvanced:String(infoVersion(root))!==String(detail.userConfigId)};
  }catch(e){return{...out,error:e.message,requestId:o.requestId,phase:receipt?.phase||null,recovery:'Use the same request ID to inspect/verify; do not replay writes.'};}
};
