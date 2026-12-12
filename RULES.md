# Pocko Engineering & Design Rules

This document defines the strict visual, responsive, architectural, and TypeScript standards governing the Pocko codebase.

---

## 1. Design System & Visual Rules

### Color Palette (Light & Dark Modes)
Pocko uses soft organic surfaces paired with high-contrast charcoal typography and calm semantic accents:

| Token | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F7F6F2` | `#0B151D` | Primary warm cream / midnight canvas |
| `--bg-surface` | `#FFFFFF` | `#15222C` | Elevated cards, account rows, modals |
| `--bg-surface-muted` | `#F3F1EB` | `#1C2C38` | Segmented controls, secondary pills |
| `--bg-insight` | `#FDF6E7` | `#242A24` | Contextual micro-copy & coaching boxes |
| `--text-primary` | `#18181B` | `#F4F4F5` | Headlines, currency figures, primary labels |
| `--text-secondary` | `#71717A` | `#9CA3AF` | Metadata, captions, timestamps |
| `--accent-mint-bg` | `#E3F5EB` | `rgba(16, 185, 129, 0.16)` | Soft limit pills, Safe-to-spend card, Worth it |
| `--accent-mint-text` | `#15803D` | `#34D399` | Positive savings, On track badge, kept amounts |
| `--accent-blue` | `#2563EB` | `#3B82F6` | Primary action CTAs, AI user bubble, progress bars |
| `--accent-amber` | `#F59E0B` | `#FBBF24` | Habit ring arc, Coffee category, highlight badges |
| `--accent-rose-bg` | `#FEF2F2` | `rgba(244, 63, 94, 0.16)` | Regret button surface & missed streak markers |
| `--accent-rose-text` | `#E11D48` | `#FB7185` | Regret label & icon |

### Typography & Numeric Discipline
- **Font Family:** `'Plus Jakarta Sans'`, `'DM Sans'`, system-ui sans-serif — geometric yet warm and rounded.
- **Tabular Numerals:** Every currency amount, percentage, counter, and chart axis value **MUST** apply `font-variant-numeric: tabular-nums` (`tabular-nums` utility) so live updates never cause layout jitter.
- **Card Geometry:** Main cards use generous rounded corners (`rounded-3xl` / `24px`), inner rows use `rounded-2xl` (`16px`), and action pills use `rounded-full`.
- **Elevation:** Light mode relies on hairline borders (`rgba(24, 24, 27, 0.06)`) and soft ambient shadows (`0 10px 30px -10px rgba(24, 24, 27, 0.08)`); Dark mode relies on subtle luminous borders (`rgba(255, 255, 255, 0.08)`).

---

## 2. Dual-View Adaptive Responsive Rules

Pocko is a **single-codebase adaptive application**:

1. **Mobile View (`< 768px` / `md:hidden` shell):**
   - Renders the exact 4-tab vertical mobile layout (**Home, Money, Review, Challenges**) matching the reference mockups.
   - **Zero horizontal overflow:** `overflow-x-hidden` on the root container; no squeezed multi-column data tables on narrow screens.
   - Bottom navigation is a floating frosted pill (`Home`, `Money`, `Review`, `Challenges`) anchored cleanly above the viewport bottom with safe bottom padding on scrollable views.
   - AI Financial Assistant opens as a full-height sheet/modal.
   - Sub-views (`Spending Breakdown`, `Goal Bucket Detail`, `Shortcut Modals`) navigate cleanly with `< Back` headers.

2. **Tablet & Desktop View (`>= 1024px` / `lg:` Bento Dashboard):**
   - Switches automatically to a multi-column **Bento Dashboard** layout:
     - **Left Sidebar Navigation** (`240px`): Brand mark (`pocko`), primary nav (`Overview`, `Money & Breakdown`, `Mindful Review`, `Challenges & Goals`), active Day selector, Dark Mode toggle, and quick AI toggle.
     - **Main Bento Grid** (`2–3 columns`): Surfaces Daily Soft Limit + Hourly Spend Chart, Safe-to-Spend & Accounts, Quick Review Deck / Breakdown preview, and Habit Challenge + Lisbon Goal progress simultaneously without hiding data behind tiny mobile screens, while allowing focused deep-dive views per nav item.
     - **Right Slide-over Drawer** (`380px–420px`): Dedicated AI Financial Simulator drawer that slides smoothly over or docks alongside the Bento canvas.

3. **Tablet Transition (`768px – 1023px`):**
   - Clean centered responsive container (`max-w-2xl`) or 2-column grid with accessible navigation so no awkward half-broken breakpoint exists.

---

## 3. Code & State Architecture Rules

1. **TypeScript Strictness:**
   - Zero `any` types; all domain models live in `src/types/pocko.ts`.
   - Satisfy `noUnusedLocals`, `noUnusedParameters`, and `verbatimModuleSyntax` (`import type` for type-only imports).
2. **Separation of Concerns (UI Shell vs. Business Logic):**
   - UI components remain pure presentation + user event dispatchers.
   - All financial calculations (`spentToday`, `leftToday`, `safeToSpend`, `toReviewCount`, `lisbonProjection`, `logHomeCoffee`, `reviewTransaction`, `addGoalContribution`) live inside `src/store/usePockoStore.ts` (Zustand).
3. **Component Modularity & Reuse:**
   - Core feature widgets (e.g., `HourlySpendChart`, `ReviewDeckView`, `SpendingBreakdown`, `ChallengesView`, `AiAssistantPanel`) are designed to adapt cleanly inside both Mobile full-screen views and Desktop Bento cards without duplicating business logic.
4. **Accessible Motion & Gestures:**
   - Use Framer Motion `drag="x"` with clear visual directional feedback (*Regret* vs. *Worth it*) on the Review card stack, paired with explicit button clicks and keyboard support (`ArrowLeft`, `ArrowDown`, `ArrowRight`).
