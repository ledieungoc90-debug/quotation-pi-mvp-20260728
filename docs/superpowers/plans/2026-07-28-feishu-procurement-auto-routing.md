# Feishu Procurement Auto-Routing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put order status in the second homepage column and create exactly one linked procurement-follow-up record when an order is paid or enters purchasing.

**Architecture:** Reorder only the visible fields of the existing order homepage view. Use a Feishu Base `ChangeRecordTrigger` workflow with two OR trigger condition groups, each requiring the procurement link to be empty, followed by one `AddRecordAction`; the bidirectional order link provides the durable idempotency marker.

**Tech Stack:** Feishu Base, `lark-cli base` shortcuts, native Base Workflow.

## Global Constraints

- Target Base token comes from `FEISHU_BASE_APP_TOKEN`.
- Order table: `tblRlffLWGMGo16U`; procurement table: `tblsKLx7nMO6ogCI`.
- Order homepage view: `vewSezSaN6` (“订单首页｜产品与PI”).
- Trigger when `付款状态 = 已付款` OR `订单状态 = 采购中`.
- Create only when order field `采购跟进` is empty.
- Never create more than one procurement record per order.
- Preserve all other visible fields and their relative order.
- Backfill currently eligible historical orders without changing orders that already have procurement links.

---

### Task 1: Reorder the Order Homepage

**Resources:**
- Read/write: order view `vewSezSaN6`
- Field IDs: `PI编号=fldGyyTi9F`, `订单状态=fldLfvkJjj`

**Interfaces:**
- Consumes: current `visible_fields` array from `+view-get-visible-fields`.
- Produces: the same 26 fields with `订单状态` at index 1.

- [ ] **Step 1: Read command help and current configuration**

```powershell
lark-cli.cmd base +view-set-visible-fields --help
lark-cli.cmd base +view-get-visible-fields --base-token $baseToken --table-id tblRlffLWGMGo16U --view-id vewSezSaN6 --as user
```

Expected first fields:

```json
["PI编号", "产品图片", "选择产品SKU"]
```

- [ ] **Step 2: Build the minimal reordered list**

Use exactly:

```json
[
  "PI编号", "订单状态", "产品图片", "选择产品SKU", "产品简称",
  "SKU编号", "产品尺寸", "产品颜色", "产品材质/GSM", "包装参考",
  "产品MOQ", "客户名称", "下单日期", "期望交期", "客户实时要求",
  "销售负责人", "PI填报总额", "币种", "本单产品明细", "采购跟进",
  "备注", "现有产品图片", "现有产品简称", "现有SKU编号",
  "现有产品尺寸", "现有产品颜色"
]
```

- [ ] **Step 3: Apply and read back**

Run `+view-set-visible-fields` with the command-specific JSON/field-list flag shown by `--help`, `--as user`, and `--yes` if required. Then run `+view-get-visible-fields`.

Expected:

```json
{"visible_fields":["PI编号","订单状态","产品图片"]}
```

The returned array must contain 26 unique field names.

### Task 2: Create and Enable the Idempotent Workflow

**Resources:**
- Create workflow in the configured Base.
- Order fields:
  - `付款状态=fldphrzM7D`
  - `订单状态=fldLfvkJjj`
  - `采购跟进=fldlfpKgdm`
  - `PI编号=fldGyyTi9F`
  - `本单产品明细=fldbFCBsvN`
- Procurement fields:
  - `关联订单=fldiEhkmP3`
  - `PI编号=fldN1G7rzv`
  - `关联产品=fldAOZr19U`
  - `当前阶段=fldb6gTAxj`
  - `下一步动作=fldWYLys3k`

**Interfaces:**
- Consumes: record outputs from `trigger_order_ready`.
- Produces: one procurement record linked back to the triggering order.

- [ ] **Step 1: Read create/enable help and confirm no conflicting workflow**

```powershell
lark-cli.cmd base +workflow-create --help
lark-cli.cmd base +workflow-enable --help
lark-cli.cmd base +workflow-list --base-token $baseToken --as user
```

Expected before creation: no workflow titled `订单自动进入采购跟进`.

- [ ] **Step 2: Create the workflow in disabled state**

Submit this workflow definition using the exact payload flag required by `+workflow-create --help`:

```json
{
  "client_token": "order-to-procurement-v1",
  "title": "订单自动进入采购跟进",
  "steps": [
    {
      "id": "trigger_order_ready",
      "type": "ChangeRecordTrigger",
      "title": "订单已付款或进入采购中",
      "next": "create_procurement",
      "data": {
        "table_name": "订单主表",
        "trigger_control_list": ["pasteUpdate"],
        "condition_list": [
          {
            "conjunction": "and",
            "conditions": [
              {
                "field_name": "付款状态",
                "operator": "is",
                "value": [{"value_type":"option","value":{"name":"已付款"}}]
              },
              {
                "field_name": "采购跟进",
                "operator": "isEmpty",
                "value": []
              }
            ]
          },
          {
            "conjunction": "and",
            "conditions": [
              {
                "field_name": "订单状态",
                "operator": "is",
                "value": [{"value_type":"option","value":{"name":"采购中"}}]
              },
              {
                "field_name": "采购跟进",
                "operator": "isEmpty",
                "value": []
              }
            ]
          }
        ]
      }
    },
    {
      "id": "create_procurement",
      "type": "AddRecordAction",
      "title": "创建采购跟进记录",
      "next": null,
      "data": {
        "table_name": "采购跟进",
        "field_values": [
          {
            "field_name": "关联订单",
            "value": [{"value_type":"ref","value":"$.trigger_order_ready.recordId"}]
          },
          {
            "field_name": "PI编号",
            "value": [{"value_type":"ref","value":"$.trigger_order_ready.fldGyyTi9F"}]
          },
          {
            "field_name": "关联产品",
            "value": [{"value_type":"ref","value":"$.trigger_order_ready.fldbFCBsvN"}]
          },
          {
            "field_name": "当前阶段",
            "value": [{"value_type":"option","value":{"name":"采购确认"}}]
          },
          {
            "field_name": "下一步动作",
            "value": [{"value_type":"text","value":"核对订单产品、供应商、价格和交期"}]
          }
        ]
      }
    }
  ]
}
```

If CLI validation rejects a reference shape, stop before enabling, inspect the returned schema/error, and correct only the invalid `ValueInfo` without changing the business conditions.

- [ ] **Step 3: Read back and inspect the workflow**

```powershell
lark-cli.cmd base +workflow-get --base-token $baseToken --workflow-id <returned-id> --as user
```

Confirm the two condition groups are OR alternatives and each includes `采购跟进 isEmpty`.

- [ ] **Step 4: Enable the workflow**

```powershell
lark-cli.cmd base +workflow-enable --base-token $baseToken --workflow-id <returned-id> --as user --yes
```

Read it back and require `status=enabled`.

### Task 3: Backfill Existing Eligible Orders

**Resources:**
- Query order table `tblRlffLWGMGo16U`.
- Create records in procurement table `tblsKLx7nMO6ogCI`.

**Interfaces:**
- Consumes: orders matching one business condition and an empty procurement link.
- Produces: one linked procurement record per unique order record ID.

- [ ] **Step 1: Read record search/create references**

Read:

```text
E:\供应链\.agents\skills\lark-base\references\lark-base-data-analysis-sop.md
E:\供应链\.agents\skills\lark-base\references\lark-base-record-batch-create.md
E:\供应链\.agents\skills\lark-base\references\lark-base-cell-value.md
```

Run:

```powershell
lark-cli.cmd base +record-search --help
lark-cli.cmd base +record-batch-create --help
```

- [ ] **Step 2: Query both eligible groups in Base**

Query A:

```json
{
  "conjunction": "and",
  "conditions": [
    {"field_name":"付款状态","operator":"is","value":["已付款"]},
    {"field_name":"采购跟进","operator":"isEmpty","value":[]}
  ]
}
```

Query B:

```json
{
  "conjunction": "and",
  "conditions": [
    {"field_name":"订单状态","operator":"is","value":["采购中"]},
    {"field_name":"采购跟进","operator":"isEmpty","value":[]}
  ]
}
```

Request only `PI编号`, `本单产品明细`, `付款状态`, `订单状态`, and `采购跟进`. Auto-paginate and deduplicate by `record_id`.

- [ ] **Step 3: Create one procurement record per unique order**

For each deduplicated order, write:

```json
{
  "关联订单": ["<order-record-id>"],
  "PI编号": "<PI编号 or empty>",
  "关联产品": ["<each linked product-detail record id>"],
  "当前阶段": "采购确认",
  "下一步动作": "核对订单产品、供应商、价格和交期"
}
```

Use batches of at most 200. Do not create anything if the deduplicated input set is empty.

- [ ] **Step 4: Re-run both queries**

Expected: zero records match either “eligible and procurement empty” query.

### Task 4: Verify Idempotency and Record Evidence

**Files:**
- Modify: `docs/acceptance/quotation-pi-mvp.md`

**Interfaces:**
- Consumes: enabled workflow and backfilled Base.
- Produces: reversible test evidence and updated acceptance notes.

- [ ] **Step 1: Create a dedicated test order**

Create an order with:

```json
{
  "PI编号": "PI-PROC-AUTO-TEST-20260728",
  "付款状态": "未付款",
  "订单状态": "待确认"
}
```

- [ ] **Step 2: Test the paid trigger**

Change `付款状态` to `已付款`. Wait for the workflow, then read the order and procurement table.

Expected: exactly one procurement record links to the test order and has `当前阶段=采购确认`.

- [ ] **Step 3: Test idempotency**

Change `订单状态` to `采购中`, then save `付款状态=已付款` again.

Expected: the order still links to exactly one procurement record.

- [ ] **Step 4: Remove dedicated test records**

Delete the dedicated procurement record first, then the dedicated order record, using exact IDs and `--yes`. Do not delete backfilled business records.

- [ ] **Step 5: Record and commit acceptance evidence**

Append the final visible-field prefix, workflow ID/status, backfill count, and idempotency test result to `docs/acceptance/quotation-pi-mvp.md`.

```powershell
git add docs/acceptance/quotation-pi-mvp.md
git commit -m "docs: record Feishu procurement routing acceptance"
git push
```
