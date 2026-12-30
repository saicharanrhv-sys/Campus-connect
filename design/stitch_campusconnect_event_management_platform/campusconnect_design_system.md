---
name: "CampusConnect Collegiate SaaS"
description: "A crisp, collegiate SaaS design system pairing deep navy authority with subtle violet accents on clean white surfaces."
---

## Overview

CampusConnect is a modern college event management platform built for students, event organizers, and campus administrators. The interface projects academic credibility and SaaS clarity—combining crisp white cards, deep navy navigation anchors, and subtle violet-indigo accents to keep event discovery, creation, and oversight effortless across desktop, tablet, and mobile.

The chosen design style is **Corporate / Modern** with **Minimalism** influences: generous breathing room, tonal surface layering, subtle ambient elevation, and tabular numeric precision for registration counts and schedules.

## Colors

The palette pairs a deep Collegiate Navy (`#00236F` / `#1E3A8A`) primary with a subtle Academic Violet (`#712EDD`) secondary accent on clean white and cool alabaster surfaces. Semantic status tokens (`success`, `warning`, `info`, `error`) are reserved strictly for event and approval states.

- **Primary:** Deep navy blue for primary actions, active navigation states, and brand anchors.
- **Secondary:** Subtle purple/violet accent for highlights, category badges, and interactive focus cues.
- **Surface Hierarchy:** Pure white (`#FFFFFF`) elevated cards over soft cool-white (`#FAF8FF` / `#F4F3FA`) canvas backgrounds.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  info-container: "#DBEAFE"
  on-info-container: "#1E3A8A"
  light:
    primary: "#00236F"
    on-primary: "#FFFFFF"
    primary-container: "#1E3A8A"
    on-primary-container: "#FFFFFF"
    secondary: "#712EDD"
    on-secondary: "#FFFFFF"
    secondary-container: "#EBDDFF"
    on-secondary-container: "#250059"
    tertiary: "#4B1C00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDBCB"
    on-tertiary-container: "#341100"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8FF"
    on-background: "#1A1B21"
    surface: "#FAF8FF"
    surface-dim: "#DAD9E1"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F4F3FA"
    surface-container: "#EEEDF4"
    surface-container-high: "#E9E7EF"
    surface-container-highest: "#E3E1E9"
    on-surface: "#1A1B21"
    surface-variant: "#E1E1EF"
    on-surface-variant: "#444651"
    outline: "#757682"
    outline-variant: "#C5C5D3"
    inverse-surface: "#2F3036"
    inverse-on-surface: "#F1F0F7"
    inverse-primary: "#B6C4FF"
  dark:
    primary: "#B6C4FF"
    on-primary: "#05297A"
    primary-container: "#1E3A8A"
    on-primary-container: "#DCE1FF"
    secondary: "#D3BBFF"
    on-secondary: "#3F008D"
    secondary-container: "#5B00C5"
    on-secondary-container: "#EBDDFF"
    tertiary: "#FFB691"
    on-tertiary: "#552000"
    tertiary-container: "#6E2C00"
    on-tertiary-container: "#FFDBCB"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#121318"
    on-background: "#E3E1E9"
    surface: "#121318"
    surface-dim: "#121318"
    surface-bright: "#38393F"
    surface-container-lowest: "#0D0E13"
    surface-container-low: "#1A1B21"
    surface-container: "#1E1F25"
    surface-container-high: "#292A2F"
    surface-container-highest: "#34343A"
    on-surface: "#E3E1E9"
    surface-variant: "#444651"
    on-surface-variant: "#C5C5D3"
    outline: "#8F909D"
    outline-variant: "#444651"
    inverse-surface: "#E3E1E9"
    inverse-on-surface: "#2F3036"
    inverse-primary: "#4059AA"
```

## Typography

CampusConnect uses **Alata** for crisp geometric headlines and **Instrument Sans** for highly legible body copy, tables, and form controls, paired with **Source Code Pro** for student IDs, registration codes, and tabular metrics. Every level above 32px includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Alata"
    fontSize: 36px
    fontWeight: 400
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Alata"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Alata"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Alata"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Alata"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **Fluid Responsive App Shell** with a persistent 256px left sidebar on desktop (`lg:` and above), a collapsible drawer on tablet and mobile, and a sticky 64px top navigation bar across all three roles. Content sits inside a 12-column responsive CSS Grid with a strict 8px base spacing scale (4px half-step for tight icon-label pairs).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies primarily on **Tonal Layering** and **Low-Contrast Outlines** (`outline-variant` at subtle opacity) paired with soft ambient shadows (`0 4px 16px -2px rgba(0, 35, 111, 0.06)`) on elevated cards and modals. Avoid heavy drop shadows or stacked borders.

## Shapes

Cards and modals use generous rounded corners (`12px`–`16px`) for a friendly, approachable collegiate feel, while buttons, inputs, and table rows use crisp `8px` corners and status/category badges use `full` pill radii.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and purposeful: hover and focus states resolve in `120ms`, while modals and drawers enter in `220ms` with a decelerating curve and exit in `150ms`. Only `transform`, `opacity`, and color properties are animated.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, encouraging, and campus-ready. Use plain academic and event terminology ("Register Now", "View Participants", "Pending Approval") without marketing fluff.
- **Capitalisation:** Title Case for navigation items, buttons, and event titles; Sentence case for descriptions, table headers, and toast messages.
- **Numbers & Dates:** Use `tabular-nums` on all registration counts, capacities, and dates. Format dates consistently as `MMM DD, YYYY` (e.g., `Jan 15, 2027`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
