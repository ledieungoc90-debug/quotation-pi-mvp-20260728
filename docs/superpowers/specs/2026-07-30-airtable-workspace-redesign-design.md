# Airtable-inspired workspace redesign

Date: 2026-07-30  
Status: awaiting user review

## Objective

Improve the visual clarity and consistency of the quotation/PI application
without changing its business flow, stored data, Feishu synchronization, export
logic, or permissions.

The redesign uses the project-level [`DESIGN.md`](../../../DESIGN.md), adapted
from the Airtable analysis in VoltAgent's `awesome-design-md` collection.

## Current problems

- Global styles have accumulated in one file and include overlapping legacy and
  workspace rules, making hierarchy inconsistent between routes.
- The home editor uses the workspace shell, while history, detail, new-document,
  and settings routes retain older page-level layouts.
- Buttons, panels, headers, tables, and status indicators do not yet share one
  complete visual language.
- Operational information is present, but alignment, spacing, action hierarchy,
  and long product-name handling can be easier to scan.
- Responsive behavior exists but should be made visually consistent across all
  core workflows.

## Selected direction

Use a light, Airtable-inspired operational workspace:

- cool neutral canvas and white working surfaces;
- restrained borders and minimal shadows;
- navy brand/navigation layer;
- emerald primary actions and success states;
- structured typography and moderate information density;
- product imagery and document preview as the primary visual anchors.

This is an adaptation, not a clone of Airtable branding.

## Scope

### Foundation

- Add the root `DESIGN.md` as the visual source of truth.
- Consolidate semantic colors, typography, radii, spacing, focus, and elevation
  tokens in `globals.css`.
- Normalize buttons, form controls, panels, status badges, tables, links, and
  focus states using existing markup where practical.

### Shared workspace chrome

- Refine sidebar navigation, active state, branding, company selector, header,
  page title, contextual subtitle, and responsive shell behavior.
- Extend the same visual structure to core operational routes so users do not
  feel that they have left the application when opening history, settings, or a
  document.

### PI creation workspace

- Improve hierarchy between toolbar, customer information, product lines,
  payment/terms, and the preview column.
- Make the primary journey visually explicit:
  edit → preview PI → confirm formal PI.
- Preserve current field order and business behavior.
- Keep product names readable over two lines and align repeated line fields.

### Product selection

- Refine modal/bottom-sheet structure, search field, product cards, selected
  state, image reservation, empty/loading/error states, and keyboard focus.
- Always expose image, short name, SKU, size, and color where available.

### Documents and settings

- Apply the same header, panel, table, status, action, and responsive patterns
  to document history/detail/preview and company/product settings.
- Improve scanability without introducing dashboard charts or new business
  features.

## Component and CSS strategy

- Do not add a UI framework or remote font dependency.
- Keep the current React/Next.js structure.
- Extract small shared presentational components only when two or more routes
  need the same semantics, such as a page header or status badge.
- Maintain one semantic token layer in `globals.css`.
- Keep export/PDF styling isolated from workspace styling so the UI redesign
  cannot alter generated PI documents.
- Remove or supersede conflicting legacy rules only after confirming every
  affected selector.

## Interaction and accessibility

- Maintain at least 44px interactive targets.
- Preserve native button, link, input, select, and form semantics.
- Provide visible keyboard focus and readable disabled states.
- Use text plus color for every status.
- Keep loading and validation feedback next to the initiating action or field.
- Product-picker focus starts at search, Escape closes it, and closing restores
  focus to the trigger.
- Respect `prefers-reduced-motion`.

## Responsive behavior

- Desktop (`>=1280px`): persistent sidebar and two-column editor/preview.
- Tablet (`768–1279px`): collapsed sidebar, company selector in header, stacked
  preview.
- Mobile (`<768px`): single-column panels, full-width action groups, product
  picker as a bottom sheet.
- Test the smallest supported viewport at `375px`; page-level horizontal
  scrolling is not allowed.
- Operational tables may scroll inside their own clearly bounded region.

## Data and error handling

The redesign does not change data flow. Existing server actions and services
remain authoritative.

- Do not alter draft preview, formal numbering, export versioning, or Feishu
  synchronization rules.
- Preserve existing error text and behavior, but present errors with consistent
  inline or panel-level visual treatment.
- Do not suppress errors to make a screen appear cleaner.

## Testing and acceptance

### Automated

- Existing unit and integration tests continue to pass.
- Update rendering tests only where semantic markup or stable class contracts
  intentionally change.
- Add focused tests for new shared UI behavior, especially navigation, product
  picker accessibility, and action hierarchy.
- Run `scripts/agent/verify.ps1 -Mode Full`.

### Visual checks

Check at desktop, tablet, and `375px` mobile widths:

1. Home PI editor and product picker.
2. Draft preview and formal document detail/preview.
3. Document history table.
4. Product and company settings.
5. Long Chinese/English product name, SKU, color, and PI-number values.
6. Keyboard focus, disabled, loading, success, warning, and error states.

### Completion criteria

- Core routes share one recognizable application shell and design language.
- Primary and secondary actions are visually unambiguous.
- Product selection remains image-first and product names remain readable.
- PI preview remains faithful to the generated document.
- No business-flow or Feishu synchronization regression is introduced.
- Full repository verification passes.

## Non-goals

- No new dashboard, analytics, authentication, or permission features.
- No database, Feishu schema, export-format, or deployment changes.
- No dark mode in this iteration.
- No broad component-library migration.
- No production deployment without a separate explicit approval.

