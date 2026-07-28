import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().startsWith("file:"),
  PRIVATE_STORAGE_DIR: z.string().min(1),
  INTERNAL_DEPLOYMENT_ACKNOWLEDGED: z.literal("true"),
});

export function parseEnv(input: Record<string, string | undefined>) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(
      "Invalid environment or missing internal deployment acknowledgement",
    );
  }
  return result.data;
}
