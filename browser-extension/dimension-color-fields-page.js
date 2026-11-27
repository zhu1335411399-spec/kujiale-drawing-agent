// Color input is permitted only in a newly-created dimension wizard.
globalThis.__drawingDimensionColorFields=function(panel,root=document){
 const wanted=['尺寸线:颜色(浅底)','尺寸线:颜色(深底)','尺寸界线:颜色(浅底)','尺寸界线:颜色(深底)'];
 const fields=panel.fields.filter(f=>f.role==='spinbutton');
 if(fields.length!==5||fields.slice(0,4).some((f,i)=>f.section+':'+f.context!==wanted[i]))throw Error('Dimension color field layout changed');
 const inputs=[...root.querySelectorAll('input[role="spinbutton"]')].filter(n=>n.getClientRects().length&&!n.disabled&&!n.readOnly);
 if(inputs.length!==5)throw Error('Dimension color input count changed');
 const keys=['dimensionLineLight','dimensionLineDark','extensionLineLight','extensionLineDark'];
 return Object.fromEntries(keys.map((k,i)=>[k,{value:fields[i].value,input:inputs[i]}]));
};
