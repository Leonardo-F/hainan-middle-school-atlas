# 共建海中 · 免费投稿后端（dev）
本版本是可部署的前后端原型，默认 **未开放投稿**。GitHub Pages 和单文件离线版的浏览、游戏、编辑和 JSON 导入导出不依赖后端。只有 HTTPS 网页配置成功后才加载 CAPTCHA。暂不允许上传视频；公开资料链接可填写，维护者不得自动抓取该链接。
    
## 部署准备（零元方案）
1. 由维护者申请一个独立 Supabase Free 项目和 Cloudflare Turnstile 免费站点。禁止绑定自动付费升级；核实当前套餐的实际配额。先实测中国大陆访问（网站、API 和 CAPTCHA 分别测试），不可把海外环境的测试当作国内通过。
2. 在项目 SQL Editor 或 CLI 执行 `supabase/migrations/202612220001_community.sql`。确认 `community-inbox` 为**私有** bucket，匿名及登录用户均无读取/写入政策；投稿表 RLS 开启且无匿名读写政策。不要在共用项目中部署，宽泛的其他 storage policy 可能破坏隔离。
3. Turnstile hostname 设置为 `leonardo-f.github.io`（若实际域名不同则同步修改）；通过服务端验证 token，而非仅前端勾选。Supabase Edge Function secrets 设置 COMMUNITY_ORIGIN=https://leonardo-f.github.io、COMMUNITY_HOSTNAME=leonardo-f.github.io、TURNSTILE_SECRET_KEY（真实密钥仅在后端）；SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY 为服务端环境变量。不要将 service-role、Turnstile secret 或个人访问令牌写入 Git、前端、日志或对话。
4. 在仓库根目录使用 Supabase CLI（先登录并 link 到专用免费项目）部署：
   ```bash
   supabase db push
   supabase functions deploy community-submit --no-verify-jwt
   ```
   公开函数仅接受预设来源的 JSON POST、服务端一次性 CAPTCHA 验证、长度及照片约束、数据库事务预留名额。CORS 不是身份验证；公开 URL 可能遭滥用。上线前测试防刷与当前 Free 额度。Turnstile 国内可用性待实测。
5. 只将项目 HTTPS endpoint、公有 Turnstile site key 写入 `js/features/community-config.js`，通过测试后把 enabled 改为 true；`npm run build` 重新生成单文件。离线及 HTTP 模式仍明确不可投稿；不假装提交成功。

## 审核与运营
- 免费版采用 Supabase Dashboard 中的 community_submissions 表与私有 Storage 查看资料；不另建公网管理页，不允许匿名用户读取投稿。
- 仅一张照片，12 MB 原文件上限、客户端 JPEG 缩放到长边 1600 像素及 512 KiB 上限；客户端重编码通常删除原始元数据，但不能把它当作后端隐私保障。服务端基础 JPEG 容器检查不等于完整解码或安全扫描，不把原图公开，不执行文件。审核时注意恶意文件、未成年人面部、个人信息、授权和上传者的删除请求；拒绝不合格资料。敏感资料先删除。链接不自动抓取。
- 一次性 CAPTCHA，原子预留每日滚动 30 条、总 600 条；最坏占用约 300 MiB 图片，不依赖客户端限制。失败也计入保留名额；巡检 uploading/failed 状态和私有孤儿文件；先删 Storage 对象再删数据库行。保留受控空间和及时清理策略。**这不是按网络地址限流，也不能完全阻止消耗 API 请求的攻击**。如异常则先将端点暂停，不能仅关闭前端。
- 待审资料仅作证据，不自动修改地图。确认用户有权提供并取得另行公开许可，维护者才可纳入 GitHub 的 OSM/照片证据和建筑数据；不公开投稿者身份。拒绝或撤回的资料清理，删除记录与图片。确认资料保留期与告知文本后再开通。
- Free 项目可能因低活跃暂停；真实提交超时不能保证是否已写入，应提示保留资料、核对后再重试。

## 真实上线验收（未执行，待账号/配置）
- 真实照片与纯文字资料各提交一次，拿到编号且 Dashboard 存在 pending 记录；私有文件只对管理员可见。
- 无 token、重复/过期 token、错误 hostname/action、错误 Origin、过大/伪造照片、异常 URL、并发超过名额、权限绕过、网络断开以及移动端体验均测试。
- 国内手机网络验证 CAPTCHA、上传和成功/失败提示；停用后台时既有地图正常。
- 资料提交后走完整人工审核和删除链路，再合并 main。
