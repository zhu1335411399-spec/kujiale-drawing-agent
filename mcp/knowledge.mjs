import { readFile } from 'node:fs/promises';

const source = 'skills/drawing-annotation-workflow/references/view-config-inheritance.md';
const sourceUrl = new URL(`../${source}`, import.meta.url);
const topics = {
  'annotation-vs-view': ['范围必须分开', '注释配置与视图标注怎么分工'],
  'annotation-inheritance': ['本次证据与未证实部分'],
  'cabinet-door-direction': ['掩门开启方向'],
  'furniture-terms': ['定制家具术语与定位'],
  'annotation-troubleshooting': ['后续写入与验收要求']
};

export const knowledgeTool = {
  name: 'drawing_read_knowledge',
  description: '按主题读取施工图工作流知识，返回来源文档和对应小节。覆盖注释与视图标注的分工和继承、掩门开启方向、家具术语及标注排查。使用静态项目参考，无需浏览器。',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  inputSchema: {
    type: 'object',
    additionalProperties: false,
    properties: { topic: { type: 'string', enum: Object.keys(topics) } },
    required: ['topic']
  }
};

export async function readKnowledge(topic) {
  const markdown = await readFile(sourceUrl, 'utf8');
  const headings = [...markdown.matchAll(/^(#{1,6})[ \t]+([^\r\n]+)\r?$/gm)];
  const sections = topics[topic].map(title => {
    const index = headings.findIndex(heading => heading[2].trim() === title);
    if (index === -1) throw new Error(`Missing knowledge section: ${title}`);
    const start = headings[index];
    const next = headings[index + 1];
    return { heading: title, markdown: markdown.slice(start.index + start[0].length, next?.index).trim() };
  });
  return { topic, source, sections };
}
