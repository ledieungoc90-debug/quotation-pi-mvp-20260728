# Beijing server migration acceptance

Date: 2026-07-31

## Deployment

- Previous production host: Alibaba Cloud Hong Kong
- New production host: Alibaba Cloud Beijing
- New public address: `http://39.106.180.229/`
- Application image: `deploy-app:latest`
- Application image ID:
  `sha256:0945ec4bcc23e9bda03141e7c15ba14a78b1a7e834fd170ec0684d2c9ef0a1ee`
- Reverse proxy image ID:
  `sha256:5f5c8640aae01df9654968d946d8f1a56c497f1dd5c5cda4cf95ab7c14d58648`
- Persistent data: `/opt/quotation-pi/deploy/data`
- Compose file: `/opt/quotation-pi/deploy/docker-compose.yml`

The application and Caddy images were exported from the healthy Hong Kong
production host and verified with SHA-256 before loading on the Beijing host.
The Beijing host was configured with 2 GiB swap because the server has 2 GiB
physical memory.

## Migration evidence

- Source archive SHA-256:
  `3fcba2c09cebcfdfcdf9455910800cb37a6fdc48fcbe07c4749dba4d510d864e`
- Data archive SHA-256:
  `0e341d89d30b0698298fe8d3705eaa4c35928ff0caa0643e2ad80f5a9b8cb3f5`
- Production image archive SHA-256:
  `cf06955e42d7ff7efbed95bf7dc106d2068777a79ca2b41ea6619850230a4f0e`
- Private file count: 148 on both hosts
- Private file aggregate checksum:
  `e744e67ae130df761b275649430fe3aa1ab5face89521fada67ff7bdec22fb9e`

Database counts matched on both hosts after deployment:

- Products: 88 active
- Documents: 30
- READY document versions: 26
- Company profiles: 2 active
- Product sources: 2
- Customers: 38

The latest document ID, number, status, and timestamps also matched.

## Functional checks

- `/health`: HTTP 200
- Document list: HTTP 200
- Document detail: HTTP 200
- Historical PDF download: HTTP 200, non-empty PDF
- Historical Excel download: HTTP 200, non-empty XLSX
- Historical PNG preview: HTTP 200, non-empty PNG
- Product image: HTTP 200, non-empty JPEG
- Feishu product catalog lookup: HTTP 200 with product results

## Security checks

- Public port 80 is handled by Caddy.
- The application port is bound only to `127.0.0.1:3010`.
- Unauthenticated public requests return HTTP 401.
- The restricted proxy authentication configuration was copied from the
  previous production deployment.
- SSH remains on port 22.
- The temporary cross-server migration key was revoked immediately after
  transfer.
- The Hong Kong deployment initially remained online during migration
  acceptance.

## Post-migration Hong Kong shutdown

After the user confirmed that no live rollback service was required:

- The Hong Kong `quotation-pi-app` container was stopped.
- The quotation application listener on `127.0.0.1:3010` was verified offline.
- The application container and persistent data were retained; nothing was
  deleted.
- The shared Caddy and unrelated Directus/PostgreSQL services were left
  running because they serve other systems on the same host.
- The Hong Kong quotation/PI application must not be restarted without
  explicit user approval.
