// Bounded, read-only view configuration inspection and visible navigation.
globalThis.__drawingInspectViewConfig=async function(o){
 const out={status:'blocked',executed:false,writesExecuted:false,saved:false,published:false,complete:false};
 const text=n=>(n?.innerText||n?.textContent||'').trim().replace(/\s+/g,' '),visible=n=>!!n?.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
 const nodes=(s,r=document)=>[...r.querySelectorAll(s)].filter(visible),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const status=()=>text(document.querySelector('[class*="TopBarRightComponent-configDesc"]'));
 const expectedOrigin=o.expectedOrigin??'https://www.kujiale.com';
 const versionPattern=/\s+\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}:\d{2})?$/;
 const sourceMatches=current=>{
  const source=/来自于\s*(.+)$/.exec(current)?.[1]?.replace(versionPattern,'').trim();
  if(source!=='你的账号')return source===o.expectedCustomerName;
  const accounts=nodes('[class*="LogoBlock-ep-name"]').map(text).filter(Boolean);
  return accounts.length===1&&accounts[0]===o.expectedCustomerName;
 };
 const selected=(root)=>nodes('.ant-tree-node-selected .ant-tree-title [title]',root).filter(n=>n.getAttribute('title')?.trim()).map(n=>({id:n.getAttribute('title'),name:text(n)}));
 const guard=(beforeSelection=false)=>{
  if(!['https://www.kujiale.com','https://beta.kujiale.com'].includes(expectedOrigin)||location.origin!==expectedOrigin||
     !/^\/pub\/saas\/workbench\/construction\/drawing_config\/config\/view\/?$/.test(location.pathname))throw Error('Open the bound view configuration page in the expected environment');
  const currentStatus=status();
  if(!(beforeSelection&&!currentStatus)&&(currentStatus!==o.expectedStatus||!sourceMatches(currentStatus)))throw Error('Configuration source/version changed');
  if(nodes('.ant-select-selection-item').filter(n=>(n.getAttribute('title')||text(n))===o.expectedConfigName).length!==1)throw Error('Exact configuration required');
  if(nodes('[role="dialog"],.ant-modal-content').length)throw Error('Close dialogs before view inspection');
  const lists=nodes('[role="tabpanel"]').filter(n=>n.id?.endsWith('-panel-viewList'));if(lists.length!==1)throw Error('Unique view list panel required');
  if(!beforeSelection){const target=selected(lists[0]);if(target.length!==1||target[0].id!==o.viewId||target[0].name!==o.viewName)throw Error('Selected view ID/name changed');}
 };
 try{
  if(!['inspect','select-view','open-tab','open-annotation-details','select-category'].includes(o.action))throw Error('Unsupported read-only view action');
  guard(o.action==='select-view');
  if(o.action==='select-view'){
   const list=nodes('[role="tabpanel"]').find(n=>n.id?.endsWith('-panel-viewList'));
   const labels=nodes('.ant-tree-title [title]',list).filter(n=>n.getAttribute('title')===o.viewId&&text(n)===o.viewName);if(labels.length!==1)throw Error('Unique observed view ID/name required');
   (labels[0].closest('.ant-tree-node-content-wrapper')||labels[0]).click();await wait(350);guard();
  }
  const index={properties:'0',objects:'1',annotations:'2'}[o.tab];if(index===undefined)throw Error('Exact view tab required');
  if(['select-view','open-tab'].includes(o.action)){const tabs=nodes('[role="tab"]').filter(n=>n.id?.endsWith('-tab-'+index));if(tabs.length!==1)throw Error('Unique view tab required');tabs[0].click();await wait(300);guard();}
  const panels=nodes('[role="tabpanel"]').filter(n=>n.id?.endsWith('-panel-'+index));if(panels.length!==1)throw Error('Open the bound view tab');const panel=panels[0];
  if(o.action==='open-annotation-details'){
   if(o.tab!=='annotations')throw Error('Open the bound annotation tab');
   const modes=nodes('label',panel).filter(n=>text(n)==='详细设置'&&n.querySelector('input[type="radio"]'));
   if(modes.length!==1||modes[0].querySelector('input[type="radio"]').disabled)throw Error('Unique available annotation detail mode required');
   if(!modes[0].querySelector('input[type="radio"]').checked){modes[0].click();await wait(350);}
   guard();
   const current=nodes('label',panel).filter(n=>text(n)==='详细设置'&&n.querySelector('input[type="radio"]')?.checked);
   if(current.length!==1)throw Error('Annotation detail mode was not observed');
  }
  if(o.action==='select-category'){
   if(o.tab!=='annotations'||!o.categoryId||!o.categoryName)throw Error('Exact annotation category required');
   const labels=nodes('.ant-tree-title [title]',panel).filter(n=>n.getAttribute('title')===o.categoryId&&text(n)===o.categoryName);if(labels.length!==1)throw Error('Unique visible category ID/name required');
   (labels[0].closest('.ant-tree-node-content-wrapper')||labels[0]).click();await wait(300);guard();
  }
  const categories=selected(panel);if(o.categoryId&&(categories.length!==1||categories[0].id!==o.categoryId||categories[0].name!==o.categoryName))throw Error('Selected annotation category changed');
  const context=n=>text(n.closest('.ant-form-item')||n.parentElement).slice(0,300);
  const switches=nodes('[role="switch"]',panel).slice(0,30).map(n=>({checked:n.getAttribute('aria-checked'),disabled:!!n.disabled||n.getAttribute('aria-disabled')==='true',context:context(n),html:n.parentElement?.outerHTML?.slice(0,1600)}));
  const fields=nodes('input,select,textarea,[role="combobox"]',panel).slice(0,45).map(n=>({tag:n.tagName,type:n.type||null,value:n.value??null,checked:['checkbox','radio'].includes(n.type)?n.checked:null,disabled:!!n.disabled,context:context(n)}));
  const tables=nodes('table',panel).slice(0,4).map(t=>({headers:nodes('th',t).map(text),rows:nodes('tr[data-row-key]',t).slice(0,30).map(n=>({id:n.getAttribute('data-row-key'),classes:n.className,cells:nodes('td',n).map(text),checkboxes:nodes('input[type="checkbox"]',n).map(x=>({checked:x.checked,disabled:x.disabled})),switches:nodes('[role="switch"]',n).map(x=>({checked:x.getAttribute('aria-checked'),disabled:x.disabled}))}))}));
  const buttons=nodes('button',panel).slice(0,35).map(n=>({label:text(n),disabled:!!n.disabled}));
  const tree=nodes('.ant-tree-title [title]',panel).filter(n=>n.getAttribute('title')?.trim()).slice(0,100).map(n=>({id:n.getAttribute('title'),name:text(n)}));
  const help=nodes('[title],[aria-describedby]',panel).map(n=>({title:n.getAttribute('title'),description:n.getAttribute('aria-describedby'),context:context(n)})).filter(x=>x.title||x.description).slice(0,35);
  const custom=switches.filter(n=>n.context==='自定义设置');
  const customization={enabled:custom.length===1&&['true','false'].includes(custom[0].checked)?custom[0].checked==='true':null,inheritanceSource:'not-verified'};
  guard();return {...out,status:'view-config-observed',target:{origin:location.origin,viewId:o.viewId,viewName:o.viewName,tab:o.tab,categories},configStatus:status(),configVersionObserved:versionPattern.test(status()),customization,switches,fields,tables,buttons,tree,help,visibleText:text(panel).slice(0,12000),limitations:['Current rendered view only; no custom toggle, object selection, parameter edits, save or publish performed.','Displayed values alone do not establish their inheritance source or account ownership.']};
 }catch(e){return {...out,error:e.message};}
};
