# Motivecho Design System

> **Single source of truth** for the visual language used across the marketing site and product. Update this document when the design evolves.

---

## 1. Brand Identity

| Property | Value |
|---|---|
| Brand name | **Motivecho** |
| Wordmark | `Motivecho` in Plus Jakarta Sans SemiBold |
| Logo icon | `<Radar />` icon (lucide-react) inside an 8×8 black rounded-lg |
| Logo icon style | `bg-black text-white rounded-lg border border-black/10 shadow-sm` |
| Domain | `motivecho.com` |
| Theme mode | Light by default, system-aware dark via `next-themes` |

---

## 2. Typography

### Fonts

| Role | Family | Variable | Weights |
|---|---|---|---|
| **Sans / Body** | [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) | `--font-sans-family` | 300, 400, 500, 600, 700, 800 |
| **Mono / Code / Data** | [Geist Mono](https://fonts.google.com/specimen/Geist+Mono) | `--font-mono-family` | default |

### Loading (Next.js layout.tsx)
```tsx
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans-family",
  display: "swap",
  weight: ["300", "400", "500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono-family",
  display: "swap",
});
// Applied to <html className={cn("font-sans", plusJakartaSans.variable, geistMono.variable)}>
```

### Type Scale

| Selector | Size | Weight | Tracking | Usage |
|---|---|---|---|---|
| `h1` (hero) | `text-4xl` → `sm:text-6xl` | `font-medium` | `tracking-tight` | Page hero headline |
| `h2` (section) | `text-3xl` → `sm:text-5xl` | `font-medium` | `tracking-tight` | Section headings |
| `h3` (card) | `text-base` – `text-xl` | `font-semibold` | — | Card titles |
| `h4` (card detail) | `text-2xl` | `font-bold` | `tracking-tight` | Feature detail headers |
| Body copy | `text-base` → `sm:text-lg/xl` | `font-normal` | — | Section descriptions |
| Small / meta | `text-xs` – `text-sm` | `font-medium` | — | Labels, captions |
| Mono label | `text-[11px]` – `text-xs` | `font-semibold` | `tracking-wider` | Status badges, step counters |
| Price | `text-4xl` | `font-extrabold` | `tracking-tight` | Pricing numbers |

### Display / Heading Utility
```css
/* Applied via @utility and direct class */
.font-display {
  font-family: var(--font-sans-family), ...system-stack;
  letter-spacing: -0.025em;  /* -2.5% */
}
.font-heading {
  font-family: var(--font-sans-family), ...system-stack;
  letter-spacing: -0.02em;   /* -2% */
}
```

> **Rule**: All `h1`, `h2`, blockquotes use `font-display` or `font-medium tracking-tight`. Never use the browser default stack anywhere visible.

---

## 3. Color Palette

### Philosophy
The palette is **monochromatic neutral-first** with three functional accent hues. Black and neutral-900 carry maximum visual weight. Color is used **sparingly** — only for semantic accents (success, AI, sales), never as background washes.

### Neutral Scale (Primary Palette)

| Token | Tailwind Class | Hex Approx | Usage |
|---|---|---|---|
| White | `bg-white` / `text-white` | `#ffffff` | Page bg, card bg, light CTAs |
| Neutral-50 | `bg-neutral-50` | `#fafafa` | Section alternating bg |
| Neutral-100 | `bg-neutral-100` | `#f5f5f5` | Hover states, tag bg |
| Neutral-200 | `border-neutral-200` | `#e5e5e5` | Borders, dividers |
| Neutral-300 | `border-neutral-300` | `#d4d4d4` | Active border, stronger dividers |
| Neutral-400 | `text-neutral-400` | `#a3a3a3` | Placeholder, secondary meta text |
| Neutral-500 | `text-neutral-500` | `#737373` | Muted body copy, captions |
| Neutral-600 | `text-neutral-600` | `#525252` | Body copy, nav links |
| Neutral-700 | `text-neutral-700` | `#404040` | Feature list text |
| Neutral-800 | `text-neutral-800` | `#262626` | Secondary headings |
| Neutral-900 | `text-neutral-900` | `#171717` | Primary headings, body |
| Neutral-950 | `bg-neutral-950` | `#0a0a0a` | Dark CTA section bg, footer |
| Black | `bg-black` | `#000000` | Primary CTA bg, logo bg |

### Accent Hues (Semantic Only)

| Hue | Tailwind Prefix | Usage |
|---|---|---|
| **Emerald** | `emerald-{50,100,200,500,600,700,800}` | Success, live status, crawl/monitoring theme, check icons, active steps |
| **Purple** | `purple-{50,200,500,600,700,800}` | AI motive analysis theme, Sparkles icon, AI reasoning cards |
| **Amber** | `amber-{50,200,400,500,700,800}` | Sales battlecard theme, Flame icon, counter-scripts, warnings |
| **Red** | `red-{50,200,500,700}` | High-impact badge, destructive actions |
| **Blue** | `blue-{50,200,500,700}` | Medium-impact badge, informational |

### CSS Design Tokens (globals.css / `:root`)

```css
:root {
  --background: oklch(1 0 0);           /* white */
  --foreground: oklch(0.145 0 0);       /* near-black */
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --primary: oklch(0.546 0.245 262.881); /* shadcn default, rarely used directly */
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);          /* neutral-50 */
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --border: oklch(0.922 0 0);            /* ~neutral-200 */
  --radius: 0.375rem;                    /* 6px base radius */
}
```

> **Note**: `--primary` is the shadcn token but **not** the visual primary color. The actual primary action color is `bg-black` / `text-white`.

---

## 4. Border Radius

| Token | Value | Tailwind Class | Usage |
|---|---|---|---|
| `--radius` (base) | `0.375rem` (6px) | `rounded` | Base input, small elements |
| `rounded-md` | `0.375rem` | — | Inline badges, small pills |
| `rounded-lg` | `0.5rem` | — | **Buttons**, nav links, tags |
| `rounded-xl` | `0.75rem` | — | Content panels, nested cards |
| `rounded-2xl` | `1rem` | — | **Cards**, pricing cards, feature cards |
| `rounded-3xl` | `1.5rem` | — | Large testimonial cards |
| `rounded-full` | `9999px` | — | Pill badges, avatar circles, toggles |
| CTA section | `rounded-t-[2.5rem]` → `sm:rounded-t-[3.5rem]` | — | Bottom dark CTA section curved top |

---

## 5. Shadow Scale

| Tailwind | Usage |
|---|---|
| `shadow-2xs` | Secondary info cards, subtle elevation |
| `shadow-xs` | Tag/badge, active tab button |
| `shadow-sm` | Primary CTA button, logo icon |
| `shadow-md` | Active step card (on hover/active) |
| `shadow-xl` | Dashboard mockup card, feature preview card |
| `shadow-2xl` | Hero dashboard card (highest elevation) |
| `shadow-xl shadow-neutral-950/5` | Feature showcase card (colored shadow) |

---

## 6. Spacing & Layout

### Container
```
max-w-6xl mx-auto px-4 sm:px-6   ← Standard section container
max-w-5xl mx-auto px-4 sm:px-6   ← Testimonial section
max-w-4xl mx-auto px-4 sm:px-6   ← CTA section
max-w-3xl mx-auto                 ← Hero text block
max-w-2xl mx-auto                 ← Section subheading block
```

### Section Vertical Spacing
```
py-24 sm:py-32   ← Standard section padding
py-10            ← Logo cloud / compact sections
pb-28 pt-20      ← Hero section (asymmetric)
```

### Navbar Height
```
h-16   (64px)   ← Marketing nav bar fixed height
```

### Card Internal Padding
```
p-5 sm:p-7      ← Dashboard mockup card
p-7 sm:p-9      ← Feature showcase card, pricing card
p-6             ← Testimonial secondary cards
p-8 sm:p-14     ← Testimonial featured quote
p-4             ← Small info panels, event banners
```

---

## 7. Button Styles

All buttons use `rounded-lg` and `text-sm font-medium` as a base.

### Primary CTA — Black Filled
```tsx
className="rounded-lg border border-black bg-black px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200"
```

### Secondary CTA — White Outlined
```tsx
className="rounded-lg border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-800 shadow-sm transition-all hover:border-neutral-400 hover:ring-4 hover:ring-neutral-200"
```

### Nav Link Button (ghost)
```tsx
className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/70 transition-colors"
```

### Dark Section Primary CTA — White Filled
```tsx
className="rounded-lg border border-white bg-white px-6 py-2.5 text-sm font-semibold text-neutral-950 shadow-sm transition-all hover:bg-neutral-100 hover:ring-4 hover:ring-white/20"
```

### Dark Section Secondary CTA — Ghost on Dark
```tsx
className="rounded-lg border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-white/20 hover:border-white/40"
```

### Compact Selector Button (tab / pill)
```tsx
// Active
className="bg-white text-neutral-900 border-neutral-300 shadow-xs"
// Inactive
className="bg-neutral-100/80 text-neutral-600 border-transparent hover:text-neutral-900"
```

### CTA Link (inline text)
```tsx
className="inline-flex items-center gap-1.5 font-bold text-neutral-900 hover:text-emerald-700 transition-colors"
```

> **Icon on buttons**: Use `<ArrowRight className="ml-1.5 h-3.5 w-3.5" />` or `h-4 w-4` paired with `ml-1.5`.

---

## 8. Badge & Label Styles

### Status Pill (Impact/Category)
```tsx
// High impact
className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-red-50 text-red-700 border border-red-200"
// Medium impact
className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"
```

### Mono Label / Section Eyebrow
```tsx
className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 shadow-2xs"
// With live dot:
<span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
<span>CONTINUOUS INTELLIGENCE PIPELINE</span>
```

### "Most Popular" Pricing Badge
```tsx
className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-neutral-900 px-3 py-0.5 text-xs font-semibold text-white uppercase tracking-wider"
```

### Company / Brand Tag
```tsx
className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-bold text-neutral-800 tracking-wider"
```

### Savings / Highlight Pill
```tsx
className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800"
```

---

## 9. Card Patterns

### Standard Feature / Content Card
```tsx
className="rounded-2xl border border-neutral-200/80 bg-white shadow-xs hover:shadow-md transition-all"
```

### Active / Selected Card (with ring)
```tsx
className="rounded-2xl border border-neutral-300 bg-white shadow-md ring-1 ring-neutral-900/5 scale-[1.01]"
```

### Popular Pricing Card
```tsx
className="rounded-2xl border border-neutral-900 bg-white shadow-xl ring-1 ring-neutral-900"
```

### Hero Dashboard Mockup Frame
```tsx
className="rounded-2xl border border-neutral-200/80 bg-white shadow-2xl overflow-hidden"
```

### Dashboard Header Strip
```tsx
className="flex items-center justify-between border-b border-neutral-200/70 bg-neutral-50/70 px-4 py-3 sm:px-6"
```

### Dark Floating Capsule Card (inside dashboard)
```tsx
className="rounded-xl bg-neutral-900 p-4 text-white shadow-xl"
```

### Motive AI Card (purple)
```tsx
className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 space-y-2"
```

### Sales Script Card (amber)
```tsx
className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2"
```

### Testimonial Featured Quote Card
```tsx
className="relative rounded-3xl border border-neutral-200/80 bg-white p-8 sm:p-14 shadow-xs"
```

---

## 10. Section Layout Patterns

### Standard Section with Alternating BG
```tsx
// Light bg sections (alternate)
className="border-t border-neutral-200/80 bg-neutral-50/50 py-24 sm:py-32"

// White bg sections
className="border-t border-neutral-200/80 bg-white py-24 sm:py-32"

// Dark terminal section
className="bg-neutral-950 text-white py-24 sm:py-32 relative overflow-hidden rounded-t-[2.5rem] sm:rounded-t-[3.5rem]"
```

### Section Heading Block (centered)
```tsx
<div className="mx-auto max-w-2xl text-center mb-14">
  {/* Optional eyebrow label */}
  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 mb-3 shadow-2xs">
    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
    <span>EYEBROW LABEL</span>
  </div>
  <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
    Section heading text
  </h2>
  <p className="mt-4 text-base text-neutral-600 sm:text-lg">
    Supporting description copy.
  </p>
</div>
```

### Split Grid (Left Steps + Right Preview)
```tsx
<div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
  <div className="lg:col-span-5 space-y-3.5">
    {/* Left: selector cards / step list */}
  </div>
  <div className="lg:col-span-7">
    {/* Right: active detail preview card */}
  </div>
</div>
```

### Pricing Grid
```tsx
<div className="grid grid-cols-1 md:grid-cols-3 gap-8">
  {/* Three pricing tier cards */}
</div>
```

---

## 11. Navigation

### Marketing Navbar
```
sticky top-0 z-50
border-b border-neutral-200/80
bg-white/85 backdrop-blur-md
height: h-16
```

- **Logo**: `bg-black rounded-lg` icon + `font-semibold tracking-tight text-neutral-900` wordmark
- **Nav links**: ghost rounded-lg with neutral hover
- **Primary CTA**: Black filled button `border border-black bg-black`
- **Secondary action**: Ghost link `text-neutral-700 hover:bg-neutral-100/70`
- **Mobile**: Hamburger → sliding drawer with `animate-slide-up-fade`

---

## 12. Avatar / Initials Pattern

Used for testimonials and competitor identity icons:
```tsx
// Small avatar (competitor)
className="h-7 w-7 rounded-full bg-purple-600 text-white flex items-center justify-center font-bold text-[10px]"

// Medium avatar (user testimonial)
className="h-10 w-10 rounded-full bg-neutral-900 font-bold text-xs text-white flex items-center justify-center"

// Competitor domain icon (square)
className="h-7 w-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs"
```

---

## 13. Animations & Keyframes

All defined in `globals.css`:

### Keyframe Definitions

| Name | Effect | CSS Class | Duration |
|---|---|---|---|
| `orb-pulse` | Scale 1→1.08→1, opacity 0.85→1 | `.animate-orb-pulse` | `4s ease-in-out infinite` |
| `orb-rotate` | 0°→360° rotation | `.animate-orb-rotate` | `20s linear infinite` |
| `radar-sweep` | 0°→360° rotation | `.animate-radar-sweep` | `4s linear infinite` |
| `shimmer-slide` | translateX(-100%)→(100%) | `.animate-shimmer` | `2.5s infinite` |
| `float-slow` | translateY(0)→(-8px)→(0) | `.animate-float-slow` | `5s ease-in-out infinite` |
| `marquee` | translateX(0%)→(-50%) | `.animate-marquee` | `35s linear infinite` |
| `slide-up-fade` | opacity 0 + translateY(16px) → 1 + 0 | `.animate-slide-up-fade` | `0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards` |

### Micro-interactions
- **Logo hover**: `group-hover:scale-105` on icon
- **Nav link hover**: `hover:bg-neutral-100/70 transition-colors`
- **Button hover rings**: `hover:ring-4 hover:ring-neutral-200`
- **Card hover**: `hover:shadow-md transition-all`
- **Logo cloud item hover**: `hover:text-neutral-900 hover:scale-105`
- **Active step card scale**: `scale-[1.01]`
- **Live pulse dot**: `animate-pulse` on `h-2 w-2 rounded-full bg-emerald-500`

### Motion Library
```tsx
import { motion, AnimatePresence } from "motion/react";
// Used for tab content transitions in the hero dashboard
```

---

## 14. Background Patterns

### Radial Dot Grid (Hero)
```tsx
<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-70 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
```

### Grid Lines — Light (dub.co style)
```css
.bg-grid-dub {
  background-size: 60px 60px;
  background-image:
    linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px);
}
```

### Grid Lines — Dark (Bottom CTA)
```css
.bg-grid-white {
  background-size: 32px 32px;
  background-image:
    linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px);
}
/* Used with: opacity-20 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,...)] */
```

### Ambient Glow
```tsx
// Emerald glow (workflow section)
<div className="h-[400px] w-[700px] rounded-full bg-emerald-500/5 blur-[120px]" />
```

---

## 15. Icon Usage

Library: **`lucide-react`**

| Icon | Size | Context |
|---|---|---|
| `<Radar />` | `h-4 w-4` | Logo mark |
| `<ArrowRight />` | `h-3.5 w-3.5` or `h-4 w-4` | Button suffix |
| `<Sparkles />` | `h-2.5 w-2.5` (badge) / `h-4 w-4` (card) | AI / motive |
| `<Globe />` | `h-2.5 w-2.5` | Crawler step badge |
| `<ShieldCheck />` | `h-2.5 w-2.5` | Sales script badge |
| `<CheckCircle2 />` | `h-4 w-4 text-emerald-600` | Feature lists |
| `<Check />` | `h-4 w-4 text-emerald-600` | Pricing feature lists |
| `<Bot />` | `h-3.5 w-3.5` | AI motive section label |
| `<Flame />` | `h-3.5 w-3.5` | Sales battlecard label |
| `<Activity />` | varies | Live telemetry |
| `<Menu />` / `<X />` | `h-5 w-5` | Mobile nav toggle |

### Icon-in-badge pattern (small badge with colored bg)
```tsx
<span className="flex size-4 items-center justify-center rounded border border-black/5 bg-purple-500 text-white shadow-xs">
  <Sparkles className="size-2.5" />
</span>
```

---

## 16. Form Elements

### Toggle Switch (Pricing Billing Cycle)
```tsx
<button
  className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-neutral-900 transition-colors duration-200 ease-in-out focus:outline-none"
  role="switch"
>
  <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out translate-x-5" />
</button>
```

---

## 17. Dividers & Separators

```tsx
// Standard section divider
<div className="border-t border-neutral-200/80" />

// Card internal divider
<div className="border-t border-neutral-100" />

// Slightly stronger
<div className="border-t border-neutral-200/60" />
```

---

## 18. Dark Section Conventions

Used in the Bottom CTA (`bg-neutral-950`):
- All text shifts to `text-white`
- Secondary copy: `text-neutral-400`
- Primary CTA: `bg-white text-neutral-950` (inverted)
- Secondary CTA: `bg-white/10 border-white/20 text-white`
- Background texture: `bg-grid-white opacity-20` with radial mask
- Section shape: `rounded-t-[2.5rem] sm:rounded-t-[3.5rem]` for curved top edge

---

## 19. Mono / Data Display Conventions

For all data-driven UI elements (crawler stats, analysis headers, step counters):

```tsx
// Font
className="font-mono text-xs"

// Status header row
<span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
<span className="font-semibold text-neutral-900">CRAWLER RUNNER: ACTIVE</span>

// Status value badge
className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md shadow-2xs"

// Step counter
className="text-[11px] font-mono font-bold tracking-wider text-emerald-700"
// e.g. "STEP 01"
```

---

## 20. Content & Copy Conventions

| Element | Style |
|---|---|
| Hero H1 | Sentence case, `text-pretty`, medium weight (not bold) |
| Section H2 | Sentence case, medium weight |
| Eyebrow labels | ALL CAPS, `font-mono`, short phrases, with a live dot |
| Body copy | `leading-relaxed`, `text-neutral-600`, `text-pretty` |
| Callout copy | `text-neutral-700 font-medium leading-relaxed` |
| CTA text | Imperative voice: "Start for free", "Get a demo", "Add your competitor →" |
| Trust signals | Short, comma-separated: "✓ Free 14-day trial · ✓ No credit card · ✓ 2-minute setup" |
| Monospace data | Short ALL-CAPS labels: "2,419 NODES ACTIVE", "Analysis complete in 1.4s" |

---

## 21. Semantic Color Map (Summary)

| Meaning | Color |
|---|---|
| Primary action / brand | `black` / `neutral-900` |
| Success / live / crawl active | `emerald` |
| AI / reasoning / motive | `purple` |
| Sales / battlecard / urgency | `amber` |
| High impact / warning | `red` |
| Informational / medium | `blue` |
| Disabled / muted | `neutral-400` |
| Destructive | `red-500` / CSS `--destructive` |

---

## 22. Quick Component Checklist

When building any new page or component, verify:

- [ ] Font is `font-sans` (Plus Jakarta Sans) via CSS variable — no fallback to system sans
- [ ] Headings use `font-display` + `tracking-tight` + `font-medium` (not `font-bold` at large scale)
- [ ] Section container uses `max-w-6xl mx-auto px-4 sm:px-6`
- [ ] Section vertical padding is `py-24 sm:py-32`
- [ ] Section heading block is max `max-w-2xl mx-auto text-center mb-14`
- [ ] Cards use `rounded-2xl border border-neutral-200/80 bg-white`
- [ ] Primary CTA is `bg-black text-white rounded-lg` with `hover:ring-4 hover:ring-neutral-200`
- [ ] Accent colors are semantic only (emerald=live, purple=AI, amber=sales)
- [ ] Background alternates between `bg-white` and `bg-neutral-50/50` between sections
- [ ] Icons are from `lucide-react` only
- [ ] Micro-interactions are present on all interactive elements (`transition-colors`, `hover:scale-105`)
- [ ] All data/status labels use `font-mono` in uppercase
- [ ] No bare system colors — always use the Tailwind neutral scale
