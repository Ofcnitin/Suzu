# design.md: Soft Canopy UI

A mobile design system for any app: commerce, health, learning, finance, travel, booking, tools.
Derived from the visual style of a bakery app concept (credited in the image to @sitikomala076). Reuse the system, not the reference's name, photos or artwork. Sizes and colors are estimates from a small image.

## 1. Core idea
A friendly, one-hand app where a soft color "canopy" introduces the product, round shortcuts sit across its edge, and content floats on plain white.

### What makes it distinctive (keep all five)
1. **Canopy:** a solid pastel block from the top edge, with large rounded bottom corners.
2. **Seam shortcuts:** 4 circular category buttons that overlap the canopy edge, joining header and content.
3. **Proof graphic:** one flat white illustration in the canopy that *shows* the headline promise (e.g. a delivery map for "we ship everywhere").
4. **Circle language:** categories, quick actions and nav icons all live in filled circles.
5. **Quiet content:** borderless image tiles on white, so photos supply the variety.

### Principles
- One hue, three strengths. No second accent.
- Flat fills. No gradients; shadows almost never.
- Personality lives in the header; the rest is calm and predictable.
- Every list item has its action right on it.

## 2. Color tokens

| Token | Value | Use |
|---|---|---|
| `--canopy` | #FFC1CC | Header block |
| `--accent` | #FF8FAB | Icon circles, badges, decoration |
| `--accent-strong` | #C2355F | Text buttons, links, small meaningful icons |
| `--bg` | #FFFFFF | Page, cards, inputs on canopy |
| `--ink` | #2B2024 | Titles, prices, labels |
| `--muted` | #6E6468 | Secondary text **on white only** |
| `--line` | #EFE7E9 | Dividers, input borders on white |

**Contrast rule (added, not in the reference):** white on `--accent` is only about 2:1. Use `--ink` for icons on `--accent`, or `--accent-strong` with white icons. Never put white text on `--accent`.

### Retheming: swap three values

| Purpose | canopy | accent | strong |
|---|---|---|---|
| Food, beauty, gifting | #FFC1CC | #FF8FAB | #C2355F |
| Finance, productivity | #CFE2FF | #6FA3F7 | #2459B8 |
| Health, eco, grocery | #CDEFD9 | #5CC489 | #1C7A4A |
| Learning, creative | #E2D6FF | #A58BF5 | #5B3FBF |
| Travel, delivery | #FFE3B3 | #F5A83C | #945700 |

Status colors stay separate from the theme: success #1C7A4A, warning #945700, error #B3261E, always with an icon or words.

## 3. Typography
- **Wordmark / hero only:** an expressive face matched to the app's voice. Friendly: Lobster Two or Pacifico. Serious: Fraunces. Technical: Space Grotesk.
- **Everything else:** Inter (fallback: system sans).

| Style | Size / line | Weight |
|---|---|---|
| Hero wordmark | 24 / 30 | display face |
| Screen title | 20 / 26 | 700 |
| Section title | 16 / 22 | 600 |
| Key value (price, balance, time) | 14 / 20 | 700 |
| Item name | 13 / 18 | 400 |
| Chip and nav label | 12 / 16 | 600 |

Sentence case. Never use the display face for buttons, data or body text.

## 4. Space and shape
- Base unit 4. Scale: 4, 8, 12, 16, 24, 32.
- Screen side padding 20. Grid gap 24 horizontal, 28 vertical.
- Radius: canopy bottom 32, image 14, search pill 999, circles 50%.
- Sizes: search height 40, category circle 48, nav circle 36, item action 28. Every touch target is at least 44, even when the circle looks smaller.

## 5. Layout anatomy
```
┌──────────────────────────┐
│ [ Search........ ]  (🛒)²│ canopy
│        App Name          │
│     one-line promise     │
│    ~ proof graphic ~     │
│╲_( )___( )___( )___( )__╱│ circles on the seam
│    A     B     C     D   │
│  [image]       [image]   │ 2-column grid
│  Name          Name      │
│  Value    (+)  Value  (+)│
│ ( )    ( )    ( )    ( ) │ bottom nav
└──────────────────────────┘
```
**On scroll:** hero and search slide away, leaving a short canopy strip with the shortcuts pinned over it. Nav stays fixed. If search matters often, keep a search button in the strip.

## 6. Components
- **Search pill:** white on canopy, leading icon, muted placeholder naming what can be searched.
- **Utility button:** white circle beside search (cart, alerts, inbox) with an accent badge. Badge text in `--ink`; show 9+ above nine.
- **Category circle:** filled circle, simple solid icon, label below. Exactly 4; the fourth may be "More" or "For you".
- **Item tile:** 4:3 image, name, key value, round action at bottom right. No border or card background. Tap tile = details; tap circle = quick action.
- **Bottom nav:** 4 items, icon circle plus label. The reference shows no active state, so add one: active = `--accent-strong` circle, white icon, bold label; inactive = plain `--muted` icon, no fill.
- **Primary button:** full width, 48 high, pill, `--accent-strong`, white 600 text.
- **Input:** 48 high, radius 14, `--line` border, visible label above.
- **List row:** 56 image or icon circle, two text lines, trailing value or action.
- **Bottom sheet:** top radius 32, echoing the canopy upside down.

## 7. Icons and imagery
- Solid, rounded, simple icons from one set (Phosphor Fill or Material Symbols Rounded).
- Real photos with a clear single subject and consistent warm light and crop.
- No photos in your domain? Use flat illustrations or large icons on a canopy-tinted rectangle.
- Proof graphic: white, one color, decorative detail in accent. It must support the promise, or leave it out.

## 8. Adapting to any app
Fill these six slots before designing:

| Slot | Finance | Fitness | Learning | Clinic booking |
|---|---|---|---|---|
| Search | Transactions | Workouts | Courses | Doctors |
| Promise | Know where it goes | Train anywhere | Learn 10 min a day | Book in minutes |
| Proof graphic | Spending ring | Weekly streak | Course path | Nearby map |
| 4 circles | Send, Pay, Save, More | Run, Lift, Yoga, For you | Math, Code, Language, More | General, Dental, Skin, More |
| Tile / row | Account row | Workout tile | Course tile | Doctor row |
| Quick action | Repeat | Start | Resume | Book |

Use **tiles** when people choose by looking, **rows** when they compare numbers or text. Data-heavy apps keep the canopy for one headline figure and switch to rows below.

## 9. Screen recipes
- **Home:** canopy, shortcuts, grid or rows, nav.
- **Detail:** large image or figure, rounded white sheet over it, facts, sticky primary button.
- **Cart / review:** rows, total, one primary button.
- **Profile / settings:** short canopy with avatar, then grouped rows.
- **Onboarding:** tall canopy with proof graphic, one sentence, one button.

## 10. States and accessibility
- Loading: canopy renders at once; tiles show tinted placeholders.
- Empty: a large icon circle, what's missing, and a button to fix it.
- Error: say what failed and offer "Try again".
- Success: the circle icon turns into a check and a short toast names the action.
- Motion: canopy collapse and press scale (0.96) only; respect reduced motion.
- Text scales to 200%; grid drops to one column when needed. Label every icon button.

## 11. Do not
- Add a second accent, gradients or heavy card shadows.
- Use more than 4 circles or nav items.
- Shrink the canopy into an ordinary flat app bar on Home.
- Crowd the canopy with banners.

## 12. Prompt for an AI design or coding tool
> Build a mobile app for **[app, audience, main task]** following design.md. Use the **[theme]** colors. Fill the six slots in section 8 first and show them to me. Then design Home, Detail and one empty state at 390 px wide, keeping all five distinctive elements and passing the contrast rule.
