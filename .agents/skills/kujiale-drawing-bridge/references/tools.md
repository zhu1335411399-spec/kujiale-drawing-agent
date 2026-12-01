# 工具入口与能力边界

当前源码注册 38 个工具，共用一个施工图 MCP 服务。6 个操作入口是业务流程说明，不与工具一一对应。注册、Host 发现、真实执行和最终效果是不同证据。

| 分组 | 注册工具 | 入口与边界 |
|---|---|---|
| 客户与配置定位（3） | `drawing_get_context`、`drawing_read_config`、`drawing_load_customer_config` | [drawing-config-target](../../drawing-config-target/SKILL.md)。显示标签和账号归属分开核对。 |
| 线样式（8） | `drawing_list_line_styles`、`drawing_search_line_styles`、`drawing_update_line_style`、`drawing_save_line_style`、`drawing_create_line_draft`、`drawing_new_line_style`、`drawing_create_line_style_and_save`、`drawing_create_line_style` | [drawing-line-style-workflow](../../drawing-line-style-workflow/SKILL.md)。草稿、编辑保存、旧实验入口分开；复制、删除、导入未形成通用已验收工具。 |
| 注释样式（5） | `drawing_inspect_style_settings`、`drawing_search_annotation_styles`、`drawing_create_annotation_style`、`drawing_update_annotation_style`、`drawing_save_annotation_styles` | [drawing-annotation-workflow](../../drawing-annotation-workflow/SKILL.md)。文本受支持字段和尺寸新建配色不代表所有规范字段可写。 |
| 尺寸引用与视图标注（4） | `drawing_dimension_reference`、`drawing_inspect_view_config`、`drawing_dimension_test_workflow`、`drawing_inspect_annotation_config` | [drawing-annotation-workflow](../../drawing-annotation-workflow/SKILL.md)。兼容诊断不等于完整写入；自定义关闭继承和标注对象编辑仍待验证。 |
| 对象配置（4） | `drawing_inspect_object_config`、`drawing_update_object_properties`、`drawing_replace_object_line_style`、`drawing_save_object_config` | [drawing-object-workflow](../../drawing-object-workflow/SKILL.md)。对象配置与标注对象不同；按真分类、主题和字段验收。 |
| 前端同步与验收（6） | `drawing_read_frontend_account`、`drawing_read_frontend_identity`、`drawing_frontend_navigation`、`drawing_inspect_frontend_drawing`、`drawing_sync_frontend_configuration`、`drawing_capture_frontend_view` | [drawing-frontend-validation](../../drawing-frontend-validation/SKILL.md)。账号、企业模板、配置更新与实际图面各自核验；自动标注仍通过页面操作。 |
| 诊断与接口研究（2） | `drawing_capture_api`、`drawing_read_api` | [kujiale-drawing-bridge](../../kujiale-drawing-bridge/SKILL.md)。诊断返回与网页接口合同未全部验收，不以 HTTP 成功代替业务成功。 |
| 接口字段往返实验（2） | `drawing_api_field_probe`、`drawing_table_field_probe` | [接口表格字段往返](workflow.md#接口表格字段往返)。旧入口保留标题兼容；新入口按字段白名单处理标题、行高和显示开关。目录表行高和两个开关、明细表行高已通过本机 MCP 写入、服务器回读和还原；目录表 showTitle 已由 Host 直接写入与还原，并完成前端变化及恢复；其余字段的图面效果另验。 |
| 图纸配置（2） | `drawing_inspect_sheet_config`、`drawing_sheet_field_probe` | [图纸配置读取与编号往返](workflow.md#图纸配置读取与编号往返)。只读目录与拼接摘要；仅已有文件夹编号前缀完成本机 MCP 保存、服务器回读与还原，编号前缀已完成前端目录图面变化及还原；Host 新入口待验。 |
| 通用保存与发布占位（2） | `drawing_save_config`、`drawing_publish_config` | [kujiale-drawing-bridge](../../kujiale-drawing-bridge/SKILL.md)。当前仅目标核对，不能执行通用保存或发布；不是可用写入能力。 |

日常入口优先使用已支持的业务工具，旧实验和兼容诊断保留但不作为默认路径。通用保存与发布两个占位工具不能计入已完成写入功能。各字段与历史页面证据见 [能力分组](capabilities.md)。

新增工具后运行 `node scripts/check-skill-layout.mjs` 核对本索引覆盖；此命令从仓库根目录执行。未验收的表格字段、图纸绑定等动作不能因导航可见就列为已支持。
