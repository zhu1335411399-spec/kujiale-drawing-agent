# 仓库目录与操作入口

操作入口描述如何判断目标、组合工具、处理失败和验收；MCP 工具执行具体动作。一个入口通常组合多个工具，一个工具也可以服务多个入口。references 是按需读取的资料，不是额外工具。

## 目录职责

| 目录 | 用途 |
|---|---|
| skills/ | 六个操作入口的源码，统一在这里维护 |
| .agents/skills/ | 面向相应 Host 的兼容副本，内容与源码保持一致 |
| .claude/skills/ | 另一 Host 的兼容副本，内容与源码保持一致 |
| mcp/ | 同一个 MCP 服务、工具注册、协议分派及测试 |
| browser-extension/ | 浏览器桥接和固定页面适配器 |
| docs/ | 面向维护者的说明和脱敏验收记录 |
| scripts/ | 构建与目录校验脚本 |

三套目录不是十八个独立入口，入口下的资料文件也不增加工具数量。当前共有六个入口、一个 MCP 服务、38 个注册工具；其中含诊断、实验及两个通用保存／发布占位入口。

## 六个入口及专用资料

| 入口 | references 内容 |
|---|---|
| [主入口](../skills/kujiale-drawing-bridge/SKILL.md) | 工作流、接口路由、连接、能力边界及工具总索引，共五份 |
| [客户定位](../skills/drawing-config-target/SKILL.md) | 客户载入，一份 |
| [线样式](../skills/drawing-line-style-workflow/SKILL.md) | 字段合同、新建、编辑保存，三份 |
| [注释样式](../skills/drawing-annotation-workflow/SKILL.md) | 四类样式、写入、尺寸引用、视图自定义边界，四份 |
| [对象配置](../skills/drawing-object-workflow/SKILL.md) | 对象属性、继承及显示样式，一份 |
| [前端验收](../skills/drawing-frontend-validation/SKILL.md) | 账号显示、配置同步、图纸画面，三份 |

业务资料各归一个入口；跨业务内容用相对链接共用，不再全部集中在主入口。通用规则仍集中维护，避免复制后出现不同版本。

## 工具与功能状态

完整分组见 [工具索引](../skills/kujiale-drawing-bridge/references/tools.md)。减少或增加文件夹不会自动增加可执行能力；参数化工具可以覆盖多个类别和字段。占位、诊断、部分字段支持与已验收流程必须区分。

目录整理不新增表格编辑、标注对象写入或自定义继承验证，也不修改浏览器权限、网关、业务配置或发布行为。

图纸编号从主入口进入，使用现有 MCP 读取、保存和回读，再复用前端验收流程查看目录图号。[图纸配置读取与编号往返](../skills/kujiale-drawing-bridge/references/workflow.md#图纸配置读取与编号往返)

## 维护方式

在 skills/ 修改，再将同名目录同步到两套兼容副本。移动资料后同步修正入口、资料互链和 docs 引用。不要删除兼容副本，除非同时完成对应 Host 的发现路径迁移。

从仓库根目录运行：

```powershell
node scripts/check-skill-layout.mjs
```

校验入口名称、资料归属、三套副本一致、引用目标和工具索引覆盖。目录校验通过不代替浏览器业务验收。
