# Pocko Implementation Plan & Checklist

## Phase 1: Setup & Documentation
- [x] Inspect workspace template and dependencies
- [x] Create `README.md` with product overview, architecture, and setup guide
- [x] Create `RULES.md` with color tokens, typography, responsive rules, and coding standards
- [x] Create `PLAN.md` with phased delivery roadmap
- [x] Install required packages (`tailwindcss`, `@tailwindcss/vite`, `framer-motion`, `lucide-react`, `recharts`, `zustand`)
- [x] Configure Google Fonts (`Plus Jakarta Sans` & `DM Sans`) and CSS theme variables in `index.html` and `src/index.css`

## Phase 2: State Management & Mock Data Engine
- [x] Define TypeScript domain models in `src/types/pocko.ts` (Transactions, Accounts, UpcomingBills, Subscriptions, HabitChallenges, GoalBuckets, ChatMessages, SoftLimits)
- [x] Create realistic initial mock dataset in `src/data/mockData.ts` matching all reference screens (`$12` / `$31` daily modes, `Noodle Bar Kō $18.50`, `Everyday $2,140.32`, `Savings $8,400.00`, `Rent • Maple Court -$890.00`, `April $1,284`, `Coffee at home Day 4/7`, `Lisbon in July $460/$1,000`)
- [x] Implement centralized Zustand store `src/store/usePockoStore.ts` with reactive actions:
  - [x] Onboarding dismissal & returning user mode
  - [x] Day switcher (`Today`, `Today · Evening`, `Yesterday`) & Dark/Light theme toggle
  - [x] Mindful spend review (`Regret`, `Okay`, `Worth it`) updating `To review` count live
  - [x] Habit challenge actions (`I made it at home today` + `$3.10` auto-contribution to Lisbon goal, `Skip today`)
  - [x] Goal bucket `+ Add money` action updating goal progress and contribution history
  - [x] Interactive Soft Limit editor & Subscriptions / March recap drawers
  - [x] Dynamic AI Financial Simulator message generator grounded in live store numbers

## Phase 3: Core Mobile-First UI Components (`< 768px`)
- [x] `ScenicBackdrop` — Organic sage meadow (Light) and midnight forest (Dark) SVG backdrop + peach Money backdrop
- [x] `OnboardingScreen` — Laurel badges (`4.9 ★`, `$180`), quote, tilted `Before` vs `Now` cards, CTAs
- [x] `HomeView` — `pocko` header, `Today` selector, AI & Theme toggles, `$12` hero, green soft-limit pill, 3-col metrics, `HourlySpendChart`, contextual micro-copy card, blue `Review X spends` CTA
- [x] `MoneyView` — `$10,540` across 2 accounts, `Payday in 8 days`, account rows, green `Safe to spend until payday ($612)`, 3 shortcut cards (`Subscriptions`, `March recap`, `Soft limits`), `Coming up` bills
- [x] `SpendingBreakdown` — `April` header, `Week | Month` toggle, interactive Donut Chart (`$1,284`, `-$180 vs March`), category breakdown list
- [x] `ReviewDeckView` — Stacked swipeable transaction cards (`Noodle Bar Kō $18.50`), contextual note, `Regret` / `Okay` / `Worth it` reactions, completion state
- [x] `ChallengesView` — `Coffee at home` circular 4/7 progress ring, `$9.20 kept so far`, 7-day dots, motivational insight, action buttons + `Lisbon in July` goal bucket detail & `+ Add money` modal
- [x] `AiAssistantPanel` — Chat interface with `"Can I afford Lisbon in July?"`, dynamic `Lisbon Fund` bar projection, quick prompts, live input
- [x] `BottomNav` — Floating 4-tab pill (`Home`, `Money`, `Review`, `Challenges`)

## Phase 4: Desktop Bento Dashboard Adaptation (`>= 1024px`)
- [x] `DesktopSidebar` — Persistent left navigation rail, quick day/theme controls, goal summary pill, AI simulator trigger
- [x] `DesktopBentoDashboard` — Multi-column adaptive Bento Grid displaying Overview (Spend + Safe-to-Spend + Quick Review + Challenge/Goal) plus dedicated Money/Analytics, Review Studio, and Challenges views
- [x] Right Slide-over Drawer for `AiAssistantPanel` on desktop

## Phase 5: Animations, Verification & Polish
- [x] Smooth Framer Motion swipe physics (`useMotionValue`, `useTransform`, drag threshold & velocity exit)
- [x] Tab & view transition polish + Dark Mode visual audit across every component
- [x] Run `npm run build` (`tsc -b && vite build`) and `npm run lint` to confirm zero errors
- [ ] Visual & interactive verification in browser at both Mobile (`390x844`) and Desktop (`1440x900`) viewports (blocked: Chrome remote debugging `DevToolsActivePort` not active)
