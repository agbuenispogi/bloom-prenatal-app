---
name: Bloom
description: A calm prenatal medicine companion. A quiet zinc page, near-white surfaces with hairline borders and one deep-rose accent. It tells her the one thing to do now and lets her log anything in any order.
colors:
  paper: "#f4f4f5"
  paper-sunk: "#ebebed"
  card: "#fcfcfc"
  rule: "#e4e4e7"
  ink: "#18181b"
  ink-soft: "#5f5f68"
  accent (ribbon, ribbon-fill): "#b4235f"
  accent-ink (ribbon-fill-ink): "#ffffff"
  accent-press: "#9a1d51"
  accent-soft: "#fbe7ef"
  warn: "#a1501a"
  night-paper: "#111113"
  night-card: "#1b1b1e"
  night-rule: "#2a2a2e"
  night-ink: "#f4f4f5"
  night-ink-soft: "#a1a1aa"
  night-accent: "#f0679c"
  night-accent-ink: "#1b0b12"
  night-accent-soft: "#3a1d2a"
typography:
  ui: "Geist (next/font, --font-ui). Headings are Geist 600 with -0.02em tracking (the .font-serif class name is kept)."
  mono: "Geist Mono (--font-mono-ui) for clock times in lists, so they line up."
radius:
  card: 20px (Next up), 16px (lists, any-time items)
  control: 14px (buttons), 12px (inputs, small buttons)
  sheet: 24px top corners
icons: "@phosphor-icons/react, imported from @phosphor-icons/react/ssr (works in server and client components). Regular weight; fill for the active tab and done checks."
---

# Bloom design

Design read: a mobile-first health-routine app for one expecting mother and her partner, trust-first and calm.
Dials: variance 3, motion 3, density 5. Light and dark follow the device.

## Rules
- One accent (deep rose) everywhere: primary buttons, done checks, progress, "Now", the active tab. No gradients.
- Surfaces are near-white with a 1px rule and a faint tinted shadow (`cloth` / `soft-shadow` utilities). No cards inside cards.
- Lists are one surface per group with hairlines between rows, not a card per row.
- Today is grouped by part of the care day: Morning (4-11), Midday (11-14), Afternoon (14-18), Evening (18-22), Night.
- Progress is one segment per checklist item, not a filled bar.
- Status is carried by shape, not colour alone: filled check = done, ring = coming up, "Now" = due, alarm = snoozed, slashed circle = skipped, warning = missed.
- No em or en dashes in visible text; ranges use a hyphen ("1-2 glasses"). At most one middle dot per line.
- No uppercase eyebrow labels. Section labels are sentence case in ink-soft.
- Motion: press feedback only (scale 0.97-0.98), the inked check after Done, a short settle-in. All collapse under reduced motion.
- Text meets WCAG 2.1 AA in both modes (checked by e2e/a11y.spec.ts).
