# 内部部署与恢复

## 安全边界

本 MVP 没有登录功能，只能部署在公司内网，并由防火墙或反向代理限制来源 IP。不得把端口直接暴露到公网。生产环境必须设置 `INTERNAL_DEPLOYMENT_ACKNOWLEDGED=true`。

## 持久数据

- SQLite：`SQLITE_PATH`，默认 `data/app.db`
- 图片和导出文件：`PRIVATE_STORAGE_DIR`，默认 `data/files`

两个路径必须放在持久磁盘，并一起备份。

## 启动

```powershell
npm.cmd install
npm.cmd run build
$env:INTERNAL_DEPLOYMENT_ACKNOWLEDGED='true'
npm.cmd run start
```

## 备份

```powershell
powershell -ExecutionPolicy Bypass -File scripts/backup.ps1
```

脚本使用 SQLite 在线备份 API 创建一致数据库副本，并复制图片及导出文件。建议每天备份，并将备份目录同步至另一块受控磁盘。

## 恢复

1. 停止应用。
2. 备份当前 `data` 目录。
3. 将备份中的 `app.db` 复制到 `SQLITE_PATH`。
4. 将备份中的 `files` 复制到 `PRIVATE_STORAGE_DIR`。
5. 启动应用并访问 `/health`。
6. 从历史记录打开一张单据，并下载 Excel 与 PDF 验证。
