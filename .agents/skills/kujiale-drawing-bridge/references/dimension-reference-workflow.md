# 尺寸样式新建、两层引用及前端验收

## 目标与边界

将一个新尺寸样式应用到指定自动标注。先区分样式定义、注释配置引用、视图标注覆盖和已生成的图面；不得因其中一层成功就宣称全链路完成。复用同一个 construction_drawing 服务及 8788 网关，不新建服务或扩展。

保留现有共享尺寸样式。用户不允许编辑已有样式时，仅在新建向导内设置颜色；不要从“尺寸样式管理”修改现有记录。不发布，不自动清空手工标注，不一键标注全部视图，不保存设计方案。

## 先定位

1. 直接通过 Host 调用 drawing_get_context，绑定后台及设计端 pageId。读当前客户来源、配置名称和完整状态文字；从实际侧栏读配置名，不猜默认值。
2. 调用 drawing_read_frontend_account(refresh=true) 核对本轮账号证据，记录当前设计 URL 的 origin、方案标题和方案 ID。正式入口与 beta/yun-beta 不能互相代替；同一显示名、同一方案 ID 不代表两端配置相同。
3. 在后台分别定位注释配置中的真实分类 ID/名称，以及目标视图 ID/名称和视图标注行 ID。只读检查两层当前引用；视图单独引用会覆盖注释配置默认值。
4. 先记录原引用、颜色、浅深主题及是否存在视图覆盖。同名、未找到 ID、只读锁、不完整候选、客户或版本变化时停止写入并重新定位。

## 新建颜色样式

使用 drawing_create_annotation_style(annotationKind=dimension)，先名称搜索并确认 complete。名称与 requestId 本轮唯一；已有同名只核验，不重复创建。

dimensionColors 仅用于新建尺寸样式，所有值是网页 CAD 颜色索引字符串 0–255；不接受 RGB、CSS、字号或其他类别。可只指定需要改变的项：

| 参数 | 面板字段 |
|---|---|
| dimensionLineLight | 尺寸线／颜色(浅底) |
| dimensionLineDark | 尺寸线／颜色(深底) |
| extensionLineLight | 尺寸界线／颜色(浅底) |
| extensionLineDark | 尺寸界线／颜色(深底) |

例如浅底验证可指定 `{ "dimensionLineLight":"1", "extensionLineLight":"1" }`。深底和文字颜色保持原值，不能把青绿色文字或另一种尺寸链当作该线色失败。颜色与其他规范字段在完成向导前分别回读；使用创建回执调用 drawing_save_annotation_styles，刷新、重载原客户后按新 ID 检查名称及颜色。

## 两层引用工具

drawing_dimension_reference 绑定真实客户、模板、状态、分类和视图。open-page 仅点击实际存在的注释／视图配置链接；locate 返回当前渲染的树 ID、名称及层级；expand-tree 只展开逐层观察到的 treePath；open-target 核对每级父子关系后选中目标，并打开视图标注页签。不切换模板或发布，不将当前渲染范围当作完整目录。

共同参数：pageId、expectedConfigName、expectedCustomerName、expectedStatus、requestId、scope、categoryId、categoryName。scope=view 时另需 viewId 与 viewName；scope=annotation 时禁止混入 view 参数。

外墙三类 AutoHouseType／户型尺寸、AutoRoom／房间尺寸、AutoDetail／详细尺寸保留已有适配。其他分类使用其真实 ID／名称，并必须从实际树或表格层级证明属于 DimensionFolder／尺寸标注，且存在唯一对应的尺寸样式选择器；缺少层级、控件不同或结果不完整时拒绝替换。不能将尺寸引用能力推断为文本、引线、标高、图纸文本或对象配置全部支持。分类识别测试与真实写入验收分别记录。

| action | 行为及成功证据 |
|---|---|
| open-page / locate | 打开实际配置链接／读取当前可见导航；不改业务数据 |
| expand-tree / open-target | 提供逐级观察的 treePath（id/name 数组），验证父子关系并展开／选择目标 |
| inspect | 读取当前引用及范围；dimension-reference-observed，complete=true |
| replace | 提供 expectedReferenceName、replacementName；核对原值、完整检查候选与唯一性，回读新引用；返回 receiptId |
| save | 使用同一 requestId/目标独立保存；核对客户确认框和新保存时间，刷新；reload-scheduled 仍不等于持久化验收 |
| verify | 刷新后重新载入原客户、打开相同页面及目标，继续同一回执核验；saved=true 且 persistedReadback=true 才完成 |

每一层使用独立回执与保存周期，不将新建回执交给引用保存，也不将某一层的回执交给另一层。记录替换前后名称；恢复请求只针对本轮记录的引用，复用正常替换／保存／同步验收步骤，不自动恢复整个历史版本或删除新样式。

仅当回执停在 picker-open-attempted、当前引用仍为原值、目标与待选名称均一致时，允许同一 requestId 继续完整枚举候选。replace-attempted 及之后的未知结果禁止重复选择；先 inspect。虚拟列表从顶部完整遍历，普通滚动失败时使用列表自身的滚轮事件；不能证明遍历完整或名称唯一时不选择。

save 已提交但结果不明时不重放。状态为 customer-reload-required 时只重载原客户一次；重载后重新读状态并打开同一真实分类/视图，再 verify。服务不自动猜导航和重选目标。receipt/request 的记录保存在该标签的 sessionStorage；刷新可恢复，浏览器重启、标签关闭、存储清除后可能丢失，不宣称跨重启事务。

工具为配置级保存，不能排除其他分类的手工未保存修改；存在这些修改时先核对任务范围。工具不验证独立服务器 API，serverApiVerified=false 应保留。

## 前端同步与图面

1. 核对目标企业模板类型、有效性与来源；“总部配置模板”等显示名可重复，不是唯一标识。遇到“已失效”或不同来源模板，先读真实候选，不自动选择同名第一项，不从本轮基础配置跳去修改另一份企业配置。
2. 将后台最后确认的保存时间传给 drawing_sync_frontend_configuration.expectedConfigUpdatedAt，并传 expectedDesignOrigin。模板检查与更新确认所提供的版本必须与后台一致。该时间指页面保存/版本证据，即使网站写“发布于”也不代表 Agent 执行了发布。
3. inspect → update → 必要时 confirm → verify，全部重新生成保持未勾选。若当前界面没有受支持的模板检查入口，保留待确认并通过已授权的可见页面检查；不得伪造工具成功。
4. 在“编辑视图”定位目标视图，执行一次“自动标注”，等待本轮成功或进度结束；不要使用旧标注验收。当前没有独立自动标注 MCP，使用可见页面执行并如实区分。
5. 截取实际图面，核对外圈／内圈尺寸链、尺寸线与界线、文字、主题和位置。图面符合才能报告 effectVerified；黑色 canvas 导出或后台预览不能代替图面。成功提示未捕获时将 updateNotice 保持未知，即使图面另已证明取到了新配置。

## 已有证据与部署状态

2026-11-27 已通过可见页面完成新建浅底红色尺寸样式、注释引用、视图级引用、后台保存刷新回读，以及正式设计入口更新后自动标注，图面外圈尺寸线呈红色；未发布、未编辑已有共享尺寸样式。该次页面链路实测不等于本次新 MCP 已经实测。

本次新增 MCP 适配器与颜色参数需分别记录：源码实现、自动测试、运行目录同步、扩展模块加载、Host tools/list 发现、Host 真实只读调用、受控写入验收。当前会话若未发现新工具，明确说明，不能用终端调用或旧工具成功替代。

旧 drawing_dimension_test_workflow 只保留 inspect、navigate-styles、begin-create；不再宣称颜色、完成、引用、保存等未实现动作。已有新版模块未加载时只重载实际扩展，不修改权限、不重新登录、不启动第二个网关。
