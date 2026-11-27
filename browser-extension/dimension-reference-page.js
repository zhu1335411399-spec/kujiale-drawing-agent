// Fixed dimension-reference operations. No shared-style editing, publish or arbitrary code.
globalThis.__drawingDimensionReference = async function(o) {
  if(o.viewSettingsInspection)return typeof globalThis.__drawingInspectViewConfig==='function'?globalThis.__drawingInspectViewConfig(o):{status:'blocked',executed:false,error:'View inspector unavailable'};
  const out = {build:'dimension-reference-1',status:'blocked',executed:false,saved:false,published:false};
  const text = n => (n?.innerText || n?.textContent || '').trim().replace(/\s+/g,' ');
  const visible = n => !!n?.getClientRects().length && getComputedStyle(n).visibility !== 'hidden';
  const nodes = (s,r=document) => [...r.querySelectorAll(s)].filter(visible);
  const wait = ms => new Promise(r=>setTimeout(r,ms));
  const status = () => text(document.querySelector('[class*="TopBarRightComponent-configDesc"]'));
  const source = s => /来自于\s*(.*?)\s+\d{4}-\d{2}-\d{2}/.exec(s)?.[1]?.trim();
  const time = s => /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.exec(s)?.[0];
  const key = 'drawingDimensionReference:'+o.requestId;
  let record = JSON.parse(sessionStorage.getItem(key)||'null');
  const binding = JSON.stringify([location.origin,o.expectedCustomerName,o.expectedConfigName,o.scope,o.viewId||null,o.viewName||null,o.categoryId,o.categoryName]);
  const put = () => sessionStorage.setItem(key,JSON.stringify(record));
  const click = n => { n.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0})); n.click(); };
  const guard = (exact=true) => {
    const path = o.scope==='view' ? 'view' : 'comment';
    if(location.origin!=='https://www.kujiale.com'||(o.action==='open-page'?!/\/drawing_config\/config\/[a-z]+\/?$/.test(location.pathname):!location.pathname.endsWith('/drawing_config/config/'+path)))throw Error('Open the bound production configuration page');
    if(source(status())!==o.expectedCustomerName||(exact&&status()!==o.expectedStatus))throw Error('Configuration source/version changed');
    const configs=nodes('.ant-select-selection-item').filter(n=>(n.getAttribute('title')||text(n))===o.expectedConfigName);
    if(configs.length!==1)throw Error('Configuration template is ambiguous');
    if(nodes('[role="dialog"],.ant-modal-content').length||text(document.body).includes('自动进入只读模式'))throw Error('Close dialogs or resolve the read-only lock first');
  };
  const selected = () => {
    const lists=o.scope==='view'?nodes('[role="tabpanel"]').filter(n=>n.id?.endsWith('-panel-viewList')):[];
    if(lists.length>1)throw Error('View list is ambiguous');
    const items=nodes('.ant-tree-node-selected .ant-tree-title [title]',lists[0]||document).filter(n=>n.getAttribute('title')?.trim());
    if(items.length!==1)throw Error('Exactly one selected tree node with a real ID is required');
    const item=items[0],id=item.getAttribute('title');
    if(id!==(o.scope==='view'?o.viewId:o.categoryId)||text(item)!==(o.scope==='view'?o.viewName:o.categoryName))throw Error('Selected view/category ID or name changed');
  };
  const read = () => {
    selected();let select,root;
    if(o.scope==='view') {
      const panels=nodes('[role="tabpanel"]').filter(n=>n.getAttribute('id')?.endsWith('-panel-2')&&nodes('tr[data-row-key]',n).length);
      if(panels.length!==1)throw Error('Open the view annotation panel');
      const rows=nodes('tr[data-row-key]',panels[0]).filter(n=>n.getAttribute('data-row-key')===o.categoryId);
      if(rows.length!==1||!text(rows[0].querySelector('td')).endsWith(o.categoryName))throw Error('Exact annotation row ID and name required');
      root=rows[0];const ss=nodes('.ant-select',root);if(ss.length!==1)throw Error('Unique dimension reference selector required');select=ss[0];
    } else {
      const ss=nodes('.ant-select').filter(n=>text(n.parentElement).startsWith('尺寸样式'));
      if(ss.length!==1)throw Error('Unique annotation dimension selector required');select=ss[0];root=select.parentElement;
    }
    // Additional categories are accepted only with an actual dimension ancestor.
    const known={AutoHouseType:'户型尺寸',AutoRoom:'房间尺寸',AutoDetail:'详细尺寸'};
    if(known[o.categoryId]!==o.categoryName){
      let ancestors=[];
      if(o.scope==='view'){
        const all=nodes('tr[data-row-key]',root.closest('[role="tabpanel"]'));
        let depth=Number(/ant-table-row-level-(\d+)/.exec(root.className||'')?.[1]);
        if(!Number.isInteger(depth))throw Error('Dimension row hierarchy unavailable');
        for(let i=all.indexOf(root)-1;i>=0;i--){const level=Number(/ant-table-row-level-(\d+)/.exec(all[i].className||'')?.[1]);if(level<depth){ancestors.push({id:all[i].getAttribute('data-row-key'),name:text(all[i].querySelector('td'))});depth=level;}}
      }else{
        const all=treeState(),target=all.find(n=>n.id===o.categoryId&&n.name===o.categoryName);let depth=target?.depth;
        if(target)for(let i=all.indexOf(target)-1;i>=0;i--)if(all[i].depth<depth){ancestors.push(all[i]);depth=all[i].depth;}
      }
      if(!ancestors.some(n=>n.id==='DimensionFolder'&&n.name.endsWith('尺寸标注')))throw Error('Selected category is not proven to be a dimension category');
    }
    const label=select.querySelector('.ant-select-selection-item');
    const name=label?.getAttribute('title')||text(label);if(!name)throw Error('Current reference is not readable');
    return {select,root,referenceName:name};
  };
  const snapshot = r => ({scope:o.scope,viewId:o.viewId||null,viewName:o.viewName||null,categoryId:o.categoryId,categoryName:o.categoryName,referenceName:r.referenceName});
  const button = (label,root=document) => {
    const found=nodes('button',root).filter(n=>text(n).replace(/\s/g,'')===label&&!n.disabled);
    if(found.length!==1)throw Error('Unique '+label+' button required');return found[0];
  };
  const pickerState=()=>nodes('.ant-select-dropdown').map(n=>{const h=n.querySelector('.rc-virtual-list-holder');return {names:nodes('.ant-select-item-option',n).slice(0,60).map(x=>x.getAttribute('title')||text(x)),holder:h?{scrollTop:h.scrollTop,scrollHeight:h.scrollHeight,clientHeight:h.clientHeight}:null};});
  const scrollPicker=async(holder,target)=>{
    const before=holder.scrollTop;holder.scrollTop=target;holder.dispatchEvent(new Event('scroll',{bubbles:true}));await wait(100);
    if(holder.scrollTop===before&&target!==before){holder.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:target-before,deltaMode:0}));await wait(160);}
    return holder.scrollTop!==before;
  };
  const treeState=()=>nodes('.ant-tree-treenode').map(n=>{
    const labels=nodes('.ant-tree-title [title]',n).filter(x=>x.getAttribute('title')?.trim());
    if(labels.length!==1)return null;
    return {id:labels[0].getAttribute('title'),name:text(labels[0]),depth:nodes('.ant-tree-indent-unit',n).length,expanded:n.getAttribute('aria-expanded')||(n.querySelector('.ant-tree-switcher_open')?'true':n.querySelector('.ant-tree-switcher_close')?'false':null),selected:!!n.querySelector('.ant-tree-node-selected'),node:n,label:labels[0]};
  }).filter(Boolean);
  const navigationState=()=>({tree:treeState().slice(0,120).map(({node,label,...r})=>r),tabs:nodes('[role="tab"]').map(n=>({id:n.id,name:text(n),selected:n.getAttribute('aria-selected')})),links:nodes('a[href]').filter(n=>/\/drawing_config\/config\/(comment|view)\/?$/.test(n.pathname||n.getAttribute('href'))).map(n=>({name:text(n),href:n.getAttribute('href')}))});
  try {
    if(!['open-page','locate','expand-tree','open-target','inspect','replace','save','verify'].includes(o.action))throw Error('Unsupported reference action');
    if(record&&record.binding!==binding)throw Error('Receipt belongs to a different target');
    if(o.action==='verify'&&record?.saveStatus&&/来自于\s*你的账号(?:\s|$)/.test(status()))return {...out,status:'customer-reload-required',currentStatus:status(),receiptId:o.requestId};
    // Verification uses the acknowledged save version, never the pre-edit version.
    guard(!(['verify','save'].includes(o.action)&&record?.saveStatus));
    if(record?.saveStatus&&status()!==record.saveStatus)throw Error('Saved version changed; inspect concurrent changes');
    if(o.action==='open-page'){
      if(record&&!record.saveStatus)throw Error('Resolve the pending reference edit before navigation');
      const path='/drawing_config/config/'+(o.scope==='view'?'view':'comment');
      const links=nodes('a[href]').filter(n=>(n.pathname||n.getAttribute('href')).endsWith(path));
      if(links.length!==1)throw Error('Unique observed configuration link required');links[0].click();await wait(300);
      if(!location.pathname.endsWith(path))throw Error('Configuration page navigation not confirmed');
      return {...out,status:'dimension-reference-page-opened',complete:false,configStatus:status(),...navigationState()};
    }
    if(o.action==='locate')return {...out,status:'dimension-reference-navigation-observed',complete:false,configStatus:status(),...navigationState()};
    if(['expand-tree','open-target'].includes(o.action)){
      if(record&&!record.saveStatus)throw Error('Resolve the pending reference edit before navigation');
      if(!Array.isArray(o.treePath)||!o.treePath.length||o.treePath.length>12)throw Error('An observed tree path is required');
      const last=o.treePath.at(-1);
      if(o.action==='open-target'&&(last.id!==(o.scope==='view'?o.viewId:o.categoryId)||last.name!==(o.scope==='view'?o.viewName:o.categoryName)))throw Error('Navigation path must end at the bound target');
      let depth=-1;
      for(let i=0;i<o.treePath.length;i++){
        const step=o.treePath[i],all=treeState(),matches=all.filter(n=>n.id===step.id&&n.name===step.name);
        if(matches.length!==1)throw Error('Tree path entry is missing or ambiguous');
        const item=matches[0];if(i&&item.depth!==depth+1)throw Error('Tree path hierarchy changed');
        if(i){const prev=o.treePath[i-1];let parent;for(let j=all.indexOf(item)-1;j>=0;j--){if(all[j].depth<item.depth){parent=all[j];break;}}if(parent?.id!==prev.id||parent.name!==prev.name)throw Error('Tree ancestor changed');}
        depth=item.depth;
        if(i<o.treePath.length-1||o.action==='expand-tree'){if(item.expanded!=='true'){const switcher=item.node.querySelector('.ant-tree-switcher');if(!switcher||item.expanded===null)throw Error('Tree expander unavailable');switcher.click();await wait(200);}}
        else{(item.label.closest('.ant-tree-node-content-wrapper')||item.label).click();await wait(250);}
        guard();
      }
      if(o.action==='expand-tree')return {...out,status:'dimension-reference-tree-expanded',complete:false,configStatus:status(),...navigationState()};
      if(o.scope==='view'){
        const tabs=nodes('[role="tab"]').filter(n=>n.id?.endsWith('-tab-2'));if(tabs.length!==1)throw Error('Unique view annotation tab unavailable');tabs[0].click();await wait(250);
        const panels=nodes('[role="tabpanel"]').filter(n=>n.id?.endsWith('-panel-2'));if(panels.length!==1)throw Error('Unique view annotation panel required');
        const basic=nodes('label',panels[0]).filter(n=>text(n)==='基础设置');if(basic.length>1)throw Error('Basic settings mode is ambiguous');if(basic.length===1){basic[0].click();await wait(200);}
      }
      const current=read();return {...out,status:'dimension-reference-target-opened',complete:true,target:snapshot(current),configStatus:status()};
    }
    const current=read();
    if(o.action==='inspect')return {...out,status:'dimension-reference-observed',complete:true,target:snapshot(current),configStatus:status(),picker:pickerState(),receipt:record?{phase:record.phase,original:record.original,replacementName:record.replacementName}:null};
    if(o.action==='replace') {
      const resume=record?.phase==='picker-open-attempted'&&record.original.referenceName===o.expectedReferenceName&&record.replacementName===o.replacementName&&current.referenceName===o.expectedReferenceName;
      if(record&&!resume)return {...out,status:'reference-request-already-used',receiptId:o.requestId,phase:record.phase,target:snapshot(current),error:'Inspect the prior outcome; replacement was not repeated'};
      if(current.referenceName!==o.expectedReferenceName)throw Error('Original reference changed');
      if(current.referenceName===o.replacementName)return {...out,status:'dimension-reference-unchanged',target:snapshot(current)};
      if(!resume){record={binding,phase:'picker-open-attempted',original:snapshot(current),replacementName:o.replacementName,epoch:performance.timeOrigin,beforeStatus:status()};put();}
      if(!nodes('.ant-select-dropdown').some(n=>nodes('.ant-select-item-option',n).length)){
        const selector=current.select.querySelector('.ant-select-selector');if(!selector)throw Error('Reference selector unavailable');click(selector);await wait(200);
      }
      // Walk only the observed picker; stop on partial, duplicate or ambiguous options.
      const options=new Map();let complete=false,holder;
      for(let i=0;i<60;i++) {
        const drops=nodes('.ant-select-dropdown').filter(n=>nodes('.ant-select-item-option',n).length);
        if(drops.length!==1)throw Error('Exactly one reference picker required');
        holder=drops[0].querySelector('.rc-virtual-list-holder');
        if(i===0&&holder?.scrollTop>0){await scrollPicker(holder,0);if(holder.scrollTop!==0)throw Error('Cannot enumerate picker from its beginning');}
        for(const n of nodes('.ant-select-item-option',drops[0])) {
          const name=n.getAttribute('title')||text(n),index=n.getAttribute('data-option-index')||n.getAttribute('id');
          // Element identity distinguishes duplicate names even across virtual scroll pages.
          if(nodes('.ant-select-item-option',drops[0]).filter(x=>(x.getAttribute('title')||text(x))===name).length>1)throw Error('Duplicate picker names');
          let identity=index||name;
          if(!index&&holder&&holder.scrollHeight>holder.clientHeight){
            const top=n.getBoundingClientRect().top-holder.getBoundingClientRect().top+holder.scrollTop;
            if(!Number.isFinite(top))throw Error('Virtual option position unavailable; inspect manually');
            identity='position:'+Math.round(top);
          }
          const previous=options.get(identity);
          if(previous&&previous.name!==name)throw Error('Picker recycled options without stable IDs');
          options.set(identity,{name,node:n});
        }
        if(!holder||holder.scrollHeight<=holder.clientHeight||holder.scrollTop+holder.clientHeight>=holder.scrollHeight-1){complete=true;break;}
        if(!await scrollPicker(holder,Math.min(holder.scrollHeight,holder.scrollTop+Math.max(1,holder.clientHeight-20))))break;
      }
      if(!complete)throw Error('Reference picker enumeration is incomplete');
      // Re-find the target in the actual DOM; do not click a detached virtual node.
      const wanted=[...options.values()].filter(n=>n.name===o.replacementName);
      if(wanted.length!==1)throw Error('Replacement name is missing or duplicated');
      if(holder){await scrollPicker(holder,0);if(holder.scrollTop!==0)throw Error('Cannot return to the beginning of the picker');}
      let found;
      for(let i=0;i<60;i++) {
        const matches=nodes('.ant-select-item-option').filter(n=>(n.getAttribute('title')||text(n))===o.replacementName);
        if(matches.length>1)throw Error('Replacement name is ambiguous');if(matches.length===1){found=matches[0];break;}
        if(!holder||holder.scrollTop+holder.clientHeight>=holder.scrollHeight-1)break;
        if(!await scrollPicker(holder,holder.scrollTop+Math.max(1,holder.clientHeight-20)))break;
      }
      if(!found)throw Error('Replacement option not currently visible');
      if(status()!==o.expectedStatus||read().referenceName!==o.expectedReferenceName)throw Error('Target changed while inspecting options');
      record.phase='replace-attempted';put();out.executed=true;click(found);await wait(250);
      const after=read();if(after.referenceName!==o.replacementName)throw Error('Replacement readback failed');
      record.phase='edited';record.updated=snapshot(after);put();
      return {...out,status:'dimension-reference-verified',receiptId:o.requestId,target:record.updated,original:record.original};
    }
    if(!record||!['edited','save-open-attempted','save-confirm-attempted','reload-scheduled','saved'].includes(record.phase))throw Error('Verified reference receipt required');
    if(current.referenceName!==record.replacementName)throw Error('Edited reference changed');
    if(o.action==='save'&&record.phase==='edited') {
      record.phase='save-open-attempted';put();out.executed=true;button('保存').click();await wait(250);
      const prefix=('确认将基础配置'+o.expectedConfigName+'保存在'+o.expectedCustomerName).replace(/\s/g,'');
      const all=nodes('[role="dialog"],.ant-modal-content').filter(n=>[prefix+'?',prefix+'？'].some(p=>text(n).replace(/\s/g,'').startsWith(p)));
      const ds=all.filter(n=>!all.some(x=>x!==n&&n.contains(x)));if(ds.length!==1)throw Error('Exact customer save confirmation required');
      record.phase='save-confirm-attempted';put();button('保存',ds[0]).click();
      for(let i=0;i<120;i++){await wait(100);if(source(status())===o.expectedCustomerName&&time(status())>time(record.beforeStatus)){record.saveStatus=status();break;}}
      if(!record.saveStatus)throw Error('Save acknowledgement unknown; do not repeat');
      if(read().referenceName!==record.replacementName)throw Error('Reference changed after save');
      record.phase='reload-scheduled';put();setTimeout(()=>location.reload(),300);
      return {...out,status:'dimension-reference-reload-scheduled',receiptId:o.requestId,saveStatus:record.saveStatus};
    }
    if(!record.saveStatus)return {...out,status:'dimension-reference-needs-review',receiptId:o.requestId,phase:record.phase,error:'Save result unknown; inspect actual state without resubmitting'};
    if(performance.timeOrigin===record.epoch)return {...out,status:'awaiting-fresh-page',receiptId:o.requestId,phase:record.phase};
    record.phase='saved';put();return {...out,status:'dimension-reference-save-verified',saved:true,persistedReadback:true,serverApiVerified:false,receiptId:o.requestId,target:snapshot(current),saveStatus:record.saveStatus};
  } catch(e) { return {...out,status:out.executed?'dimension-reference-needs-review':'blocked',error:e.message,receiptId:record?o.requestId:null,phase:record?.phase,picker:pickerState(),...navigationState()}; }
};
