// Bounded server read. Shared runtime resolves the observed microfrontend sandbox.
export async function readEncryptedConfig() {
  const out={source:'page-encrypted-client',saved:false,published:false,identityVerified:false};
  try {
    const ctx=await globalThis.__drawingResolveApiContext();
    const root=await ctx.readRoot(),table=await ctx.readTable(root);
    ctx.guard();
    return{...out,status:'decoded-customer-config',configurationParsed:true,customerBasicBindingMatched:true,
      target:{customerName:ctx.customer,configName:ctx.configName},bindingEvidence:ctx.bindingEvidence,serverModifiedAt:root.gmtModified,
      configCount:root.jsonData.jsonInfos.length,
      configs:[{configType:'drawingRoot',jsonDataKeys:Object.keys(root.jsonData)},{configType:'tableConfig',jsonDataKeys:Object.keys(table.data)}],
      tables:table.data.viewConfigs.map(v=>({id:v.id,name:v.name,title:v.title,showTitle:v.showTitle,showHeader:v.showHeader,rowHeight:v.rowHeight,columnCount:table.data.definitions.find(d=>d.id===v.definitionID)?.fields?.length})),
      limitation:'Server customer/base IDs match the observed loaded-customer target; account display labels are not independent identity verification. Only root and table payloads decoded.'};
  } catch(e) {return{...out,status:'failed',configurationParsed:false,error:String(e.message).slice(0,500)};}
}
