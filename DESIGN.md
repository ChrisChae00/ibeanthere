---
name: ibeanthere
description: A map for remembering the cup you liked, and finding the next coffee and the beans to take home.
colors:
  brand: "#8C5A3A"
  brand-hover: "#7f5234"
  brand-muted: "#D9B896"
  surface-page: "#e9d6c0"
  surface-raised: "#f5f0e8"
  ink-primary: "#442f19"
  ink-secondary: "#685138"
  ink-on-brand: "#f5f0e8"
  edge-default: "#c2ac93"
  scrim-media: "#442f19"
  state-success: "#4CAF50"
  state-warning: "#FFC107"
  state-danger: "#F44336"
  state-pending: "#9CA3AF"
  star-filled: "#FFA500"
  marker-user: "#D24C28"
  collection-favourite: "#ef4444"
  collection-saved: "#3b82f6"
typography:
  display:
    fontFamily: "'Playfair Display', 'Hahmlet', Georgia, serif"
    fontWeight: 700
    lineHeight: 0.88
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "'Playfair Display', 'Hahmlet', Georgia, serif"
    fontWeight: 700
  body:
    fontFamily: "'Inter', 'Pretendard Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "1rem"
  label:
    fontFamily: "'Inter', 'Pretendard Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "0.12em"
rounded:
  control: "10px"
  card: "16px"
  pill: "9999px"
spacing:
  card-pad: "1.5rem"
  nested-pad: "6px"
  btn-sm: "40px"
  btn-md: "48px"
  btn-lg: "56px"
  input: "48px"
components:
  button-fill:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.ink-on-brand}"
    rounded: "{rounded.pill}"
    height: "{spacing.btn-md}"
  button-fill-hover:
    backgroundColor: "{colors.brand-hover}"
    textColor: "{colors.ink-on-brand}"
  button-line:
    backgroundColor: "transparent"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.pill}"
    height: "{spacing.btn-md}"
  button-line-hover:
    backgroundColor: "{colors.ink-primary}"
    textColor: "{colors.surface-raised}"
  control-flat:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.pill}"
  control-flat-hover:
    backgroundColor: "{colors.ink-primary}"
    textColor: "{colors.surface-raised}"
  control-flat-active:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.ink-on-brand}"
  card:
    backgroundColor: "{colors.surface-raised}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  input:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    height: "{spacing.input}"
---

<!-- Summary for AI agents. The full rules live in docs/architecture/design-language.md and the values in apps/fe/src/styles/tokens.css over themes.css. If this file disagrees with either, the stylesheet wins, then design-language.md. Frontmatter colors are the default Morning Coffee theme. -->

# Design System: ibeanthere

## Overview

**Creative North Star: "The Ring on the Table"**

A cup leaves a ring on the table, and that ring is the oldest proof of a visit. The interface is that table: a quiet page where somebody's coffee record is the only thing that leaves a mark. Type sets the hierarchy, hairline rules divide the page, and whitespace does the rest. It reads like a printed broadsheet, not a dashboard of panels stacked inside panels.

The content is a log kept by hand: counts, dates, cafe names and cups are the interesting part, and decoration is not. Coffee is the subject, not the theme, so there are no bean icons standing in for bullets and no brown on brown for its own sake. Four complete themes (Morning Coffee, Dark Roast, Matcha Latte, Vanilla Latte) share one token layer, and every layout must hold in all four.

Quiet is enforced, not hoped for: one filled control per view, nothing pulses, bounces or lifts, and state is shown by fill, never by depth.

**Key Characteristics:**
- Editorial: a display serif masthead with a rule under it opens each page.
- Flat: cards and controls carry no shadow; one hairline frames a panel.
- One filled control per view; everything else is ink, rule or ghost.
- Pills for controls, three radii in total.
- Bilingual by construction: English and Korean faces paired at matched density.

## Colors

Role-named tokens over four complete themes; the frontmatter lists the default Morning Coffee values, and every theme fills the same slots in `themes.css`.

### Primary
- **brand**: the one filled control on a view, the selected member of a control group, and the cafe marker. Never a 12% wash for "selected": a tint is a lit background, not a chosen state.
- **brand-hover**: the hover of a filled brand control. It deepens the contrast brand already has (dark brands darker, light brands lighter, about a fifth toward the theme's own extreme), never toward the label.
- **brand-muted**: a soft accent for secondary emphasis.

### Neutral
- **surface-page**: the page ground.
- **surface-raised**: panels, cards, inputs and menus. A panel stands on raised because its hover is mixed from it.
- **surface-sunken / surface-hover** (derived in `tokens.css`): page and raised mixed toward ink.
- **ink-primary**: body text and the rule and fill of line controls.
- **ink-secondary**: muted text, counts beside names; clears 4.5:1 on every surface in every theme.
- **ink-on-brand / ink-on-media**: labels on a brand fill and on a photograph.
- **edge-default / edge-rule**: hairlines. `edge-rule` is derived from ink so a rule stays visible on the dark theme.
- **scrim-media**: the darkening wash over a photograph. Each theme's darkest hue, never brand.

### State and Domain
- **state-success / warning / danger / pending**: emphasis, not text colour. Set the label in ink and let the state colour be a dot beside it.
- **star-filled, marker-user, collection-favourite, collection-saved**: fixed domain colours. A heart is red and a bookmark is blue everywhere; the user pin sits on light map tiles in every theme.

### Named Rules
**The One Fill Rule.** One filled control per view, the primary action. If a screen wants two filled buttons, one of them is not primary.

**The Hover Widens Rule.** Hover widens the contrast a surface already has; it never moves toward the ink.

**The Slot Rule.** Colour comes from a semantic token. A hex literal, `rgba()` or raw Tailwind palette class in feature code is a bug: it does not move with the theme.

## Typography

**Display Font:** Playfair Display (Korean: Hahmlet), with Georgia and serif fallback
**Body Font:** Inter (Korean: Pretendard Variable), with system sans fallback

**Character:** A broadsheet serif for the page's own voice over a neutral sans for data. Each stack lists the other locale's face as fallback, so Korean cafe names on the English site still read as one system.

### Hierarchy
- **Display** (700 Latin / 600 Korean, line-height 0.88 Latin / 1.06 Korean, tracking -0.035em / -0.015em, balanced wrap): section-defining headlines only.
- **Headline** (display face, weight via `--font-display-weight`): `h1` to `h3`, page and section headings.
- **Body** (body face, 1rem): everything else, including names of things. A cafe or person name is data and is set in the body face, even inside a heading tag.
- **Label** (600, 11px, 0.12em tracking, uppercase): eyebrows, counts, meta rows and badge text. Meta rows are labels, never emoji.

### Named Rules
**The Korean Leading Rule.** Korean never takes a line-height below 1; Hahmlet's syllables ink 0.902em tall, so anything under 0.91 collides. Korean gets roughly half the negative tracking Latin gets.

**The Matched Density Rule.** Display weight is a token because Playfair 700 and Hahmlet 600 sit at the same density; matching the number instead makes one locale heavier.

## Layout

Pages are a centred reading column (the feed is `max-w-2xl` with 16px side gutters, 24px from `sm`). A page opens with a broadsheet masthead and a rule under it, not a gradient band. Grids are `gap-px` over a subtle edge so the gap itself is the hairline. The fixed header height is `--nav-h`, which includes the top safe-area inset; never `pt-16` or `4rem`. Phone is a first-class width: verify in English first, because Korean labels run about 90px narrower and will pass a layout English breaks.

A detail card opens beside what it describes, never in the middle of the screen. Controls that act on a region live in one group at its edge, not on top of it.

## Elevation & Depth

Flat by default. Cards and controls carry no shadow; depth comes from one hairline rule and the step between page and raised surfaces. Exactly two shadows exist, both fixed rather than theme-derived because the themes' own shadow colours are light on the dark theme and would paint a halo.

### Shadow Vocabulary
- **Panel** (`box-shadow: 0 12px 28px -10px rgb(0 0 0 / 0.28)`): a floating panel such as a popover or the cafe card over the map.
- **Marker** (`box-shadow: 0 2px 4px rgb(0 0 0 / 0.3)`): a pin on the map.

### Named Rules
**The State Is Fill Rule.** A control is a rule and a fill; hover inverts the fill. No soft double shadow, no lift, no glow, no translate, no scale.

**The One Step Rule.** No panel inside a panel. One elevation step per region.

## Shapes

Three radii and nothing else: control (10px) for inputs and menu rows, card (16px) for panels, and pill for every button and control. Nested radii are concentric: a card holding flush control-radius rows takes 6px of padding (16 minus 10), and the padding moves rather than adding a fourth radius. A sheet hanging from the top edge rounds only its free edge. Pending versus verified is drawn as dashed versus solid border first, colour second. Growth badges are square painted art, never cut to a circle.

## Components

### Buttons
Three shapes, as classes, never re-typed utility strings. Size stays at the call site.
- **Shape:** pill (9999px), heights 40 / 48 / 56px; the 44px touch target is kept with an invisible band, not by growing.
- **Fill (`btn-fill`):** brand fill under ink-on-brand. The page's one primary action; press sinks into a deeper shade.
- **Line (`btn-line`):** a 1px rule in the inherited ink, transparent at rest, filled with that ink on hover. `--btn-line-ink` and `--btn-line-on` tell it what sits behind it on another ground.
- **Danger line (`btn-line-danger`):** the line mechanic in the danger colour; solid only on hover or press, never a resting red plate.
- **Hover / Focus:** every hover has an `:active` twin for touch. Focus rings are never removed.

### Chips and Control Groups
- **Style (`control-flat`):** raised surface, edge-rule hairline, ink label, pill.
- **State:** hover inverts to an ink fill; `.is-active` or `aria-pressed` takes the brand fill and keeps it on hover. A descriptor draws a rule; only a choice takes a fill.

### Cards / Containers
- **Corner Style:** card radius (16px).
- **Background:** raised surface.
- **Shadow Strategy:** none; see Elevation.
- **Border:** one hairline in the default edge.
- **Internal Padding:** 1.5rem.

### Inputs / Fields
- **Style:** 48px tall, raised surface, default edge, control radius (10px). Text pads `px-4`, and a hint under a field starts where its text starts.
- **Read-only:** a field showing an answer is `readOnly`, not disabled, and stays selectable.

### Navigation
Text pills with no icon vocabulary on the bar. The mobile drawer is a real dialog (focus trap, Escape, focus restore) and carries the bar's own structure, not a second one. Menu rows (`menu-item`) sit on the raised surface with a hover and press state.

### Signature: Growth Bean
Each cafe keeps a bean that grows a stage per visit, five painted stages from sprout to roasted bean. Fixed art, the same in every theme, never drawn below about 36px.

## Do's and Don'ts

### Do:
- **Do** read colours from semantic tokens (`--brand`, `--surface-raised`, `--ink-primary`) and check all four themes at `/[locale]/theme-demo`.
- **Do** keep body text at 4.5:1 and non-text at 3:1 in every theme, measured, not eyeballed.
- **Do** use `.landing-micro` labels for counts and meta, and lucide icons for marks.
- **Do** truncate names to one line with an ellipsis and the full string on `title`.
- **Do** use the dialog primitive and toasts; every icon-only control gets a localised name.
- **Do** write Korean copy in Korean word order; every string has a key in `en.json` and `ko.json`.

### Don't:
- **Don't** add a second filled control to a view.
- **Don't** use shadows on cards or controls, soft double shadows, hover lifts, `translate` or `scale` on controls.
- **Don't** use hardcoded hex, `rgba()`, inline `boxShadow`, arbitrary `rounded-[...]` or a fourth radius.
- **Don't** use emoji as icons (🔥 ⏳ ☕️ 📍), or bean icons as bullets.
- **Don't** paint a scrim with `--brand`; use `--scrim-media`.
- **Don't** put a panel inside a panel, or lay a control over the thing it changes.
- **Don't** use `alert()` or `confirm()`.
