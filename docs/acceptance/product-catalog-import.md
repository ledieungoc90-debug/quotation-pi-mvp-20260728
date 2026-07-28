# 产品目录与 AI 工作区本地验收

- 验收日期：2026-07-16
- 验收范围：本地开发环境；本记录不代表已部署或已完成线上验收
- 真实数据源：`C:\Users\yaoyi\Desktop\台尼\帽子(1).pdf`

## 本地验收证据

- 全量 E2E 在每次运行独有、非链接的 `tests/.tmp/<run-id>` 数据库与文件目录中执行；统一 containment validator 要求 DB 严格为该 root 下的 `app.db`、storage 严格为同 root 下的 `files`，runner/Playwright/seed 缺任一环境变量或跨 root 都立即失败。runner 校验默认 `data/app.db`、`app.db-wal`、`app.db-shm` 各自的存在状态、SHA-256、mtime 和大小在运行前后不变，并在安全路径检查后清理 sandbox。Playwright 禁止复用已有 3000 端口服务。
- 真实 PDF 在公司共享目录验收之前导入：识别 88 项，有效 88 项，需要确认 0 项；A-001/C-016 来自该次真实导入，不由 seed 覆盖。
- 目录边界已核对：A-001 `Baseball Cap A-001` 与 C-016 `Baseball Cap C-016` 均可搜索。
- 首页标题为“维万AI超级助手”，工作区标题为“创建新的 PI”，客户资料位于产品选择之前。
- 客户→产品完整旅程通过：填写 Buyer Ltd./London，搜索并选择 A-001，实时预览同步更新，可保存草稿并进入已保存单据。
- 维万与 Panvetor 均可搜索 A-001 和 C-016；产品目录为共享目录，不按公司复制。
- Panvetor 保持不完整预设：显示“公司资料待完善”，保存草稿可用，“生成正式 PI”禁用。
- 公司选择会持久化；刷新后恢复 last-used 公司。Panvetor 草稿已实际保存并从隔离数据库回读：buyer、A-001 和 `sourceCompanyId` 正确，且不会带入维万的 payment/bank source id；新建单据可搜索并复用刚保存的客户地址。

## 自动化质量门

- Vitest：27 个测试文件、75 项测试通过；包含 WAL-only canary、跨 root 拒绝及 seed 缺环境变量前置拒绝。
- ESLint：通过。
- TypeScript 类型检查：通过。
- Next.js 生产构建：通过。
- Playwright：以真实 `HAT_CATALOG_PDF` 执行 28 项全量浏览器测试，28/28 通过、0 skip；真实目录先导入用例耗时 14.3 秒，独立导入验收用例耗时 8.7 秒，均完成 88/88 校验。

## 尚未覆盖

- 本任务没有执行部署、线上健康检查、线上备份或生产数据核对。
- 本地自动化不替代人工打开导出 Excel/PDF 的排版验收。

## 线上部署与验收（2026-07-16）

- 最终部署提交：`85269ecb8cb6e956bd82327bfefd8bda4bef538d`（含正式导出的并发版本分配、PENDING/READY 可见性、失败恢复和文档状态 CAS 保护）。
- 生产地址：`http://8.210.231.118/`；页面标题为“维万AI超级助手”。
- 部署前数据备份：`/opt/quotation-pi/backups/pre-workspace-20260716224520.tar.gz`，大小 3,117,454 bytes，已验证为非空归档。
- 仅执行 `quotation-pi-app` 的构建与重建；Caddy、两套 Directus 与两套 PostgreSQL 容器未停止、未重建，验收时仍保持原运行时长。
- `quotation-pi-app` 状态为 healthy；服务器内网 `/health` 返回 HTTP 200 和 `{"status":"ok"}`。
- 生产数据核对：88 个产品、88 个产品图片文件、历史单据数量 0（与部署前一致）；公司预设恰好 2 套，维万为首次默认公司，Panvetor 为待完善预设。
- 线上 Chrome 验收：工作区导航、客户优先流程、实时预览、A-001 与 C-016 搜索均正常；A-001 图片成功加载；维万与 Panvetor 均可访问共享目录。
- Panvetor 切换与刷新状态正常；选择 PI 后显示“公司资料待完善”，保存草稿可用，“生成正式 PI”禁用。
- 维万公司地址、电话以及付款/银行预设当前仍待业务方录入；在完善前正式 PI 按规则保持禁用。

## 仍需人工确认

- 完善维万的真实公司抬头、地址、电话、付款信息和银行信息。
- 完成后人工生成一份 Excel 与 PDF，确认最终排版、公司资料及收款内容。

## 西班牙地址本地识别部署（2026-07-17）

- 部署提交：`48e521d5aaffab97cbe456c329fb46b3f5a4869c`。
- 部署前备份：`/opt/quotation-pi/backups/pre-spanish-address-20260717143037.tar.gz`，大小 3,499,511 bytes，已验证为非空归档。
- 上传代码包 SHA-256：`c8810ffde3e9a247ed67d58261e860d7ca99095edf95b0bdf298af958ff7af14`，服务器校验通过。
- 本地质量门：Vitest 29 个文件、92 项测试通过；ESLint、TypeScript、Next.js 正式构建通过；Playwright 28 项通过、2 项因未提供真实 PDF 路径按预期跳过。
- 西班牙重复地址浏览器验收通过：识别 `Spain`、`Alcobendas, Madrid` 和去重后的完整地址，且识别结果可手动修改；识别全程为本地规则，不调用外部 API。
- 线上应用状态为 `running/healthy`，服务器内网 `/health` 返回 `{"status":"ok"}`；生产代码已包含新的多语言地址规则。
- 生产数据核对：88 个有效产品、2 套公司预设、6 份历史单据。
- 仅重建 `quotation-pi-app`；Caddy、两套 Directus 与两套 PostgreSQL 保持原运行时长，未被重启。

## 刷新恢复与中文错误恢复部署（2026-07-17）

- 部署提交：`d8d3c2b76430fa161142b41d803d203b5b1ee056`。
- 部署前备份：`/opt/quotation-pi/backups/pre-draft-recovery-20260717155855.tar.gz`，大小 3,497,793 bytes，已验证为非空归档。

## 2026-07-17 邮箱宽松校验修复

- 部署提交：`e5dd42d`。
- 本地检查：ESLint、TypeScript、生产构建全部通过；Vitest 33 个文件、107 项测试通过；Playwright 29 项通过、2 项按既有环境条件跳过。
- 部署包 SHA-256：`94f9961f00f234b92c309180367ebc51fcfeed4603ffa754eb2f876190b6d1f5`，服务器校验通过。
- 部署前备份：`/opt/quotation-pi/backups/pre-email-fix-20260717180819.tar.gz`，大小 3,499,810 bytes，已验证为非空归档。
- 上线后 `/health` 返回 `{"status":"ok"}`，`quotation-pi-app` 状态为 `running/healthy`。
- 数据保持不变：有效产品 88、公司主体 2、历史单据 8。
- Caddy、两套 Directus 和两套 PostgreSQL 的运行时长未重置，仅重建 PI 应用容器。
- 生产页面已验证：非标准邮箱 `11@22` 显示黄色提示“邮箱格式可能不正确，请检查”，页面不再显示原始 Zod 校验信息；为保留用户当前未保存草稿，未在生产页面代替用户点击保存。宽松保存与刷新恢复由自动化测试覆盖。
- 上传代码包 SHA-256：`61a6edc745deda15dcb8458f06fb4653e1c3997520305b5da9c5e138f8991224`，服务器校验通过。
- 本地质量门：Vitest 32 个文件、102 项测试通过；ESLint、TypeScript、Next.js 正式构建通过；Playwright 29 项通过、2 项因未提供真实 PDF 路径按预期跳过。
- 生产 Chrome 恢复验收：填写客户 `DRAFT-RECOVERY-SMOKE-20260717`、地址、A-001、数量 3、单价 12.50 后刷新，全部字段和金额预览恢复；控制台无错误。
- 成功保存后生成测试单据 `PI-20260717-0001`，总金额 USD 37.50；重新打开新建工作区时客户为空、产品行为 0，证明已保存内容不会作为旧草稿再次恢复。
- 中文错误恢复边界已打入生产静态资源，包含“重新加载并恢复草稿”；确定性错误页行为由单元测试覆盖，未通过破坏性方式人为制造生产 RSC 版本冲突。
- 线上应用为 `running/healthy`，服务器内网 `/health` 返回 `{"status":"ok"}`；生产数据为 88 个有效产品、2 套公司预设和 8 份历史单据（含本次验收新增 1 份）。
- 仅重建 `quotation-pi-app`；Caddy 保持 21 小时运行，两套 Directus 与两套 PostgreSQL 保持 2 周运行，均未重启。
## 右侧报价单预览可编辑版本部署（2026-07-17）

- 部署提交：`2a0a9f7`；上传代码包 SHA-256：`1fd7744c624e15367f157daeb039922f00628c1b415024096e3cf2f6808b54c8`。
- 本地质量门：ESLint、TypeScript、Next.js 正式构建全部通过；Vitest 35 个文件、115 项测试通过；Playwright 32 项通过，2 项按真实目录环境条件跳过。
- 部署前备份：`/opt/quotation-pi/backups/pre-editable-preview-20260717190503.tar.gz`，大小 3,759,823 bytes，已验证为非空归档。
- 线上应用为 `running/healthy`，服务器内网 `/health` 返回 `{"status":"ok"}`。
- 生产数据部署前后保持一致：88 个产品、2 套公司资料、9 份历史单据。
- 仅重新构建 `quotation-pi-app`；Caddy、两套 Directus 与两套 PostgreSQL 的运行时长未重置。
- 右侧报价单预览现支持直接修改公司、客户、日期、条款、银行、产品行、费用及备注；产品图片可从目录替换、上传或删除；行金额、小计和总金额继续自动计算且不可手动覆盖。
- 线上地址的健康检查已通过；受当前内置浏览器对 HTTP IP 地址的安全限制，未在该浏览器中修改生产草稿。完整编辑、保存、刷新恢复和响应式流程已由 Playwright 自动化覆盖。
## PDF Unicode 字体修复部署（2026-07-17）

- 根因：PDF 导出一直使用 Helvetica，中文及部分重音字符不在其字形范围内，导致公司抬头乱码、字符宽度错误和联系方式重叠。
- 部署提交：`f6947ec`；上传代码包 SHA-256：`91bfd04291520c396a6d47fac406c0b39a4f9a50540b497f7da44706a7fac939`。
- 嵌入经过 PDF 范围裁剪的 Noto Sans SC 静态 TTF 字体，并保留 SIL Open Font License；字体文件 SHA-256：`9194c8a5e7e400e00cec73532216cd698573ef0e24f48ecf20e5996c8dd9fd48`。
- 回归测试覆盖中文公司名、中文地址、`José` 和 `Nº`；Vitest 35 个文件、116 项通过，Playwright 32 项通过、2 项按环境条件跳过；ESLint、TypeScript 和正式构建通过。
- 部署前备份：`/opt/quotation-pi/backups/pre-pdf-unicode-20260717192804.tar.gz`，大小 3,921,762 bytes。
- 线上服务为 healthy，生产数据部署前后保持 88 个产品、2 套公司资料、10 份单据；其他容器未重启。
- 使用线上容器生成独立测试 PDF 并渲染成图片检查，中文、重音字符、表格及联系方式均清晰且无重叠；该检查未创建或修改业务单据。
