import { sqlite } from "../src/db/client";
import { ensureWorkspaceCompanies } from "../src/modules/settings/workspace-companies";

try {
  const result = ensureWorkspaceCompanies();
  console.log(`Workspace companies ready: ${result.viwanId}, ${result.panvetorId}`);
} finally {
  sqlite.close();
}
