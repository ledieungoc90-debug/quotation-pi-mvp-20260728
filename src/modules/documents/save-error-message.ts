import { ZodError } from "zod";
import { DOCUMENT_CONFLICT } from "./service";
import {
  NUMBER_NOT_ALLOWED,
  SOURCE_NOT_ALLOWED,
} from "./payload-schema";

export function getSaveErrorMessage(error: unknown) {
  if (error instanceof Error && error.message === DOCUMENT_CONFLICT) {
    return "文档已被其他窗口修改，请刷新页面核对后再保存";
  }
  if (error instanceof Error && error.message === NUMBER_NOT_ALLOWED) {
    return "新单据不能手动指定编号，正式编号将在确认时自动分配";
  }
  if (error instanceof Error && error.message === SOURCE_NOT_ALLOWED) {
    return "产品来源不可用，请重新选择产品后再保存";
  }
  if (error instanceof ZodError) {
    const fields = new Set(
      error.issues.map((issue) => String(issue.path[0] ?? "")),
    );
    if (fields.has("company") || fields.has("address")) {
      return "请填写客户公司和地址后再保存";
    }
    return "填写内容有误，请检查后重试";
  }
  return "保存失败，请稍后重试";
}
