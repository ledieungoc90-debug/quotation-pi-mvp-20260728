# 2026-07-31 北京生产部署：审计 P0/P1 修复（8f5eab0）

## 部署内容

- 提交：`8f5eab0b54135ef299a22b791d679c89df6319ac`（main，PR #2 合并提交）
- 包含修复：飞书订单记录 ID 持久化与修订去重（P0-1）、同步失败落库与重试（P0-2）、
  QT 导出不再创建飞书订单（P0-3）、先校验后升号（P1）、草稿乐观锁（T3）、
  服务端 payload 校验（T4）、飞书目录 60 秒缓存（T5）、e2e 测试跨平台化
- 验证基线：`bash scripts/agent/verify.sh full` 于该提交全绿
  （ESLint、TypeScript、Vitest 204/204、Next.js build）

## 部署方式（网络受限应急路径）

- 北京机无法访问 Docker Hub（拉取 node:22 元数据超时），
  按用户指示不再借道香港服务器
- 采用「差量构建」：以现役生产镜像 `deploy-app:latest`（含 Node 22.23.2 与
  全部 node_modules，本次无依赖变更）为基底，注入 SHA-256 核对过的
  `8f5eab0` 源码并在北京本地重新 `next build`
- 源码包 SHA-256（本地与北京一致）：
  `e26545597edd9d7c33e2ef9cf044678ddfb4b4c06bddfaa963c1575b315ee6a5`
- 新镜像：`deploy-app:8f5eab0`（`99ab644514f2`），已同时标记为 `latest`
- 后续应建立阿里云 ACR 受控镜像通道，避免依赖旧镜像做基底（待办）

## 备份

- `/opt/quotation-pi/backups/data-20260731-161208.tar.gz`（27,995,495 字节，
  175 个条目，部署前创建并验证非空）
- 回滚镜像：`deploy-app:rollback-20260731T171528Z`（`0945ec4bcc23`）

## 部署后验证

- 容器：`quotation-pi-app` healthy（`docker ps`），`quotation-pi-caddy` 正常
- `GET /health`（host 内 127.0.0.1:3010）= 200
- `GET /documents` = 200
- 外网根路径 = 401（Caddy 边界正常）
- 业务数据与部署前基线一致：documents 32、READY 版本 26、
  active products 88、customers 41
- 迁移生效：documents 表新增 `feishu_order_record_id`、
  `feishu_order_line_ids`、`feishu_sync_state`、`feishu_sync_error` 四列
- 容器日志（部署后 10 分钟窗口）无 error/fail/warn
- 构建产物与源码包已从服务器清理

## 未完成 / 待办

- 真实飞书修订链路（订单 update + 明细删旧重建 + deleteRecord 权限）
  尚未在生产实测，建议下一次真实 PI 修订时观察飞书侧结果
- T6：飞书订单表存量核对（QT 伪订单 / 历史重复订单）待执行
- 阿里云 ACR 镜像通道建设待办
- 生产 root 密码曾以明文交换，建议尽快更换并禁用密码登录
