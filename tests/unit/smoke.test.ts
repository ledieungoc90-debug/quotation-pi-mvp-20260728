import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

describe("environment", () => {
  it("refuses an unacknowledged no-auth deployment", () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: "file:./data/app.db",
        PRIVATE_STORAGE_DIR: "./data/files",
        INTERNAL_DEPLOYMENT_ACKNOWLEDGED: "false",
      }),
    ).toThrow("internal deployment acknowledgement");
  });
});
