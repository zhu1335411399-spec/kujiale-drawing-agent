import {captureFrontendView} from './frontend-capture.js';
import { pageRole } from './pages.js';
import { readDrawingApi } from './read-api.js';
import { readEncryptedConfig } from './read-encrypted-config.js';
import { createLineWorkflow } from './create-line-workflow.js';
import { createCaptureStore } from './capture-store.js';
import { newLineOnly } from './new-line-only.js';
import { createLineDraft } from './create-line-draft.js';
import { loadCustomerConfig } from './load-customer-config.js';
import { readFrontendIdentity } from './frontend-identity.js';
import {frontendAccountReader} from './frontend-account-reader.js';
import { readDrawingPage } from './read-page.js';
import { inspectLineStyleControls } from './inspect-controls.js?build=color-structure-2';
import { readLineStyleOptions } from './read-options.js?build=options-close-fix-2';
import { readLineColorPanel } from './read-color.js?build=color-panel-probe-1';
import { readConfigStructure } from './read-structure.js?build=config-structure-1';
import { createTestLineStyle } from './create-line-style.js';
import { collectPages, browserProfileScope } from './page-check.js';

const hostName = 'com.kujiale.construction_drawing';
const alarmName = 'drawingMcp';
const sites = ['https://www.kujiale.com/*', 'https://beta.kujiale.com/*', 'https://yun.kujiale.com/*', 'https://yun-beta.kujiale.com/*'];
const instanceId = crypto.randomUUID();
let port, polling = false, sequence = 0, generation = 0;
const pending = new Map();
const captureStore = createCaptureStore(chrome);

function openPort() {
  if (port) return port;
  const opened = chrome.runtime.connectNative(hostName);
  port = opened;
  opened.onMessage.addListener(message => {
    const task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id);
    clearTimeout(task.timer);
    message.error ? task.reject(new Error(message.error)) : task.resolve(message.value);
  });
  opened.onDisconnect.addListener(() => {
    const detail = chrome.runtime.lastError?.message || '本机桥接已断开';
    if (port === opened) port = null;
    for (const task of pending.values()) { clearTimeout(task.timer); task.reject(new Error(detail)); }
    pending.clear();
    void chrome.storage.session.set({ bridgeStatus: { connected: false, error: detail, checkedAt: Date.now() } });
  });
  return opened;
}

async function post(route, input) {
  const response = await fetch('http://127.0.0.1:8788/bridge', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, route, instanceId }), signal: AbortSignal.timeout(10000)
  });
  const value = await response.json();
  if (!response.ok || value.error) throw new Error(value.error || 'HTTP bridge failed');
  return value;
}

function postNativeLegacy(route, input) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('本机桥接响应超时')); }, 10000);
    pending.set(id, { resolve, reject, timer });
    try { openPort().postMessage({ id, route, input }); }
    catch (error) { pending.delete(id); clearTimeout(timer); reject(error); }
  });
}

async function readTab(tabId, kind, options = {}) {
  const tab = await chrome.tabs.get(tabId);
  const role = pageRole(tab.url);
  if (!role || (kind !== 'context' && role !== 'config')) throw new Error('目标页面类型不匹配，请重新读取上下文');
  const [probe] = await chrome.scripting.executeScript({
    target: { tabId }, func: readDrawingPage,
    args: [{ kind, name: options.name, offset: options.offset, limit: options.limit }]
  });
  if (kind === 'config' && probe?.result?.role === 'config') {
    const [structure] = await chrome.scripting.executeScript({ target: { tabId }, func: readConfigStructure });
    if (structure?.result) probe.result.pageStructure = structure.result;
    const [inspection] = await chrome.scripting.executeScript({ target: { tabId }, func: inspectLineStyleControls });
    if (inspection?.result) probe.result.controlInspection = inspection.result;
    const cacheKey = 'lineOptions:' + tabId;
    const saved = (await chrome.storage.session.get(cacheKey))[cacheKey];
    if (saved && Date.now() - saved.cachedAt < 300000 && saved.report.url === probe.result.url &&
        saved.report.sourceConfigText === probe.result.identity?.configStatusText) probe.result.optionInspection = saved.report;
    const colorKey = 'lineColor:' + tabId;
    const colorSaved = (await chrome.storage.session.get(colorKey))[colorKey];
    if (colorSaved && Date.now() - colorSaved.cachedAt < 300000 && colorSaved.report.url === probe.result.url &&
        colorSaved.report.sourceConfigText === probe.result.identity?.configStatusText) probe.result.colorInspection = colorSaved.report;
  }
  const current = await chrome.tabs.get(tabId);
  if (current.url !== tab.url || pageRole(current.url) !== role) throw new Error('页面已关闭或跳转，请重新读取上下文');
  if (!probe?.result || pageRole(probe.result.url) !== role) throw new Error('页面读取失败或已跳转');
  return { tabId, ...probe.result };
}

export async function collectLineColor() {
  if (collectingOptions) throw new Error('A collection is already running.');
  collectingOptions = true;
  try {
    const tabs = (await chrome.tabs.query({ url: sites })).filter(tab => pageRole(tab.url) === 'config' && /\/config\/style\/?$/.test(new URL(tab.url).pathname));
    if (tabs.length !== 1) throw new Error('Keep exactly one line-style configuration page open.');
    const tab = tabs[0];
    const key = 'lineColor:' + tab.id;
    await chrome.storage.session.remove(key);
    const [probe] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readLineColorPanel });
    if ((await chrome.tabs.get(tab.id)).url !== tab.url || !probe?.result) throw new Error('Page changed or probe failed.');
    const report = probe.result;
    await chrome.storage.session.set({ [key]: { cachedAt: Date.now(), report } });
    return { readerBuild: report.readerBuild, status: report.status, error: report.error,
      closed: report.closed, valuesUnchanged: report.valuesUnchanged, panelCount: report.panels.length,
      swatchCount: report.panels.reduce((sum, panel) => sum + panel.renderedSwatches.length, 0) };
  } finally { collectingOptions = false; }
}

let collectingOptions = false;
export async function collectLineOptions() {
  if (collectingOptions) throw new Error('Option collection is already running.');
  collectingOptions = true;
  try {
    const tabs = (await chrome.tabs.query({ url: sites })).filter(tab => pageRole(tab.url) === 'config' && /\/config\/style\/?$/.test(new URL(tab.url).pathname));
    if (tabs.length !== 1) throw new Error('Keep exactly one line-style configuration page open in this browser.');
    const tab = tabs[0];
    await chrome.storage.session.remove('lineOptions:' + tab.id);
    const [probe] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readLineStyleOptions });
    const current = await chrome.tabs.get(tab.id);
    if (current.url !== tab.url || !probe?.result) throw new Error('Page changed or collection failed.');
    const report = probe.result;
    await chrome.storage.session.set({ ['lineOptions:' + tab.id]: { cachedAt: Date.now(), report } });
    return { readerBuild: report.readerBuild, status: report.status, valuesUnchanged: report.valuesUnchanged,
      fields: report.fields.map(field => ({ field: field.field, status: field.status, count: field.options?.length || 0, complete: field.complete })) };
  } finally { collectingOptions = false; }
}

export async function perform(task) {
  if(task.operation==='frontend-capture'){if(collectingOptions)throw Error('Another operation is running');collectingOptions=true;try{return await captureFrontendView({chromeApi:chrome,tabId:task.args.tabId,args:task.args});}finally{collectingOptions=false;}}

  if(task.operation==='frontend-account'){
    const args=task.args;if(browserProfileScope().browser!==args.expectedBrowser)throw Error('Connected browser family does not match');
    const value=await frontendAccountReader().read(args.tabId,{force:args.refresh===true});
    if(value.refreshRequired)return{...value,identityVerified:false};
    if(value.companyDisplayName){const match=value.companyDisplayName.trim().replace(/\s+/g,' ')===args.expectedCompanyName.trim().replace(/\s+/g,' ');return{...value,status:match?'display-name-match':'display-name-mismatch',displayNameMatch:match,identityVerified:false};}
    return value;
  }
  if (task.operation === 'frontend-identity') {
    if (collectingOptions) throw new Error('Another operation is running');
    collectingOptions = true;
    try { return await readFrontendIdentity({ chromeApi: chrome, tabId: task.args.tabId, args: task.args }); }
    finally { collectingOptions = false; }
  }
  if (task.operation === 'dimension-reference') {
    if (task.args.action === 'capabilities') return {dimensionColorsVersion:1,dimensionReferenceVersion:1};
    if (collectingOptions) throw new Error('Another operation is running');
    collectingOptions = true;
    try { return await loadCustomerConfig({ chromeApi: chrome, tabId: task.args.tabId, args: {...task.args,styleDomain:'dimension-reference'} }); }
    finally { collectingOptions = false; }
  }
  if (task.operation === 'load-customer-config') {
    if (collectingOptions) throw new Error('Another operation is running');
    collectingOptions = true;
    try { return await loadCustomerConfig({ chromeApi: chrome, tabId: task.args.tabId, args: task.args }); }
    finally { collectingOptions = false; }
  }
  if (task.operation === 'create-line-draft') {
    if (collectingOptions) throw new Error('Another operation is running');
    collectingOptions = true;
    try { return await createLineDraft({ chromeApi: chrome, tabId: task.args.tabId, args: task.args }); }
    finally { collectingOptions = false; }
  }
  if (task.operation === 'new-line-only') {
    if (collectingOptions) throw new Error('Another operation is running');
    collectingOptions = true;
    try {
      const tab = await chrome.tabs.get(task.args.tabId);
      if (pageRole(tab.url) !== 'config') throw new Error('Not a configuration page');
      const [probe] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: newLineOnly, args: [task.args] });
      if (!probe?.result) throw new Error('No result; do not retry');
      return probe.result;
    } finally { collectingOptions = false; }
  }
  if (task.operation === 'capture-api') {
    return captureStore.action(task.args.tabId, task.args.action);
  }
  if (task.operation === 'create-line-workflow') {
    if (collectingOptions) throw new Error('Another browser operation is running');
    collectingOptions = true;
    try { return await createLineWorkflow({ chromeApi: chrome, tabId: task.args.tabId, args: task.args }); }
    finally { collectingOptions = false; }
  }
  if (task.operation === 'api-read') {
    const tab = await chrome.tabs.get(task.args.tabId);
    if (pageRole(tab.url) !== 'config') throw new Error('Target must be a configuration page');
    if (task.args.resource === 'full-config') await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',files:['encrypted-config-page.js']});
    const [probe] = task.args.resource === 'full-config'
      ? await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: () => globalThis.__drawingReadEncryptedConfig() })
      : await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readDrawingApi, args: [task.args] });
    if (task.args.resource === 'full-config' && probe?.result?.error === 'Page common package unavailable') {
      const frames = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, world: 'MAIN', func: () => {
        const registry = window.pubCmnPackages;
        const pkg = registry?.['@qunhe/tools-common'];
        return { origin: location.origin, path: location.pathname,
          hasSession: !!window.g_sessionAccount, registryType: typeof registry,
          commonPackageType: typeof pkg, hasModuleKeys: typeof pkg?.keys === 'function',
          moduleKeys: typeof pkg?.keys === 'function' ? pkg.keys().filter(key => /http/i.test(key)).slice(0, 20) : [],
          isTopFrame: window === window.top };
      } });
      probe.result.frameDiagnostics = frames.map(frame => ({ frameId: frame.frameId, ...frame.result }));
    }
    if ((await chrome.tabs.get(tab.id)).url !== tab.url || !probe?.result) throw new Error('Page changed or API read failed');
    return probe.result;
  }
  if(task.operation==='api-field-probe'){
    const tab=await chrome.tabs.get(task.args.tabId);if(pageRole(tab.url)!=='config')throw Error('Configuration page required');
    if(collectingOptions)throw Error('Another browser operation is running');collectingOptions=true;
    try{await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',files:['api-config-runtime-page.js','api-field-probe-page.js']});const [probe]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:o=>globalThis.__drawingApiFieldProbe(o),args:[task.args]});if(!probe?.result)throw Error('No API probe result; inspect same receipt');return probe.result;}finally{collectingOptions=false;}
  }
  if (task.operation === 'create-line-style') {
    if (collectingOptions) throw new Error('Another browser operation is running');
    collectingOptions = true;
    try { return await createTestLineStyle({ chromeApi: chrome, tabId: task.args.tabId, args: task.args }); }
    finally { collectingOptions = false; }
  }
  if (task.operation === 'context') {
    const tabs = (await chrome.tabs.query({ url: sites })).filter(tab => pageRole(tab.url));
    const pages = await Promise.all(tabs.map(async tab => {
      try { return await readTab(tab.id, 'context'); }
      catch (error) { return { tabId: tab.id, role: pageRole(tab.url), error: error.message }; }
    }));
    const live = new Map((await chrome.tabs.query({ url: sites })).map(tab => [tab.id, tab]));
    return pages.filter(page => {
      const current = live.get(page.tabId);
      const initial = tabs.find(tab => tab.id === page.tabId);
      return current && current.url === initial.url && pageRole(current.url) === page.role;
    });
  }
  if (task.operation === 'config' || task.operation === 'styles') return readTab(task.args.tabId, task.operation, task.args);
  throw new Error('Unsupported readonly operation');
}

export async function bridgeStatus() {
  const { bridgeEnabled } = await chrome.storage.local.get('bridgeEnabled');
  const { bridgeStatus } = await chrome.storage.session.get('bridgeStatus');
  return { enabled: bridgeEnabled !== false, ...bridgeStatus, transport: 'http-localhost', endpoint: 'http://127.0.0.1:8788/mcp' };
}

export async function connectBridge() {
  await chrome.storage.local.set({ bridgeEnabled: true });
  await chrome.alarms.create(alarmName, { periodInMinutes: 0.5 });
  void pollBridge();
  return bridgeStatus();
}

export async function disconnectBridge() {
  generation++;
  await chrome.storage.local.set({ bridgeEnabled: false });
  await chrome.alarms.clear(alarmName);
  port?.disconnect();
  port = null;
  for (const task of pending.values()) { clearTimeout(task.timer); task.reject(new Error('连接已暂停')); }
  pending.clear();
  await chrome.storage.session.set({ bridgeStatus: { connected: false, checkedAt: Date.now() } });
  return bridgeStatus();
}

export async function pollBridge() {
  if (polling) return;
  polling = true;
  const current = generation;
  try {
    // The old development pairing secret is no longer used or retained.
    await chrome.storage.local.remove('bridgeToken');
    const saved = await chrome.storage.local.get(['clientId', 'bridgeEnabled']);
    if (saved.bridgeEnabled === false) return;
    const clientId = saved.clientId || crypto.randomUUID();
    await chrome.storage.local.set({ clientId });
    await chrome.alarms.create(alarmName, { periodInMinutes: 0.5 });
    while (current === generation) {
      if ((await chrome.storage.local.get('bridgeEnabled')).bridgeEnabled === false) return;
      const pageStatus = await collectPages();
      if (current !== generation) return;
      const report = { browser: browserProfileScope().browser, extensionVersion: chrome.runtime.getManifest().version, pages: pageStatus.pages };
      const { task } = await post('/poll', { clientId, instanceId, report });
      await chrome.storage.session.set({ bridgeStatus: { connected: true, checkedAt: Date.now() } });
      if (task) {
        let value, error;
        try { value = await perform(task); } catch (failure) { error = failure.message; }
        if (current !== generation) return;
        await post('/result', { clientId, id: task.id, value, error });
      }
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
  } catch (error) {
    await chrome.storage.session.set({ bridgeStatus: { connected: false, error: error.message, checkedAt: Date.now() } });
  } finally { polling = false; }
}

chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) void pollBridge(); });
chrome.runtime.onStartup.addListener(() => { void pollBridge(); });
chrome.runtime.onInstalled.addListener(() => { void pollBridge(); });

