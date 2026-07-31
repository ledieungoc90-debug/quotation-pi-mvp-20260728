# 2026-07-31 北京生产部署：单据行手填规格（e9f93b3）

## 部署内容

- 提交：`e9f93b368f78c341331404fb61bd85e9405a2fc7`（main，PR #4 合并提交）
- 功能：单据行新增独立规格行——尺寸、克重（组内候选值下拉建议）、定制要求；
  PDF/Excel/预览/飞书产品描述统一呈现规格；聚合主 SKU 描述不再重复规格
- 验证基线：`bash scripts/agent/verify.sh full` 全绿
  （ESLint、TypeScript、Vitest 217/217、Next.js build）

## 部署方式

- 北京本地差量构建（基底为上一版镜像，本次无依赖变更）
- 源码包 SHA-256 两端一致：
  `0612a45b5aa89f455ae812a01c55f6963bf2b6bfdb595eff015d5395849fbc97`
- 新镜像：`deploy-app:e9f93b3`（`127dc7703530`），已标记 `latest`
- 回滚镜像：`deploy-app:rollback-20260731T202718Z`（=14e393f 镜像）

## 备份

- 部署前数据备份（27,984,492 字节，非空验证通过）

## 部署后验证

- `quotation-pi-app` healthy；`/health` 200；`/documents` 200；外网 401
- 业务数据不变：documents 32、READY 26
- 容器日志窗口无 error/fail；服务器构建产物已清理

## 待人工验收（浏览器）

- 产品行下方的规格行排版（方案 A）：尺寸/克重下拉建议、定制要求宽输入、窄屏堆叠
- 填写规格后预览与导出 PDF/Excel 中的
  `Size: … / … GSM`、`Custom: …` 展示
