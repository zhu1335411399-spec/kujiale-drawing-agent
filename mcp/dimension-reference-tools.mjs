const str=(max=200)=>({type:'string',minLength:1,maxLength:max});
export const viewConfigReadTool={name:'drawing_inspect_view_config',description:'只读已选真实视图的属性、对象、标注配置；可打开页签、选择已观察的标注分类。Beta 须显式提供 expectedOrigin。读取自定义开关、对象表、参数与样式控件；不改变配置或产品数据。当前渲染结果不代表完整覆盖或继承已验证。',annotations:{readOnlyHint:true,destructiveHint:false},inputSchema:{type:'object',additionalProperties:false,properties:{pageId:str(120),expectedOrigin:{type:'string',enum:['https://www.kujiale.com','https://beta.kujiale.com']},expectedConfigName:str(),expectedCustomerName:str(),expectedStatus:str(300),viewId:str(),viewName:str(),tab:{type:'string',enum:['properties','objects','annotations']},action:{type:'string',enum:['inspect','select-view','open-tab','open-annotation-details','select-category']},categoryId:str(),categoryName:str()},required:['pageId','expectedConfigName','expectedCustomerName','expectedStatus','viewId','viewName','tab','action']}};
export const dimensionColorsSchema={type:'object',additionalProperties:false,minProperties:1,properties:Object.fromEntries(['dimensionLineLight','dimensionLineDark','extensionLineLight','extensionLineDark'].map(k=>[k,str(3)]))};
export const dimensionReferenceTool={
 name:'drawing_dimension_reference',
 description:'检查或替换尺寸样式引用，明确区分注释配置与视图标注覆盖。仅操作当前已选真实分类/视图；替换核对原名称并完整检查下拉候选，返回回执。save独立保存且刷新；重新载入原客户并打开同一目标后verify，不盲目重试。只操作引用，不编辑尺寸样式、不发布。新适配器待Host真实验收。',
 annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:true},
 inputSchema:{type:'object',additionalProperties:false,properties:{pageId:str(120),expectedConfigName:str(),expectedCustomerName:str(),expectedStatus:str(300),requestId:str(100),action:{type:'string',enum:['open-page','locate','expand-tree','open-target','inspect','replace','save','verify']},scope:{type:'string',enum:['annotation','view']},treePath:{type:'array',minItems:1,maxItems:12,items:{type:'object',additionalProperties:false,properties:{id:str(),name:str()},required:['id','name']}},viewId:str(),viewName:str(),categoryId:str(),categoryName:str(),expectedReferenceName:str(),replacementName:str()},required:['pageId','expectedConfigName','expectedCustomerName','expectedStatus','requestId','action','scope','categoryId','categoryName']}
};
export function validateDimensionReference(value){
 if(typeof value.categoryId!=='string'||!value.categoryId.trim()||typeof value.categoryName!=='string'||!value.categoryName.trim())throw Error('Exact observed dimension category ID and name required');
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(value.requestId||''))throw Error('Invalid reference request ID');
 if(value.scope==='view'&&(!value.viewId?.trim()||!value.viewName?.trim()))throw Error('Exact observed view ID and name required');
 if(value.scope==='annotation'&&(value.viewId!==undefined||value.viewName!==undefined))throw Error('Annotation scope must not contain a view');
 if(value.action==='replace'&&(!value.expectedReferenceName?.trim()||!value.replacementName?.trim()))throw Error('Original and replacement reference names required');
 if(['expand-tree','open-target'].includes(value.action)&&(!Array.isArray(value.treePath)||!value.treePath.length||value.treePath.length>12||value.treePath.some(x=>!x||typeof x.id!=='string'||!x.id.trim()||typeof x.name!=='string'||!x.name.trim()||Object.keys(x).some(k=>!['id','name'].includes(k)))))throw Error('Bound observed tree path required');
}
export function validateDimensionColors(value){
 const c=value.dimensionColors;if(c===undefined)return;
 if(value.annotationKind!=='dimension'||!c||typeof c!=='object'||Array.isArray(c)||!Object.keys(c).length||Object.keys(c).some(k=>!Object.hasOwn(dimensionColorsSchema.properties,k))||Object.values(c).some(v=>typeof v!=='string'||!/^\d{1,3}$/.test(v)||Number(v)>255))throw Error('Only explicit dimension CAD color indices 0–255 are supported during creation');
}
