# Turquoise accent and luminous coral — design (2026-12-20)

Approved by Leon on 2026-12-20 (chat).

## Why
The coral buttons in #C8463B read as too dark. The brand should glow, stay minimal and stay accessible
(WCAG AA). Turquoise is the complement of coral and avoids the red/green problem of the old green.

## Approaches
1. **Luminous coral with dark text** — chosen. Every label passes AA.
2. Luminous gradient with white text — rejected: only the large-text rule (3:1) holds.
3. Dark core with luminous ring — rejected: the core still reads dark.

## Tokens (`src/index.css` @theme)
| Token | Value | Use |
|---|---|---|
| brand | #FF5A45 | button and surface fill, symbols (was #FF6F61) |
| brand-light | #FF7A66 | start of the button gradient |
| ink | #1F1A17 | text on coral (5.6:1 to 6.8:1) |
| brand-strong / brand-deep | unchanged | coral text on white; no longer button fills |
| accent | #14C8D4 | luminous turquoise: progress bars, tints, decorative borders, glow |
| accent-mid | #0E9FB0 | meaningful icons and borders (3.2:1, non-text minimum) |
| accent-strong | #0E7490 | turquoise text (5.4:1 on white, 5.0:1 on accent-soft) |
| accent-soft / accent-muted | #E6FAFB / #A5EDF2 | tints and light borders |

positive / positive-strong (green) are removed.

## Changes
- All primary buttons, the navbar plus button and the active store chip: gradient brand-light → brand,
  ink text, subtle coral glow; glow grows slightly on hover.
- Green goes away: best dupe, match percentage, success notices, progress bar, suggest chip turn turquoise.
- Fade to white (soft coral tint → white) only on large surfaces: home header, product detail header.
- Green focus ring becomes turquoise; hard-coded #C8463B shadows become the new glow.

## Non-goals
Brand sheet, carousel, app icon, category colours (product artwork, hype categories), avatar palette.

## Verification
Build, lint, unit tests, contrast script, before/after screenshots with the emulators.
