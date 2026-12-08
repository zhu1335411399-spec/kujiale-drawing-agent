import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const visibilityNode = 'Kdc_ViewSetting_ViewVisibleSetting_homeDecoration';
const annotationNode = 'Kdc_ViewSetting_ViewAnnotationSetting_homeDecoration';
const productAnnotation = 'AutoProductionInfoTag';
const fileLimit = 2 * 1024 * 1024;
// Two JSON strings can each grow to roughly twice their file size when escaped in JSON-RPC.
export const maxViewFileMessageBytes = 4 * fileLimit + 1024 * 1024;

const json = { type: 'string', minLength: 2, maxLength: fileLimit };
const viewId = { type: 'string', minLength: 1, maxLength: 120 };
const digest = { type: 'string', minLength: 64, maxLength: 64, pattern: '^[a-f0-9]{64}$' };

function tool(name, description, properties) {
  return {
    name, description,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, properties, required: Object.keys(properties) }
  };
}

export const viewFileTools = [
  tool('drawing_inspect_view_export', '读取装修视图的可见性或标注 JSON 导出。按真实视图 ID 返回可见分类或普通商品信息自动标注状态，以及文件摘要。', { configJson: json, viewId }),
  tool('drawing_prepare_view_visibility_upload', '从同一目标的已核实参考导出复制指定视图的范围内显示列表。返回待上传 JSON，不改其他视图、范围外显示或标注设置。', { configJson: json, referenceJson: json, viewId, expectedBaselineDigest: digest }),
  tool('drawing_verify_view_export', '比较保存后重新下载的整份视图分片与预期摘要，识别意外变化。需要调用方从正确配置重新下载，不验证发布或图面。', { configJson: json, viewId, expectedDigest: digest })
];

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sha256(value) {
  return createHash('sha256').update(canonical(value)).digest('hex');
}

function readView(configJson, id) {
  if (typeof configJson !== 'string' || Buffer.byteLength(configJson, 'utf8') > fileLimit) {
    throw Error('Provide a UTF-8 configuration export of at most 2 MiB');
  }
  const config = JSON.parse(configJson.replace(/^\uFEFF/, ''));
  const nodeId = config?.jsonId;
  if (nodeId !== visibilityNode && nodeId !== annotationNode) throw Error('Unsupported configuration node');
  const key = nodeId === visibilityNode ? 'viewVisibleSetting' : 'viewAnnotations';
  const views = config.jsonData?.[key];
  if (!Array.isArray(views)) throw Error(`Missing ${key} list`);
  const matches = views.filter(view => view?.viewId === id);
  if (typeof id !== 'string' || !id.trim() || matches.length !== 1) throw Error('Target view ID must occur exactly once');
  const [view] = matches;
  const lists = nodeId === visibilityNode ? ['visible', 'visibleOutOfRange'] : ['autoAnnotations', 'manualAnnotations'];
  for (const field of lists) {
    if (!Array.isArray(view[field]) || view[field].some(entry => typeof entry !== 'string' || !entry.trim())) {
      throw Error(`Invalid ${field} list in target view`);
    }
  }
  return { config, nodeId, view };
}

export function runViewFileTool(name, args) {
  const { config, nodeId, view } = readView(args.configJson, args.viewId);
  const currentDigest = sha256(config);
  const target = { nodeId, viewId: view.viewId, ...(typeof view.viewName === 'string' ? { viewName: view.viewName } : {}) };

  if (name === 'drawing_inspect_view_export') {
    if (nodeId === visibilityNode) {
      return { ...target, digest: currentDigest, visible: view.visible, visibleOutOfRange: view.visibleOutOfRange };
    }
    const overrides = view.overrideConfigs;
    if (overrides !== undefined && !Array.isArray(overrides)) throw Error('Invalid overrideConfigs list in target view');
    return {
      ...target, digest: currentDigest,
      productAnnotation: {
        id: productAnnotation,
        automatic: view.autoAnnotations.includes(productAnnotation),
        manual: view.manualAnnotations.includes(productAnnotation),
        localOverride: overrides?.some(rule => rule?.id === productAnnotation) ?? false
      }
    };
  }

  if (name === 'drawing_verify_view_export') {
    if (!/^[a-f0-9]{64}$/.test(args.expectedDigest ?? '')) throw Error('Invalid expected digest');
    return { ...target, digest: currentDigest, matches: currentDigest === args.expectedDigest };
  }

  if (name !== 'drawing_prepare_view_visibility_upload') throw Error('Unknown view export tool');
  if (nodeId !== visibilityNode) throw Error('Only the observed visibility export supports patch preparation');
  if (args.expectedBaselineDigest !== currentDigest) throw Error('Baseline has changed. Inspect a fresh export before preparing a patch');
  const reference = readView(args.referenceJson, args.viewId);
  if (reference.nodeId !== nodeId || reference.view.viewName !== view.viewName) throw Error('Reference target does not match baseline');
  const original = view.visible;
  const replacement = reference.view.visible;
  const originalIds = new Set(original);
  const replacementIds = new Set(replacement);
  const changed = !isDeepStrictEqual(original, replacement);
  view.visible = replacement;
  if (!isDeepStrictEqual(config, reference.config)) throw Error('Reference differs outside the target visible list');
  return {
    ...target, changed,
    addedIds: [...replacementIds].filter(id => !originalIds.has(id)),
    removedIds: [...originalIds].filter(id => !replacementIds.has(id)),
    expectedDigest: sha256(config),
    uploadJson: `${JSON.stringify(config, null, 2)}\n`
  };
}
