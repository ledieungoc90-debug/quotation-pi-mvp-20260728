# Quotation & PI Workspace Design System

> Adapted for this project from the Airtable analysis in
> [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md),
> used under the MIT License. This file is the visual source of truth for coding
> agents working on the application.

## 1. Visual direction

The product is an internal sales and supply-chain workspace. It should feel
calm, precise, trustworthy, and efficient during long data-entry sessions.

Use an Airtable-inspired light workspace:

- White working surfaces on a cool, pale-gray canvas.
- Deep ink text with a restrained navy brand layer.
- Emerald is reserved for the primary action and successful progress.
- Tables, forms, and product imagery carry the hierarchy; decoration does not.
- Density is moderate: compact enough for operations, spacious enough to scan.
- The PI document preview remains visually distinct as a sheet of paper.

Do not imitate Airtable branding or marketing layouts. Reuse the underlying
principles—clear hierarchy, structured data, restrained color, and minimal
elevation—for this product's own identity.

## 2. Design principles

1. **The next action is obvious.** Each page has one visually dominant action.
2. **Data is easy to scan.** Align labels, numbers, statuses, and repeated rows.
3. **Editing and preview are distinct.** Controls look interactive; the PI sheet
   looks like the exported document.
4. **Status is redundant.** Never communicate a status through color alone.
5. **Long names may wrap.** Product names use two lines instead of truncating
   critical information into an unreadable single line.
6. **Images identify products.** Preserve image space and avoid layout shifts.
7. **Feedback stays near the action.** Loading, success, and validation states
   appear beside the relevant control or field.

## 3. Color tokens

All UI colors must be exposed as semantic CSS custom properties. Components
must not introduce one-off hexadecimal colors.

| Token | Value | Use |
| --- | --- | --- |
| `--ui-canvas` | `#f5f7f9` | Application background |
| `--ui-surface` | `#ffffff` | Cards, panels, modal surfaces |
| `--ui-surface-soft` | `#f8fafc` | Secondary regions and table headers |
| `--ui-surface-hover` | `#f0f4f6` | Neutral hover/selected background |
| `--ui-ink` | `#181d26` | Primary text |
| `--ui-body` | `#333840` | Body text |
| `--ui-muted` | `#667085` | Secondary text |
| `--ui-hairline` | `#dde2e7` | Borders and dividers |
| `--ui-border-strong` | `#98a2b3` | Focus-adjacent and emphasized borders |
| `--ui-brand` | `#17324d` | Sidebar and brand-level navigation |
| `--ui-brand-hover` | `#214563` | Sidebar hover |
| `--ui-primary` | `#087f6b` | Primary buttons and active progress |
| `--ui-primary-hover` | `#066a5a` | Primary hover |
| `--ui-primary-soft` | `#e7f4f1` | Selected and success-soft background |
| `--ui-link` | `#175cd3` | Text links |
| `--ui-success` | `#067647` | Success text |
| `--ui-success-soft` | `#ecfdf3` | Success background |
| `--ui-warning` | `#93370d` | Warning text |
| `--ui-warning-soft` | `#fff6e0` | Warning background |
| `--ui-danger` | `#b42318` | Destructive actions and errors |
| `--ui-danger-soft` | `#fef3f2` | Error background |
| `--ui-focus` | `rgba(8, 127, 107, 0.24)` | Focus ring halo |

Normal text must meet WCAG AA contrast. Muted text is not permitted below
`14px` on white.

## 4. Typography

Use a system-first Chinese-capable stack:

```css
font-family:
  Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI",
  "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
```

Do not add a remote font dependency.

| Role | Size | Weight | Line height |
| --- | ---: | ---: | ---: |
| Page title | `24px` | `650` | `1.25` |
| Section title | `18px` | `650` | `1.35` |
| Card title | `16px` | `600` | `1.4` |
| Body | `14px` | `400` | `1.55` |
| Label | `13px` | `600` | `1.4` |
| Caption | `12px` | `500` | `1.4` |
| Monetary total | `20px` | `700` | `1.3` |

- Use sentence case in Chinese and English labels.
- Use tabular numbers for quantities, prices, totals, and PI numbers.
- Keep long product names to a maximum of two visible lines in lists and
  selectors; allow full wrapping in edit fields and document previews.

## 5. Spacing, shape, and elevation

Spacing uses a 4px base:

`4, 8, 12, 16, 20, 24, 32, 40, 48`

| Token | Value | Use |
| --- | ---: | --- |
| `--ui-radius-xs` | `4px` | PI sheet and compact tags |
| `--ui-radius-sm` | `6px` | Inputs and small controls |
| `--ui-radius-md` | `10px` | Buttons, panels, modal controls |
| `--ui-radius-lg` | `14px` | Major cards and modal shell |

- Use borders before shadows.
- Standard panels use `0 1px 2px rgba(16, 24, 40, 0.04)`.
- Floating product selectors may use
  `0 18px 48px rgba(16, 24, 40, 0.18)`.
- Never stack multiple strong shadows.

## 6. Application shell

### Sidebar

- Desktop width: `224px`.
- Deep navy surface with white brand text.
- Navigation rows are at least `44px` high.
- Inactive items use subdued blue-gray text.
- Hover uses a subtle navy lift.
- Active navigation uses a pale surface, dark text, and a 3px emerald rail.
- Company selector stays at the bottom and remains clearly labeled.

### Header

- White surface with a hairline bottom border.
- Page title and short context are left aligned.
- Company selector and document status are right aligned.
- Status uses a compact badge with both text and semantic color.

### Main canvas

- Standard padding: `24px` desktop, `16px` tablet/mobile.
- Content width is fluid; large workspaces must not be trapped inside a narrow
  marketing-page container.
- Use a consistent `20px` gap between primary panels.

## 7. Components

### Buttons

- Minimum height: `44px`.
- Primary: emerald fill, white label, medium radius.
- Secondary: white fill, ink text, hairline border.
- Tertiary: transparent/soft surface with ink or link color.
- Destructive: danger color and explicit action label.
- Use one primary button per action group.
- Loading state retains width and shows text such as `正在生成预览…`.
- Disabled buttons remain readable and expose native disabled semantics.

### Inputs and selects

- Visible label above every field.
- Minimum height: `44px`; padding `10px 12px`.
- Default border is hairline gray; hover uses strong gray.
- Focus uses a 2px emerald outline plus halo.
- Error text appears directly below the field.
- Read-only values use a soft surface and remain selectable.

### Panels and sections

- White surface, 1px hairline border, restrained shadow.
- Heading row may contain a title, description, and one action.
- Internal sections use dividers or spacing, never nested heavy cards.

### Tables

- Sticky header when the viewport contains long operational tables.
- Header uses soft gray background and `12–13px` semibold labels.
- Row height is at least `52px`; image rows are at least `64px`.
- Product image is the first visual field when identification matters.
- Numeric columns align right; actions align right; status remains scannable.
- Row hover is subtle and must not change layout.
- On narrow screens, use horizontal containment or a deliberate card layout;
  never compress every column into unreadable widths.

### Status badges

- Include a human-readable label.
- Use soft backgrounds with dark semantic text.
- Do not use fully saturated pills for passive status.
- Approved/paid/procurement statuses use success treatment.
- Pending/review statuses use warning treatment.
- Failed/exception statuses use danger treatment.

### Product picker

- Opens as a centered modal on desktop and bottom sheet on mobile.
- Search is the first focusable field.
- Product cards show image, short name, SKU, size, and color.
- Product name wraps to two lines.
- Selected state uses both an emerald border/check mark and text.
- Images reserve their dimensions while loading and use `object-fit: contain`.
- Empty, loading, and error states occupy the results region without shifting
  the modal frame.

### PI editor

- Desktop uses a two-column editor/preview workspace.
- Data-entry panels are grouped by customer, products, payment, and terms.
- Product rows have consistent label alignment and action placement.
- The preview column is sticky only when enough viewport width exists.
- The final primary action is `预览 PI`; formal submission belongs to the
  preview confirmation step.

### PI preview

- Render the generated image/PDF representation immediately when available.
- The surrounding viewer uses a soft neutral background.
- The document itself stays white with a subtle paper shadow and minimal radius.
- Editing controls must not visually appear inside the exported sheet unless
  the current mode explicitly supports inline editing.
- Version, download, edit, and formal-submit actions live in a separate toolbar.

## 8. Responsive behavior

| Width | Behavior |
| --- | --- |
| `>= 1280px` | Sidebar visible; editor and PI preview side by side |
| `768–1279px` | Sidebar collapses; company selector moves to header; preview stacks |
| `< 768px` | Single-column panels; full-width actions; product picker becomes bottom sheet |
| `< 480px` | Reduce canvas padding to `12–16px`; preserve 44px targets |

Required checks:

- No page-level horizontal scrolling at `375px`.
- Tables may scroll inside a labeled container.
- Sticky elements must not hide content.
- Long Chinese, English, SKU, and PI-number values must not overflow.

## 9. Motion and interaction

- Interactive transitions: `150–200ms`.
- Animate color, opacity, and shadow; avoid layout-shifting width/height changes.
- Buttons may move at most `1px` on press.
- Respect `prefers-reduced-motion`.
- All actions must be reachable by keyboard with a visible focus ring.
- Escape closes the product picker; focus returns to its trigger.

## 10. Do and do not

### Do

- Use semantic tokens and shared component classes.
- Keep image, name, SKU, size, and color together where products are selected.
- Show saving, preview generation, submission, and sync progress explicitly.
- Keep destructive actions separated from primary progress actions.
- Preserve document-like styling for the PI preview.

### Do not

- Do not add gradients, glassmorphism, neon accents, or decorative blobs.
- Do not mix more than one icon family or use emoji as structural icons.
- Do not use oversized marketing typography in the operational workspace.
- Do not make every card highly rounded or heavily shadowed.
- Do not hide field labels inside placeholders.
- Do not change business logic, document data, or Feishu behavior for a visual
  redesign.

## 11. Agent implementation guide

When modifying a page:

1. Read this file and the relevant task/specification.
2. Reuse existing React structure unless a small accessibility refactor is
   necessary.
3. Prefer centralized tokens and shared classes over page-specific styling.
4. Preserve business behavior and existing tests.
5. Add interaction or rendering tests when markup/semantics change.
6. Verify at desktop, tablet, and `375px` mobile widths.
7. Run the repository verification script before completion.

