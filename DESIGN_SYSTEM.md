# Shoebox Design System — Winter Keepsake Editorial + Framed Paper Diorama

## 1. Visual Identity
- **Foundation:** Direction 1 (*Winter Keepsake Editorial*) — warm ivory paper canvas, centered editorial typography, handcrafted 2D pixel-art winter panorama, burgundy & terracotta accents.
- **Borrowed from Direction 2:** Framed paper-diorama mat (`--bg-diorama-mat`, dashed inner stitch, draped warm lights) cradling the live Shoebox engine canvas, plus unified controls container for Drop Zone, Creation Paths, and collapsible Effects.

## 2. Color Tokens (`src/styles/tokens.css`)
| Token | Value | Role |
| --- | --- | --- |
| `--bg-ivory` | `#FFF8EE` | Primary warm paper background |
| `--bg-parchment` | `#F5E9D8` | Secondary warm parchment surface |
| `--bg-card` | `#FFFBF4` | Elevated paper cards & drop zone |
| `--bg-diorama-mat` | `#EFE3D2` | Framed paper-diorama stage mat |
| `--ink-brown` | `#42251D` | Primary ink & crisp pixel outlines |
| `--ink-muted` | `#76584D` | Supporting copy & captions |
| `--terracotta` | `#B94735` | Italic editorial accent & active borders |
| `--burgundy` | `#87372F` | Primary CTA buttons |
| `--forest` | `#496A54` | Pine trees & step tags |
| `--lavender` | `#DDD0E5` | Layered snowy mountain silhouettes |
| `--amber` | `#E7AD62` | Warm glowing windows, string lights & stars |

## 3. Typography (Self-Hosted OFL `.woff2` in `public/fonts/`)
- **Display Serif:** `Fraunces` (700 normal + 700 italic) — hero `h1`, section `h2`, wordmark.
- **Body / UI Sans:** `DM Sans` (400, 500, 700) — controls, navigation, body copy.
- **Canvas Lettering:** `Lilita One` (kept exclusively for `engine.fonts()` ribbon rendering).
- **Zero external font requests** (100% CSP compliant).

## 4. Pixel-Art & Motion Rules
- All sprites use `shape-rendering="crispEdges"` on a unified pixel grid with `#42251D` espresso outlines.
- **Every decorative looping animation is strictly `8s`** (`--loop: 8s`) with staggered negative delays, matching `LOOP = 8` for seamless shared clips.
- Decorative loops automatically pause when scrolled off-screen (`IntersectionObserver`) or when `document.visibilityState === 'hidden'`.
- `prefers-reduced-motion: reduce` disables snowfall, Santa sleigh flyby, confetti, smoke, twinkle, and character idle loops while keeping all interactions usable.

## 5. On-Device Pixel-Art Photo Conversion (`src/engine/pixelize.ts`)
- Custom zero-dependency perceptual **Oklab** pipeline: subtle 3×3 unsharp mask (preserves eyes, smiles & edges) → color grade → Oklab k-means++ (or curated palette) → ordered Bayer 4×4 dithering → optional Sobel edge accent.
- Immediate **Original / Pixel Art** toggle + 5 presets (`Storybook Pixels` default, `Winter Postcard`, `Retro Christmas`, `Cozy Lights`, `Classic 16-bit`), non-destructively reading from the untouched in-memory `Source.photo`.
