const str=maxLength=>({type:'string',minLength:1,maxLength});
export function validateTableFieldProbe(value){
  if(!/^[A-Za-z0-9_-]{8,100}$/.test(value.requestId||'')||!/^table-\d+$/.test(value.tableId||''))throw Error('Exact observed table ID and unique request ID required');
  const {field,expectedValue:a,replacementValue:b}=value;
  if(!['title','rowHeight','showTitle','showHeader'].includes(field)||typeof a!=='string'||typeof b!=='string'||!a.length||!b.length||a.length>100||b.length>100)throw Error('Supported field and explicit bounded string values required');
  if(field==='rowHeight'){
    for(const v of [a,b])if(!/^\d+(\.\d+)?$/.test(v)||!Number.isFinite(Number(v))||Number(v)<=0||Number(v)>100)throw Error('Probe row height must be greater than 0 and at most 100 mm');
    if(Number(a)===Number(b))throw Error('Distinct values required');
  }else if(['showTitle','showHeader'].includes(field)){
    if(![a,b].every(v=>['true','false'].includes(v)))throw Error('Boolean values must be true or false');
    if(a===b)throw Error('Distinct values required');
  }else if(!a.trim()||!b.trim()||a===b)throw Error('Distinct nonempty titles required');
}
export const tableFieldProbeTool={name:'drawing_table_field_probe',description:'受限表格单字段往返：title、rowHeight、showTitle、showHeader。expectedValue/replacementValue均为字符串，行高按mm解析为数值，开关仅true/false。仅已载入客户的现有表格；inspect备份，write保存，verify回读，restore还原。完整比较其他业务字段，publish=false。行高探针限制0<值<=100mm，是工具限制，非平台范围声明。按各字段实际验收记录判断可用范围。',annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false},inputSchema:{type:'object',additionalProperties:false,properties:{pageId:str(120),expectedCustomerName:str(200),expectedConfigName:str(200),expectedStatus:str(300),requestId:str(100),tableId:str(200),tableName:str(200),field:{type:'string',enum:['title','rowHeight','showTitle','showHeader']},expectedValue:str(100),replacementValue:str(100),action:{type:'string',enum:['inspect','write','verify','restore']}},required:['pageId','expectedCustomerName','expectedConfigName','expectedStatus','requestId','tableId','tableName','field','expectedValue','replacementValue','action']}};
export const apiFieldProbeTool={name:'drawing_api_field_probe',description:'实验性服务器单字段往返验证：只支持已载入客户的现有表格显示标题，目录表已实测，其他类型未验。inspect建立服务器快照；write保存标题及根版本引用；verify独立回读；restore按同一回执恢复原标题。明确publish=false；未知结果只verify，不重试。写入已通过本机MCP验收，当前Host发现另核对。',annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false},inputSchema:{type:'object',additionalProperties:false,properties:{pageId:str(120),expectedCustomerName:str(200),expectedConfigName:str(200),expectedStatus:str(300),requestId:str(100),tableId:str(200),tableName:str(200),expectedTitle:str(100),replacementTitle:str(100),action:{type:'string',enum:['inspect','write','verify','restore']}},required:['pageId','expectedCustomerName','expectedConfigName','expectedStatus','requestId','tableId','tableName','expectedTitle','replacementTitle','action']}};
