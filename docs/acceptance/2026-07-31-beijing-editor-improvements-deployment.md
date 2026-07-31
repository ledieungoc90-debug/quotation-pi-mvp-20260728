# 2026-07-31 北京生产部署：选品与录入体验改进（14e393f）

## 部署内容

- 提交：`14e393f0d19ac8e7312a7381278e54ed98e344e0`（main，PR #3 合并提交）
- 功能：产品选择器按产品ID聚合主 SKU（规格手填）、客户信息按公司名查重、
  公司设置支持默认产品库配置、单据类型 PI/报价单双按钮
- 验证基线：`bash scripts/agent/verify.sh full` 全绿
  （ESLint、TypeScript、Vitest 212/212、Next.js build）

## 部署方式

- 与 8f5eab0 相同的北京本地差量构建（基底 `deploy-app:latest`=8f5eab0 镜像，
  本次无依赖变更）；源码包 SHA-256 两端一致：
  `c4d7d4ff282de39ddcfe738e6332fbf626bb774c88cba107dba5027153b9faf2`
- 新镜像：`deploy-app:14e393f`（`7bc500b6ca27`），已标记 `latest`
- 回滚镜像：`deploy-app:rollback-20260731T183733Z`（=8f5eab0 镜像）

## 备份

- `/opt/quotation-pi/backups/data-20260731-183005.tar.gz`（27,979,163 字节，
  部署前创建并验证非空）

## 部署后验证

- `quotation-pi-app` healthy；`/health` 200；`/documents` 200；外网根路径 401
- 业务数据与部署前一致：documents 32、READY 26、customers 41
  （客户查重在首次打开制单页时惰性执行，执行后 customers 数会减少，属预期）
- 容器日志 3 分钟窗口无 error/fail
- 服务器构建产物已清理

## 待人工验收（浏览器）

- 选品列表是否只显示主 SKU、规格是否需要手填、颜色选项是否合并
- 单据类型双按钮交互
- 切换公司时产品库与付款信息是否自动带出（需先在公司设置里配置默认产品库）
- Playwright E2E 未在本机运行（无浏览器环境），用例已同步更新
