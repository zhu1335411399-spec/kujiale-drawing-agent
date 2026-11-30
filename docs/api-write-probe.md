# 网页接口写入探测（未完成写入验收）

后续进展：2026-11-30 已找到正确施工图沙箱并完成目录表标题接口写入、独立回读和还原，见 [后续验收](api-field-roundtrip-acceptance.md)。下文保留为此前受阻记录，不代表当前结论。

日期：2026-11-27。仅记录匿名技术证据，不包含客户、账号、配置 ID、会话、请求正文或凭据。

## 结果

本轮未跑通“接口只改目标字段—保存—回读—还原”。阻塞发生在可解析配置读取阶段，未发出配置保存或发布请求；未修改业务字段，无业务数据需要还原。结束采集后重新载入原客户，页面目录表标题仍为“目录”，后台保存版本保持测试前版本。未更新前端配置。

## 实测证据

1. 直接调用现有 `drawing_read_api(resource=full-config)`，首先返回 `No unique observed root configuration; refresh target page`。同一页面加载过多个根配置，现有读取器要求历史观察到的根配置 ID 唯一；它没有按当前客户/基础配置绑定目标。
2. 核对无未保存修改后，开启 `drawing_capture_api` 并刷新，重新观察初始化请求。再次读取返回 `Page common package unavailable`。
3. 实际诊断：顶层页面存在会话和 `pubCmnPackages` 对象，但 `pubCmnPackages['@qunhe/tools-common']` 为 `undefined`，没有可用模块 keys。旧适配器依赖这里的 HTTP 模块及 `getEncryptedClient`，因此未执行后续客户端读取。
4. 浏览器正常初始化流量中的 `/construction-cms/api/basicConfig/get`、`/construction-cms/api/net-config/setting`、`/construction-cms/api/net-config/list/v1` 和 `/dcs-drawing/site/api/open/config/full/get` 返回 HTTP 200、Content-Type 为 `text/plain`，采集器将正文标记为 `encoded-or-text`，未解析成配置 JSON。此证据确认当前采集器不能解析，不能仅凭该标记判定具体加密算法或排除编码/压缩。
5. 采集已停止。未重放采集请求，未提交目标字段编辑、接口保存或发布。正常网页初始化产生的编辑锁维护请求不属于配置字段保存。

本轮没有复现 HTTP 406；历史 406 的根因不能由这次结果推断。旧加密客户端入口不可用，也不证明网站接口无法封装。

## 下一步应解决的问题

- 找到当前版本网页实际使用的 HTTP/加解密模块入口，验证其请求构造和响应解码；不能继续假定旧公共包路径可用。
- 将当前客户、基础配置及根配置 ID 绑定起来，不能简单挑历史请求里的第一个或最后一个 ID 进行写入。
- 在解码成功后读取完整原值，采集一次明确保存的请求结构；确定保存粒度、版本/锁机制，以及是否提交整份配置。
- 明确区分“接口支持单字段更新”和“客户端只改变单字段、服务端接收整份配置”。整份提交必须完整保留未知字段、比较差异并检查并发变化；不能以单字段界面修改宣称接口支持 PATCH。
- 完成上述条件后，才能尝试目标标题变更、服务器独立回读、原值还原与再次回读。写入结果未知时只核验，不重发。

