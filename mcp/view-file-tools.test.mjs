import assert from 'node:assert/strict';
import test from 'node:test';
import { createProtocol } from './protocol.mjs';

const viewId = 'view-202';
const inspectTool = 'drawing_inspect_view_export';
const prepareTool = 'drawing_prepare_view_visibility_upload';
const verifyTool = 'drawing_verify_view_export';

function visibility(visible) {
  return {
    jsonId: 'Kdc_ViewSetting_ViewVisibleSetting_homeDecoration',
    jsonData: {
      viewVisibleSetting: [
        { viewId, viewName: '平面布置', visible, visibleOutOfRange: ['wall'] },
        { viewId: 'view-203', viewName: '家具尺寸', visible: ['wall'], visibleOutOfRange: [] }
      ]
    }
  };
}

function dispatcher() {
  const dispatch = createProtocol({ page() { throw Error('Unexpected browser access'); } });
  return async (name, args) => {
    const reply = await dispatch({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: { viewId, ...args } } });
    if (reply.error) return { error: reply.error.message };
    const [content] = reply.result.content;
    if (!content.text.startsWith('{')) return { error: content.text };
    return { error: reply.result.isError, value: JSON.parse(content.text) };
  };
}

test('visibility export preserves order and duplicates and verifies the entire readback', async () => {
  const call = dispatcher();
  const configJson = JSON.stringify(visibility(['old', 'wall']));
  const reference = visibility(['wall', 'CABINET_组件', 'wall']);
  const referenceJson = JSON.stringify(reference);
  const original = (await call(inspectTool, { configJson })).value;
  const { value: patch } = await call(prepareTool, { configJson, referenceJson, expectedBaselineDigest: original.digest });
  assert.deepEqual(patch.addedIds, ['CABINET_组件']);
  assert.deepEqual(patch.removedIds, ['old']);
  assert.deepEqual(JSON.parse(patch.uploadJson), reference);
  assert.equal((await call(verifyTool, { configJson: referenceJson, expectedDigest: patch.expectedDigest })).value.matches, true);
  assert.equal((await call(verifyTool, { configJson, expectedDigest: patch.expectedDigest })).error, true);

  reference.jsonData.viewVisibleSetting[1].visible.push('unexpected');
  const unrelated = await call(prepareTool, { configJson, referenceJson: JSON.stringify(reference), expectedBaselineDigest: original.digest });
  assert.match(JSON.stringify(unrelated), /outside the target visible list/);
  const stale = await call(prepareTool, { configJson, referenceJson, expectedBaselineDigest: patch.expectedDigest });
  assert.match(JSON.stringify(stale), /Baseline has changed/);
});

test('annotation inspection reads ordinary product info and rejects visibility edits on that file', async () => {
  const call = dispatcher();
  const configJson = JSON.stringify({
    jsonId: 'Kdc_ViewSetting_ViewAnnotationSetting_homeDecoration',
    jsonData: { viewAnnotations: [{ viewId, autoAnnotations: [], manualAnnotations: ['AutoProductionInfoTag'], overrideConfigs: [{ id: 'AutoProductionInfoTag' }] }] }
  });
  const { value } = await call(inspectTool, { configJson });
  assert.deepEqual(value.productAnnotation, { id: 'AutoProductionInfoTag', automatic: false, manual: true, localOverride: true });
  const invalid = await call(prepareTool, { configJson, referenceJson: configJson, expectedBaselineDigest: value.digest });
  assert.match(JSON.stringify(invalid), /Only the observed visibility export/);
});
