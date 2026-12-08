---
name: drawing-frontend-validation
description: 准备施工图测试方案，或在客户设计端核对企业模板、更新配置、对照图面和验收恢复时使用。
---

# 前端同步与效果验收

先遵守 [主流程](../kujiale-drawing-bridge/SKILL.md) 的账号、目标、保存和发布规则。子 Skill 是任务入口，不是新 MCP 服务。

用户要求新建测试方案时，按 [最小测试方案](references/minimal-test-design.md) 执行，在目标企业的独立方案中通过界面画一段矮墙、放一个可用柜体并核对实际落位。已经有符合要求的测试方案时直接复用。此步骤可独立于后台配置修改执行。

1. 取得后台已保存回读证据；绑定前端浏览器、pageId、方案标题与客户显示名称。使用 drawing_read_frontend_account，业务开始需要时 refresh=true，不循环悬停。
2. 使用 drawing_sync_frontend_configuration 的 inspect 核对当前企业模板与更新时间。行业模板不能用于客户个性化验收；模板不明或归属歧义时停止写入。
   同时绑定 expectedDesignOrigin 和后台最后保存时间 expectedConfigUpdatedAt；正式、beta/yun-beta 入口及同名模板不可互代。已失效模板、来源或版本不一致时先定位，不能自动发布补救。
3. 同一 requestId 执行 update，必要时 confirm，之后 verify。全部重新生成必须明确未勾选；遇到覆盖手工标注等额外范围时不自行确认。成功需本任务新出现的明确成功提示。
4. 已提交结果不明只 verify，不重新 update/confirm。断线恢复先读取当前文档与任务状态，不重复后台编辑或已完成保存。
5. drawing_capture_frontend_view 读取实际图面并检查目标对象。纯黑 canvas 导出不证明样式失效；使用已支持的合成画面读取。账号显示匹配、配置更新成功和视觉验收分别记录。
6. 常规验收场景为空时，检查目标视图、主题、对象存在与视图自定义覆盖。只有用户要求准备测试方案时才按测试方案流程添加对象。当前截图只用于当前视图，不测量最终物理线宽。
7. 需要剖切或自动标注时说明对应场景和未接通步骤；不自动全部重建、不保存方案、不发布配置。

## 按需读取

- [平面布置商品显示与配置文件回导](references/product-plan-roundtrip.md)
- [frontend-identity.md](references/frontend-identity.md)
- [frontend-sync.md](references/frontend-sync.md)
- 尺寸样式／视图引用覆盖及正式入口差异：[dimension-reference-workflow.md](../drawing-annotation-workflow/references/dimension-reference-workflow.md)。
- [frontend-capture.md](references/frontend-capture.md)
- [workflow.md](../kujiale-drawing-bridge/references/workflow.md)

## 后续封装提醒

新增能力若包含多步业务判断、跨配置依赖、补偿还原或独立验收，提醒用户纳入或新增业务 Skill；单个确定性动作优先复用 MCP 工具。不把 reference 或工具注册称为已完成流程。
