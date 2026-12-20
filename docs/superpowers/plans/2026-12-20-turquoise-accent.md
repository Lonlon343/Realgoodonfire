# Turquoise accent and luminous coral Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace dark coral buttons and green accents with luminous coral (dark text) and turquoise.
**Architecture:** Tokens in `src/index.css` @theme plus three component classes (`btn-brand`, `glow-brand`, `bg-brand-fade`); components switch class names, no logic changes.
**Tech Stack:** React 19, Tailwind 4 (@theme tokens), node:test.
**Spec:** `docs/superpowers/specs/2026-12-20-turquoise-accent-design.md`

## Global Constraints
- Token values exactly as in the spec table (brand #FF5A45, brand-light #FF7A66, ink #1F1A17, accent #14C8D4, accent-mid #0E9FB0, accent-strong #0E7490, accent-soft #E6FAFB, accent-muted #A5EDF2).
- Text on coral is always `text-ink`; turquoise text is always `accent-strong`; `accent` never carries text or a meaningful icon on white.
- No green classes (`emerald-*`, `green-*`, `positive*`) in brand/state UI. Category colours in `ProductArtwork.jsx`, `HypeView.jsx` categories and `Avatar.jsx` stay.

## Review Focus
- Disabled primary buttons: must stay visibly disabled (slate), not glowing coral.
- Danger variant of ConfirmModal: stays red with white text.
- Focus ring visible on coral buttons and on white (turquoise ring).
- Store chip inactive state unchanged; only active state changes.
- Hover on primary buttons keeps ink text (no `hover:bg-brand-deep` left that would drop contrast).

---

### Task 1: Tokens, component classes, contrast test
**Files:** Modify `src/index.css`; Create `tests/unit/brandColors.test.mjs`
- [ ] Test `brandColors.test.mjs`: parse `--color-*` from `src/index.css`; assert contrast ink/brand ≥ 4.5, ink/brand-light ≥ 4.5, accent-strong/#FFFFFF ≥ 4.5, accent-strong/accent-soft ≥ 4.5, accent-mid/#FFFFFF ≥ 3, brand-strong/#FFFFFF ≥ 4.5; assert no `--color-positive`.
- [ ] Run `npm run test:unit` → FAIL (tokens missing).
- [ ] Add tokens; remove positive tokens; add `.btn-brand` (gradient brand-light→brand, ink text, glow rgba(255,90,69,.28), stronger on hover, disabled: slate-300 bg, slate-500 text, no glow), `.glow-brand`, `.bg-brand-fade` (linear #FFE3DE → #FFFFFF); focus outline to accent-mid.
- [ ] Run test → PASS; commit.

### Task 2: Buttons and coral surfaces
**Files:** ScannerView, RatingView, ConfirmModal, DupeSuccessModal, ProductDetailModal, LoginModal, StoreFilterChips, DupeSuggestModal, Navbar, HomeView (badge l.552), ErrorBoundary, ProfileView
- [ ] Test in `brandColors.test.mjs`: no file under `src/` contains `bg-brand-strong` or `bg-brand-deep`; no `rgba(200,70,59` / `rgba(200, 70, 59`.
- [ ] Run → FAIL; replace with `btn-brand` (keep layout classes), Navbar plus button and active chip too; commit after PASS.

### Task 3: Green → turquoise, fade surfaces
**Files:** HomeView, RatingView, DupeSuccessModal, LoginModal, DupeSuggestModal, ProductDetailModal header
- [ ] Test: no `emerald-`, `green-`, `positive` in `src/` except `ProductArtwork.jsx` and `Avatar.jsx`.
- [ ] Run → FAIL; map: text → accent-strong, tint bg → accent-soft, borders → accent-muted, meaningful icon → accent-mid, progress bar → from-accent-mid to-accent, solid chip → bg-accent-strong text-white; home header and product detail header get `bg-brand-fade`; commit after PASS.

### Task 4: Verify
- [ ] `npm run lint`, `npm run build`, `npm run test:unit` green.
- [ ] Before/after screenshots (emulators, mobile UA) of Home, product detail, dupe modal, login.
