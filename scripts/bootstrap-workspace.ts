import { sqlite } from "../src/db/client";
import { ensureWorkspaceCompanies } from "../src/modules/settings/workspace-companies";
import { bootstrapDefaultProductSources } from "../src/modules/product-sources/bootstrap";

try {
  const result = ensureWorkspaceCompanies();
  const sources = bootstrapDefaultProductSources();
  console.log(`Workspace companies ready: ${result.viwanId}, ${result.panvetorId}`);
  console.log(`Product sources ready: ${sources.feishuSourceId}, ${sources.localSourceId}`);
} finally {
  sqlite.close();
}
