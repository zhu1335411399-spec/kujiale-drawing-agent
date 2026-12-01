# MCP 能力分组

本表记录源码能力与真实页面证据，不用模拟测试数量代替业务验收。

## 页面读取与定位

| 工具 | 能力 | 边界 |
|---|---|---|
| drawing_get_context | 获取已连接页面、配置名称与来源显示标签 | 标签不等于账号 ID 或客户归属证明 |
| drawing_read_config | 读取当前配置、可见导航与控件结构 | 不代表其他分类的数据读写已实现 |
| drawing_list_line_styles | 读取线样式实际字段 | 仅当前已渲染网页分页；name 是本地子串过滤 |

以上读取工具已在真实页面调用。切换账号、配置或页面后重新读取。

## 前端账号显示核对

| 工具 | 能力 | 当前证据 |
|---|---|---|
| drawing_read_frontend_identity | 按浏览器和设计页定位右上角头像，读取 title 或悬停提示并比较企业名称 | 真实 Edge 头像悬停已读取企业名称和页面账号 ID，名称与同次 Chrome 后台来源匹配；不据此推断后台客户 ID |
| drawing_read_frontend_account | 与扩展侧栏共用单次检测、缓存及并发合并；普通设计页账号与工作区状态分开读取 | 普通设计页名称和 ID、重载后默认重复读取 cached=true 且 readAt 不变均已真实验证；不代表侧栏像素交互或模板生效 |

Chrome/Edge 会话类型已在真实桥接中分别读取。名称核对不代表真实账号ID、模板或版本已验证。操作合同见 [头像名称核对](../../drawing-frontend-validation/references/frontend-identity.md)。

## 客户配置载入

| 工具 | 能力 | 证据与边界 |
|---|---|---|
| drawing_load_customer_config | 按可访问主账号名称载入，完整标签区分同名，回读来源和侧边模板 | 真实页面已验证候选查询、已载入识别和模板回读；跨用户切换尚未作为实际验收证据。不保存、发布或强制选模板 |

参数、结果和失败恢复见 [通用载入客户配置](../../drawing-config-target/references/customer-load.md)。

## 已实际执行的线样式操作

| 工具 | 能力 | 边界 |
|---|---|---|
| drawing_new_line_style | 单击新建并尝试返回默认行 | 曾返回结果不确定，需另行回读；不要盲目重复 |
| drawing_create_line_draft | 通用新建并设置名称、线型、颜色索引、线宽，回读字段 | 不保存、发布或重载；比例保留网页默认值 |

草稿流程已在真实页面完成：名称为测试输入、线型 DOT、颜色 255、线宽 0.09 mm；
另行读取页面确认相同结果。此证据不代表全部选项、所有账号和所有页面版本都已验证。
读取 [线样式新建流程](../../drawing-line-style-workflow/references/line-style-create.md) 后执行。不要把线样式能力推广成对象、注释或其他分类已支持。

## 线样式搜索、编辑与回执保存

| 工具 | 能力 | 真实页面证据 |
|---|---|---|
| drawing_search_line_styles | 实际网页名称搜索、精确或包含匹配、逐页读取及完整性标记 | 已读取跨页列表，并按改名后的名称及相同行 ID 找到测试行 |
| drawing_update_line_style | 完整原值快照和行 ID 绑定，只改指定字段，检查未修改记录 | 已在同一测试行完成名称、DASHED、比例 200、颜色 251、线宽 0.09 的页面回读 |
| drawing_save_line_style | 独立保存编辑回执，精确核对客户确认框，成功反馈后刷新回读 | 真实客户确认保存、保存时间更新、刷新后重新载入原客户及同 ID 字段回读通过；不宣称独立服务器 API 已验证 |

读取 [搜索编辑流程](../../drawing-line-style-workflow/references/line-style-edit.md)。名称、比例、颜色使用限定浏览器输入；网页新成功提示或保存时间更新与刷新后的字段共同构成保存证据。引用关系未知，保存按钮是配置级动作，不能自动排除其他分类的手工未保存修改。

## 注释样式与通用配色

| 工具 | 当前可用范围 | 尚未接通 |
|---|---|---|
| drawing_inspect_style_settings | 实际切换四类注释列表，打开面板识别 editorType、字段分组 section 及上下文 contextPath，取消本工具打开的面板；读取通用配色当前值 | 下拉全集、未知单位、反向引用盘点 |
| drawing_search_annotation_styles | 实际网页名称搜索，返回原 ID、名称及完整性 | 完整跨页搜索；不完整结果不能据此写入 |
| drawing_create_annotation_style | 已在真实页面分别完成四类名称向导、规范面板及新 ID 回读 | 本轮保留默认规范；不代表所有字段可写 |
| drawing_update_annotation_style | 已在新建文本测试样式上将字号从 16 改为 4，重新打开同 ID 验证，其余已读取字段不变 | 独立重命名未实测；引线、尺寸、标高规范字段写入尚未适配 |
| drawing_save_annotation_styles | 四类新建和连续文本编辑回执已统一保存，保存时间更新、刷新后重载原客户并按 ID、名称、字号回读通过 | 不发布；未独立验证服务器 API，未验证前端应用效果 |

四类面板已在真实页面分别打开和取消；不能把文本面板结构用于其他三类，也不能把只读面板识别当作编辑写入已实现。字段与规则见 [四类注释样式](../../drawing-annotation-workflow/references/annotation-styles.md)。

2026-11-19 完成上述四类新建、实际名称搜索、文本字号编辑和保存后的真实页面回读。新建是名称向导及规范面板两步，使用绑定任务的浏览器输入通道；修改源码只开放改名入口与文本字号，改名不能因字号成功而视为已验收。调用合同及证据边界见 [注释写入流程](../../drawing-annotation-workflow/references/annotation-write.md)。

## 对象配置

| 工具 | 已完成范围 | 边界 |
|---|---|---|
| drawing_inspect_object_config | 真实读取对象属性、显示样式、大类下拉完整 19 项、继承菜单和线样式替换栏；实际搜索墙并按原 ID 定位 | 当前渲染树，折叠后代不代表完整覆盖；搜索结果保留相关祖先与后代 |
| drawing_update_object_properties | 墙的可选择性、剖到显示截面、立面图侧面不显示设为自定义并回读；父类实际值保留 | 其他真分类、全部剖切选项和随上级写入未逐项验收 |
| drawing_replace_object_line_style | 墙的浅底造型线引用替换，候选完整分页唯一定位，其他可见行不变 | 定制厨柜大类浅底轮廓线及后代继承已进一步保存回读；截面线、深底、填充、遮罩、抽屉内新建仍未实测 |
| drawing_save_object_config | 保存时间更新，刷新、重载原客户后按原 ID 回读属性和引用预览通过 | 配置级保存；无独立服务器 API 验证，不发布 |
| drawing_frontend_navigation | 真实打开图纸菜单、施工图纸工作区和设置下拉，读到配置更新提示 | 不切换模板、不更新配置；进入工作区可触发网站智能布局；未确认最终效果 |
| drawing_inspect_frontend_drawing | 只读设计页编辑视图/布局图纸的当前文字、控件和图标依据 | 未确认当前账号、企业模板、配置更新或最终墙体效果 |

2026-11-19 完成上述墙属性、造型线引用及保存回读；前端尚未通过验收。字段规则、继承语义和证据见 [对象配置](../../drawing-object-workflow/references/object-config.md)。

## 诊断与接口研究

| 工具 | 能力 | 状态 |
|---|---|---|
| drawing_capture_api | 限定路径的被动网络采集，扩展会话存储 | 刷新保留设计已实现；新版真实刷新验收待完成 |
| drawing_read_api | 已观察路径、模板及配置接口研究入口 | full-config 已通过 Host 解码载入客户的主配置和表格配置；其他配置分片及模板读取另验 |
| drawing_api_field_probe | 现有表格标题的接口写入、回读与还原实验 | 目录表已通过本机 MCP 实测；当前 Host 尚未发现新工具，不泛化为其他字段或类型可写 |
| drawing_table_field_probe | 白名单表格字段往返，支持原值检查、版本绑定及独立回读 | 2026-11-30 目录表行高、显示标题、显示表头及明细表行高已通过本机 MCP 修改回读和还原；新入口 title 分支仅模拟测试；2026-12-01 Host 已发现并直接 verify 还原状态，图面效果另验 |

不将 HTTP 200、未解析编码文本、空记录或本地服务在线视为业务成功。
采集权限与部署见 [HTTP 连接](connection-http.md)。

## 实验与占位能力

- drawing_create_line_style：旧 MCP_TEST_ 测试入口，包含保存尝试，不作通用入口使用。
- drawing_create_line_style_and_save：实验性完整流程，仍有全列表展示限制，未完成真实保存验收。
- drawing_save_config、drawing_publish_config：当前返回未执行或目标不匹配，不具备已验证的写入能力。
- 已有线样式编辑和回执保存使用上节工具；复制、删除、DWG/DXF/CTB 批量导入尚未形成已验证通用工具。
- 对象配置超出上节已验证字段的范围，以及标注配置、视图、表格、图纸、下载、参数、页面、其他配置、历史版本：不能从导航可见或样式局部能力推断已支持。

## 前端配置更新与画面读取

drawing_sync_frontend_configuration 已真实完成企业模板检查与更新确认，全部重新生成保持未勾选，观察到“成功应用最新配置”；不重复提交。drawing_capture_frontend_view 的普通画布路径遇到全黑，新增浏览器合成截图后台模块仍待扩展重载后实测。不能由后台保存或更新成功提示推断红色轮廓已生效。见 [前端配置更新](../../drawing-frontend-validation/references/frontend-sync.md) 和 [图纸读取](../../drawing-frontend-validation/references/frontend-capture.md)。


2026-11-20 已在真实设计端通过浏览器合成截图读取平面布置图，观察到两处柜体的红色加粗边线及黑色墙线，完成当前视图的颜色对照验收。不同绘图版本支持 scene2d 与 scene-2d 两类画布容器；同一文档的模块路由切换不视为换号，但仍核对来源、文档时期、账号名称、标题和截图前后状态。截图采用画布内稳定区域，以免浏览器调试提示条引发重排而误丢图。该证据不推广到其他视图，未测量图纸最终物理线宽。


## 图纸配置

服务器只读目录与拼接摘要、已有文件夹 numberPrefix 单字段保存/回读/还原已通过本机 HTTP MCP。编号前缀已完成前端目录图面变化与还原，其他字段图面另验；Host 新入口发现仍待验；图纸和文件夹同名时按真实 nodeId、kind、parentId、linkedId 定位。新旧布局并存返回 mixed，不猜开关。详见 [图纸流程](workflow.md#图纸配置读取与编号往返) 和 [验收记录](https://github.com/zhu1335411399-spec/kujiale-drawing-agent/blob/main/docs/sheet-config-acceptance.md)。比例、目录增删、生成规则、拼接及模板参数写入未接通。
