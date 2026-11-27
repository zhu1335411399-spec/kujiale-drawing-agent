---
name: drawing-annotation-workflow
description: 文本、引线、尺寸、标高样式的新建、搜索、规范检查及保存；尺寸新建配色、注释与视图两层引用替换、覆盖排查和前端验收时使用。
---

# 注释样式维护

先遵守 [主流程](../kujiale-drawing-bridge/SKILL.md) 的账号、目标、保存和发布规则。子 Skill 是任务入口，不是新 MCP 服务。

1. 绑定当前客户配置，明确 annotationKind=text、leader、dimension 或 elevation。读取 drawing_inspect_style_settings 的真实字段和分组，不套用文本编辑器到其他类别。
2. drawing_search_annotation_styles 按名称搜索；不完整结果不能用于唯一写入。新建使用 drawing_create_annotation_style，核对名称向导、规范面板和新 ID。
3. drawing_update_annotation_style 仅使用已支持字段。文本字号已真实验证；另外三类规范字段未适配，独立重命名不能因字号成功而宣称已验收。
4. 汇总同一目标连续回执后调用 drawing_save_annotation_styles，按原 ID、名称和修改字段刷新回读。不自动发布。
5. 超时或部分失败先查同 ID 实际状态，禁止再次新建或重复提交未知保存。遇到新面板先只读识别并报告待适配字段。
6. 尺寸新建配色、外墙标注、引用替换或前端不生效时，读取下方 dimension-reference-workflow.md。先检查注释配置及目标视图的独立引用；用 drawing_dimension_reference 分别检查、替换、保存、刷新后核验。颜色只在新建向导内设置，不编辑用户禁止的已有尺寸样式。
7. 样式定义、两层引用、后台保存、前端配置更新、自动标注及图面分别报告；页面实测成功不代表新增 MCP 已在 Host 实测。图纸文本和其他注释类别引用仍需独立适配。
8. 通用尺寸引用使用 open-page、locate、expand-tree、open-target 逐级定位，treePath 仅来自本轮实际 ID／名称。其他尺寸分类必须有实际尺寸父级及对应选择器证据；跨类别只读识别不等于写入效果验收。测试结束按每层原值分别还原、保存、刷新回读，并同步前端检查；不恢复整份历史版本、不自动删除新样式。
9. 涉及视图自定义设置、标注对象、自动标注支持、过滤排版或继承时，先读取 [视图配置与继承边界](../kujiale-drawing-bridge/references/view-config-inheritance.md)，用 drawing_inspect_view_config 分别读页签、真实视图及标注类别。不得将对象配置写入工具用于标注对象；不得把未测试的关闭继承宣称已证实。

## 按需读取

- [annotation-styles.md](../kujiale-drawing-bridge/references/annotation-styles.md)
- [annotation-write.md](../kujiale-drawing-bridge/references/annotation-write.md)
- [dimension-reference-workflow.md](../kujiale-drawing-bridge/references/dimension-reference-workflow.md)

## 后续封装提醒

新增能力若包含多步业务判断、跨配置依赖、补偿还原或独立验收，提醒用户纳入或新增业务 Skill；单个确定性动作优先复用 MCP 工具。不把 reference 或工具注册称为已完成流程。
