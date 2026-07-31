# Claude Code 项目交接说明

日期：2026-07-31

## 1. 交接目标

请接手“维万 AI 超级助手 / 报价与 PI 协作系统”的后续开发和优化。

第一阶段只做独立、只读审计：理解系统、运行检查、列出有证据的优化清单。
在用户确认任务拆分之前，不修改代码、不部署、不写飞书、不调整生产数据。

## 2. 正确的代码基线

- 私有仓库：
  `https://github.com/ledieungoc90-debug/quotation-pi-mvp-20260728`
- 默认分支：`main`
- 当前基线：`1bd7dc0`
- 生产应用源代码提交：`8769891`
- 已合并 PR：
  `https://github.com/ledieungoc90-debug/quotation-pi-mvp-20260728/pull/1`
- 远程交接分支：`handoff/current-production`

不要使用旧仓库 `ledieungoc90-debug/quotation-pi-mvp`。该仓库停留在
2026-07-17，不包含后来完成的飞书协作、PI 预览确认流程和新版 UI。

交接目录由当前生产源代码归档与新的正式仓库 `main` 复核生成。生产源代码
与 `main` 的应用代码一致；本次只补充了交接、规则和北京迁移验收文档。

## 3. 在另一台 Mac 上取得项目

Mac 上需要先配置好 GitHub 私有仓库访问权限。推荐安装并登录 GitHub CLI，
然后执行：

```bash
mkdir -p ~/Projects
cd ~/Projects
gh auth status
gh repo clone ledieungoc90-debug/quotation-pi-mvp-20260728 quotation-pi-mvp \
  -- --branch handoff/current-production --single-branch
cd quotation-pi-mvp
```

如果不使用 GitHub CLI，也可以在已有 GitHub SSH 权限的前提下执行：

```bash
mkdir -p ~/Projects
cd ~/Projects
git clone --branch handoff/current-production --single-branch \
  git@github.com:ledieungoc90-debug/quotation-pi-mvp-20260728.git \
  quotation-pi-mvp
cd quotation-pi-mvp
```

不要把生产 `.env`、数据库或客户文件复制到 Mac。初始审计只需要仓库代码。

## 4. 接手后的第一步

先完整阅读：

1. `AGENTS.md`
2. `CLAUDE.md`
3. `DESIGN.md`
4. `.ai/tasks/TASK-CLAUDE-AUDIT.md`
5. `docs/acceptance/quotation-pi-mvp.md`
6. `docs/acceptance/2026-07-31-beijing-server-migration.md`

然后在项目根目录运行：

```bash
bash scripts/agent/handoff-check.sh
```

第一轮输出必须包括：

1. 简洁的系统模型
2. 按 P0、P1、P2 排序的发现
3. 每个发现对应的文件/行号、影响和复现方法
4. 尚未覆盖的验证盲区
5. 互不重叠的小任务拆分
6. 建议最先实施的一个任务

不要把推测写成已确认缺陷；推测必须标记，并说明还需要什么证据。

## 5. 已完成的主要能力

- 多公司、公司专属产品来源与产品选择
- 飞书产品目录、订单、订单明细、采购跟进协作
- PI 产品简称、颜色、产品图片和响应式排版
- “已付款 / 采购中”订单自动进入采购跟进且不重复创建
- 版本化 PDF、Excel 和 PDF 第一页 PNG 预览
- 草稿流程：编辑 -> 预览 PI -> 确认正式 PI -> 同步飞书
- 打开预览页后自动显示与最终 PDF 一致的第一页
- Linux / Node 22 下的 PDF 预览渲染
- Airtable 风格工作区 UI

## 6. 不可破坏的业务规则

1. 草稿预览不能消耗正式 PI 编号。
2. 保存或预览草稿不能同步飞书。
3. 确认正式 PI 时，先分配或保留 PI 编号并生成 READY 文件，成功后才同步飞书。
4. 重复确认不能创建重复正式版本或重复飞书记录。
5. 修改已有正式 PI 时保留原 PI 编号，确认后创建新版本。
6. 产品选择必须按租户、公司和产品来源隔离，不能串库。
7. PDF、Excel、PNG、订单头和订单明细必须来自同一份已保存快照。
8. 金额必须用整数最小货币单位存储，不能改成浮点金额。

## 7. 当前生产环境

- 当前生产：阿里云北京，`http://39.106.180.229/`
- 本机 SSH 别名：`quotation-pi-beijing`
- 旧香港节点：本机 SSH 别名 `quotation-pi-aliyun`；其 PI 应用已停止，
  不再作为在线回滚环境
- 应用目录：`/opt/quotation-pi`
- 持久化数据：`/opt/quotation-pi/deploy/data`
- Compose：`/opt/quotation-pi/deploy/docker-compose.yml`
- 应用端口只绑定 `127.0.0.1:3010`
- 公网由 Caddy 处理，未授权请求返回 HTTP 401

北京服务器约为 2 vCPU、2 GiB 内存、40 GiB 系统盘，并配置了 2 GiB
swap。由于大陆服务器从 Docker Hub 拉取镜像可能失败，本次迁移使用了从
健康的香港生产服务器导出的精确镜像。后续部署不要临时改用不受控镜像源；
应优先采用受控 CI、阿里云 ACR 或经过验证的镜像传输方案。

迁移后已核对：

- 88 个有效产品
- 30 份历史单据
- 26 个 READY 导出版本
- 2 套有效公司资料
- 2 个产品来源
- 38 个客户
- 148 个私有文件
- PDF、Excel、PNG、产品图片、飞书产品目录调用均正常

## 8. 安全边界

- 交接文件不包含生产 `.env`、数据库、客户文件、SSH 私钥或访问令牌。
- 不读取、打印、提交或粘贴任何密钥值。
- 未经用户对该项操作明确授权，不得：
  - 部署或回滚生产
  - 停止北京服务器或重新启动香港节点的 PI 应用
  - 修改 Caddy、端口、安全组或认证
  - 修改飞书表结构、流程、权限或生产记录
  - 执行 SQLite 迁移或生产数据修复
  - 合并 PR、删除分支或执行破坏性 Git 操作

## 9. 建议优先审计的风险

### P0

- 正式确认在多个应用进程之间是否真正幂等。
- 飞书返回的订单和明细 record ID 是否持久化，修改正式 PI 时是否可能
  重复创建记录。
- 导出失败时是否可能已经消耗正式 PI 编号。

### P1

- 租户、公司和产品来源隔离是否覆盖所有 API 与服务层。
- 并发编辑或旧页面提交是否会覆盖新数据。
- PDF、Excel、PNG 和飞书同步是否严格使用同一快照。
- 飞书部分同步失败时，用户能否看到可恢复、可重试的状态。
- 当前只有反向代理基础认证；后续多公司使用前需要正式登录、角色与权限模型。

### P2

- 飞书产品目录查询缓存、分页和网络超时。
- PNG/PDF 预览生成速度与缓存命中率。
- 手机端和关键浏览器流程的验收覆盖。
- 域名、备案和 HTTPS 的正式上线方案。

## 10. 实施阶段的验证

用户批准具体任务后，先复现、补回归测试，再修改。完成前运行：

```bash
bash scripts/agent/verify.sh
```

任何完成声明都必须附带最新的测试、类型检查、Lint、构建和必要的浏览器
验收证据。

## 11. 可直接给 Mac 上 Claude Code 的启动指令

```text
你现在接手“维万 AI 超级助手 / 报价与 PI 协作系统”。

正式私有仓库：
https://github.com/ledieungoc90-debug/quotation-pi-mvp-20260728

请先在 Mac 终端执行：

mkdir -p ~/Projects
cd ~/Projects
gh repo clone ledieungoc90-debug/quotation-pi-mvp-20260728 quotation-pi-mvp -- --branch handoff/current-production --single-branch
cd quotation-pi-mvp

请先完整阅读 CLAUDE-HANDOFF-2026-07-31.md、AGENTS.md、CLAUDE.md、
DESIGN.md 和 .ai/tasks/TASK-CLAUDE-AUDIT.md，然后运行：
bash scripts/agent/handoff-check.sh

第一阶段严格只读：不要修改代码，不要部署，不要修改飞书或生产数据，
不要读取或输出任何密钥。请先给我：
1）系统结构摘要；
2）P0/P1/P2 审计发现及证据；
3）验证盲区；
4）互不重叠的小任务计划；
5）建议优先执行的第一个任务。

等我确认任务计划后，你再进入写入阶段。任何部署、飞书写入、数据库迁移、
服务器配置或 GitHub 合并，都需要我对该项操作单独明确授权。

香港节点的 `quotation-pi-app` 已停止，不再提供 PI 服务，也不是在线回滚
环境。香港服务器仍承载其它系统，不能停止整台服务器或共享 Caddy。
```
