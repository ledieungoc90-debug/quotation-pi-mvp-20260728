"use server";

import { revalidatePath } from "next/cache";
import { selectWorkspaceCompany as persistWorkspaceCompany } from "@/modules/settings/workspace-companies";

export async function selectWorkspaceCompany(companyId: string) {
  persistWorkspaceCompany(companyId);
  revalidatePath("/", "layout");
}
