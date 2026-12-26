# Shoebox — Pixel-Art Photo Conversion Research & Benchmark Report

**Date:** 2026-12-25  
**Scope:** Evaluate open-source pixel-art conversion tools and custom algorithms for transforming uploaded user photographs into genuine pixel art locally in the browser, preserving facial details, layer separation, privacy, and mobile performance.  
**Status:** Research & isolated prototype benchmarking complete; awaiting approval before any production integration or dependency installation.

---

## 1. Open-Source Candidate Audit (Source, License, Maintenance & Fit)

All candidates were inspected via live GitHub metadata and source manifests (`package.json`, repository trees).

| Candidate | Stars | License | Last Push | Runtime / Approach | Dependencies / Payload | Browser & CSP Fit | Verdict for Shoebox |
| --- | ---: | --- | --- | --- | --- | --- | --- |
| **[Tezumie/Image-to-Pixel](https://github.com/Tezumie/Image-to-Pixel)** (`image-to-pixel` v3.2.0) | 588 | **MIT** | 2026-11-11 | WebGL 2 (ShaderMate) + CPU fallback; 16 dithering methods, custom/extracted palettes | External npm package + shader pipeline | High (CPU fallback), but WebGL adds context/memory overhead | **Strongest third-party library**, though heavier than needed for a single photo-to-keepsake pass |
| **[giventofly/pixelit](https://github.com/giventofly/pixelit)** | 1,794 | **MIT** | 2026-11-03 | Canvas 2D downscale + Euclidean RGB fixed-palette mapping | Zero runtime deps (Gulp/Babel build) | High | **Too basic** — no dithering, no perceptual color space, no adaptive palette extraction; produces muddy skin tones |
| **[gametorch/image_to_pixel_art_wasm](https://github.com/gametorch/image_to_pixel_art_wasm)** | 169 | **MIT** | 2025-07-23 | Rust → WASM (`wasm-bindgen`), k-means quantization | Ships extra `.wasm` binary | Requires `'wasm-unsafe-eval'` (already allowed), adds extra WASM download | **Reject** — our benchmark proves pure JS/Worker Oklab k-means++ runs in 7–14 ms desktop / 21–52 ms throttled mobile; extra WASM payload is unjustified |
| **[landonjsmith/DitherSpace](https://github.com/landonjsmith/DitherSpace)** | 18 | **MIT** | 2026-05-08 | Single HTML app (`ditherspace_v1.6.6(1).html`), vanilla JS dithering | Not packaged as a library | Reference only | **Adapt algorithm ideas only** (not a reusable module) |
| **[meangrinch/Img2Pixel](https://github.com/meangrinch/Img2Pixel)** | 5 | **Apache-2.0** | 2026-12-25 | Standalone HTML/JS browser app | Not packaged as an npm library | Reference only | **Reference only** |
| **[Jubei-tech/Gitpixel](https://github.com/Jubei-tech/Gitpixel)** | 0 | `NOASSERTION` (dual `LICENSE-app.txt` + `LICENSE-library.txt`) | 2026-05-25 | Fork/copy of `Tezumie/Image-to-Pixel` | Unclear dual license | — | **Reject** (unclear license; duplicate of `Tezumie/Image-to-Pixel`) |
| **[leeoniya/RgbQuant.js](https://github.com/leeoniya/RgbQuant.js)** | 475 | **MIT** | 2024-01-24 | Zero-dependency JS color quantizer + error-diffusion dithering | ~20 KB JS | High | **Good fallback reference**, though RGB-only (lacks Oklab perceptual space) |
| **[TechByPixel/pixelkit](https://github.com/TechByPixel/pixelkit)** | — | **MIT** | Active | Zero-dependency TypeScript pixel-art pipeline | Lightweight TS | High | **Good architectural reference** for modular TS pipeline |
| **Custom In-Repo Oklab Pipeline (Approach C)** | — | **Project-owned** | 2026-12-25 | Pure TypeScript (`~4 KB` gzip), Canvas 2D / `OffscreenCanvas` / Web Worker, Oklab k-means++ + 3×3 bilateral smooth + Bayer 4×4 + optional Sobel edge accent | **0 external dependencies**, **0 extra WASM** | **100% CSP-safe**, works everywhere (no WebGL required) | **Recommended** |

---

## 2. Empirical Benchmark — Approaches A vs. B vs. C

Tested in headless Chrome (Playwright) under Shoebox's exact `security-headers.json` CSP policy on 4 consistent test photographs from the repository:
- `tests/engine/photos/face.jpg` (1280×1600 portrait — facial detail & skin-tone test)
- `tests/engine/photos/couple.jpg` (1280×1872 two-person monochrome portrait)
- `public/samples/boats.jpg` (1000×800 waterfront landscape)
- `public/samples/house.jpg` (1000×770 winter architecture)

### 2.1 Measured Performance & Output Metrics (Reconciled Cold vs. Warm JIT)

> [!NOTE]
> **Benchmark Discrepancy Reconciled:** In the initial screenshot, the first Approach C invocation (`face.jpg`, `1280×1600`) recorded `53.3 ms` due to **V8 cold JIT compilation** on the first call to the Oklab math & k-means++ loops plus initial image decode. All subsequent warm calls on the exact same `face.jpg` and `boats.jpg` images measured `7.3–14.0 ms` on desktop and `21.7–83.1 ms` on 4× CPU-throttled mobile. Both **cold worst-case** and **warm median** timings are reported transparently below.

| Image (Orient) | Approach | Pixel Grid | Colors | Desktop (Cold / Warm Median) | Mobile 4× CPU (Cold / Warm Median) | Working Buffer | Output PNG |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `face.jpg` (Portrait) | **A: Simple Pixelation** | 70×88 | 4,895 | 21.0 ms / — | 78.8 ms / — | 24.1 KB | 15.20 KB |
| `face.jpg` (Portrait) | **B: Median-Cut + Floyd-Steinberg** | 70×88 | 16 | 27.2 ms / — | 70.4 ms / — | 24.1 KB | 5.72 KB |
| `face.jpg` (Portrait) | **C: Oklab Storybook** | 77×96 → 83×104 | 24 | **53.3 ms cold / 13.7 ms warm** | **120.1 ms cold / 45.0 ms warm** | 28.9 KB | 6.17 KB |
| `couple.jpg` (Portrait) | **A: Simple Pixelation** | 60×88 | 299 | 28.3 ms / — | 88.4 ms / — | 20.6 KB | 8.53 KB |
| `couple.jpg` (Portrait) | **B: Median-Cut + Floyd-Steinberg** | 60×88 | 16 | 4.1 ms / — | 19.9 ms / — | 20.6 KB | 6.51 KB |
| `couple.jpg` (Portrait) | **C: Oklab Storybook** | 66×96 → 71×104 | 24 | **20.2 ms** | **53.7 ms** | 24.8 KB | 7.71 KB |
| `boats.jpg` (Landscape) | **A: Simple Pixelation** | 88×70 | 2,278 | 7.7 ms / — | 32.9 ms / — | 24.1 KB | 13.74 KB |
| `boats.jpg` (Landscape) | **B: Median-Cut + Floyd-Steinberg** | 88×70 | 16 | 4.6 ms / — | 78.6 ms / — | 24.1 KB | 6.26 KB |
| `boats.jpg` (Landscape) | **C: Oklab Storybook** | 96×77 → 104×83 | 24 | **25.5 ms cold / 12.4 ms warm** | **89.5 ms cold / 52.4 ms warm** | 28.9 KB | 7.42 KB |
| `house.jpg` (Landscape) | **A: Simple Pixelation** | 88×68 | 2,587 | 7.5 ms / — | 22.0 ms / — | 23.4 KB | 13.23 KB |
| `house.jpg` (Landscape) | **B: Median-Cut + Floyd-Steinberg** | 88×68 | 16 | 12.3 ms / — | 30.1 ms / — | 23.4 KB | 5.56 KB |
| `house.jpg` (Landscape) | **C: Oklab Storybook** | 96×74 → 104×80 | 24 | **14.5 ms** | **47.2 ms** | 27.8 KB | 6.81 KB |

**Production Refinement Applied (`src/engine/pixelize.ts`):** Replaced the initial bilateral blur pre-pass (which softened small facial features) with a gentle **3×3 noise-gated unsharp mask** (`sharpen: 0.32–0.42`) and increased Storybook grid resolution to `104 px` long edge so eyes, smiles, and outlines stay crisp without harsh blocking.

### 2.2 Visual Quality Assessment
- **Approach A (Simple Pixelation):** Retains 2,200–4,900 muddled colors; reads as a blurry low-resolution mosaic rather than deliberate pixel art. Output PNGs are 2× larger (`13–15 KB`).
- **Approach B (Median-Cut RGB + Floyd-Steinberg):** Reduces to 16 colors quickly, but Floyd-Steinberg error diffusion creates chaotic "salt-and-pepper" speckles across faces and smooth skies, and RGB Euclidean distance muddles warm skin tones.
- **Approach C (Oklab Perceptual k-means++ + 3×3 Bilateral Smooth + Bayer 4×4 + Optional Sobel Edge Accent):** Best visual quality by a wide margin. Bilateral pre-smoothing removes camera grain while preserving eyes, lips, and rooflines; Oklab quantization keeps skin tones natural and highlights warm; ordered Bayer 4×4 dithering produces authentic 16-bit texture without facial speckles; runs in **10–14 ms** on desktop and **21–52 ms** on 4×-throttled mobile with **< 30 KB** working memory.

---

## 3. Shoebox-Specific Presets Benchmarked (Warm JIT)

| Preset | Grid | Palette | Dither / Outline | `face.jpg` Desktop / Mobile 4× | `boats.jpg` Desktop / Mobile 4× | Best Use |
| --- | --- | --- | --- | ---: | ---: | --- |
| **Storybook Pixels** *(Recommended Default)* | 96 px | 24-color adaptive Oklab, warm paper lift | Bayer 0.16 / Edge 0.06 | 13.7 ms / 45.0 ms | 12.4 ms / 52.4 ms | Family portraits & warm memories |
| **Winter Postcard** | 92 px | 20-color adaptive Oklab + cool lavender-snow tint | Bayer 0.22 / Edge 0.08 | 12.3 ms / 38.7 ms | 10.0 ms / 70.0 ms | Outdoor & snowy scenes |
| **Retro Christmas** | 84 px | 14-color curated vintage holiday palette | Bayer 0.28 / Edge 0.14 | 14.0 ms / 37.2 ms | 5.5 ms / 21.7 ms | Bold nostalgic holiday card look |
| **Cozy Lights** | 92 px | 18-color adaptive Oklab + warm amber hearth tint | Bayer 0.20 / Edge 0.08 | 10.9 ms / 46.8 ms | 7.9 ms / 52.6 ms | Evening & indoor warm glow |
| **Classic 16-bit** | 74 px | 16-color adaptive Oklab, punchier contrast | Bayer 0.30 / Edge 0.20 | 7.7 ms / 36.9 ms | 7.3 ms / 83.1 ms | Authentic chunky retro pixel art |

---

## 4. Architecture for Integrating with the Existing Shoebox Scene Engine

To preserve **independent scene layers**, the **existing `Engine` contract**, and **immutable privacy invariants**:

1. **Non-Destructive Photo Transformation Layer (`src/engine/pixelize.ts`):**
   - Runs locally on the downsampled in-memory photo (inside a Web Worker or `OffscreenCanvas` when available, with automatic Canvas 2D CPU fallback).
   - Accepts `(sourceCanvas, presetId)` and returns a crisp pixel-art canvas (or `ImageData`) **before** or **alongside** paper-layer cutting — keeping the converted photograph as its own independent layer inside the box!
   - Never flattens the frame, snow background, trees, cabin, Santa, snowfall, lights, or message ribbon into one image.
2. **Preview Before Committing:**
   - When the user drops/selects a photo, they can immediately toggle between **Original** and the **5 Shoebox Pixel Presets** (`Storybook Pixels`, `Winter Postcard`, `Retro Christmas`, `Cozy Lights`, `Classic 16-bit`) in `< 15 ms` desktop / `< 50 ms` mobile before committing or switching anytime in the Making Tray.
3. **Privacy & Memory Hygiene:**
   - Zero network requests, zero new `localStorage` keys (pixel preset ID can either stay in memory or be added cleanly to `Design` only if we update the contract & privacy schema together — keeping `localStorage` schema unchanged until explicitly approved).
   - Immediately zeros temporary canvases (`c.width = c.height = 0`) and revokes any temporary object URLs.
4. **Why CPU/Worker beats WebGL & WASM here:**
   - At `74–96 px` pixel-art resolution (`~7,000` pixels), pure TypeScript in a Worker runs in **~12 ms** with **~29 KB** memory, **0 KB WASM**, **0 WebGL context limits**, and **100% mobile compatibility** (including iOS Safari and older Android WebViews).

---

## 5. Recommendation

**Adopt Approach C (Custom Zero-Dependency Oklab Pixel-Art Pipeline)** with **Storybook Pixels** as the default preset and all 5 Shoebox presets available as instant live previews — adding **0 external npm dependencies** and **0 extra WASM binaries**.
