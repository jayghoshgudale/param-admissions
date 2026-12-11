---
name: Param Computers Admissions System
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#464555'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#545f73'
  on-secondary: '#ffffff'
  secondary-container: '#d5e0f8'
  on-secondary-container: '#586377'
  tertiary: '#7e3000'
  on-tertiary: '#ffffff'
  tertiary-container: '#a44100'
  on-tertiary-container: '#ffd2be'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#d8e3fb'
  secondary-fixed-dim: '#bcc7de'
  on-secondary-fixed: '#111c2d'
  on-secondary-fixed-variant: '#3c475a'
  tertiary-fixed: '#ffdbcc'
  tertiary-fixed-dim: '#ffb695'
  on-tertiary-fixed: '#351000'
  on-tertiary-fixed-variant: '#7b2f00'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  title-sm:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-caps:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  data-mono:
    fontFamily: jetbrainsMono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  sidebar-width: 260px
  container-padding: 32px
  stack-gap: 16px
  table-cell-padding: 12px 16px
  grid-gutter: 24px
---

## Brand & Style

The design system focuses on high information density, clarity, and administrative efficiency. The aesthetic is rooted in **Modern SaaS Minimalism**, prioritizing utility over decoration. It draws inspiration from technical tools like Linear and Notion, utilizing a restricted color palette, rigorous alignment, and intentional whitespace to reduce cognitive load for admissions officers.

The emotional response should be one of **competence, reliability, and precision**. There are no gradients or decorative illustrations; the visual interest is derived from crisp typography, subtle borders, and a disciplined application of semantic colors.

## Colors

The color architecture is designed to create a clear separation between navigation and content.

- **Navigation (Secondary):** The sidebar uses a deep slate (#1e293b) to provide a grounded, professional frame for the application.
- **Main Surface:** The background uses a very light gray (#f8fafc) to reduce eye strain, while cards and primary containers are pure white (#ffffff) to create "pop" without heavy shadows.
- **Action (Primary):** Indigo (#4f46e5) is reserved strictly for primary actions, active navigation states, and focus indicators.
- **Semantic Indicators:** Green, Amber, and Red are used sparingly for status badges (Paid, Pending, Overdue). These should have high contrast against their background (e.g., dark text on a desaturated light background) to ensure legibility.

## Typography

This design system utilizes **Inter** for all UI elements to ensure maximum legibility at small sizes. **JetBrains Mono** is introduced specifically for tabular data, IDs, and financial figures to ensure alignment and readability in dense data views.

- **Hierarchy:** Use `display-lg` only for main dashboard headings. `label-caps` should be used for table headers and sidebar category labels.
- **Density:** Body text is set at 14px for standard interactions, with a 13px variant for high-density data tables and sidebars.
- **Weight:** Stick to 400 (Regular), 500 (Medium), and 600 (Semi-Bold). Avoid Bold (700) to maintain the clean SaaS aesthetic.

## Layout & Spacing

The layout follows a **Fixed Sidebar + Fluid Content** model. 

- **Sidebar:** A constant 260px width. Navigation items should have a 4px vertical gap between them.
- **Main Canvas:** Content is housed in a fluid container with a maximum width of 1440px to prevent excessive line lengths on ultra-wide monitors.
- **Rhythm:** An 8px linear scale is used for all spatial relationships. 
- **Density:** In "Data Mode" (Tables), vertical padding is reduced to 8px to maximize information visible above the fold. Dashboard views use a more generous 24px gutter between stat cards.

## Elevation & Depth

Hierarchy is established through **Tonal Layers** and **Low-Contrast Outlines** rather than dramatic shadows.

- **Level 0 (Background):** #f8fafc (Main canvas background).
- **Level 1 (Cards/Surface):** #ffffff with a 1px border (#e2e8f0). This is the standard for dashboard widgets and table containers.
- **Shadows:** Use a single, highly diffused shadow for "floating" elements like dropdowns or modals: `0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`.
- **Interaction:** On hover, buttons or interactive cards should not lift; instead, they should shift background color or border intensity slightly.

## Shapes

The design system uses a consistent **8px (0.5rem)** corner radius for all primary UI components including cards, buttons, and input fields. 

- **Small Components:** Checkboxes and small tags use a 4px radius.
- **Active Indicators:** Vertical pills used in the sidebar for "active state" indicators should be fully rounded on the right edge.

## Components

### Stat Cards
Rectangular white surfaces with a 1px border. They contain a 12px uppercase label, a 24px semi-bold value, and a small trend indicator. No icons are used unless they provide unique functional value.

### Data Tables
Tables are the core of the system.
- **Header:** Light gray background (#f1f5f9) with uppercase 12px text.
- **Rows:** 1px bottom border only (#f1f5f9). High-contrast indigo text for primary identifiers (Student Name).
- **Badges:** Pill-shaped with 10% opacity background of the semantic color and 100% opacity text for the label.

### Sidebar Navigation
- **Default State:** Transparent background, #94a3b8 text color.
- **Hover State:** #2d3748 background, #ffffff text.
- **Active State:** #334155 background, #ffffff text, with a 3px indigo vertical bar on the far left.

### Buttons
- **Primary:** Solid indigo (#4f46e5) with white text.
- **Secondary:** White background with 1px border (#e2e8f0) and slate text (#1e293b).
- **Size:** Standard height is 36px for dashboard actions.

### Input Fields
- **Style:** 1px border (#e2e8f0) with a 2px indigo ring on focus. Background is white. Placeholder text uses #94a3b8.