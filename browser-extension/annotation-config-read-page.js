// Fixed annotation-configuration inspection. No editing or save actions.
globalThis.__drawingAnnotationConfigRead=async function(o){
 const result={build:'annotation-config-read-1',status:'blocked',saved:false,published:false,writesExecuted:false,complete:false};
 const text=n=>(n?.innerText||n?.textContent||'').trim().replace(/\s+/g,' '),visible=n=>!!n?.getClientRects().length&&getComputedStyle(n).visibility!=='hidden',nodes=(s,r=document)=>[...r.querySelectorAll(s)].filter(visible);
 try{
 if(!['inspect','close-load-dialog','select-exterior-dimensions'].includes(o.action))throw Error('Unsupported annotation inspection action');
 if(location.origin!=='https://www.kujiale.com'||!/\/config\/comment\/?$/.test(location.pathname))throw Error('Not annotation configuration');
 const status=text(document.querySelector('[class*="TopBarRightComponent-configDesc"]'));
 if(!o.expectedStatus||status!==o.expectedStatus)throw Error('Configuration changed; read context');
 if(!o.expectedCustomerName||!status.includes('来自于 '+o.expectedCustomerName+' '))throw Error('Customer source mismatch');
 const dialogs=nodes('.ant-modal-content,[role="dialog"]').filter(n=>text(n).includes('载入配置'));const smallest=dialogs.filter(n=>!dialogs.some(x=>x!==n&&n.contains(x)));
 if(o.action==='close-load-dialog'){
 if(smallest.length!==1||!text(smallest[0]).includes('选择要载入的主账号'))throw Error('Unique inspected load dialog required');
 const cancel=nodes('button',smallest[0]).filter(n=>text(n).replace(/\s/g,'')==='取消'&&!n.disabled);if(cancel.length!==1)throw Error('Unique cancel required');cancel[0].click();await new Promise(r=>setTimeout(r,250));if(visible(smallest[0]))throw Error('Load dialog did not close');result.dialogClosed=true;
 }else if(o.action==='select-exterior-dimensions'){
 if(smallest.length)throw Error('Close load dialog before navigation');const targets=nodes('.ant-tree-title').filter(n=>text(n)==='户型尺寸');if(targets.length!==1)throw Error('Unique exterior household dimension entry required');(targets[0].closest('.ant-tree-node-content-wrapper')||targets[0]).click();await new Promise(r=>setTimeout(r,350));if(text(document.querySelector('[class*="TopBarRightComponent-configDesc"]'))!==o.expectedStatus)throw Error('Configuration changed during navigation');result.categorySelected=true;const styleSelect=nodes('.ant-select').filter(n=>text(n.parentElement).startsWith('尺寸样式'));if(styleSelect.length!==1)throw Error('Unique dimension style selector required');const chooser=styleSelect[0].querySelector('.ant-select-selector');chooser.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));await new Promise(r=>setTimeout(r,250));result.styleCandidates=nodes('.ant-select-item-option').slice(0,60).map(n=>({name:text(n),title:n.getAttribute('title'),html:n.outerHTML.slice(0,2600)}));
 }else if(o.action!=='inspect')throw Error('Unsupported inspection action');
 const tabs=nodes('[role="tab"]').map(n=>({name:text(n),selected:n.getAttribute('aria-selected')}));
 const selects=nodes('.ant-select').map(n=>({value:text(n.querySelector('.ant-select-selection-item')),id:n.querySelector('input')?.id||null,context:text(n.closest('label,.ant-form-item')||n.parentElement).slice(0,240),html:n.outerHTML.slice(0,1800)})).slice(0,15);
 const tree=nodes('[role="treeitem"],.ant-tree-treenode').slice(0,90).map(n=>({name:text(n),key:n.getAttribute('data-key')||n.getAttribute('data-row-key'),selected:n.getAttribute('aria-selected'),expanded:n.getAttribute('aria-expanded'),classes:n.className}));
 const fields=nodes('input:not([type="search"]),textarea,button[role="switch"]').slice(0,35).map(n=>({tag:n.tagName,type:n.type,role:n.getAttribute('role'),value:n.value??null,checked:n.getAttribute('aria-checked')??(n.type==='checkbox'?n.checked:null),disabled:!!n.disabled,label:n.getAttribute('aria-label'),context:text(n.closest('label,.ant-form-item')||n.parentElement).slice(0,350)}));
 return {...result,status:'annotation-config-observed',configStatus:status,tabs,selects,tree,fields,visibleText:text(document.body).slice(0,10000),dialogs:smallest.map(text),limitations:['Current rendered annotation page only; no rule or reference edits; classification coverage incomplete.']};
 }catch(e){return {...result,error:e.message};}
};
