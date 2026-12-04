// Reads rendered account labels only. Never reads cookies, tokens, storage, or application internals.
globalThis.__drawingReadFrontendIdentity=async function(options){
  const text=n=>(n?.innerText||n?.textContent||'').trim().replace(/\s+/g,' ');
  const clean=s=>(s||'').trim().replace(/\s+/g,' ');
  const visible=n=>{if(!n?.getClientRects().length)return false;const r=n.getBoundingClientRect();if(r.width<=0||r.height<=0||r.x+r.width<=0||r.y+r.height<=0||r.x>=innerWidth||(typeof innerHeight==='number'&&r.y>=innerHeight))return false;for(let p=n;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(s.visibility==='hidden'||s.display==='none'||s.opacity==='0')return false;}return true;};
  const exposed=n=>{if(!visible(n))return false;if(typeof document.elementFromPoint!=='function')return true;const r=n.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return!!top&&(top===n||n.contains(top)||(top!==document.body&&top!==document.documentElement&&top.contains(n)));};
  const ratioRows=(dialog,includeOffscreen=false)=>[...dialog.querySelectorAll('tr')].filter(row=>includeOffscreen?row.getClientRects().length:visible(row)).map(row=>{
    const [nameCell,paperCell,ratioCell]=Array.from(row.cells||[]);
    const name=text(nameCell?.querySelector('.tui-table-row-cell-expanded > .tui-text-overflow')||nameCell),paper=text(paperCell);
    if(!name||!paper||!ratioCell||name==='图纸列表')return null;
    const inputs=[...ratioCell.querySelectorAll('input')].filter(input=>includeOffscreen?input.getClientRects().length:visible(input));
    const input=inputs.length===1?inputs[0]:null;
    const ratioText=text(ratioCell);
    const denominator=/^\d+(?:\.\d+)?$/.test(input?.value||'')
      ? input.value : /^1\s*[:：]\s*(\d+(?:\.\d+)?)$/.exec(ratioText)?.[1];
    const indent=nameCell.querySelector('[class*="indent-level-"]');
    const level=/(?:^|\s)indent-level-(\d+)(?:\s|$)/.exec(indent?.getAttribute('class')||'');
    const expander=nameCell.querySelector('.tui-table-row-expand-icon:not(.tui-table-row-expand-icon-spaced)');
    const leaf=!!nameCell.querySelector('.tui-table-row-expand-icon-spaced');
    return{data:{name,paper,depth:level?Number(level[1]):null,ratio:denominator?`1:${denominator}`:null,ratioText},input,expander,leaf};
  }).filter(Boolean);
  const workspace=()=>{const controls=[...document.querySelectorAll('[id="drawings-edit-views"],[id="drawings-generate-sheets"]')].filter(visible),selected=controls.filter(n=>exposed(n)&&n.classList.contains('selected'));return{stage:selected.length===1?(selected[0].id==='drawings-generate-sheets'?'drawing-layout':'drawing-editor'):controls.length?'drawing-unconfirmed':'design',drawingOpen:controls.length>0,templateVerified:false,configurationUpdated:false,effectVerified:false};};
  const browser=navigator.userAgent.includes('Edg/')?'Edge':navigator.userAgent.includes('Chrome/')?'Chrome':'unknown';
  const result={readerBuild:'frontend-identity-5',readAt:new Date().toISOString(),url:location.origin+location.pathname,browser,
    status:'identity-unconfirmed',companyDisplayName:null,visibleAccountId:null,displayNameMatch:null,identityVerified:false,saved:false,published:false,evidence:[]};
  const generic=new Set(['头像','用户头像','账号','账户','个人中心','用户中心','avatar','profile','account']);
  const usable=s=>!!clean(s)&&clean(s).length<=200&&!generic.has(clean(s).toLowerCase())&&!/https?:\/\//i.test(s);
  const rect=n=>{const r=n.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)};};
  const key=n=>{
    const parts=[];let p=n;
    for(let i=0;p&&p!==document.body&&i<8;i++,p=p.parentElement){
      parts.unshift([p.tagName,p.id||'',p.getAttribute('class')||'',p.parentElement?[...p.parentElement.children].indexOf(p):0]);
    }
    return JSON.stringify(parts);
  };
  const isHeader=n=>{const r=n.getBoundingClientRect();return visible(n)&&r.width>0&&r.height>0&&r.width<=200&&r.height<=160&&r.y>=0&&r.y<160&&r.x>=innerWidth*.60;};
  const candidateNodes=()=>{
    const nodes=[...document.querySelectorAll('img,[class*="avatar"],[class*="Avatar"],[data-testid*="avatar"],[aria-label*="头像"]')].filter(isHeader);
    // An avatar wrapper and its image are one candidate, not two independently chosen targets.
    return nodes.filter(n=>!nodes.some(x=>x!==n&&n.contains(x)&&isHeader(x)));
  };
  const accountAvatar=n=>{for(let p=n,i=0;p&&p!==document.body&&i<5;p=p.parentElement,i++)if(/avatar|头像/i.test(['class','data-testid','aria-label'].map(k=>p.getAttribute(k)||'').join(' ')))return true;return false;};
  try{
    if(!['www.kujiale.com','beta.kujiale.com','yun.kujiale.com','yun-beta.kujiale.com'].includes(location.hostname)||
      location.protocol!=='https:'||location.port)throw Error('Not a supported design origin');
    if(!['inspect','hover'].includes(options.action))throw Error('Invalid identity-read action');
    if(browser!==options.expectedBrowser)throw Error('Connected browser family does not match the selected browser');
    result.workspace=workspace();
    if(options.captureTask)return globalThis.__drawingCaptureFrontendView(options);
    if(options.syncTask)return globalThis.__drawingSyncFrontendConfig(options);
    if(options.navigationTask==='recover-drawing-workspace'){
      if(!options.recoveryAuthorized||document.title!==options.expectedTitle||location.href!==options.recoveryUrl||document.visibilityState!=='visible')throw Error('Recovery requires the selected visible design and matching workbench');
      const epoch=performance.timeOrigin,origin=location.origin;
      const onDesign=()=>performance.timeOrigin===epoch&&location.origin===origin&&document.title===options.expectedTitle&&document.visibilityState==='visible';
      const dialogs=()=>[...document.querySelectorAll('[role="dialog"],.tui-modal-content,.ant-modal-content')].filter(visible);
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      const originalStage=result.workspace.stage;
      const viewLabels=()=>{
        if(workspace().stage!=='drawing-editor')return [];
        const labels=[...document.querySelectorAll('span,div,a,[role="treeitem"]')].filter(exposed);
        const heading=labels.find(n=>text(n)==='视图列表'&&n.getBoundingClientRect().left<innerWidth*.25);
        if(!heading)return [];
        const bottom=heading.getBoundingClientRect().bottom;
        return labels.filter(n=>{
          const r=n.getBoundingClientRect(),label=text(n);
          return r.top>bottom&&r.right<Math.min(400,innerWidth*.32)&&label&&label!=='全部'&&label.length<=120&&
            ![...n.children].some(child=>text(child)===label)&&!n.closest('button,input,select,[role="combobox"]');
        });
      };
      const selectionDistance=n=>{
        for(let p=n,i=0;p&&i<4;p=p.parentElement,i++){
          if(p.getAttribute('aria-selected')==='true'||/\b(?:selected|active|[\w-]+[-_]selected(?:[_-][\w-]+)?)\b/i.test(p.getAttribute('class')||''))return i;
        }
        return Infinity;
      };
      const selectedView=n=>Number.isFinite(selectionDistance(n));
      const originallySelected=viewLabels().filter(selectedView);
      const nearest=Math.min(...originallySelected.map(selectionDistance));
      const names=[...new Set(originallySelected.filter(n=>selectionDistance(n)===nearest).map(text))];
      const lastSelection=globalThis.__drawingLastViewSelection;
      const previousView=names.length===1?names[0]:lastSelection?.epoch===epoch&&names.includes(lastSelection.name)?lastSelection.name:null;
      const targetView=clean(options.expectedViewName)||previousView;
      if(dialogs().length)throw Error('Close or review the current dialog before recovery');
      const existing=globalThis.__drawingAccountDisplayProof;
      const age=Date.now()-existing?.checkedAt;
      const fresh=existing?.documentEpoch===epoch&&existing.companyDisplayName===clean(options.expectedCompanyName)&&age>=0&&age<=30000;
      if(!fresh){
        if(result.workspace.drawingOpen){
          const exits=[...document.querySelectorAll('i.tuipro-topbar-fixed-cancelicon')].filter(exposed);
          if(exits.length!==1)throw Error('Unique observed drawing exit is required to refresh the account');
          (exits[0].closest('button')||exits[0]).click();
          for(let attempt=0;attempt<12&&workspace().drawingOpen&&!dialogs().length&&onDesign();attempt++)await wait(150);
          if(dialogs().length)throw Error('Drawing exit requires review; no confirmation was clicked');
          if(!onDesign()||workspace().drawingOpen)throw Error('Return to the original design could not be verified');
        }
        const avatars=candidateNodes().filter(accountAvatar);
        if(avatars.length!==1)throw Error('Account avatar was not uniquely observed after returning to design');
        const account=await globalThis.__drawingReadFrontendIdentity({...options,navigationTask:undefined,drawingTask:undefined,action:'hover',avatarKey:key(avatars[0])});
        if(!onDesign()||account.status!=='display-name-match')throw Error('The displayed account does not match the original design');
      }
      if(!workspace().drawingOpen){
        for(const navigationTask of ['open-drawing-menu','open-drawing-workspace']){
          if(!onDesign()||dialogs().length)throw Error('Design changed or requires review before reopening drawings');
          const step=await globalThis.__drawingReadFrontendIdentity({...options,navigationTask,action:'hover',drawingTask:'inspect'});
          if(!workspace().drawingOpen&&step.navigationOutcome!=='observed')throw Error(step.error||'Drawing navigation was not observed');
          if(workspace().drawingOpen)break;
        }
      }
      if(!onDesign()||dialogs().length||!workspace().drawingOpen)throw Error('Drawing workspace or document could not be verified');
      for(let attempt=0;attempt<12&&workspace().stage==='drawing-unconfirmed'&&onDesign()&&!dialogs().length;attempt++)await wait(150);
      if(originalStage==='drawing-layout'&&workspace().stage!=='drawing-layout'){
        const layout=document.getElementById('drawings-generate-sheets');
        if(!layout||!exposed(layout))throw Error('The previous drawing layout tab is unavailable');
        layout.click();await wait(500);
        if(!onDesign()||dialogs().length||workspace().stage!=='drawing-layout')throw Error('The previous drawing layout tab could not be reopened');
      }
      let viewRestored=false;
      if(targetView&&workspace().stage==='drawing-editor'){
        const matches=viewLabels().filter(n=>text(n)===targetView);
        if(matches.length!==1)throw Error('Target drawing view is missing or ambiguous: '+targetView);
        if(!selectedView(matches[0]))matches[0].click();
        for(let attempt=0;attempt<12&&!viewLabels().some(n=>text(n)===targetView&&selectedView(n))&&onDesign()&&!dialogs().length;attempt++)await wait(150);
        viewRestored=onDesign()&&!dialogs().length&&viewLabels().some(n=>text(n)===targetView&&selectedView(n));
        if(!viewRestored)throw Error('Target drawing view selection could not be verified: '+targetView);
        globalThis.__drawingLastViewSelection={epoch,name:targetView};
      }
      return {...result,status:'frontend-navigation-observed',navigationTask:options.navigationTask,navigationOutcome:'observed',workspace:workspace(),accountRecovered:true,previousView,targetView,viewRestored};
    }
    if(options.navigationTask){
      const proof=globalThis.__drawingAccountDisplayProof;
      if(!proof||!Number.isFinite(proof.documentEpoch)||new URL(proof.url).origin!==location.origin||proof.documentEpoch!==globalThis.performance?.timeOrigin||proof.companyDisplayName!==clean(options.expectedCompanyName)||!Number.isFinite(proof.checkedAt)||proof.checkedAt>Date.now()||document.title!==options.expectedTitle)throw Error('Refresh and confirm the displayed account and current design before navigation');
      result.accountEvidence={companyDisplayName:proof.companyDisplayName,checkedAt:new Date(proof.checkedAt).toISOString(),sameDocument:true,stale:Date.now()-proof.checkedAt>30000,scope:'navigation-only'};
      if(!['open-drawing-menu','open-drawing-workspace','open-settings'].includes(options.navigationTask))throw Error('Unsupported frontend navigation');
      const label=options.navigationTask==='open-drawing-menu'?'图纸&清单':options.navigationTask==='open-settings'?'设置':'施工图纸';
      const labels=()=>[...document.querySelectorAll('span,div,a,button,[role="menuitem"]')].filter(exposed).map(text);
      const reached=()=>options.navigationTask==='open-drawing-menu'?labels().includes('施工图纸'):options.navigationTask==='open-settings'?labels().includes('切换施工图模板')&&labels().some(t=>/^更新配置(?:\s|$)/.test(t)):workspace().drawingOpen;
      result.navigationExecuted=false;
      if(!reached()){
      const all=[...document.querySelectorAll('span,div,a,button,[role="menuitem"]')].filter(exposed).filter(n=>text(n)===label);
      const matches=all.filter(n=>!all.some(x=>x!==n&&n.contains(x)));
      if(matches.length!==1)throw Error('Observed frontend entry is missing or ambiguous: '+label);
      const leaf=matches[0];
      const toolbarSelector=options.navigationTask==='open-drawing-menu'?'.bim-topBar-drawings-entry':
        options.navigationTask==='open-settings'?'.tuipro-secondary-toolbar-icon-wrapper':null;
      const toolbar=toolbarSelector?leaf.closest(toolbarSelector):null;
      const drop=toolbar?.querySelector('.tuipro-secondary-toolbar-icon-drop');
      if(options.navigationTask==='open-drawing-menu'&&toolbar&&(!drop||!exposed(drop)))throw Error('Drawing toolbar dropdown is not exposed');
      const node=drop&&exposed(drop)?drop:leaf,r=node.getBoundingClientRect();
      for(let p=node,i=0;p&&i<3;p=p.parentElement,i++){for(const type of ['mouseover','mouseenter'])p.dispatchEvent(new MouseEvent(type,{bubbles:type==='mouseover',clientX:r.x+r.width/2,clientY:r.y+r.height/2,view:window}));}
      await new Promise(r=>setTimeout(r,250));
      for(const type of ['mousedown','mouseup'])node.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2,view:window}));
      node.click();result.navigationExecuted=true;result.navigationTask=options.navigationTask;await new Promise(r=>setTimeout(r,800));
      }
      if(location.href!==proof.url)throw Error('Frontend navigation changed the URL; re-read the page context');
      result.navigationTask=options.navigationTask;
      result.navigationOutcome=reached()?'observed':'unconfirmed';
    }
    if(options.ratioTask)return await globalThis.__drawingFrontendRatio({options,text,visible,exposed,ratioRows,browser});
    if(options.drawingTask==='inspect'){
      const n=s=>[...document.querySelectorAll(s)].filter(visible);
      result.workspace=workspace();
      const iconEvidence=n('i,svg').filter(x=>/back|return|close|exit|fanhui|guanbi|tuichu/i.test((x.getAttribute('class')||'')+' '+(x.querySelector('use')?.getAttribute('xlink:href')||''))).slice(0,12).map(x=>({classes:x.getAttribute('class'),html:x.parentElement?.outerHTML.slice(0,5000)}));const nav=n('span,div,a,button').filter(x=>['布局图纸','编辑视图','去布局','设置','图纸&清单','返回','退出','模板'].includes(text(x))).filter(x=>![...x.children].some(c=>text(c)===text(x)));
      const entryText=/施工图|企业模板|选择模板|更新配置|^设置$|图纸&清单/;
      const entries=n('span,div,a,button,[role="menuitem"]').filter(exposed).filter(x=>text(x).length<80&&entryText.test(text(x))).filter(x=>![...x.children].some(c=>exposed(c)&&entryText.test(text(c))));
      result.fields=n('input,select,textarea,[role="combobox"],[role="switch"]').filter(x=>!['password','hidden'].includes(x.getAttribute('type'))&&!/password|token|secret|authorization/i.test((x.id||'')+' '+(x.getAttribute('name')||''))).slice(0,50).map(x=>({tag:x.tagName,type:x.getAttribute('type'),value:x.value??null,placeholder:x.getAttribute('placeholder'),label:x.getAttribute('aria-label'),context:text(x.parentElement).slice(0,220)}));
      result.templateControls=n('.tui-select,.ant-select,[role="listbox"]').slice(0,25).map(x=>({text:text(x).slice(0,220),context:text(x.parentElement).slice(0,300),classes:x.getAttribute('class')}));
      result.dialogs=n('[role="dialog"],.ant-modal-content,.tui-modal-content').map(x=>{
        const dialog={text:text(x).slice(0,5000),buttons:[...x.querySelectorAll('button')].filter(visible).map(text)};
        if(!dialog.text.startsWith('批量设置比例'))return dialog;
        const rows=ratioRows(x).map(row=>row.data);
        return {...dialog,ratioRows:rows.slice(0,120),ratioRowsTruncated:rows.length>120};
      });
      return{...result,status:options.navigationTask?'frontend-navigation-observed':'frontend-drawing-observed',title:document.title,text:text(document.body).slice(0,14000),viewEntries:n('span,div,a').filter(exposed).filter(x=>['厨卫柜体图纸','厨卫图纸','全屋家具柜体图纸','全屋家具空间图纸','平面布置图','编辑视图'].includes(text(x))).filter(x=>![...x.children].some(c=>text(c)===text(x))).map(x=>({label:text(x),classes:x.getAttribute('class'),html:x.parentElement?.parentElement?.outerHTML.slice(0,4500)})),renderSurfaces:n('canvas,svg').filter(exposed).filter(x=>{const r=x.getBoundingClientRect();return r.width>=200&&r.height>=150;}).map(x=>({tag:x.tagName,id:x.id,classes:x.getAttribute('class'),bounds:rect(x),width:x.getAttribute('width'),height:x.getAttribute('height'),parents:(()=>{const a=[];for(let p=x.parentElement,i=0;p&&p!==document.body&&i<4;p=p.parentElement,i++)a.push({tag:p.tagName,classes:p.getAttribute('class'),id:p.id});return a;})(),strokeColors:x.tagName.toLowerCase()==='svg'?[...x.querySelectorAll('path,line,polyline,polygon')].slice(0,5000).reduce((a,n)=>{const c=n.getAttribute('stroke')||getComputedStyle(n).stroke;if(c&&c!=='none')a[c]=(a[c]||0)+1;return a;},{}):null})),navigationCandidates:entries.slice(0,35).map(x=>({label:text(x),tag:x.tagName,classes:x.getAttribute('class'),bounds:rect(x),ancestors:(()=>{const a=[];for(let p=x,i=0;p&&p!==document.body&&i<5;p=p.parentElement,i++)a.push({tag:p.tagName,classes:p.getAttribute('class'),role:p.getAttribute('role'),html:i===3?p.outerHTML.slice(0,9000):undefined});return a;})(),html:(x.closest('.tuipro-secondary-toolbar-item')||x.parentElement)?.outerHTML.slice(0,3000)})),iconEvidence,navigationEvidence:nav.slice(0,20).map(x=>({label:text(x),html:x.parentElement?.parentElement?.outerHTML.slice(0,6000)})),buttons:n('button,[role="button"],a').map(x=>({label:text(x).slice(0,100),title:x.getAttribute('title'),ariaLabel:x.getAttribute('aria-label'),disabled:!!x.disabled})).filter(x=>x.label||x.title||x.ariaLabel).slice(0,130),images:n('img').slice(0,40).map(x=>({alt:x.alt,title:x.getAttribute('title'),classes:x.getAttribute('class'),bounds:rect(x)})),labels:n('[title],[aria-label]').slice(0,100).map(x=>({label:text(x).slice(0,100),title:x.getAttribute('title'),ariaLabel:x.getAttribute('aria-label'),classes:x.getAttribute('class')})),frames:n('iframe').map(x=>({title:x.title,src:(()=>{try{const u=new URL(x.src,location.href);return u.origin+u.pathname}catch{return null}})()}))};
    }
    if(options.expectedCompanyName!==undefined&&(!options.expectedCompanyName?.trim()||options.expectedCompanyName.length>200))throw Error('Invalid expected company display name');
    const nodes=candidateNodes();
    result.avatarCandidates=nodes.map(n=>({avatarKey:key(n),accountAvatar:accountAvatar(n),tag:n.tagName,id:n.id||null,classes:n.getAttribute('class')||'',title:n.getAttribute('title'),ariaLabel:n.getAttribute('aria-label'),alt:n.getAttribute('alt'),bounds:rect(n)})).slice(0,30);
    if(options.action==='inspect')return{...result,status:'identity-inspected',candidateCount:nodes.length};
    if(!options.avatarKey)throw Error('Inspect first and select the observed avatarKey');
    const matches=nodes.filter(n=>key(n)===options.avatarKey);
    if(matches.length!==1)throw Error('Observed avatar no longer uniquely identifies a header element; inspect again');
    const avatar=matches[0];
    const titles=()=>{
      const values=[];let n=avatar;
      for(let i=0;n&&n!==document.body&&i<3;i++,n=n.parentElement){
        if(!isHeader(n))break;
        const value=n.getAttribute('title');if(usable(value))values.push({source:'avatar-title',text:clean(value),bounds:rect(n)});
      }
      return values;
    };
    const tooltipNodes=()=>[...document.querySelectorAll('[role="tooltip"],[class*="tooltip"],[class*="Tooltip"]')].filter(visible);
    const before=new Set(tooltipNodes());
    const originalUrl=location.href;
    try{
      // Mouse events reveal the same UI account label described by the user; no clicks or navigation.
      for(const type of ['pointerover','mouseover','mouseenter'])avatar.dispatchEvent(new MouseEvent(type,{bubbles:type!=='mouseenter',cancelable:true,view:window}));
      await new Promise(resolve=>setTimeout(resolve,800));
      if(location.href!==originalUrl||!avatar.isConnected||!isHeader(avatar))throw Error('Design page or avatar changed during hover');
      result.evidence=titles();
      const described=new Set();let owner=avatar;
      for(let i=0;owner&&i<3;i++,owner=owner.parentElement)for(const id of (owner.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean))described.add(id);
      const a=avatar.getBoundingClientRect();
      const accountIds=[];
      // Observed on the real design toolbar: the account name is in a custom menu, not a tooltip.
      for(const n of [...document.querySelectorAll('[class*="TopBar-account-name_"]')].filter(visible)){
        const t=text(n),r=n.getBoundingClientRect();
        const nearby=r.x+r.width>=a.x-200&&r.x<=a.x+a.width+160&&r.y>=0&&r.y<=a.y+a.height+180;
        if(usable(t)&&nearby){
          result.evidence.push({source:'avatar-account-menu',text:t,selector:'[class*="TopBar-account-name_"]',bounds:rect(n)});
          const root=n.parentElement?.parentElement;
          for(const idNode of [...(root?.querySelectorAll('[class*="TopBar-account-id_"]')||[])].filter(visible)){
            const raw=text(idNode),match=/^ID\s*[:：]\s*([A-Za-z0-9_-]{1,100})$/i.exec(raw),ir=idNode.getBoundingClientRect();
            if(match&&Math.abs(ir.x-r.x)<=50&&ir.y>=r.y&&ir.y<=r.y+r.height+60)accountIds.push({id:match[1],source:'avatar-account-menu-id',text:raw,selector:'[class*="TopBar-account-id_"]',bounds:rect(idNode)});
          }
        }
      }
      for(const n of tooltipNodes()){
        const t=text(n),r=n.getBoundingClientRect();
        const nearby=r.x+r.width>=a.x-160&&r.x<=a.x+a.width+160&&r.y>=0&&r.y<=a.y+a.height+180;
        if(usable(t)&&(described.has(n.id)||(!before.has(n)&&nearby)))result.evidence.push({source:described.has(n.id)?'avatar-describedby':'new-nearby-tooltip',text:t,bounds:rect(n)});
      }
      const names=[...new Set(result.evidence.map(e=>e.text))];result.displayNameCandidates=names;
      const expected=clean(options.expectedCompanyName);
      // Names are not searched in the rest of the page; only evidence attached to the chosen avatar counts.
      if(names.length===1){
        result.companyDisplayName=names[0];
        const ids=[...new Set(accountIds.map(e=>e.id))];
        if(ids.length===1){result.visibleAccountId=ids[0];result.accountIdEvidence=accountIds.find(e=>e.id===ids[0]);}
        if(options.expectedCompanyName===undefined)result.status='identity-read';
        else {result.displayNameMatch=names[0]===expected;result.status=result.displayNameMatch?'display-name-match':'display-name-mismatch';}
        globalThis.__drawingAccountDisplayProof={url:location.href,documentEpoch:globalThis.performance?.timeOrigin,checkedAt:Date.now(),companyDisplayName:result.companyDisplayName,visibleAccountId:result.visibleAccountId};
      }
      return result;
    }finally{
      for(const type of ['pointerout','mouseout','mouseleave'])if(avatar.isConnected)avatar.dispatchEvent(new MouseEvent(type,{bubbles:type!=='mouseleave',cancelable:true,view:window}));
    }
  }catch(error){return{...result,status:'identity-read-failed',error:error.message};}
};
// Sheet and folder UI workflow. One confirmation commits the verified dialog draft.
globalThis.__drawingFrontendRatio=async function({options,text,visible,exposed,ratioRows,browser}){
  const decode=value=>value==='unset'||value==='1:'?null:value;
  const o={...options,expectedRatio:decode(options.expectedRatio),targetRatio:decode(options.targetRatio),
    expectedSheets:options.expectedSheets?.map(row=>({...row,ratio:decode(row.ratio)})),
    targetSheets:options.targetSheets?.map(row=>({...row,ratio:decode(row.ratio)}))};
  const epoch=performance.timeOrigin;
  const url=location.href;
  const folder=o.scope==='folder';
  const applying=o.ratioTask==='apply';
  const reopening=o.ratioTask==='verify-reopened';
  const signature=value=>JSON.stringify(value);
  const within=(row,path)=>row.path.length>path.length&&signature(row.path.slice(0,path.length))===signature(path);
  const binding=signature([epoch,url,document.title,o.scope,o.keepUnset,o.sheetPath,o.expectedRatio,o.targetRatio,o.expectedSheets,o.targetSheets]);
  const state=globalThis.__drawingRatioOperations??={requests:new Map(),busy:false};
  const result={status:'ratio-blocked',documentEpoch:epoch,browser,title:document.title,sheetPath:o.sheetPath,scope:folder?'folder':'sheet',confirmationAttempted:false,verified:false,persistenceVerified:false};
  const shown=(root,selector)=>[...root.querySelectorAll(selector)].filter(visible);
  const dialogs=()=>{
    const all=shown(document,'[role="dialog"],.ant-modal-content,.tui-modal-content');
    return all.filter(n=>!all.some(x=>x!==n&&n.contains(x)));
  };
  const ratioDialog=()=>{
    const all=dialogs();
    if(!all.length)return null;
    if(all.length!==1||!text(all[0]).startsWith('批量设置比例'))throw Error('Another dialog is open');
    return all[0];
  };
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const awaitState=async read=>{
    const expires=Date.now()+2500;
    do{const value=read();if(value)return value;await wait(100);}while(Date.now()<expires);
    throw Error('The expected page state did not appear');
  };
  const click=async (node,kind)=>{
    if(folder&&!exposed(node))node?.scrollIntoView?.({block:'nearest'});
    if(!exposed(node)||node.disabled||node.getAttribute('aria-disabled')==='true')throw Error('Control is unavailable or obscured');
    await globalThis.__drawingRatioInput(node,kind);
  };
  const layoutTabs=()=>shown(document,'[id="drawings-generate-sheets"]').filter(exposed);
  const ensureLayout=async()=>{
    const layouts=layoutTabs();
    if(layouts.length===1&&layouts[0].classList.contains('selected'))return;
    const editors=shown(document,'[id="drawings-edit-views"]').filter(node=>exposed(node)&&node.classList.contains('selected'));
    const layout=layouts[0];
    if(layouts.length!==1||editors.length!==1||layout.parentElement!==editors[0].parentElement||
        text(layout)!=='布局图纸'||layout.disabled||layout.getAttribute('aria-disabled')==='true')throw Error('A unique Layout Drawings switch is required in the current drawing workspace');
    layout.click();
    await awaitState(()=>{
      if(location.href!==url||document.title!==o.expectedTitle)throw Error('The design changed while opening Layout Drawings');
      if(dialogs().length)throw Error('A dialog appeared while opening Layout Drawings');
      const tabs=layoutTabs();
      return tabs.length===1&&tabs[0].classList.contains('selected');
    });
    result.layoutOpenedByTool=true;
  };
  const open=async()=>{
    await ensureLayout();
    const icon=await awaitState(()=>{
      if(location.href!==url||document.title!==o.expectedTitle)throw Error('The design changed before opening the ratio dialog');
      if(dialogs().length)throw Error('A dialog is already open');
      const icons=shown(document,'svg').filter(x=>x.querySelector('use')?.getAttribute('xlink:href')==='#icon-piliangtiaozhengbili');
      const control=icons.length===1&&icons[0].closest('i[class*="RightFunctionPanel-adjustyButton"]');
      return control&&exposed(control)&&control;
    });
    await click(icon,'open');
    return awaitState(ratioDialog);
  };
  const button=(dialog,label)=>{
    const matches=shown(dialog,'button').filter(x=>text(x)===label);
    if(matches.length!==1)throw Error('Expected ratio dialog button is missing or ambiguous: '+label);
    return matches[0];
  };
  const indexRows=dialog=>{
    const stack=[];
    return ratioRows(dialog,folder).map(row=>{
      const depth=row.data.depth;
      if(depth===null||depth>stack.length)throw Error('Visible ratio tree hierarchy is incomplete');
      stack.length=depth;
      stack.push(row.data.name);
      return {...row,path:[...stack]};
    });
  };
  const uniqueAt=(rows,path)=>{
    const matches=rows.filter(row=>JSON.stringify(row.path)===JSON.stringify(path));
    if(matches.length>1)throw Error('The ratio tree path is ambiguous');
    return matches[0];
  };
  const locate=async dialog=>{
    for(let depth=1;depth<o.sheetPath.length;depth++){
      const path=o.sheetPath.slice(0,depth);
      const parent=uniqueAt(indexRows(dialog),path);
      if(!parent?.expander||parent.leaf)throw Error('Target folder is missing or does not have an observed expand control');
      const next=o.sheetPath.slice(0,depth+1);
      if(!uniqueAt(indexRows(dialog),next)){
        const alreadyExpanded=indexRows(dialog).some(row=>within(row,path));
        if(alreadyExpanded)throw Error('Target is missing under the expanded folder');
        await click(parent.expander,'expand');
        try{await awaitState(()=>uniqueAt(indexRows(dialog),next));}catch(error){
          result.unresolvedPath=next;
          result.observedChildren=indexRows(dialog).filter(row=>within(row,path)).slice(0,20).map(row=>row.path);
          throw error;
        }
      }
    }
    const target=uniqueAt(indexRows(dialog),o.sheetPath);
    if(folder){
      if(!target?.expander||target.leaf)throw Error('Target must be an expandable folder');
      const expanded=new Set();
      while(true){
        const rows=indexRows(dialog);
        const branches=rows.filter(row=>row.expander&&(within(row,o.sheetPath)||signature(row.path)===signature(o.sheetPath)));
        const branch=branches.find(row=>!expanded.has(signature(row.path)));
        if(!branch)break;
        if(expanded.size>=24)throw Error('Folder contains too many branches for one confirmation');
        uniqueAt(rows,branch.path);
        if(!rows.some(row=>within(row,branch.path))){
          await click(branch.expander,'expand');
          await awaitState(()=>indexRows(dialog).some(row=>within(row,branch.path)));
        }
        expanded.add(signature(branch.path));
      }
      const children=indexRows(dialog).filter(row=>row.leaf&&within(row,o.sheetPath));
      if(!children.length||children.length>36)throw Error('Folder must contain between 1 and 36 rendered sheets');
      if(new Set(children.map(row=>signature(row.path))).size!==children.length)throw Error('Folder sheet paths are ambiguous');
      return children;
    }
    if(!target?.leaf||!target.input)throw Error('Target must be a visible single sheet with a ratio input');
    return [target];
  };
  const snapshot=dialog=>indexRows(dialog).map(row=>({path:row.path,ratio:row.data.ratio,paper:row.data.paper}));
  const sheetValues=rows=>rows.map(({path,data})=>({path,ratio:data.ratio}));
  const normalized=rows=>rows.map(({path,ratio})=>[signature(path),ratio]).sort(([a],[b])=>a.localeCompare(b));
  const equalSheets=(left,right)=>signature(normalized(left))===signature(normalized(right));
  const validRatio=value=>typeof value==='string'&&/^1:[1-9]\d{0,5}$/.test(value);
  const supportedRatio=value=>value===null||validRatio(value);
  if(state.busy)return {...result,error:'Another ratio operation is running'};
  let ownedDialog=null;
  let receipt=null;
  let stage='validate';
  state.busy=true;
  try{
    if(typeof globalThis.__drawingRatioInput!=='function')throw Error('Reload the browser extension to enable ratio input');
    if(!['inspect','apply','verify-reopened'].includes(o.ratioTask)||document.title!==o.expectedTitle||
        !Array.isArray(o.sheetPath)||o.sheetPath.length<(folder?1:2)||o.sheetPath.length>8||o.sheetPath.some(x=>typeof x!=='string'||!x.trim()||x.length>160))throw Error('Current design title and an exact drawing path are required');
    const savedIds=[...new URL(url).searchParams].filter(([k,v])=>/^(designid|planid)$/i.test(k)&&v);
    if(savedIds.length===1){
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(location.origin+'|'+savedIds[0][0].toLowerCase()+'|'+savedIds[0][1]));
      result.designRef=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
    }
    if(reopening&&(!result.designRef||result.designRef!==o.designRef||!Number.isFinite(o.documentEpoch)||o.documentEpoch===epoch))throw Error('Reopen the same saved design in a new document before verifying persistence');
    if(applying){
      if(o.documentEpoch!==epoch||!/^[A-Za-z0-9_-]{8,100}$/.test(o.requestId||'')||
          (!folder&&(!supportedRatio(o.expectedRatio)||!validRatio(o.targetRatio)||o.expectedRatio===o.targetRatio)))throw Error('A fresh document binding, request ID and distinct numeric ratios are required');
      const existing=state.requests.get(o.requestId);
      if(existing){
        if(existing.binding!==binding)throw Error('Request ID is already bound to a different change');
        return {...existing.result,replayed:false};
      }
      if(state.requests.size>=60)throw Error('Ratio request history is full; inspect a fresh design document');
      if(ratioDialog())throw Error('Close the existing ratio dialog to discard any manual draft before applying');
    }
    stage='open';
    let dialog=ratioDialog();
    if(!dialog){dialog=await open();ownedDialog=dialog;}
    result.dialogOpenedByTool=!!ownedDialog;
    stage='locate';
    const targets=await locate(dialog);
    const originals=sheetValues(targets);
    const original=targets[0].data.ratio;
    if(folder)result.currentSheets=originals;else result.currentRatio=original;
    const before=snapshot(dialog);
    if(!applying){
      if(reopening&&(folder?!equalSheets(originals,o.expectedSheets):original!==o.expectedRatio))throw Error('Reopened design does not contain the expected ratios');
      if(ownedDialog){
        ownedDialog=null;
        await click(button(dialog,'取消'),'cancel');
        await awaitState(()=>!ratioDialog());
        result.dialogClosedByTool=true;
      }
      return {...result,status:reopening?'ratio-persistence-verified':'ratio-observed',visibleRows:before.length,persistenceVerified:reopening};
    }
    if(folder?!equalSheets(originals,o.expectedSheets):original!==o.expectedRatio)throw Error('The observed ratios differ from the expected original values');
    const unset=targets.filter(row=>!validRatio(row.data.ratio));
    if(unset.length&&(!folder||!o.keepUnset||unset.some(row=>row.data.ratio!==null||row.input?.value!==''||!/^1:\s*请设置$/.test(row.data.ratioText))))throw Error('At least one original ratio is unset or ambiguous and cannot be safely restored');
    const writable=originals.filter(row=>validRatio(row.ratio));
    if(!writable.length)throw Error('No numeric ratios are available for a reversible change');
    if(unset.length)result.keptUnset=sheetValues(unset);
    const desired=folder&&o.targetSheets?o.targetSheets:writable.map(({path})=>({path,ratio:o.targetRatio}));
    const targetMap=new Map(desired.map(({path,ratio})=>[signature(path),ratio]));
    if(targetMap.size!==writable.length||writable.some(({path})=>!validRatio(targetMap.get(signature(path)))))throw Error('Specify a numeric target for every writable sheet');
    const changes=writable.filter(row=>targetMap.get(signature(row.path))!==row.ratio);
    if(!changes.length)return {...result,status:'ratio-verified',verified:true,changedSheets:0};
    stage='edit';
    const applied=new Map();
    const expectedRows=()=>before.map(row=>applied.has(signature(row.path))?{...row,ratio:applied.get(signature(row.path))}:row);
    for(const row of changes){
      const input=uniqueAt(indexRows(dialog),row.path)?.input;
      const ratio=targetMap.get(signature(row.path));
      const value=ratio.slice(2);
      if(!input||input.disabled||input.readOnly)throw Error('Target ratio input is not editable');
      if(!exposed(input))input.scrollIntoView?.({block:'nearest'});
      try{await awaitState(()=>exposed(input));}catch(error){
        const r=input.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        result.obscuredBy=hit?.getAttribute('class')||hit?.tagName||null;
        throw error;
      }
      stage='input';
      await globalThis.__drawingRatioInput(input,'fill',value);
      applied.set(signature(row.path),ratio);
      stage='draft-readback';
      await awaitState(()=>signature(snapshot(dialog))===signature(expectedRows())&&uniqueAt(indexRows(dialog),row.path)?.input?.getAttribute('value')===value);
    }
    if(folder)button(dialog,'确认').scrollIntoView?.({block:'nearest'});
    stage='confirm';
    if(location.href!==url||document.title!==o.expectedTitle||ratioDialog()!==dialog)throw Error('The design or ratio dialog changed before confirmation');
    const confirm=button(dialog,'确认');
    if(!exposed(confirm)||confirm.disabled||confirm.getAttribute('aria-disabled')==='true')throw Error('Ratio confirmation is unavailable');
    result.confirmationAttempted=true;
    receipt={binding,result:{...result,status:'ratio-unconfirmed'}};
    state.requests.set(o.requestId,receipt);
    await click(confirm,'confirm');
    ownedDialog=null;
    await awaitState(()=>!ratioDialog());
    stage='verify';
    dialog=await open();
    ownedDialog=dialog;
    const after=await locate(dialog);
    if(signature(snapshot(dialog))!==signature(expectedRows()))throw Error('Fresh dialog does not match the expected scoped change');
    const values=folder?{currentSheets:sheetValues(after),originalSheets:originals}:{currentRatio:after[0].data.ratio,originalRatio:original};
    receipt.result={...result,...values,status:'ratio-verified',changedSheets:changes.length,verified:true};
    return receipt.result;
  }catch(error){
    const blocked={...result,status:result.confirmationAttempted?'ratio-unconfirmed':'ratio-blocked',stage,error:error.message};
    if(receipt)receipt.result=blocked;
    return blocked;
  }finally{
    try{if(ownedDialog&&ratioDialog()===ownedDialog&&(!result.confirmationAttempted||stage==='verify'))await click(button(ownedDialog,'取消'),'cancel');}catch{/* No second confirmation or unrelated interaction. */}
    state.busy=false;
  }
};

// BEGIN GENERATED FRONTEND CONFIG SYNC
// Export only the currently exposed drawing canvas. No app internals, browser tabs or unrelated windows.
globalThis.__drawingCaptureFrontendView=async function(o){
 const result={status:'frontend-capture-blocked',captured:false,effectVerified:false,saved:false,published:false,documentVisibility:document.visibilityState,platformCapture:{runtimeReload:typeof globalThis.chrome?.runtime?.reload==='function',debugger:typeof globalThis.chrome?.debugger?.attach==='function',tabsCapture:typeof globalThis.chrome?.tabs?.captureVisibleTab==='function'}};
 try{
  const proof=globalThis.__drawingAccountDisplayProof;result.bindingDiagnostics={hasProof:!!proof,epochMatch:proof?.documentEpoch===performance.timeOrigin,nameMatch:proof?.companyDisplayName===o.expectedCompanyName?.trim(),titleMatch:document.title===o.expectedTitle};
  if(!proof||new URL(proof.url).origin!==location.origin||proof.documentEpoch!==performance.timeOrigin||proof.companyDisplayName!==o.expectedCompanyName?.trim()||document.title!==o.expectedTitle)throw Error('Confirm the displayed account and design document before capture: '+JSON.stringify(result.bindingDiagnostics));
  const visible=n=>{if(!n?.getClientRects().length)return false;const r=n.getBoundingClientRect();if(r.width<=0||r.height<=0||r.x+r.width<=0||r.y+r.height<=0||r.x>=innerWidth||r.y>=innerHeight)return false;for(let p=n;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')return false;}return true;};
  const exposed=n=>{if(!visible(n))return false;const r=n.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return!!top&&(top===n||n.contains(top)||(top!==document.body&&top!==document.documentElement&&top.contains(n)));};
  if([...document.querySelectorAll('[role="dialog"],.tui-modal-content,.ant-modal-content')].some(visible))throw Error('Close the dialog before capturing a drawing');
  const candidates=[...document.querySelectorAll('canvas')].filter(exposed).filter(n=>n.closest('[id^="scene2d-"],[id^="scene-2d-"]')&&n.getBoundingClientRect().width>=200&&n.getBoundingClientRect().height>=150&&n.width>0&&n.height>0);
  if(candidates.length!==1)throw Error('One exposed drawing canvas is required');
  const source=candidates[0],r=source.getBoundingClientRect();
  if(o.captureTask==='inspect')return{...result,status:'frontend-capture-ready',documentEpoch:performance.timeOrigin,sceneId:source.closest('[id^="scene2d-"],[id^="scene-2d-"]').id,bounds:{x:r.x,y:r.y,width:r.width,height:r.height},viewport:{width:innerWidth,height:innerHeight,devicePixelRatio:globalThis.devicePixelRatio||1},accountEvidence:{companyDisplayName:proof.companyDisplayName,checkedAt:new Date(proof.checkedAt).toISOString(),stale:Date.now()-proof.checkedAt>30000,sameDocument:true,identityVerified:false}};
  const output=document.createElement('canvas'),ratio=Math.min(1,1280/Math.max(source.width,source.height));
  output.width=Math.round(source.width*ratio);output.height=Math.round(source.height*ratio);
  const context=output.getContext('2d',{willReadFrequently:true});if(!context)throw Error('Canvas export is unavailable');
  await new Promise(resolve=>{let done=false;const finish=()=>{if(!done){done=true;resolve();}};setTimeout(finish,500);requestAnimationFrame(finish);});
  context.drawImage(source,0,0,output.width,output.height);
  const pixels=context.getImageData(0,0,output.width,output.height).data;let red=0,ink=0,opaque=0,different=false;
  for(let i=0;i<pixels.length;i+=4){if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2]||pixels[i+3]!==pixels[3])different=true;if(pixels[i+3]<20)continue;opaque++;if(pixels[i]<245||pixels[i+1]<245||pixels[i+2]<245)ink++;if(pixels[i]>180&&pixels[i+1]<100&&pixels[i+2]<100)red++;}
  if(!opaque)throw Error('Canvas export is transparent; no drawing pixels were captured');
  if(!different)throw Error('Canvas export is a uniform frame; rendered geometry was not captured');
  let image=output.toDataURL('image/png');for(const q of [.8,.6,.4]){if(image.length<=200000)break;image=output.toDataURL('image/jpeg',q);}
  if(image.length>200000)throw Error('Canvas export exceeds the bounded bridge response size');
  return{...result,status:'frontend-view-captured',captured:true,title:document.title,readAt:new Date().toISOString(),sceneId:source.closest('[id^="scene2d-"],[id^="scene-2d-"]').id,bounds:{x:r.x,y:r.y,width:r.width,height:r.height},imageWidth:output.width,imageHeight:output.height,imageDataUrl:image,pixelSummary:{opaquePixels:opaque,nonWhitePixels:ink,redPixels:red},accountEvidence:{companyDisplayName:proof.companyDisplayName,checkedAt:new Date(proof.checkedAt).toISOString(),stale:Date.now()-proof.checkedAt>30000,sameDocument:true,identityVerified:false}};
 }catch(error){return{...result,error:error.message};}
};

// Fixed configuration refresh in the customer's drawing workspace. Never switches templates or publishes.
globalThis.__drawingSyncFrontendConfig=async function(o){
 const result={status:'frontend-sync-blocked',configurationUpdated:false,effectVerified:false,saved:false,published:false,executed:false};
 const text=n=>(n?.innerText||n?.textContent||'').trim().replace(/\s+/g,' '),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const visible=n=>!!n?.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
 const exposed=n=>{if(!visible(n))return false;const r=n.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return!!top&&(top===n||n.contains(top)||(top!==document.body&&top!==document.documentElement&&top.contains(n)));};
 const nodes=(s,root=document)=>[...root.querySelectorAll(s)].filter(visible);
 const dialogs=()=>{const a=nodes('[role="dialog"],.tui-modal-content,.ant-modal-content');return a.filter(n=>!a.some(x=>x!==n&&n.contains(x)));};
 const templateDialog=()=>dialogs().filter(n=>text(n).startsWith('切换施工图模板')&&text(n).includes('当前使用的是「'));
 const click=n=>{const r=n.getBoundingClientRect();for(const type of ['mousedown','mouseup'])n.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:r.x+r.width/2,clientY:r.y+r.height/2,view:window}));n.click();};
 const brief=()=>dialogs().map(n=>({text:text(n).slice(0,4000),buttons:nodes('button',n).map(text),checkboxes:nodes('input[type="checkbox"],[role="checkbox"]',n).map(x=>({checked:typeof x.checked==='boolean'?x.checked:x.getAttribute('aria-checked'),label:text(x.closest('label')||x.parentElement),html:x.parentElement?.outerHTML?.slice(0,2500)}))}));
 const isSuccess=t=>/^(?:配置更新成功|更新配置成功|更新成功|配置已更新|配置更新完成|成功应用最新配置)[！!。]?$/.test(t);
 const records=globalThis.__drawingFrontendSyncRecords||(globalThis.__drawingFrontendSyncRecords=new Map());
 let record;
 try{
  if(!['inspect','update','confirm','verify'].includes(o.syncTask)||!/^[A-Za-z0-9_-]{8,100}$/.test(o.requestId||''))throw Error('Unsupported frontend refresh task');
  if(o.expectedDesignOrigin&&location.origin!==o.expectedDesignOrigin)throw Error('Design environment mismatch; never substitute a beta or production tab');
  let proof=globalThis.__drawingAccountDisplayProof;
  if(!proof||new URL(proof.url).origin!==location.origin||proof.documentEpoch!==performance.timeOrigin||proof.companyDisplayName!==o.expectedCompanyName?.trim()||document.title!==o.expectedTitle)throw Error('The account display, document and design must be confirmed first');
  if(o.syncTask==='inspect'&&!records.get(o.requestId)?.attempted&&Date.now()-proof.checkedAt>120000){
   if(dialogs().length)throw Error('Close the current dialog before the account refresh navigation');
   const exits=nodes('i.tuipro-topbar-fixed-cancelicon').filter(exposed);if(exits.length!==1)throw Error('Unique observed drawing exit is required to refresh the account');
   click(exits[0].closest('button')||exits[0]);await wait(900);if(dialogs().length)throw Error('Drawing exit requires review; no confirmation was clicked');
   const inspect=await globalThis.__drawingReadFrontendIdentity({...o,syncTask:undefined,action:'inspect',drawingTask:undefined});const avatars=inspect.avatarCandidates?.filter(x=>x.accountAvatar);if(avatars?.length!==1)throw Error('Account avatar was not uniquely observed after returning to design');
   const account=await globalThis.__drawingReadFrontendIdentity({...o,syncTask:undefined,action:'hover',avatarKey:avatars[0].avatarKey,drawingTask:undefined});if(account.status!=='display-name-match')throw Error('Displayed account does not match after refresh');
   for(const navigationTask of ['open-drawing-menu','open-drawing-workspace']){const nav=await globalThis.__drawingReadFrontendIdentity({...o,syncTask:undefined,navigationTask,action:'hover',drawingTask:'inspect'});if(nav.navigationOutcome!=='observed'&&navigationTask!=='open-drawing-workspace')throw Error('Drawing navigation was not observed');}
   await wait(1200);proof=globalThis.__drawingAccountDisplayProof;
  }
  result.accountEvidence={companyDisplayName:proof.companyDisplayName,checkedAt:new Date(proof.checkedAt).toISOString(),stale:Date.now()-proof.checkedAt>30000,sameDocument:true,identityVerified:false};
  const binding=JSON.stringify([location.href,performance.timeOrigin,o.expectedBrowser,o.expectedCompanyName,o.expectedTitle,o.expectedTemplateName,o.expectedDesignOrigin||null,o.expectedConfigUpdatedAt||null]);
  record=records.get(o.requestId);if(record&&record.binding!==binding)throw Error('Refresh request target changed');
  if(o.syncTask==='inspect'){
   if(record?.attempted)return{...result,...record.result,executed:false,phase:record.phase,dialogs:brief()};
   let ds=templateDialog();
   if(!ds.length){
    if(record?.templateOpenAttempted)return{...result,status:'frontend-sync-unconfirmed',phase:record.phase,dialogs:brief()};
    if(dialogs().length)throw Error('Close the unrelated dialog before inspecting the current template');
    const nav=await globalThis.__drawingReadFrontendIdentity({...o,syncTask:undefined,navigationTask:'open-settings',action:'hover',drawingTask:'inspect'});
    if(nav.navigationOutcome!=='observed')throw Error(nav.error||'Settings menu was not observed');
    const candidates=nodes('div,span,a,button').filter(exposed).filter(n=>text(n)==='切换施工图模板'),leaves=candidates.filter(n=>!candidates.some(x=>x!==n&&n.contains(x)));
    if(leaves.length!==1)throw Error('Unique observed template-view entry required');
    record={binding,phase:'template-dialog-open-attempted',templateOpenAttempted:true,attempted:false};records.set(o.requestId,record);click(leaves[0].closest('.tuipro-selectmenu-icon-item-wrapper-incontext')||leaves[0]);
    for(let i=0;i<30&&!ds.length;i++){await wait(100);ds=templateDialog();}
    if(!ds.length)return{...result,status:'frontend-sync-unconfirmed',phase:record.phase,dialogs:brief()};
   }
   if(ds.length!==1)throw Error('Current template dialog is ambiguous');
   const raw=text(ds[0]),name=/当前使用的是「([^」]+)」/.exec(raw)?.[1],enterprise=raw.split('企业模板')[1]?.split('行业模板')[0];
   if(name!==o.expectedTemplateName||!enterprise?.includes(name+' 当前'))throw Error('Current target enterprise template was not observed');
   if(/已失效/.test(enterprise||''))throw Error('Enterprise template is invalid; inspect its source before switching');
   const updatedAt=/更新于\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(enterprise)?.[1]||null;
   if(o.expectedConfigUpdatedAt&&updatedAt!==o.expectedConfigUpdatedAt)throw Error('Enterprise template version differs from the saved backend version');
   record={binding,phase:'inspected',checkedAt:Date.now(),template:{name,type:'enterprise',updatedAt},attempted:false};records.set(o.requestId,record);
   return{...result,status:'frontend-sync-inspected',template:record.template,dialogs:brief()};
  }
  if(!record)throw Error('Inspect the target enterprise template before refreshing configuration');
  const outcome=()=>{if(record.attempted&&!record.notice){const fresh=record.notices?.find(isSuccess);if(fresh){record.notice=fresh;record.phase='update-observed';}}return({...result,status:record.notice?'frontend-config-update-observed':'frontend-sync-unconfirmed',configurationUpdated:!!record.notice,phase:record.phase,template:record.template,updateNotice:record.notice||null,noticeCandidates:record.notices||[],dialogs:brief()});};
  if(o.syncTask==='verify')return outcome();
  if(o.syncTask==='update'){
   if(record.attempted)return{...outcome(),executed:false,submissionRepeated:false};
   if(!Number.isFinite(proof.checkedAt)||proof.checkedAt>Date.now()||Date.now()-proof.checkedAt>120000)throw Error('Refresh the displayed account before a new configuration update; historical identity is insufficient');
   if(Date.now()-record.checkedAt>120000)throw Error('Template inspection expired; inspect it again before the first update');
   const ds=templateDialog();if(ds.length){if(ds.length!==1)throw Error('Template dialog is ambiguous');const cancel=nodes('button',ds[0]).filter(n=>text(n)==='取消'&&!n.disabled);if(cancel.length!==1)throw Error('Unique template cancel button required');click(cancel[0]);await wait(350);if(templateDialog().length)throw Error('Template dialog did not close; refresh was not submitted');}
   if(dialogs().length)throw Error('Close the unrelated dialog before refreshing configuration');
   const nav=await globalThis.__drawingReadFrontendIdentity({...o,syncTask:undefined,navigationTask:'open-settings',action:'hover',drawingTask:'inspect'});
   if(nav.navigationOutcome!=='observed')throw Error(nav.error||'Settings menu was not observed');
   const leaves=nodes('div,span,a,button,[role="menuitem"]').filter(exposed).filter(n=>/^更新配置(?:\s*有更新)?$/.test(text(n))),small=leaves.filter(n=>!leaves.some(x=>x!==n&&n.contains(x)));
   if(small.length!==1)throw Error('Unique configuration refresh menu item required');
   const target=small[0].closest('.tuipro-selectmenu-icon-item-wrapper-incontext')||small[0];
   record.attempted=true;record.phase='update-click-attempted';record.notices=[];
   const prior=new Set(nodes('div,span,p').map(text).filter(t=>t&&t.length<100));
   const observe=()=>{for(const n of nodes('div,span,p,[role="alert"]')){const t=text(n);if(t.length>100||prior.has(t)||!/更新|配置/.test(t))continue;if(!record.notices.includes(t))record.notices.push(t);if(isSuccess(t)){record.notice=t;record.phase='update-observed';}}};
   record.startWatching=()=>{const observer=new MutationObserver(observe);observer.observe(document.body,{childList:true,subtree:true,characterData:true});setTimeout(()=>observer.disconnect(),60000);};record.startWatching();click(target);result.executed=true;
   for(let i=0;i<35&&!record.notice;i++){await wait(100);observe();if(dialogs().length)break;}
   const dsAfter=dialogs();if(dsAfter.length===1&&text(dsAfter[0]).includes('更新配置')){record.phase='awaiting-confirmation';record.dialogText=text(dsAfter[0]);}
   record.result=outcome();return record.result;
  }
  if(record.phase!=='awaiting-confirmation'||record.confirmAttempted)throw Error('No fresh update confirmation is available; do not resubmit');
  const ds=dialogs();if(ds.length!==1||text(ds[0])!==record.dialogText||/覆盖.*手动|清空|删除/.test(record.dialogText))throw Error('Refresh confirmation is unknown or affects additional work');
  if(o.expectedConfigUpdatedAt){const offered=/最新版本发布于\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(record.dialogText)?.[1];if(offered!==o.expectedConfigUpdatedAt)throw Error('Offered configuration version differs from the saved backend version');}
  if(record.dialogText.includes('全部重新生成')){const options=nodes('input[type="checkbox"],[role="checkbox"]',ds[0]).filter(n=>text(n.closest('label')||n.parentElement)==='全部重新生成');if(options.length!==1||(typeof options[0].checked==='boolean'?options[0].checked:options[0].getAttribute('aria-checked')!=='false')!==false)throw Error('Refresh confirmation is unknown or affects additional work');result.fullRegenerationSelected=false;}
  const buttons=nodes('button',ds[0]).filter(n=>['更新','确定','开始更新'].includes(text(n))&&!n.disabled);if(buttons.length!==1)throw Error('Unique observed update confirmation required');
  record.confirmAttempted=true;record.phase='confirmation-click-attempted';record.startWatching?.();click(buttons[0]);result.executed=true;await wait(800);return outcome();
 }catch(e){return{...result,error:e.message,phase:record?.phase,dialogs:brief()};}
};
