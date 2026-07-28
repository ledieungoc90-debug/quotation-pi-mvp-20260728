# 报价单与 PI 制作工具

公司内部使用的报价单和 Proforma Invoice 制作工具。支持产品/客户复用、自动金额计算、Excel/PDF 导出及不可覆盖的历史版本。

## 本地运行

```powershell
npm.cmd install
Copy-Item .env.example .env
# 将 .env 中 INTERNAL_DEPLOYMENT_ACKNOWLEDGED 改为 true
npm.cmd run dev
```

打开 `http://127.0.0.1:3000`。首次使用先进入“简易设置”，维护公司资料、产品、付款条款和银行账户。

## 多公司主体预设

在“简易设置 → 公司主体预设”中，可以维护多套公司抬头。每家公司分别维护自己的付款条款和银行账户，并可指定默认付款与默认银行。

- 首次新建单据采用设置的默认公司。
- 后续新建单据采用整个工具最近一次使用的有效公司。
- 切换公司后，只显示该公司绑定的付款和银行预设。
- 制单时可临时修改公司抬头、付款说明和银行字段；修改只进入当前单据，不会更新预设。
- 公司停用后不会用于新单据，历史单据仍保留原快照。
- MVP 尚无账号，因此“最近使用公司”由所有内部使用者共享。

## 验证

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:integration
npm.cmd run build
```

内部部署、备份和恢复见 [部署运行手册](docs/runbooks/internal-deployment.md)。MVP 无账号权限，禁止公开部署。

## 模板与正式验收

当前 Excel/PDF 版式依据已确认的模板截图制作，可用于功能内测。若要完成正式模板适配，请提供可编辑的原始 PI Excel 文件；如有独立报价单模板，也请一并提供。最终验收还需正式公司资料、Logo、脱敏产品样例和历史单据样例，详见 [验收记录](docs/acceptance/quotation-pi-mvp.md)。
