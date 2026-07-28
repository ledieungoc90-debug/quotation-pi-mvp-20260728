import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";
import { buildFeishuWorkOrders } from "./feishu-work-orders";

export async function listFeishuWorkOrders() {
  const config = parseFeishuEnv(process.env);
  const client = createFeishuClient(config);
  const [procurementRecords, productRecords] = await Promise.all([
    client.listAllRecords(config.FEISHU_PROCUREMENT_TABLE_ID),
    client.listAllRecords(config.FEISHU_ORDER_LINE_TABLE_ID),
  ]);
  return buildFeishuWorkOrders(procurementRecords, productRecords);
}

export async function getFeishuWorkOrder(recordId: string) {
  return (await listFeishuWorkOrders()).find((item) => item.id === recordId);
}

export function workOrderToDocumentInitial(
  workOrder: Awaited<ReturnType<typeof getFeishuWorkOrder>>,
) {
  if (!workOrder) return undefined;
  return {
    type: "PI" as const,
    number: workOrder.piNumber || undefined,
    date: new Date().toISOString().slice(0, 10),
    currency: "USD",
    buyer: {
      company: "",
      address: "",
      contact: "",
      email: "",
      phone: "",
      country: "",
      destination: "",
    },
    lines: workOrder.lines,
    freightMinor: 0,
    otherFeesMinor: 0,
    discountMinor: 0,
    tradeTerm: "FOB",
    paymentTerm: "",
    paymentNote: "",
    delivery: "",
    notes: [workOrder.nextAction, workOrder.issue].filter(Boolean).join("\n"),
    showBank: false,
    bank: null,
    feishu: {
      procurementRecordId: workOrder.id,
      productRecordIds: workOrder.lines.map((line) => line.sourceRecordId),
      sourcePiNumber: workOrder.piNumber,
    },
  };
}
