---
name: Saint Jean Results
description: Frosted-glass, blue-on-white academic portal for Saint Jean Ingénieur students.
colors:
  ink-navy: "#0B1533"
  body-slate: "#33415F"
  muted-slate: "#6A7894"
  brand-blue: "#1E5BFF"
  link-blue: "#1450F0"
  rule-blue: "#9DB0D6"
  danger-red: "#C62828"
  success-green: "#1D7A46"
  violet-accent: "#5B3FD6"
  bg-top: "#F1F5FE"
  bg-bottom: "#E2E9FB"
  app-blue: "#185BDD"
  app-ink: "#13356B"
rounded:
  field: "22px"
  tile: "24px"
  icon-tile: "34% of size"
  cta: "32px"
  checkbox: "7px"
spacing:
  screen: "20px"
  gap: "12px"
  auth-column-gap: "22px"
components:
  button-primary:
    backgroundColor: "{colors.brand-blue}"
    textColor: "#FFFFFF"
    rounded: "{rounded.cta}"
    height: "64px"
---

# Design System: Saint Jean Results

*Refreshed from the shipped auth screens and `frontend/src/ui/`. North star confirmed by the user; the rest is extracted from code.*

## Overview

**Creative North Star: "The Clean Glass Registry"**

A calm, light, official record book seen through frosted glass. Soft pale-blue gradients and large translucent circles frame white glass panels; one strong blue carries every action. Authority comes from restraint and clear type, not decoration. Built by students, so friendly, never playful.

**Key Characteristics:**
- Light only; pale blue-white backgrounds with frosted white surfaces.
- One saturated brand blue for actions, focus and icons; violet only for the staff-invitation path.
- Large rounded shapes (20–32px), generous spacing, big touch targets.
- Phone-first, single centered column (max 440px).

## Colors

Cool, single-hue palette with navy ink for text.

### Primary
- **Brand Blue** (#1E5BFF): primary buttons, focus rings, solid icon tiles, links (#1450F0 for link text).

### Secondary
- **Violet** (#5B3FD6): staff-invitation action only.

### Neutral
- **Ink Navy** (#0B1533): headings and field values.
- **Body Slate** (#33415F): body and labels. **Muted Slate** (#6A7894): placeholders and hints.
- **Rule Blue** (#9DB0D6): dividers and field borders.
- **Mist backgrounds** (#F1F5FE → #E2E9FB): screen gradient behind frosted orbs.
- Status: **Danger** #C62828, **Success** #1D7A46.

### Named Rules
**The One Blue Rule.** Brand blue is the only saturated action color; violet and green appear solely for their named roles.

## Typography

**Font:** platform system sans (no custom face loaded).
**Character:** heavy weights (700–800) for titles and buttons, tight tracking on headings, wide tracking on small caps captions.

### Hierarchy
- **Display/Title** (800, 26–34px, tracking -0.8): screen titles, scaled down below 400px width.
- **Button** (700, 19px).
- **Body** (400–600, 14–16px, lh ~20).
- **Label/caption** (700–800, 11–13px, letter-spacing 1.6–3.5, uppercase): section dividers, credit line, brand caption.

## Layout

Single centered column, `maxWidth 440`, side padding 24, vertical gap 22. Top bar holds the back button. Content scrolls with `keyboardShouldPersistTaps="handled"`; screens wrap in `AuthBackground` and safe-area insets.

## Elevation & Depth

Hybrid: frosted translucent white surfaces (border `rgba(255,255,255,0.95)`) with soft blue-tinted offset shadows (e.g. `0 12px 26px rgba(37,87,240,0.38)` on the CTA). Pressed states scale to 0.92–0.975 and add a 4px blue ring.

## Shapes

Rounded squares: field 20, tile 24, icon tile radius = 34% of size, pill CTA 32, checkbox 7, round notice/seal badges. Glossy highlight along the top edge of icon tiles.

## Components

- **GlassIcon**: icon tile, pale (white-to-tint, tinted glyph) or `solid` (saturated 3-stop gradient, white glyph, tinted shadow, light gloss). Solid blue runs #3F7DFF → #1E5BFF → #1440C8 and violet #7C5CF0 → #6A45E0 → #4A2BB8; the light stop is kept dark enough for a white glyph (≥3:1). Auth screens use `solid` for field, tile, card, notice and header icons; chrome (back button) stays pale.
- **GlassField**: 78px-high frosted field (radius 22), leading 44px solid icon, 10px uppercase label that turns blue on focus, blue focus ring, show/hide for passwords. Fields chain with a "next" key; the last one submits.
- **Section chooser** (create account): two equal 56px pills, Anglophone / Francophone; selected = solid brand blue with white text, unselected = translucent white with rule-blue border.
- **GradientButton**: 64px blue gradient pill, white label, arrow badge, gloss.
- **GlassTile**: 84px frosted square holding a 72px solid icon, bold caption below.
- **GlassNotice / GlassCard**: frosted rounded cards with solid icon; error tone uses rose.
- **Checkbox, Divider, TextLink, StrengthMeter, six-cell GlassCodeInput.**

## Do's and Don'ts

**Do**
- Keep every action blue; reuse the shared Auth kit components.
- Use `solid` GlassIcon wherever an icon must be found quickly.
- Keep touch targets ≥48px and contrast ≥4.5:1 for body text.
- Wrap every form screen in `KeyboardAvoidingView behavior="padding"` (Android edge-to-edge does not resize the window).

**Don't**
- Don't add dark mode, gradient text or new accent colors without an explicit decision.
- Don't use muted slate (#6A7894) on the page gradient for essential text; it is 3.8:1 there (4.4:1 on a white field).
- Don't stack more than the single glass layer (no nested cards).
- Don't show test data, dev codes or fictional content in shipped screens.
