import test from 'node:test';
import assert from 'node:assert/strict';
import { createProtocol } from './protocol.mjs';

const dispatch = createProtocol(null);
const rpc = (method, params) => dispatch({ jsonrpc: '2.0', id: 1, method, params });
const read = args => rpc('tools/call', { name: 'drawing_read_knowledge', arguments: args });

test('knowledge topics resolve to attributable excerpts without a browser', async () => {
  const { result } = await rpc('tools/list');
  const tool = result.tools.find(item => item.name === 'drawing_read_knowledge');
  assert.equal(tool.annotations.readOnlyHint, true);
  const evidenceByTopic = new Map([
    ['annotation-vs-view', /可用自动标注/u],
    ['annotation-inheritance', /整条标注规则/u],
    ['cabinet-door-direction', /掩门开启方向\(虚线\)/u],
    ['furniture-terms', /趟门/u],
    ['annotation-troubleshooting', /分别处理/u]
  ]);
  assert.deepEqual(new Set(tool.inputSchema.properties.topic.enum), new Set(evidenceByTopic.keys()));
  for (const [topic, evidence] of evidenceByTopic) {
    const response = await read({ topic });
    const payload = JSON.parse(response.result.content[0].text);
    assert.equal(payload.topic, topic);
    assert.match(payload.source, /view-config-inheritance\.md$/);
    assert.ok(payload.sections.every(section => section.heading && section.markdown));
    assert.match(payload.sections.map(section => section.markdown).join('\n'), evidence);
  }
});

test('knowledge retrieval accepts only registered topics and no file paths', async () => {
  for (const args of [{}, { topic: '../README.md' }, { topic: 'furniture-terms', path: 'README.md' }]) {
    assert.equal((await read(args)).error.code, -32602);
  }
});
