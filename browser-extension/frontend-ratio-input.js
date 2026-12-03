// Native browser clicks for the fixed ratio workflow in the isolated page world.
export async function withFrontendRatioInput({chromeApi,tabId,url,args,run}) {
  const target={tabId,frameIds:[0]};
  const debuggerTarget={tabId};
  const evaluate=(func,args=[])=>chromeApi.scripting.executeScript({target,func,args});
  const command=(method,params)=>chromeApi.debugger.sendCommand(debuggerTarget,method,params);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const tab=await chromeApi.tabs.get(tabId);
  if(!tab.active)throw Error('Keep the target design tab active for browser input');
  await chromeApi.debugger.attach(debuggerTarget,'1.3');
  let finished=false;
  let lastNonce=null;
  try {
    await evaluate(()=>{
      globalThis.__drawingRatioInputPending=null;
      globalThis.__drawingRatioInputAck=null;
      globalThis.__drawingRatioInput=async (element,kind,value)=>{
        const nonce=crypto.randomUUID();
        globalThis.__drawingRatioInputPending={element,kind,value,nonce};
        try{
          const deadline=Date.now()+7000;
          do{
            const ack=globalThis.__drawingRatioInputAck;
            if(ack?.nonce===nonce){if(ack.error)throw Error(ack.error);return;}
            await new Promise(resolve=>setTimeout(resolve,60));
          }while(Date.now()<deadline);
          throw Error('Browser input timed out; inspect before retrying');
        }finally{globalThis.__drawingRatioInputPending=null;}
      };
    });
    const pending=Promise.resolve().then(run).then(value=>({value}),error=>({error})).finally(()=>{finished=true;});
    while(!finished){
      await wait(70);
      const [probe]=await evaluate(expected=>{
        const req=globalThis.__drawingRatioInputPending;
        if(!req)return null;
        const {element,kind,nonce,value}=req;
        const r=element.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        const top=document.elementFromPoint(x,y);
        const modal=element.closest('.tui-modal-content,.ant-modal-content,[role="dialog"]');
        const dialogOK=modal?.innerText?.trim().startsWith('批量设置比例');
        const label=element.innerText?.trim();
        const match=kind==='open'?element.matches('i[class*="RightFunctionPanel-adjustyButton"]'):
          dialogOK&&(kind==='expand'?element.matches('.tui-table-row-expand-icon:not(.tui-table-row-expand-icon-spaced)'):
            kind==='fill'?expected.ratioTask==='apply'&&element.matches('input.tui-select-input-number')&&
              (value===expected.targetRatio?.slice(2)||expected.targetSheets?.some(sheet=>sheet.ratio.slice(2)===value)):
              kind==='confirm'?expected.ratioTask==='apply'&&element.tagName==='BUTTON'&&label==='确认':
                kind==='cancel'&&element.tagName==='BUTTON'&&label==='取消');
        const valid=location.href===expected.url&&document.title===expected.expectedTitle&&
          (expected.ratioTask!=='apply'||performance.timeOrigin===expected.documentEpoch)&&element.isConnected&&
          element.getClientRects().length&&top&&(top===element||element.contains(top))&&match;
        return {nonce,kind,value,x,y,...(!valid?{error:'The bound ratio control is unavailable or changed'}:{})};
      },[{...args,url}]);
      const req=probe?.result;
      if(!req||req.nonce===lastNonce)continue;
      lastNonce=req.nonce;
      let error=req.error;
      try{
        const current=await chromeApi.tabs.get(tabId);
        if(error||current.url!==url||!current.active)throw Error(error||'The active design tab changed');
        const point={x:req.x,y:req.y};
        await command('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
        await command('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
        if(req.kind==='fill'){
          await command('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2,commands:['selectAll']});
          await command('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
          await command('Input.insertText',{text:req.value});
          await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
          await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
        }
      }catch(e){error=e.message;}
      await evaluate(ack=>{globalThis.__drawingRatioInputAck=ack;},[{nonce:req.nonce,error}]);
    }
    const outcome=await pending;
    if(outcome.error)throw outcome.error;
    return outcome.value;
  } finally {
    await evaluate(()=>{delete globalThis.__drawingRatioInput;delete globalThis.__drawingRatioInputPending;delete globalThis.__drawingRatioInputAck;}).catch(()=>{});
    await chromeApi.debugger.detach(debuggerTarget).catch(()=>{});
  }
}
