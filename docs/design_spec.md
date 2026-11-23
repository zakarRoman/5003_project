# Olist Analytics Studio — Design Specification

> Owner: `ui-designer` · Consumer: `frontend` · Stack assumption: React + Vite + Tailwind CSS + Recharts (ECharts optional for the RFM heatmap & ER diagram) + lucide-react icons.
> Everything in this doc is meant to be copied directly. Hex codes, font names, class names and token names are final unless `frontend` reports a technical conflict.

---

## 1. Aesthetic Direction

**Name:** *"Mercado Ledger"*, a warm, editorial analytics studio.

**Concept:** A financial newspaper's data desk crossed with a Brazilian market ledger. Warm paper surfaces, ink-dark type, a deep **rainforest green** as the brand color, **terracotta** and **ochre** as accents (Brazilian clay, ipê flowers and sun-baked tile). The look should feel authored and calm, closer to a printed annual report or *The Economist* / *FT* chart desk than to a neon SaaS dashboard.

**Do**
- Warm off-white "paper" canvas; cards slightly lighter than the canvas with hairline borders (1px) rather than heavy shadows.
- Serif display type (Fraunces) for page titles and big KPI numbers; clean grotesque (Instrument Sans) for UI; monospace (JetBrains Mono) for IDs, SQL and timings.
- Tabular numerals everywhere numbers line up (`font-variant-numeric: tabular-nums`).
- Thin rules, small-caps eyebrow labels, generous whitespace, left-aligned headlines with a one-line "deck" subtitle (editorial pattern).
- Charts: muted, earthy palette; direct labels where possible; light dotted gridlines; no 3D, no gradients on bars, no donut glow.

**Don't**
- No dark navy/purple gradients, glassmorphism, neon glows, or rainbow palettes.
- No pure black (`#000`) or pure white (`#FFF`) for large surfaces.
- No drop shadows heavier than `shadow-card` on resting cards.
- No emoji in UI.

**Dark mode:** optional "Night Ledger" theme is defined in tokens (§2.1) via `[data-theme="dark"]`. Light is the default and primary deliverable.

---

## 2. Design Tokens

### 2.1 Color: Surfaces, Borders, Text

| Token | Light (default) | Dark (Night Ledger) | Usage |
|---|---|---|---|
| `--bg-canvas` | `#F6F1E7` | `#161512` | App background (paper) |
| `--bg-surface` | `#FCFAF5` | `#1F1D19` | Cards, tables, drawers |
| `--bg-surface-2` | `#EFE8DA` | `#28251F` | Table header, hover rows, input fill, code blocks |
| `--bg-sidebar` | `#1E2A24` | `#11130F` | Sidebar (deep forest ink) |
| `--bg-sidebar-hover` | `#2A3A32` | `#1C211B` | Sidebar item hover |
| `--bg-overlay` | `rgba(30, 27, 22, 0.42)` | `rgba(0,0,0,0.6)` | Modal / drawer scrim |
| `--border-subtle` | `#E6DDCC` | `#2F2B24` | Card borders, table row dividers |
| `--border-strong` | `#CFC3AC` | `#4A443A` | Inputs, focused dividers |
| `--text-primary` | `#1F1B16` | `#F2ECDF` | Headlines, values |
| `--text-secondary` | `#5C5347` | `#B8AE9C` | Body, labels |
| `--text-tertiary` | `#8C8270` | `#857B6A` | Captions, axis ticks, placeholders |
| `--text-inverse` | `#F6F1E7` | `#161512` | On dark / primary fills |
| `--text-sidebar` | `#C9D3CB` | `#B9C2BA` | Sidebar items |

### 2.2 Color: Brand & Accents

| Token | Hex | Notes |
|---|---|---|
| `--primary` (Mata Green) | `#1F5D4C` | Primary buttons, active nav, links, main series |
| `--primary-hover` | `#174A3C` | |
| `--primary-soft` | `#DCE9E2` | Selected row, active chip bg, focus halo |
| `--accent` (Terracotta) | `#C4573A` | Secondary emphasis, highlights, "current month" marker |
| `--accent-hover` | `#A9472D` | |
| `--accent-soft` | `#F5DFD5` | |
| `--ochre` | `#D49A2A` | Tertiary accent, ratings/stars, warnings in charts |
| `--ochre-soft` | `#F6E8C8` | |
| `--focus-ring` | `#2F7D66` | 2px outline + 2px offset (canvas-colored) |

### 2.3 Color: Semantic / Status

| Token | Fg (text/icon) | Soft bg | Usage |
|---|---|---|---|
| `success` | `#2E7D4F` | `#DFF0E4` | delivered, positive MoM, on-time |
| `warning` | `#B7791F` | `#FBEBCB` | processing, shipped late risk |
| `danger` | `#B3392F` | `#F7DCD8` | canceled, unavailable, delete, validation errors |
| `info` | `#2F6690` | `#DCE8F2` | invoiced, approved, informational |
| `neutral` | `#6B6355` | `#ECE5D7` | created, unknown |

**Order status → badge mapping** (Olist `order_status` values):

| Status | Semantic | Label |
|---|---|---|
| `delivered` | success | Delivered |
| `shipped` | info | Shipped |
| `invoiced` | info | Invoiced |
| `approved` | info | Approved |
| `processing` | warning | Processing |
| `created` | neutral | Created |
| `unavailable` | danger | Unavailable |
| `canceled` | danger | Canceled |

Badge anatomy: `inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium`, soft bg + fg text + 6px dot in fg color.

### 2.4 Chart Palette (categorical, 8 colors, ordered)

Use in this order for categorical series. Tested for adjacent-pair distinguishability on `#FCFAF5`.

| # | Name | Hex |
|---|---|---|
| 1 | Mata Green | `#1F5D4C` |
| 2 | Terracotta | `#C4573A` |
| 3 | Ochre | `#D49A2A` |
| 4 | Lagoon Teal | `#3A8C9E` |
| 5 | Plum Clay | `#8A4F7D` |
| 6 | Sage | `#8FA876` |
| 7 | Slate Blue | `#4F6D8F` |
| 8 | Sand | `#B9A27A` |

**Sequential (heatmaps, choropleths):** `#F3EEDF → #D7E5D9 → #9CC3AE → #5C9A80 → #2F7360 → #1F5D4C → #143C31` (7 steps).
**Diverging (MoM growth, deltas):** `#B3392F` (neg) · `#E7A99B` · `#EFE8DA` (zero) · `#9CC3AE` · `#2E7D4F` (pos).
**Muted/"other" series:** `#CFC3AC`. Gridlines: `#E6DDCC` dashed `3 3`.

### 2.5 RFM Segment Colors (fixed, use everywhere a segment appears)

| Segment | Hex | Soft bg | Recommended action (for summary table) |
|---|---|---|---|
| Champions | `#1F5D4C` | `#DCE9E2` | Reward: early access, loyalty perks, ask for reviews/referrals |
| Loyal Customers | `#3A8C9E` | `#DAECEF` | Upsell higher-value categories; membership program |
| Potential Loyalists | `#8FA876` | `#E7EEDD` | Onboarding sequence, 2nd-purchase coupon, recommendations |
| New Customers | `#4F6D8F` | `#DFE6EE` | Welcome series, delivery-experience follow-up |
| Promising | `#B9A27A` | `#F0E9DA` | Free-shipping threshold nudges, category discovery |
| Need Attention | `#D49A2A` | `#F6E8C8` | Limited-time offers based on past category |
| At Risk | `#C4573A` | `#F5DFD5` | Win-back email, personalized discount, survey |
| Cannot Lose Them | `#8A4F7D` | `#EEDFEA` | High-touch win-back, best-offer, CS outreach |
| Hibernating | `#8C8270` | `#ECE5D7` | Low-cost reactivation; suppress from paid channels |
| Lost | `#B3392F` | `#F7DCD8` | Exclude or one final reactivation campaign |

If the backend returns a segment not in this list, fall back to chart palette by index.

### 2.6 Typography

Google Fonts import (put in `index.html` `<head>`):

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

| Role | Family | Fallback |
|---|---|---|
| Display (page titles, KPI values, drawer titles) | **Fraunces** (opsz auto, weight 500–600) | Georgia, serif |
| UI / body | **Instrument Sans** | ui-sans-serif, system-ui, sans-serif |
| Mono (IDs, SQL, timings, zip codes) | **JetBrains Mono** | ui-monospace, SFMono-Regular, Menlo, monospace |

Type scale (px / line-height / weight / family):

| Token | Size | LH | Weight | Family | Use |
|---|---|---|---|---|---|
| `display-xl` | 40 | 44 | 500 | Fraunces | KPI hero value (Overview GMV) |
| `display-lg` | 32 | 38 | 500 | Fraunces | Page title (H1) |
| `display-md` | 28 | 34 | 500 | Fraunces | KPI card value |
| `display-sm` | 22 | 28 | 500 | Fraunces | Card/section title (H2), drawer title |
| `title` | 16 | 24 | 600 | Instrument Sans | Card header (H3) |
| `body` | 14 | 20 | 400 | Instrument Sans | Default text, table cells |
| `body-sm` | 13 | 18 | 400 | Instrument Sans | Dense table cells, helper text |
| `caption` | 12 | 16 | 500 | Instrument Sans | Axis labels, meta |
| `eyebrow` | 11 | 14 | 600, `uppercase`, `tracking-[0.08em]` | Instrument Sans | KPI labels, section kickers |
| `mono` | 13 | 20 | 400 | JetBrains Mono | IDs, SQL |

Rules: all numeric cells and KPI values use `tabular-nums`. Truncate Olist 32-char hashes to `first8…last4` in mono with a copy button + full value in tooltip.

### 2.7 Spacing, Radii, Shadows, Motion

- **Spacing scale (4px base):** `0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64` (Tailwind defaults suffice).
  - Card padding: `20px` (`p-5`); dense cards `16px`.
  - Grid gutter: `24px` (`gap-6`) desktop, `16px` (`gap-4`) < 1024px.
  - Page padding: `32px` x / `28px` top desktop; `16px` mobile.
- **Radii:** `--radius-sm: 6px` (inputs, badges-square, buttons), `--radius-md: 10px` (cards, dropdowns), `--radius-lg: 14px` (modals, drawers' inner panels), `9999px` (pills/chips).
- **Shadows (warm-tinted, never grey-blue):**
  - `--shadow-card: 0 1px 0 rgba(31,27,22,0.04), 0 1px 2px rgba(31,27,22,0.06)`
  - `--shadow-raised: 0 4px 12px -2px rgba(31,27,22,0.10), 0 2px 4px rgba(31,27,22,0.06)` (hover, dropdowns, tooltips)
  - `--shadow-overlay: 0 24px 48px -12px rgba(31,27,22,0.25)` (drawers, modals)
- **Motion:** 150ms `cubic-bezier(0.2, 0, 0, 1)` for hover/colour; 240ms for drawer slide/modal fade+scale(0.98→1); chart animation 400ms ease-out, disable on `prefers-reduced-motion`.

---

## 3. Layout Architecture

### 3.1 App Shell

```
┌──────────┬───────────────────────────────────────────────────────┐
│          │ Top bar (56px): breadcrumb · global date range · theme│
│ Sidebar  ├───────────────────────────────────────────────────────┤
│ 248px    │ Page header: eyebrow · H1 (Fraunces) · deck · actions │
│ (deep    │ ───────────── hairline rule ─────────────             │
│ forest)  │ Content grid (12 col, max-w 1440, gap-6)              │
│          │                                                       │
└──────────┴───────────────────────────────────────────────────────┘
```

**Sidebar** (`bg-sidebar`, fixed, full height, `w-[248px]`, collapsible to `w-[72px]` icons-only below 1280px; off-canvas drawer below 768px):
- Top: wordmark "Olist **Ledger**" ("Olist" Instrument Sans 600, "Ledger" Fraunces italic 500, colour `#F6F1E7`), small terracotta square mark (12×12, radius 3).
- Groups (eyebrow labels in `#7F8D84`):
  - **Analytics**: Overview (`LayoutDashboard`), Customers · RFM (`Users`), Products & Sellers (`Package`), Retention (`Repeat`)
  - **Administration**: Orders (`ReceiptText`), Customers (`Contact`)
  - **Database**: SQL & Schema (`DatabaseZap`)
- Item: `h-9 px-3 rounded-md text-sm text-sidebar`, icon 18px. Hover `bg-sidebar-hover`. **Active:** `bg-[#2A3A32] text-[#F6F1E7]` + 3px left bar in terracotta `#C4573A`.
- Footer: DB status pill ("SQLite · olist.db · connected" with green dot from `/api/health`).

**Top bar** (`h-14`, `bg-canvas/85 backdrop-blur-sm`, bottom border `border-subtle`, sticky): breadcrumb (body-sm, tertiary → primary) left; right: global date-range picker (applies to analytics pages that accept `start_date/end_date`), theme toggle, "View SQL" toggle (shows SQL footers on charts).

**Page header:** eyebrow (e.g. "ANALYTICS · 01"), H1 `display-lg`, deck `body text-secondary max-w-2xl` one sentence, right-aligned actions (filters / primary button). Then `<hr class="border-subtle my-6">`.

### 3.2 Responsive Grid

- 12-column CSS grid, `max-w-[1440px] mx-auto`.
- Breakpoints (Tailwind defaults): `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`.
- KPI row: `grid-cols-2 md:grid-cols-3 xl:grid-cols-5`.
- Chart cards: full = `col-span-12`, major = `xl:col-span-8`, minor = `xl:col-span-4`, half = `lg:col-span-6`. Below `lg` all go `col-span-12`.
- Chart heights: hero 320px, standard 280px, compact 220px.

### 3.3 Card Anatomy

```
┌──────────────────────────────────────────────┐  bg-surface, border-subtle 1px,
│ EYEBROW (optional)                [⋯] [SQL]  │  radius-md, shadow-card, p-5
│ Card Title (title, 16/600)                   │
│ Deck/subtitle (body-sm, tertiary)            │
│                                              │  gap 16px header→body
│ [ chart / table / content ]                  │
│                                              │
│ ──────────────────────────────────────────── │  optional footer, border-t subtle
│ Source: orders ⨝ order_payments · 12.4 ms    │  caption mono, tertiary
└──────────────────────────────────────────────┘
```

- The **SQL footer** is a signature element: every analytics card shows the source tables and `execution_ms` from the API in mono caption. Clicking "SQL" (`Code2` icon button) opens the SQL drawer (§3.6) with the exact query.
- **KPI card:** eyebrow label → value `display-md` (Fraunces) → delta row: pill with ▲/▼ and % in success/danger soft colours + "vs prev. period" caption → optional 32px-high sparkline (primary stroke 1.5px, area fill `primary` at 8% opacity). First KPI (GMV) can span 2 columns on xl with `display-xl`.

### 3.4 Tables

- Container: card with `p-0`, header toolbar `px-5 py-4` (search input 280px, filter chips/selects, right-aligned primary action).
- Header row: `bg-surface-2`, `h-10`, eyebrow style text (11px uppercase tracking), sticky top; sortable columns show `ArrowUpDown` 14px, active sort in primary.
- Rows: **comfortable** `h-12` (default for admin), **dense** `h-10` (leaderboards). Density toggle in toolbar. Dividers `border-subtle`; hover `bg-surface-2/60`; selected `bg-primary-soft`.
- Numbers right-aligned + tabular; text left; status centered-left as badge; IDs mono truncated.
- Row actions: kebab (`MoreHorizontal`) visible on hover, plus whole row clickable → detail drawer.
- Pagination footer `px-5 py-3 border-t`: "Showing 1–25 of 99,441" (body-sm secondary) left; page-size select (10/25/50/100) + prev/next + page numbers (current = primary fill) right.
- Inline bar cells (leaderboards): 6px-high rounded bar in `primary-soft` track with primary fill behind/next to the number.

### 3.5 Forms

- Labels `caption` 12/500 secondary above input; required asterisk in terracotta.
- Input: `h-9 rounded-sm border border-strong bg-surface px-3 text-sm`; focus `ring-2 ring-focus-ring/40 border-primary`; error `border-danger` + 12px danger helper text with `AlertCircle` icon.
- Selects/date pickers same height. Two-column grid in drawers (`grid-cols-2 gap-4`), single column on mobile.
- Buttons: Primary (`bg-primary text-inverse hover:bg-primary-hover`), Secondary (`bg-surface border-strong text-primary-text hover:bg-surface-2`), Ghost, Danger (`bg-danger text-white`). Height 36px, `rounded-sm`, `px-4`, `text-sm font-medium`. Loading: spinner replaces icon, keep width.

### 3.6 Drawer & Modal Patterns

- **Detail drawer** (orders, customers, SQL viewer): right side, `w-[560px]` (`w-full` < 768px), `bg-surface`, `shadow-overlay`, scrim `bg-overlay`. Header sticky: eyebrow ("ORDER"), title in Fraunces `display-sm` with mono ID + copy, status badge, close `X`. Body tabs (underline tabs, active = primary 2px underline). Footer sticky with actions (Edit, Delete).
- **Create/Edit:** same drawer, form mode. Wide variant `w-[720px]` for order create (line items).
- **Confirm delete modal:** centered `max-w-md`, `radius-lg`, danger icon in `danger-soft` circle, title "Delete order?", body explains cascade ("This will also remove 3 items, 1 payment and 1 review."), buttons Cancel (secondary) + Delete (danger). For customers with orders (API 409): show warning callout + optional "Delete with all orders" checkbox if backend supports cascade.
- **Toasts:** bottom-right, `bg-[#1E2A24] text-inverse radius-md shadow-raised`, 4s, left colour bar by semantic.

### 3.7 Loading, Empty, Error States

- **Loading:** skeleton blocks `bg-surface-2` with shimmer (`animate-pulse` acceptable). KPI: label bar 40% + value bar 60%. Charts: skeleton of the chart's shape (bars of varying height / a flat wavy line) inside the real card frame so layout doesn't jump. Tables: 8 skeleton rows.
- **Empty:** centered within card: 40px line icon (`SearchX` / `Inbox`) in tertiary, title "No orders match these filters" (title), helper text, "Clear filters" ghost button.
- **Error:** card body replaced with `danger-soft` callout: icon + "Couldn't load sales trends" + error message (mono, small) + "Retry" secondary button.

---

## 4. Charts: Global Rules (Recharts)

- **Fonts:** ticks `12px Instrument Sans` fill `#8C8270`; axis lines hidden (`axisLine={false}`), `tickLine={false}`; gridlines horizontal only `stroke="#E6DDCC" strokeDasharray="3 3"`.
- **Number formatting** (`Intl.NumberFormat`, currency BRL):
  - Currency axis: compact `R$ 1.2M`, `R$ 850K` → `new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1})` prefixed `R$ `.
  - Currency tooltip/table: `R$ 13,591,643.70` → `style:'currency', currency:'BRL', currencyDisplay:'symbol'` with `en-US` locale (gives `R$13,591,643.70`; insert space for readability).
  - Counts: `99,441`; Percent: `3.1%` (1 decimal); Days: `12.4 d`; Ratings: `4.09 ★` (star in ochre).
  - Months: tick `MMM 'YY` (e.g. `Jan '18`), tooltip `January 2018`.
- **Tooltip** (custom component): `bg-surface border border-subtle rounded-md shadow-raised px-3 py-2`, title caption-uppercase tertiary, rows with 8px colour square, label secondary, value primary tabular right-aligned. Cursor: `fill="#EFE8DA" opacity 0.5` for bars; `stroke="#CFC3AC" dasharray 3 3` for lines.
- **Legend:** top-left above plot, custom inline legend (8px squares, caption text), never bottom-center default.
- **Bars:** `radius={[4,4,0,0]}` vertical, `[0,4,4,0]` horizontal; `maxBarSize={36}`. Hover: non-hovered bars fade to 45% opacity.
- **Lines:** `strokeWidth={2}`, `dot={false}`, `activeDot={{r:4, strokeWidth:2, stroke:'#FCFAF5'}}`, `type="monotone"`.
- **Areas:** gradient fill series colour 18% → 0%.
- **Annotations:** use `ReferenceLine` (dashed tertiary) for averages with a right-side caption label ("avg R$ 160"). Highlight Black Friday Nov 2017 with a `ReferenceArea` in `accent-soft` labelled "Black Friday".
- Responsive: always wrap in `ResponsiveContainer width="100%" height={H}`.
- **Data caveat:** Olist months before 2017-01 and after 2018-08 are sparse; show them but grey the bars (`#CFC3AC`) and add an info tooltip "Partial month" if `orders < 100`. (Optional, frontend's call.)

---

## 5. Page-by-Page Specs

### 5.1 Overview (`/`), "Executive Overview"

Header: eyebrow `ANALYTICS · 01`, H1 "Executive Overview", deck "Marketplace health across 99k orders, Sept 2016 – Oct 2018." Actions: state filter select, category filter (feed `/api/meta/filters`).

| Row | Cards | Spec |
|---|---|---|
| 1 | 5 KPI cards | **GMV** (currency, compact on card, full in tooltip), **Total Orders**, **Active Customers** (unique `customer_unique_id`), **AOV** (currency 2dp), **Repeat Purchase Rate** (%). Each with MoM delta pill + sparkline from sales-trends. |
| 2 | `xl:col-span-8` **Revenue & Orders Trend** (hero, 320px) | Recharts `ComposedChart`: `Area`/`Bar` for monthly revenue (primary, left Y axis currency compact) + `Line` for order count (terracotta, right Y axis). Segmented control top-right: `Revenue · Orders · AOV`. Black Friday `ReferenceArea`. |
| 2 | `xl:col-span-4` **Order Status Breakdown** | Horizontal `BarChart` sorted desc, bars coloured by semantic status fg; label right of bar: count + % share. (Preferred over donut: delivered ≈97% would make a donut unreadable.) Inline summary above: "97.0% delivered · 0.6% canceled". |
| 3 | `col-span-12` **Month-over-Month Growth** (220px) | `BarChart` of MoM revenue growth % using diverging colours: positive `#2E7D4F`, negative `#B3392F`; zero `ReferenceLine`. Y ticks `+20%`. |
| 3 (opt) | `lg:col-span-6` **Revenue by State** | Horizontal bar top 10 states (SP, RJ, MG…) using sequential greens; or skip if no endpoint. |

### 5.2 Customers · RFM (`/rfm`), "RFM Segmentation"

Deck: "Customers scored 1–5 on Recency, Frequency and Monetary value, computed entirely in SQL with NTILE window functions."

1. **Segment KPI strip** (`grid-cols-2 md:grid-cols-4`): Champions count & % · At Risk count · Avg Recency (days) · Avg Monetary (R$).
2. **Segment Distribution** (`xl:col-span-5`, 320px): horizontal `BarChart`, one bar per segment in its fixed segment colour (§2.5), sorted by customer count; label = count · % of customers. Clicking a bar sets the segment filter for the whole page.
3. **R × F Heatmap / Scatter** (`xl:col-span-7`, 320px):
   - **Preferred:** 5×5 heatmap grid (Recency score x-axis 1→5, Frequency/Monetary combined score y-axis). Build with ECharts `heatmap` *or* a plain CSS grid of 25 cells (simpler: `grid-cols-5`, cells coloured by sequential scale, value centered, hover tooltip with count & avg monetary). Toggle `R×F | R×M`.
   - **Alternative:** Recharts `ScatterChart` of sample points: x = recency days (reversed, recent on right), y = monetary (log scale `scale="log" domain={['auto','auto']}`), `ZAxis` frequency → bubble size `range={[30, 300]}`, colour by segment, fill opacity 0.65.
4. **Segment Summary Table** (`col-span-12`): columns: Segment (colour dot + name), Customers, % Share (inline bar), Avg Recency (d), Avg Frequency, Avg Monetary (R$), Total Revenue (R$), **Recommended Action** (body-sm text from §2.5, with a `Megaphone` icon). Row click → drawer with segment customer preview (top 20 customers, mono IDs, link to Customer admin).
5. Note: Olist's frequency is ~97% single-purchase, so call out in a `info-soft` callout above the table: "Frequency is heavily skewed: 97% of customers ordered once. Segments rely mainly on Recency and Monetary."

### 5.3 Products & Sellers (`/products`), "Products & Sellers"

Tabs at page level (underline tabs): **Categories · Products · Sellers**.

**Categories tab**
- **Top Categories by Revenue** (`xl:col-span-7`, 360px): horizontal `BarChart` top 15, English names (title-case, replace `_` with space), bar primary; secondary metric (units) as text label right.
- **Price vs Volume** (`xl:col-span-5`): `ScatterChart` x = avg price (R$), y = units sold, bubble = revenue, colour = review score bucket (≥4.2 sage `#8FA876`, 3.8–4.2 ochre, <3.8 terracotta). Tooltip shows category name.
- Table: Category, Revenue, Units, Orders, Avg Price, Avg Review (★ in ochre), with sort.

**Products tab**
- Sort segmented control: `Revenue · Units · Avg price`; limit select (10/20/50).
- Table/leaderboard: Rank (Fraunces numeral, top 3 in terracotta), Product ID (mono truncated), Category, Units, Revenue (with inline bar), Avg Price, Avg Review.

**Sellers tab**
- KPI strip: Active sellers · Median on-time rate · Avg review score · Avg freight ratio.
- **Seller Leaderboard** (dense table, paginated, state filter): Rank, Seller ID (mono), State (chip), Revenue (inline bar), Orders, Items, Avg Review (★, colour by threshold), **On-time %** (badge: ≥95 success, 85–95 warning, <85 danger), Avg Delivery Days, **Freight Ratio** (% of item price; >25% shown in warning colour).
- **On-time vs Review Score** (`lg:col-span-6`): `ScatterChart` per seller (sellers with ≥ 20 orders), x = on-time %, y = avg review, bubble = revenue; quadrant `ReferenceLine`s at medians, quadrant captions ("Reliable & loved", etc.) in tertiary caption.
- **Revenue by Seller State** (`lg:col-span-6`): horizontal bars, sequential greens.

### 5.4 Retention (`/retention`), "Repeat Purchase & Cohorts"

1. KPI strip (4): Repeat Purchase Rate (%), Repeat Customers (count), Avg Orders per Customer (2dp), Revenue from Repeat Customers (% of GMV).
2. **Order Frequency Distribution** (`xl:col-span-5`, 280px): vertical `BarChart` with categories `1 order`, `2 orders`, `3+ orders`. Because "1" dominates, display **% of customers** on Y with labels on top showing count, and add a toggle `Linear | Log` (Recharts `scale="log"`). Colours: 1 → `#CFC3AC` (muted), 2 → primary, 3+ → terracotta.
3. **New vs Returning Customers by Month** (`xl:col-span-7`, 280px): stacked `BarChart` (new = sage `#8FA876`, returning = primary `#1F5D4C`) + `Line` on right axis for **repeat share %** (terracotta). Tooltip shows both counts and share.
4. **Cohort Retention Grid** (`col-span-12`, optional if backend provides cohort data): triangle table, rows = first-purchase month, columns = month offset 0..12, cells shaded with sequential scale by retention %, text `0.4%` (cells < 0.1% left blank). Sticky first column. If not provided, render this card as the monthly repeat-buyer trend line instead.

### 5.5 Orders Admin (`/admin/orders`)

Header actions: `+ New order` (primary, `Plus` icon), Export CSV (secondary, optional).

- **Toolbar:** search ("Search order or customer ID…", `Search` icon, debounced 300ms), Status multi-select chips (coloured dots), State select, Date range (purchase date from/to), "Clear" ghost. Active filter count badge.
- **Table columns:** Order ID (mono trunc + copy), Customer (mono trunc, city/state caption below), Purchased (date `12 Mar 2018, 14:02`), Status (badge), Items (count), Total (R$, right), Delivered (date or "—"), Est. vs Actual (delta chip: "+3d late" danger / "−5d early" success), actions kebab (View, Edit, Delete).
- **Detail drawer** (560px), tabs:
  - *Summary:* timeline (vertical stepper: Purchased → Approved → Shipped to carrier → Delivered, with timestamps; missing steps dimmed; late delivery in danger), customer mini-card (link to customer drawer).
  - *Items:* list cards: product category, product ID mono, seller ID + state, price, freight; footer totals (Items, Freight, Grand total).
  - *Payments:* rows with payment type icon (`CreditCard` credit_card, `Barcode` boleto, `Ticket` voucher, `Wallet` debit_card), installments, value.
  - *Review:* star rating (ochre stars), title, message (body, italic Fraunces quote style), dates; empty state "No review".
  - *SQL:* the JOIN query used (if returned by API).
- **Create/Edit drawer (720px):** fields: Customer ID (searchable combobox validated against API → error "Customer not found"), Status (select), Purchase timestamp (datetime-local), Approved/Carrier/Delivered/Estimated dates. Edit allows status + timestamps. Create section "Items" (repeatable rows: product ID, seller ID, price, freight; "+ Add item") and "Payment" (type, installments, value; prefill = item sum + freight). Validation: required fields, price ≥ 0, delivered ≥ purchased, totals match warning (non-blocking). Server 4xx error messages displayed in a danger callout at form top.

### 5.6 Customers Admin (`/admin/customers`)

- **Toolbar:** search (customer ID / unique ID / city), State select, RFM Segment select (segment colour dots), `+ New customer`.
- **Columns:** Customer ID (mono), Unique ID (mono, tertiary), City (title-case), State (chip), Zip prefix (mono), Orders (count), Total Spent (R$), Segment (soft-bg pill in segment colour), Last order (date), actions.
- **Detail drawer:** header with Fraunces city/state ("São Paulo, SP"), segment pill. Section "RFM profile": three mini gauges/score blocks R / F / M (1–5 shown as 5 small squares filled in primary) + raw values (days, orders, R$). Section "Order history": compact table (date, order ID, status badge, total) → click opens order drawer (stacked; back arrow). Edit / Delete footer.
- **Create/Edit form:** Customer ID (create only, auto-generate 32-char hex option button "Generate"), Unique ID, Zip code prefix (5 digits, mono, validated `^\d{5}$`), City, State (select of 27 UFs). Delete: if 409 → modal explains "This customer has 2 orders" with cascade option if supported.

### 5.7 SQL & Schema Explorer (`/sql`), "Under the Hood"

Eyebrow `DATABASE`, H1 "SQL & Schema Explorer", deck "The relational model and the exact queries behind every chart."

Two-pane layout (`grid-cols-12`):
- **Left (`xl:col-span-4`) Schema browser:** list of tables (from `/api/meta/schema`) as collapsible cards: table name (mono 600) + row count chip (`99,441 rows`); expanded shows columns: name (mono), type (caption tertiary), `PK` badge (ochre-soft), `FK → table.col` badge (info-soft, clickable to jump to target table).
- **Right (`xl:col-span-8`)**, tabs **ER Diagram · Query Library**:
  - **ER Diagram:** nodes as table cards (surface bg, header strip in `bg-sidebar` with inverse mono table name, column rows with PK key icon in ochre / FK link icon in lagoon teal), edges as orthogonal lines in `#CFC3AC`, crow's-foot ends optional. Implementation: ECharts `graph` (layout `none` with fixed coordinates), or `reactflow` if available, or a static hand-positioned SVG. Fixed layout suggestion (Olist star-ish schema): `orders` center; `customers` left; `order_items` right → `products` (→ `product_category_name_translation`) and `sellers`; `order_payments` & `order_reviews` below `orders`; `geolocation` far left near customers. Hover on table highlights its edges in primary.
  - **Query Library:** left list of modules (Overview KPIs, Sales Trends, RFM, Top Products, Sellers, Repeat Purchase) with execution time chips; right a code panel:
    - Code block: `bg-[#1E2A24]` (forest ink), text `#E9E3D4`, JetBrains Mono 13/20, line numbers in `#5F6F66`, padding 20px, radius-md. Syntax colours: keywords `#E9A27C` (soft terracotta), functions `#9CC3AE` (sage), strings `#E6C27A` (ochre), numbers `#A8C5D6`, comments `#7F8D84` italic. Use `prism-react-renderer` / `react-syntax-highlighter` with a custom theme built from these values.
    - Toolbar: "Copy SQL" (copies, toast "SQL copied"), "Run" (re-fetches the endpoint, shows fresh `execution_ms`), timing chip: `⏱ 12.4 ms` (success soft < 100ms, warning 100–500, danger > 500), rows returned chip.
    - Below: result preview table (first 20 rows, dense) from the endpoint's `data`.

**Shared "View SQL" drawer:** any analytics card's `SQL` button opens a right drawer (640px) with the same code panel component + timing chip, so the SQL feature is reachable from every chart.

---

## 6. Iconography & Micro-details

- Icons: **lucide-react**, 16px in tables/buttons, 18px nav, `strokeWidth={1.75}`.
- Ratings: `Star` filled `#D49A2A`, empty `#E6DDCC`.
- Currency always `R$` (BRL). Dates `en-GB` style "12 Mar 2018". State codes uppercase chips (`SP`) `bg-surface-2 text-secondary mono text-xs rounded px-1.5`.
- Copy buttons: `Copy` → `Check` (success) for 1.5s.
- Scrollbars: thin, thumb `#CFC3AC`, track transparent.
- Selection colour: `::selection { background: #F5DFD5; color: #1F1B16; }`.
- Accessibility: all text pairs above meet WCAG AA on their intended surfaces (primary `#1F5D4C` on `#FCFAF5` ≈ 7.6:1; secondary text `#5C5347` ≈ 7:1; tertiary `#8C8270` ≈ 3.6:1 → use only for ≥12px captions/axis ticks, never body). Focus rings always visible on keyboard focus (`focus-visible`). Charts get `aria-label` summaries; status is never colour-only (badge has text).

---

## 7. Drop-in Code

### 7.1 `src/styles/tokens.css` (import before Tailwind layers)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    /* surfaces */
    --bg-canvas: 246 241 231;        /* #F6F1E7 */
    --bg-surface: 252 250 245;       /* #FCFAF5 */
    --bg-surface-2: 239 232 218;     /* #EFE8DA */
    --bg-sidebar: 30 42 36;          /* #1E2A24 */
    --bg-sidebar-hover: 42 58 50;    /* #2A3A32 */
    --border-subtle: 230 221 204;    /* #E6DDCC */
    --border-strong: 207 195 172;    /* #CFC3AC */
    /* text */
    --text-primary: 31 27 22;        /* #1F1B16 */
    --text-secondary: 92 83 71;      /* #5C5347 */
    --text-tertiary: 140 130 112;    /* #8C8270 */
    --text-inverse: 246 241 231;     /* #F6F1E7 */
    --text-sidebar: 201 211 203;     /* #C9D3CB */
    /* brand */
    --primary: 31 93 76;             /* #1F5D4C */
    --primary-hover: 23 74 60;       /* #174A3C */
    --primary-soft: 220 233 226;     /* #DCE9E2 */
    --accent: 196 87 58;             /* #C4573A */
    --accent-hover: 169 71 45;       /* #A9472D */
    --accent-soft: 245 223 213;      /* #F5DFD5 */
    --ochre: 212 154 42;             /* #D49A2A */
    --ochre-soft: 246 232 200;       /* #F6E8C8 */
    --focus-ring: 47 125 102;        /* #2F7D66 */
    /* semantic */
    --success: 46 125 79;    --success-soft: 223 240 228;
    --warning: 183 121 31;   --warning-soft: 251 235 203;
    --danger: 179 57 47;     --danger-soft: 247 220 216;
    --info: 47 102 144;      --info-soft: 220 232 242;
    --neutral: 107 99 85;    --neutral-soft: 236 229 215;
    /* radii & shadows */
    --radius-sm: 6px;
    --radius-md: 10px;
    --radius-lg: 14px;
    --shadow-card: 0 1px 0 rgba(31,27,22,0.04), 0 1px 2px rgba(31,27,22,0.06);
    --shadow-raised: 0 4px 12px -2px rgba(31,27,22,0.10), 0 2px 4px rgba(31,27,22,0.06);
    --shadow-overlay: 0 24px 48px -12px rgba(31,27,22,0.25);
  }

  [data-theme="dark"] {
    --bg-canvas: 22 21 18;
    --bg-surface: 31 29 25;
    --bg-surface-2: 40 37 31;
    --bg-sidebar: 17 19 15;
    --bg-sidebar-hover: 28 33 27;
    --border-subtle: 47 43 36;
    --border-strong: 74 68 58;
    --text-primary: 242 236 223;
    --text-secondary: 184 174 156;
    --text-tertiary: 133 123 106;
    --text-inverse: 22 21 18;
    --primary: 92 154 128;           /* lifted green for contrast on dark */
    --primary-hover: 120 176 150;
    --primary-soft: 35 56 47;
    --accent: 224 122 95;
    --accent-soft: 66 38 30;
    --ochre-soft: 64 50 22;
    --success-soft: 30 52 38;  --warning-soft: 60 46 22;
    --danger-soft: 66 32 28;   --info-soft: 28 44 58;  --neutral-soft: 44 41 35;
    --shadow-card: 0 1px 2px rgba(0,0,0,0.4);
    --shadow-raised: 0 6px 16px rgba(0,0,0,0.45);
    --shadow-overlay: 0 24px 48px rgba(0,0,0,0.6);
  }

  html { -webkit-font-smoothing: antialiased; }
  body {
    @apply bg-canvas text-ink font-sans text-sm;
    font-feature-settings: "ss01", "cv11";
  }
  h1, h2, .font-display { font-family: theme('fontFamily.display'); font-optical-sizing: auto; letter-spacing: -0.01em; }
  ::selection { background: rgb(var(--accent-soft)); color: rgb(var(--text-primary)); }
  * { scrollbar-width: thin; scrollbar-color: rgb(var(--border-strong)) transparent; }
  .num { font-variant-numeric: tabular-nums; }
}

@layer components {
  .card { @apply bg-surface border border-subtle rounded-md shadow-card; }
  .card-pad { @apply p-5; }
  .eyebrow { @apply text-[11px] leading-[14px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary; }
  .btn { @apply inline-flex items-center justify-center gap-2 h-9 px-4 rounded-sm text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none; }
  .btn-primary { @apply btn bg-primary text-ink-inverse hover:bg-primary-hover; }
  .btn-secondary { @apply btn bg-surface border border-strong text-ink hover:bg-surface-2; }
  .btn-ghost { @apply btn text-ink-secondary hover:bg-surface-2 hover:text-ink; }
  .btn-danger { @apply btn bg-danger text-white hover:opacity-90; }
  .input { @apply h-9 w-full rounded-sm border border-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-tertiary focus:outline-none focus:border-primary focus:ring-2 focus:ring-focus/30; }
  .input-error { @apply border-danger focus:ring-danger/30; }
  .badge { @apply inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium; }
  .th { @apply h-10 px-4 text-left bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary sticky top-0; }
  .td { @apply h-12 px-4 border-t border-subtle text-sm text-ink; }
  .chip-state { @apply font-mono text-xs bg-surface-2 text-ink-secondary rounded px-1.5 py-0.5; }
  .code-panel { @apply bg-[#1E2A24] text-[#E9E3D4] font-mono text-[13px] leading-5 rounded-md p-5 overflow-auto; }
}
```

### 7.2 `tailwind.config.js`

```js
/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: v('bg-canvas'),
        surface: { DEFAULT: v('bg-surface'), 2: v('bg-surface-2') },
        sidebar: { DEFAULT: v('bg-sidebar'), hover: v('bg-sidebar-hover'), text: v('text-sidebar') },
        subtle: v('border-subtle'),
        strong: v('border-strong'),
        ink: {
          DEFAULT: v('text-primary'),
          secondary: v('text-secondary'),
          tertiary: v('text-tertiary'),
          inverse: v('text-inverse'),
        },
        primary: { DEFAULT: v('primary'), hover: v('primary-hover'), soft: v('primary-soft') },
        accent: { DEFAULT: v('accent'), hover: v('accent-hover'), soft: v('accent-soft') },
        ochre: { DEFAULT: v('ochre'), soft: v('ochre-soft') },
        focus: v('focus-ring'),
        success: { DEFAULT: v('success'), soft: v('success-soft') },
        warning: { DEFAULT: v('warning'), soft: v('warning-soft') },
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
        info: { DEFAULT: v('info'), soft: v('info-soft') },
        neutral: { DEFAULT: v('neutral'), soft: v('neutral-soft') },
      },
      borderColor: { DEFAULT: v('border-subtle') },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        'display-xl': ['40px', { lineHeight: '44px', fontWeight: '500' }],
        'display-lg': ['32px', { lineHeight: '38px', fontWeight: '500' }],
        'display-md': ['28px', { lineHeight: '34px', fontWeight: '500' }],
        'display-sm': ['22px', { lineHeight: '28px', fontWeight: '500' }],
        title: ['16px', { lineHeight: '24px', fontWeight: '600' }],
        body: ['14px', { lineHeight: '20px' }],
        'body-sm': ['13px', { lineHeight: '18px' }],
        caption: ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },
      borderRadius: { sm: 'var(--radius-sm)', md: 'var(--radius-md)', lg: 'var(--radius-lg)' },
      boxShadow: { card: 'var(--shadow-card)', raised: 'var(--shadow-raised)', overlay: 'var(--shadow-overlay)' },
      width: { sidebar: '248px', 'sidebar-collapsed': '72px', drawer: '560px', 'drawer-wide': '720px' },
      maxWidth: { content: '1440px' },
      transitionTimingFunction: { studio: 'cubic-bezier(0.2, 0, 0, 1)' },
      keyframes: {
        'drawer-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'modal-in': { from: { opacity: 0, transform: 'scale(0.98)' }, to: { opacity: 1, transform: 'scale(1)' } },
      },
      animation: {
        'drawer-in': 'drawer-in 240ms cubic-bezier(0.2,0,0,1)',
        'modal-in': 'modal-in 200ms cubic-bezier(0.2,0,0,1)',
      },
    },
  },
  plugins: [],
};
```

> If the project uses Tailwind v4 (`@import "tailwindcss"`), put the same variables in `:root` and map them with `@theme { --color-primary: rgb(var(--primary)); ... }`. Class names in this spec stay the same.

### 7.3 `src/theme/chartTheme.js` (shared by all Recharts components)

```js
export const CHART_COLORS = ['#1F5D4C', '#C4573A', '#D49A2A', '#3A8C9E', '#8A4F7D', '#8FA876', '#4F6D8F', '#B9A27A'];
export const SEQUENTIAL = ['#F3EEDF', '#D7E5D9', '#9CC3AE', '#5C9A80', '#2F7360', '#1F5D4C', '#143C31'];
export const DIVERGING = { neg: '#B3392F', negSoft: '#E7A99B', zero: '#EFE8DA', posSoft: '#9CC3AE', pos: '#2E7D4F' };
export const MUTED = '#CFC3AC';

export const SEGMENT_COLORS = {
  'Champions': '#1F5D4C',
  'Loyal Customers': '#3A8C9E',
  'Loyal': '#3A8C9E',
  'Potential Loyalists': '#8FA876',
  'New Customers': '#4F6D8F',
  'Promising': '#B9A27A',
  'Need Attention': '#D49A2A',
  'At Risk': '#C4573A',
  'Cannot Lose Them': '#8A4F7D',
  'Hibernating': '#8C8270',
  'Lost': '#B3392F',
};
export const segmentColor = (name, i = 0) => SEGMENT_COLORS[name] ?? CHART_COLORS[i % CHART_COLORS.length];

export const STATUS_STYLES = {
  delivered:   { fg: '#2E7D4F', bg: '#DFF0E4', label: 'Delivered' },
  shipped:     { fg: '#2F6690', bg: '#DCE8F2', label: 'Shipped' },
  invoiced:    { fg: '#2F6690', bg: '#DCE8F2', label: 'Invoiced' },
  approved:    { fg: '#2F6690', bg: '#DCE8F2', label: 'Approved' },
  processing:  { fg: '#B7791F', bg: '#FBEBCB', label: 'Processing' },
  created:     { fg: '#6B6355', bg: '#ECE5D7', label: 'Created' },
  unavailable: { fg: '#B3392F', bg: '#F7DCD8', label: 'Unavailable' },
  canceled:    { fg: '#B3392F', bg: '#F7DCD8', label: 'Canceled' },
};

export const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fill: '#8C8270', fontSize: 12, fontFamily: 'Instrument Sans' },
};
export const gridProps = { stroke: '#E6DDCC', strokeDasharray: '3 3', vertical: false };
export const barCursor = { fill: '#EFE8DA', opacity: 0.5 };
export const lineCursor = { stroke: '#CFC3AC', strokeDasharray: '3 3' };

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const brl = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('en-US');
export const fmt = {
  brlCompact: (n) => `R$ ${compact.format(n ?? 0)}`,
  brl: (n) => `R$ ${brl.format(n ?? 0)}`,
  int: (n) => int.format(n ?? 0),
  pct: (n, d = 1) => `${(n ?? 0).toFixed(d)}%`,          // expects 0–100
  pctSigned: (n, d = 1) => `${n > 0 ? '+' : ''}${(n ?? 0).toFixed(d)}%`,
  days: (n) => `${(n ?? 0).toFixed(1)} d`,
  rating: (n) => (n ?? 0).toFixed(2),
  month: (s) => new Date(`${s.slice(0, 7)}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }).replace(' ', " '"),
  monthLong: (s) => new Date(`${s.slice(0, 7)}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
  date: (s) => s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—',
  shortId: (id) => (id && id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id),
};
```

### 7.4 Reference component snippets

**Chart tooltip**
```jsx
export function ChartTooltip({ active, payload, label, labelFormatter = (l) => l, valueFormatter = (v) => v }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border border-subtle rounded-md shadow-raised px-3 py-2 min-w-[160px]">
      <div className="eyebrow mb-1.5">{labelFormatter(label)}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 text-body-sm">
          <span className="flex items-center gap-2 text-ink-secondary">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />{p.name}
          </span>
          <span className="num font-medium text-ink">{valueFormatter(p.value, p.dataKey)}</span>
        </div>
      ))}
    </div>
  );
}
```

**KPI card**
```jsx
<div className="card card-pad flex flex-col gap-2">
  <span className="eyebrow">Gross Merchandise Value</span>
  <span className="font-display text-display-md num text-ink">R$ 15.8M</span>
  <div className="flex items-center gap-2">
    <span className="badge bg-success-soft text-success num">▲ 12.4%</span>
    <span className="text-caption text-ink-tertiary">vs prev. month</span>
  </div>
</div>
```

**SQL footer**
```jsx
<div className="mt-4 pt-3 border-t border-subtle flex items-center justify-between font-mono text-[11px] text-ink-tertiary">
  <span>orders ⨝ order_payments</span>
  <span className="num">⏱ {executionMs.toFixed(1)} ms</span>
</div>
```

---

## 8. Hand-off Checklist for `frontend`

- [ ] Fonts loaded (Fraunces / Instrument Sans / JetBrains Mono); body is Instrument Sans 14px on `#F6F1E7`.
- [ ] `tokens.css` + `tailwind.config.js` dropped in; `chartTheme.js` used by every chart (no inline ad-hoc colours).
- [ ] Sidebar deep forest with terracotta active bar; page headers use eyebrow + Fraunces H1 + deck + hairline.
- [ ] Every analytics card shows source tables + `execution_ms` footer and a "SQL" button opening the shared SQL drawer.
- [ ] Status badges & RFM segment colours follow §2.3 / §2.5 mappings exactly.
- [ ] All tables: sticky header, tabular nums right-aligned, mono truncated IDs with copy, pagination footer, skeleton/empty/error states.
- [ ] Drawers 560/720px with tabs; delete confirmation modal with cascade explanation; toasts on CRUD success/failure.
- [ ] `prefers-reduced-motion` disables chart animations; visible `focus-visible` rings.
