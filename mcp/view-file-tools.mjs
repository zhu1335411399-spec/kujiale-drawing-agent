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

function tool(name, description, properties, required = Object.keys(properties)) {
  return {
    name, description,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', additionalProperties: false, properties, required }
  };
}

const tableTool = 'drawing_table_title_file_roundtrip';
const sheetTool = 'drawing_sheet_prefix_file_roundtrip';
const roundtripFields = {
  action: { type: 'string', enum: ['inspect', 'prepare', 'verify', 'restore'] },
  configJson: json,
  recordId: viewId,
  expectedDigest: digest,
  replacement: { type: 'string', minLength: 1, maxLength: 100 },
  baselineJson: json,
  expectedBaselineDigest: digest
};
const roundtripRequired = ['action', 'configJson', 'recordId'];
const roundtripDescription = 'inspect 读原值和摘要，prepare 按原摘要生成单字段待上传文件，verify 按预期摘要比对整份下载文件，restore 用原始备份和本轮已保存摘要生成恢复文件。上传、保存和下载在页面完成。';

export const viewFileTools = [
  tool('drawing_inspect_view_export', '读取装修视图的可见性或标注 JSON 导出。按真实视图 ID 返回可见分类或普通商品信息自动标注状态，以及文件摘要。', { configJson: json, viewId }),
  tool('drawing_prepare_view_visibility_upload', '从同一目标的已核实参考导出复制指定视图的范围内显示列表。返回待上传 JSON，不改其他视图、范围外显示或标注设置。', { configJson: json, referenceJson: json, viewId, expectedBaselineDigest: digest }),
  tool('drawing_verify_view_export', '比较保存后重新下载的整份视图分片与预期摘要，识别意外变化。需要调用方从正确配置重新下载，不验证发布或图面。', { configJson: json, viewId, expectedDigest: digest }),
  tool(tableTool, '现有目录表标题文件往返，绑定表格记录 ID 与名称。' + roundtripDescription, {
    ...roundtripFields,
    tableName: { type: 'string', minLength: 1, maxLength: 200 }
  }, [...roundtripRequired, 'tableName']),
  tool(sheetTool, '现有图纸文件夹编号前缀文件往返，recordId 使用在目录节点分片核实的 browserNodeId。' + roundtripDescription, roundtripFields, roundtripRequired)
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

function parseExport(configJson) {
  if (typeof configJson !== 'string' || Buffer.byteLength(configJson, 'utf8') > fileLimit) {
    throw Error('Provide a UTF-8 configuration export of at most 2 MiB');
  }
  return JSON.parse(configJson.replace(/^\uFEFF/, ''));
}

function readView(configJson, id) {
  const config = parseExport(configJson);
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
  if (name === tableTool || name === sheetTool) return runSingleFieldRoundtrip(name, args);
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

const tableExport = { nodeId: 'Kdc_TableConfigSetting', records: 'viewConfigs', id: 'id', field: 'title' };
const sheetExport = { nodeId: 'Kdc_PageConfigSetting', records: 'folderConfigs', id: 'browserNodeId', field: 'numberPrefix' };

function singleFieldTarget(config, spec, args) {
  if (config?.jsonId !== spec.nodeId) throw Error('Unexpected configuration node');
  const records = config.jsonData?.[spec.records];
  if (!Array.isArray(records)) throw Error(`Missing ${spec.records} list`);
  const matches = records.filter(record => record?.[spec.id] === args.recordId);
  if (!args.recordId?.trim() || matches.length !== 1) throw Error('Target record ID must occur exactly once');
  const [record] = matches;
  if (spec === tableExport) {
    if (record.name !== args.tableName) throw Error('Unexpected table name');
    const definitions = config.jsonData.definitions;
    if (!record.definitionID || !Array.isArray(definitions) ||
        definitions.filter(definition => definition?.id === record.definitionID).length !== 1) {
      throw Error('The table definition could not be uniquely resolved');
    }
  }
  if (typeof record[spec.field] !== 'string') throw Error('The target field must already exist');
  return record;
}

function runSingleFieldRoundtrip(name, args) {
  const spec = name === tableTool ? tableExport : sheetExport;
  const config = parseExport(args.configJson);
  const record = singleFieldTarget(config, spec, args);
  const field = spec.field;
  const summary = { nodeId: spec.nodeId, recordId: args.recordId, field, value: record[field], digest: sha256(config) };
  if (args.action === 'inspect') return summary;
  if (!/^[a-f0-9]{64}$/.test(args.expectedDigest ?? '')) throw Error('An expected digest is required');
  if (args.action === 'verify') return { ...summary, matches: summary.digest === args.expectedDigest };
  if (summary.digest !== args.expectedDigest) throw Error('Current export differs from the expected version');

  if (args.action === 'prepare') {
    const replacement = args.replacement;
    if (typeof replacement !== 'string' || !replacement.trim() || replacement.length > 100 ||
        (spec === sheetExport && !/^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(replacement))) {
      throw Error('Invalid replacement for the target field');
    }
    if (record[field] === replacement) throw Error('Replacement must differ from the current value');
    record[field] = replacement;
    return { ...summary, replacement, expectedDigest: sha256(config), uploadJson: JSON.stringify(config) };
  }
  if (args.action !== 'restore') throw Error('Unsupported file roundtrip action');
  const baseline = parseExport(args.baselineJson);
  const original = singleFieldTarget(baseline, spec, args);
  const baselineDigest = sha256(baseline);
  if (baselineDigest !== args.expectedBaselineDigest) throw Error('Original backup digest does not match');
  if (original[field] === record[field]) throw Error('Target already has the original value');
  record[field] = original[field];
  if (!isDeepStrictEqual(config, baseline)) throw Error('Current export differs outside the target field');
  return { ...summary, replacement: original[field], expectedDigest: baselineDigest, uploadJson: args.baselineJson };
}
