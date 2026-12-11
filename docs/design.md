# Design — Visual System (v2, locked from Stitch Dashboard output)

> This replaces the v1 placeholder version. Tokens below are pulled directly from the approved Stitch-generated `dashboard.html` — do not invent new values. If a new screen needs something not listed here, extend this file first, then build.

## Brand
Logo: `reference-images/param-computers-logo.png` — deep blue "P" with circuit-board/cursor motif. This is the actual brand mark, use it in the sidebar header (not a placeholder icon).

**⚠️ Fix required when building:** Stitch generated the sidebar title as "EduTrain Admin" — this must be changed to **"Param Computers"** in the real build. Flag this explicitly in your agent prompt so it doesn't get copied over by mistake.

## Design Philosophy
Modern SaaS minimalism (Linear/Notion-inspired). High information density, low decoration. No gradients, no illustrations. Visual interest comes from typography hierarchy, subtle borders, and disciplined use of semantic color — not from ornamentation. Target feeling: **competence, reliability, precision.**

## Color Tokens

```css
:root {
  /* Surfaces */
  --surface: #f7f9fb;
  --surface-container-lowest: #ffffff;
  --surface-container-low: #f2f4f6;
  --surface-container: #eceef0;
  --surface-container-high: #e6e8ea;
  --surface-container-highest: #e0e3e5;
  --background: #f7f9fb;

  /* Text */
  --on-surface: #191c1e;
  --on-surface-variant: #464555;
  --on-background: #191c1e;

  /* Inverse (sidebar) */
  --inverse-surface: #2d3133;
  --inverse-on-surface: #eff1f3;

  /* Primary (actions, active states) */
  --primary: #3525cd;
  --primary-container: #4f46e5;
  --on-primary: #ffffff;
  --on-primary-container: #dad7ff;

  /* Secondary */
  --secondary: #545f73;
  --secondary-container: #d5e0f8;
  --on-secondary: #ffffff;

  /* Tertiary (used sparingly — accents only) */
  --tertiary: #7e3000;
  --tertiary-container: #a44100;

  /* Semantic status */
  --error: #ba1a1a;
  --error-container: #ffdad6;
  --on-error-container: #93000a;

  /* Outline */
  --outline: #777587;
  --outline-variant: #c7c4d8;
}
```

**Note:** the sidebar in the actual Stitch build uses `--inverse-surface` (#2d3133) as background, not a separate slate value — keep this one source of truth rather than introducing a second "sidebar color."

## Typography

Font families: **Inter** (all UI text), **JetBrains Mono** (tabular/financial data only — student IDs, amounts, dates in tables).

| Token | Size | Weight | Line Height | Use |
|---|---|---|---|---|
| display-lg | 30px | 600 | 36px | Main dashboard page headings only |
| headline-md | 20px | 600 | 28px | Card/section headings |
| title-sm | 16px | 500 | 24px | Sub-headings |
| body-md | 14px | 400 | 20px | Standard UI text |
| body-sm | 13px | 400 | 18px | Dense tables/sidebar |
| label-caps | 12px | 600, uppercase, +0.05em tracking | 16px | Table headers, sidebar category labels |
| data-mono | 13px | 400 (JetBrains Mono) | 20px | IDs, amounts, dates in tables |

Weight rule: only use 400/500/600. Never 700 (bold) — keeps the SaaS-clean look.

## Layout & Spacing

- Sidebar: fixed **260px** width, fixed to viewport left
- Container padding: **32px**
- Vertical stack gap: **16px**
- Grid gutter (stat cards): **24px**
- Table cell padding: **12px 16px** standard, **8px** vertical in dense "data mode" tables
- Spacing scale: 8px base increments throughout
- Max content width: 1440px (prevents stretched layouts on wide monitors)

## Shape

- Standard corner radius: **8px** (cards, buttons, inputs)
- Small components (checkboxes, tags): **4px**
- Fully rounded: pills/badges, active-state indicator bar (rounded right edge only)

## Elevation

No dramatic shadows. Hierarchy comes from tonal layers + 1px borders.
- Level 0 (background): `--surface` (#f7f9fb)
- Level 1 (cards): `--surface-container-lowest` (#ffffff) + 1px border `--outline-variant`
- Floating elements only (dropdowns/modals): `0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`
- Hover state: shift background/border tone slightly — never "lift" with shadow

## Components (as built in reference-images/dashboard.html)

### Sidebar Navigation
- Background: `--inverse-surface`
- Default link: transparent bg, muted text (`secondary-fixed-dim` equivalent)
- Hover: `secondary-container` at 10% opacity background, white text
- **Active:** `secondary` background, white text, bold, **4px solid `--primary` left border**
- Structure top→bottom: logo + app name (fix to "Param Computers") → nav links with Material Symbols icons → divider → admin profile link pinned to bottom

Nav items in order: Dashboard, New Admission, Students, Courses, Batches, Payments, Reports, Exams, Settings.

> **Part 2 note:** "Exams" was added to this list because the exam admin console (Part 2) lives inside this same app — it should use this exact sidebar component, not a new one. It does NOT need new tokens beyond what's already defined above.
>
> The separate **Student Exam Client** app (lab-PC kiosk UI — code editor, typing test) is genuinely new visual territory this file doesn't cover yet (full-screen layout, no sidebar, different component needs). Do not invent tokens for it now — that gets its own short design addendum once Phase 8 reference mockups exist, per `exam-proctoring-platform-system-design.md`.

### Stat Cards
White surface, 1px `outline-variant` border, 8px radius. Uppercase `label-caps` label, large semi-bold value. No decorative icons unless functionally meaningful.

### Status Badges
Pill-shaped (fully rounded), 10% opacity background of semantic color + 100% opacity text.
- Paid → green
- Partial → amber
- Overdue → `--error` / `--error-container`

### Data Tables
- Header: `surface-container-low` background, `label-caps` styling
- Rows: 1px bottom border only (no full grid lines)
- Primary identifier column (Student Name): higher-contrast/primary-tinted text
- Numeric/ID columns: `data-mono` (JetBrains Mono)
- Photo column: 32px (`w-8 h-8`) circular avatar, leftmost column before Name
- Row hover: subtle background shift only, no border/shadow change
- Actions column: right-aligned, icon-only buttons (view/edit), no text labels
- Pagination: bottom of card, numbered pages + Prev/Next, active page uses primary-filled pill

### Filter/Search Row (list screens)
- Sits directly below page header, above the table card
- Search input (with placeholder like "Search by name or phone...") on the left, taking most of the width
- Dropdown filters (Course, Batch, Payment Status) inline to the right of search, same input styling as elsewhere
- Primary action button (e.g. "+ New Admission") right-aligned at the far end of this row, not inside the table card

### Buttons
- Primary: solid `--primary-container` (#4f46e5) bg, white text, 36px height, 8px radius
- Secondary: white bg, 1px `outline-variant` border, `on-surface` text

### Inputs
- White bg, 1px `outline-variant` border, 2px `--primary` focus ring
- Placeholder text: muted (`outline` token)
- Label sits above the input, `body-sm` weight, `on-surface` color, 4-6px gap before input

### Form Sections (New Admission pattern)
- Two-column layout inside a single white card (`surface-container-lowest`, 1px border, 8px radius)
- Section labels use `label-caps` style (uppercase, small, muted) to divide groups — e.g. "STUDENT DETAILS", "COURSE & BATCH", "ID PROOF DOCUMENT"
- Card header row: small primary-colored icon + `title-sm` heading (e.g. person-add icon + "Admission Form"), separated from the form body by a 1px divider
- Footer: 1px divider, then Cancel (secondary button) + primary action button, right-aligned

### Upload Box (photo & document upload)
- `border-2 border-dashed`, `outline-variant` color, 8px radius (`rounded-DEFAULT`), `surface-bright` background
- Hover state: background shifts to `surface-container` (no border color change, no shadow)
- Photo variant: circular gray placeholder avatar icon centered, "Click to upload" (primary-colored link text) + "or drag and drop photo here" (muted helper text) below it
- Document variant: flat document icon, "Upload PDF or Image" (primary link text) + constraint helper text below (e.g. "Aadhaar, PAN, or Voter ID (Max 5MB)")
- Both variants: cursor-pointer, entire box is the click target, not just the link text

### Select/Dropdown
- Same visual treatment as text inputs (white bg, 1px `outline-variant` border, 8px radius)
- Chevron-down icon right-aligned, muted color
- Helper/status text below select uses small icon + muted text (e.g. seat-count warning: small circular info icon + "12/20 seats filled in Morning batch")

## Reference Files

> Filenames below match what's actually in `docs/reference-images/` on disk (confirmed 2026-08-15) — including a couple of typos that came from manual copying. Don't "fix" the typos by renaming, just use these exact names so nothing breaks.

- `reference-images/param-computers-logo.png` — actual brand logo
- `reference-images/Dashboard-example.html` — approved Stitch output for Dashboard screen
- `reference-images/New-admmition.html` — approved Stitch output for New Admission form (filename has a typo — this is correct, don't rename)
- `reference-images/New-Admition.png` — visual reference for the form screen (also has a typo — correct as-is)
- `reference-images/students.html` + `students.png` — Student List screen. **⚠️ Sidebar in this file is WRONG — see Known Drift below. Use `Dashboard-example.html`'s sidebar as the source of truth instead, ignore this file's sidebar markup. The table/badge/filter-row markup in this file is fine to use.**
- `reference-images/color_palate.png` — color swatch export (supplementary — the color tokens in this doc's "Color Tokens" section are the source of truth, not this image)
- `reference-images/Dashboard_design.png` — supplementary Dashboard visual reference

Point your coding agent directly at the relevant `.html` file when building each React page — don't re-describe it in prose, just say "match reference-images/[exact filename] structure, convert to React/TSX." All screens share one sidebar component — build it once from `Dashboard-example.html`'s version, not per-page.

## Known Drift (Stitch output errors — do not copy these into the real build)

**Student List sidebar (students.html):** Stitch generated this sidebar with `bg-surface-container-lowest` (white) instead of `bg-inverse-surface` (dark), and used an invalid Tailwind arbitrary class `w-[sidebar-width]` which won't resolve to a real width. When your coding agent builds the shared sidebar component, use `Dashboard-example.html`'s sidebar markup as the reference (dark `inverse-surface` background, `w-[260px]`), not `students.html`'s. If you regenerate more screens in Stitch, check the sidebar's background class against this doc before approving — Stitch doesn't reliably carry the token forward every time.

## Icon System
Material Symbols Outlined (already wired into the reference HTML via Google Fonts). Stick with this icon set across all screens for consistency — don't mix in a different icon library (e.g. lucide-react) later.