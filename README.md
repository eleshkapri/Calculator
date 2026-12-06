<div align="center">

<a href="https://calverse-esk.vercel.app/">
  <img src="assets/icons/icon-512.png" alt="CalVerse Pro Logo" width="88" height="88" />
</a>

<h1>CalVerse Pro</h1>

<p>
  <strong>Offline-first, zero-dependency computational suite featuring 13 modular calculators — built with pure HTML5, CSS3, and ES6+ OOP JavaScript.</strong>
</p>

<p>
  <a href="https://calverse-esk.vercel.app/"><img src="https://img.shields.io/badge/Live%20App-calverse--esk.vercel.app-2563eb?style=for-the-badge&logo=vercel&logoColor=white" alt="Live App" /></a>
  <a href="https://calverse-esk.vercel.app/"><img src="https://img.shields.io/badge/Release-v7.0%20(SW%20v7.0.6)-7c3aed?style=for-the-badge" alt="Release v7.0" /></a>
  <a href="https://calverse-esk.vercel.app/"><img src="https://img.shields.io/badge/PWA-Offline%20Ready-10b981?style=for-the-badge&logo=pwa&logoColor=white" alt="Offline PWA" /></a>
  <img src="https://img.shields.io/badge/Architecture-ES6%20OOP%20%2B%20Facade-f59e0b?style=for-the-badge&logo=javascript&logoColor=white" alt="ES6 OOP Architecture" />
  <img src="https://img.shields.io/badge/Dependencies-0%20Runtime-0f172a?style=for-the-badge" alt="Zero Dependencies" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3b82f6?style=for-the-badge" alt="MIT License" /></a>
</p>

<p>
  <a href="https://calverse-esk.vercel.app/"><strong>Launch Web App</strong></a>
  &nbsp;•&nbsp;
  <a href="#all-13-calculators"><strong>13 Calculators</strong></a>
  &nbsp;•&nbsp;
  <a href="#official-gate-virtual-calculator"><strong>GATE Simulator</strong></a>
  &nbsp;•&nbsp;
  <a href="#offline-pwa--installation"><strong>Install & Offline</strong></a>
  &nbsp;•&nbsp;
  <a href="#architecture--security"><strong>Architecture</strong></a>
  &nbsp;•&nbsp;
  <a href="#local-development"><strong>Quick Start</strong></a>
</p>

</div>

---

## Suite Overview

**CalVerse Pro** brings everyday arithmetic, engineering math, TCS iON exam simulation, graphing, unit conversion, programmer bit math, financial planning, and statistical visualization into a single installable web application with **zero npm dependencies** and **zero build tooling**.

| Pillar | What CalVerse Delivers |
| :--- | :--- |
| **13 Specialized Engines** | Standard, Scientific, Official GATE Simulator, 2D Graphing, Financial & FX, Unit Converter, Programmer, BMI/Health, Date/Age, Time/Stopwatch, Discount/Tip, Equation Solver, and Statistics Analyzer. |
| **Offline-First PWA (`sw.js`)** | Precaches all **62** core asset entries (`calverse-v7.0.6`, including dedicated `any`, Android `maskable`, and iOS `apple-touch-icon` icons), serves offline cache fallbacks safely across reloads, and shows real-time status (`Offline Ready` vs `Offline Mode • Cached`) in the app footer. |
| **Responsive Desktop & Phone UI** | Unified flat `+ − × =` brand emblem across site, sidebar, and PWA; adaptive sidebar drawer; full-screen rounded-rectangle keypads across mobile and desktop; instant `pointerdown` tap ripple (`src/ui/touchFeedback.js`) with fast GPU-composited transitions; wrapped sub-tabs without overlap; accessible modals/toasts; and dark/light theme persistence. |
| **Synthesized Tactile Audio** | Zero-asset key feedback synthesized in real time via the browser's Web Audio API (`src/core/sound.js`), toggleable on demand. |
| **Hardened Execution & State** | Central frozen `window.CalVerse` facade (`CalVerseFacade`), strict expression validation (`MathEvaluator`), XSS-escaped dynamic history/steps (`escapeHtml()`), and `localStorage` persistence. |

---

## All 13 Calculators

| # | Calculator | Module | Highlights |
| :---: | :--- | :--- | :--- |
| **1** | **Standard** | [`standard.js`](src/features/standard.js) | Chained operations, context-aware `%`, parenthesis grouping `( )`, `MC`/`MR`/`MS`/`M+`/`M-`, history recall & copy |
| **2** | **Scientific** | [`scientific.js`](src/features/scientific.js) | Trig + hyperbolic (`DEG`/`RAD`), `2nd` key layer, `ceil`, `floor`, `frac`/`dec`, `round`, `trunc`, `mod`, `log₂`/`log₁₀`/`ln`, `n!` |
| **3** | **GATE Virtual** | [`gate.js`](src/features/gate.js) | Authentic TCS iON exam logic & dual display, postfix unary ops, `logᵧx`, `ʸ√x` (odd negative roots), `Exp`, exam `%`, guidelines modal |
| **4** | **Graphing** | [`graphing.js`](src/features/graphing.js) | Hardware-accelerated HTML5 2D canvas, multi-function overlay (`f(x)`, `g(x)`), pan/zoom controls, live crosshair coordinates, presets |
| **5** | **Financial & FX** | [`financial.js`](src/features/financial.js) | Loan EMI + Principal/Interest ratio bar, Compound Interest/SIP (`Daily` to `Annual`), live exchange rates (`open.er-api.com`) + offline cache |
| **6** | **Unit Converter** | [`converter.js`](src/features/converter.js) | Bidirectional conversion across **7 categories** (Length, Mass, Temperature, Area, Speed, Digital Storage, Time) + 1-tap unit swap |
| **7** | **Programmer** | [`programmer.js`](src/features/programmer.js) | Simultaneous `BigInt` sync in **HEX**, **DEC**, **OCT**, **BIN** nibbles, **8/16/32/64-bit** word masking, `AND`/`OR`/`XOR`/`NOT`/`<<`/`>>` |
| **8** | **BMI & Health** | [`health.js`](src/features/health.js) | Metric & Imperial units, interactive 4-zone WHO BMI gauge, healthy weight bounds, Mifflin-St Jeor BMR & TDEE by gender |
| **9** | **Date & Age** | [`date.js`](src/features/date.js) | UTC-safe calendar difference (days/weeks/hours), exact chronological age (`Years/Months/Days`), and future/past day offsetting |
| **10** | **Time & Chrono** | [`time.js`](src/features/time.js) | Time unit keypad (`h`/`m`/`s`/`ms`), work shift duration minus breaks, `HH:MM:SS` arithmetic, lap stopwatch, live Unix Epoch converter |
| **11** | **Discount & Tip** | [`discount.js`](src/features/discount.js) | Original price + discount % + extra coupon + tax computation; interactive tip chips, bill splitter per person, summary export |
| **12** | **Equation Solver** | [`equations.js`](src/features/equations.js) | Step-by-step Quadratic solver (real/complex roots, discriminant $\Delta$, vertex $(h, k)$), $2\times2$ Cramer linear systems, GCD fraction reducer |
| **13** | **Statistics** | [`statistics.js`](src/features/statistics.js) | Descriptive stats ($\bar{x}$, median, mode, $s$, $\sigma$, quartiles, IQR) + interactive Canvas Bar Chart, Box-and-Whisker Plot & Histogram |

<details>
<summary><strong>Explore Detailed Capabilities by Domain</strong></summary>

### Core, Exam & Analytical Engines (1–4, 12–13)
* **Scientific Precision**: Evaluates constants (`π`, `e`), nested calls (`ceil(sqrt(10))`), arbitrary-base `log(base, x)`, inverse/hyperbolic trigonometry in `DEG` or `RAD`, strict integer domain factorials (`0!–170!`), and clean extraction of integer ceiling $\lceil x \rceil$, floor $\lfloor x \rfloor$, and decimal fractional parts (`frac`).
* **Graphing Presets**: Includes 1-click formulas for *Sine & Cosine*, *Parabola & Line*, *Cubic Curve*, *Hyperbola*, *V-Curves*, and *Gaussian Bell*, plus drag-to-pan and zoom buttons (`0.8×` / `1.25×`).
* **Visual Statistics**: Computes the 5-number summary (`MIN`, `Q₁`, `MEDIAN`, `Q₃`, `MAX`) with automatic vertical tag staggering on tight clusters, mean diamond indicator, binned histograms, and markdown summary copying.

### Engineering, Finance & Daily Tools (5–11)
* **Financial Currencies**: Supports global currency formatting for `INR`, `USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`, `AED`, and `CNY` across EMI/Compound views, plus live FX conversion via `open.er-api.com/v6/latest/USD` with `localStorage` fallback caching when offline.
* **Programmer Bit Manipulation**: Enforces bit-width clamping (`Byte 8-bit` through `QWord 64-bit`), dynamically locks invalid keypad digits for `BIN`/`OCT`/`DEC`, and converts representations cleanly across two's complement sign toggles.
* **Unit Converter**: Instant conversion across Length, Weight/Mass, Temperature ($^\circ\text{C} / ^\circ\text{F} / \text{K}$), Area, Speed, Digital Storage (`B`–`TB`), and Time.

</details>

---

## Official GATE Virtual Calculator

CalVerse includes a dedicated **TCS iON GATE Virtual Calculator** (`src/features/gate.js` + `assets/css/features/gate.css`) modeled on the official examination interface:

| Feature | Exam Behavior Implemented |
| :--- | :--- |
| **Dual Display Boxes** | Upper read-only expression trace (without trailing `=`) paired with the lower operand/result box |
| **Postfix Unary Ops** | Enter operand first, then apply unary key (e.g., `30` $\rightarrow$ `sin` renders `sind(30)` and `0.5`) |
| **Binary Exam Operators** | Base-$y$ log (`logᵧx`), $y$-th root (`ʸ√x`, supporting odd negative roots like `-8 ʸ√x 3 = -2`), `mod`, and scientific `Exp` (`2 Exp 3 +/- = 0.002`) |
| **Percent & Precedence** | Exam-accurate stack precedence machine (`opCodeArray` / `stackArray` / `openArray`) and `%` handling (`200 + 10 % = 201`) |
| **Special Trigonometry & Domain** | Exact special angles (`sind(180) = 0`, `cosd(90) = 0`, `tand(90) = Math Error`), Lanczos Gamma for decimal factorials (`2.5!`), and `Math Error`/`Infinity` lock until `C` |
| **Memory & Layout** | `MC`, `MR`, `MS`, `M+`, `M-` with active `M` badge; 11-column desktop grid + adaptive phone exam layout + built-in **Help** modal |
| **Exam Discipline** | Hardware keyboard input is intentionally disabled inside GATE mode to mirror official exam conditions |

---

## Offline PWA & Installation

CalVerse ships with a Network-First Service Worker (`sw.js`, cache `'calverse-v7.0.6'`) and W3C Web App Manifest (`manifest.json`).

| Platform | How to Install as a Standalone App |
| :--- | :--- |
| **Android (Chrome / Edge)** | Tap **Install App** in CalVerse (or browser menu `⋮`) $\rightarrow$ **Install app** |
| **Desktop (Chrome / Edge)** | Click the install icon in the browser address bar or **Install App** $\rightarrow$ **Install Now** |
| **iPhone / iPad (Safari)** | Tap the **Share** button $\rightarrow$ **Add to Home Screen** |

### Brand Logo & App Icon Suite
* **Unified Minimal Mark**: Matte obsidian-slate squircle featuring a 2×2 flat calculator matrix (`+`, `−`, `×`, and emerald-green `=`) designed for crisp legibility from `16×16` browser tabs to `512×512` launcher screens across [the web shell](index.html) sidebar and installed PWA packages.
* **Multi-Platform Targets**: [`favicon.svg`](assets/icons/favicon.svg) (vector master), multi-resolution [`favicon.ico`](favicon.ico) (`16×16`–`64×64`), [`icon-192.png`](assets/icons/icon-192.png) & [`icon-512.png`](assets/icons/icon-512.png) (`purpose: "any"`), [`icon-192-maskable.png`](assets/icons/icon-192-maskable.png) & [`icon-512-maskable.png`](assets/icons/icon-512-maskable.png) (`purpose: "maskable"` Android safe-zone), and [`apple-touch-icon.png`](assets/icons/apple-touch-icon.png) (`180×180` iOS).

### Offline Capabilities
* **Full Asset Precache**: All **62** local cache entries (`./`, HTML, manifest, `23` CSS files, `28` JS files, and `8` favicon/PWA/maskable icon assets) are cached on Service Worker installation.
* **Safe Offline Fallbacks**: Offline navigations fall back to cached `./index.html` / `./`; uncached external font stylesheets or live FX API requests resolve clean offline fallback `Response` objects so cached features continue operating offline without crashes.
* **Live Connection Indicator**: The footer badge automatically updates between `Offline Ready` / `Online` and `Offline Mode • Cached` on network state changes.

---

## Architecture & Security

```mermaid
flowchart TB
    UI["Shell and Views (index.html)"] --> Facade["CalVerseFacade (window.CalVerse - Object.freeze)"]
    UILayer["UI Controllers (navigation, keyboard, theme, pwa, clock, touchFeedback)"] --> Facade
    Facade --> UILayer
    Facade --> Engines["13 OOP Feature Engines (BaseCalculator, Standard, Scientific, GATE, Graphing, Financial, Converter, Programmer, Health, Date, Time, Discount, Equations, Statistics)"]
    Engines --> Core["Core Services (StateManager, MathEvaluator, StorageEngine, SoundFx, DOM and Format Utils)"]
    SW["Service Worker (sw.js - 62 Precached Entries)"] -. "Offline Cache and Network Sync" .-> UI
```

### Engineering Design & Defensive Controls
* **Object-Oriented Inheritance & Encapsulation**: `BaseCalculator` guards against direct abstract instantiation (`new.target === BaseCalculator`) and tracks initialization (`#initialized` / `markInitialized()`). `ScientificCalculator` extends `StandardCalculator`, reusing memory registers, display synchronization, and history management.
* **Tamper-Resistant Global Facade**: `window.CalVerse` is frozen via `Object.freeze(new CalVerseFacade())` (`src/main.js`) to prevent prototype/global mutation while keeping inline handlers modular.
* **Validated & Sandboxed Math Evaluation**: `MathEvaluator` (`src/core/math.js`) enforces a `2000`-character payload cap, rejects forbidden script identifiers (`#FORBIDDEN_KEYWORDS`), transforms nested mathematical calls with balanced parenthesis matching, validates remaining tokens against a strict numeric/`Math.*` whitelist, and executes inside a strict sandbox shadowing sensitive browser globals (`window`, `document`, `fetch`, `localStorage`, etc.).
* **XSS Escaping**: History records, stopwatch lap badges, equation step breakdowns, and DOM interpolations pass through `escapeHtml()` (`src/core/dom.js`).

---

<details>
<summary><strong>Hardware Keyboard Shortcuts Reference</strong></summary>

| Key / Combo | Action | Active Modes |
| :--- | :--- | :--- |
| `0`–`9`, `.`, `,` | Numeric & decimal entry (`A`–`F` in Programmer) | Standard, Scientific, Programmer |
| `+`, `-`, `*`, `/` | Binary operators (`+`, `−`, `×`, `÷`) | Standard, Scientific |
| `(`, `)`, `%`, `^` | Parentheses, percentage, power | Standard, Scientific |
| `p` / `P`, `e` / `E`, `!`, `l` / `L` | Insert $\pi$, Euler's $e$, factorial (`n!`), natural log (`ln`) | Scientific |
| `Enter` / `=` | Evaluate active calculation or re-plot graph | Standard, Scientific, Programmer, Graphing |
| `Backspace` | Delete trailing character | Standard, Scientific, Programmer |
| `Escape` / `Delete` / `c` | Clear active value (`Escape` also closes open drawer/modal) | Standard, Scientific, Programmer, Global |
| `h` / `H` | Toggle calculation History drawer | Global (when not focused in an input) |

</details>

<details>
<summary><strong>Project Structure (62 Precached Entries & Documentation)</strong></summary>

```text
Calculator/
├── assets/
│   ├── css/
│   │   ├── core/                # reset.css, variables.css (dark/light tokens)
│   │   ├── features/            # converter, date, discount, equations, financial,
│   │   │                        # gate, graphing, health, programmer, standard,
│   │   │                        # statistics, time (12 feature stylesheets)
│   │   ├── ui/                  # display, footer, header, keypad, layout,
│   │   │                        # modals, sidebar (7 shell stylesheets)
│   │   ├── responsive.css       # Mobile & tablet breakpoints
│   │   └── style.css            # Master @import entry point
│   └── icons/                   # favicon.ico, favicon.svg, apple-touch-icon.png,
│                                # icon-192.png, icon-512.png,
│                                # icon-192-maskable.png, icon-512-maskable.png
├── src/
│   ├── core/                    # constants.js, dom.js, format.js, math.js,
│   │                            # sound.js, state.js, storage.js
│   ├── features/                # base.js + 13 OOP engines: standard, scientific, gate,
│   │                            # graphing, financial, converter, programmer, health,
│   │                            # date, time, discount, equations, statistics
│   ├── ui/                      # clock.js, keyboard.js, navigation.js, pwa.js,
│   │                            # theme.js, touchFeedback.js
│   └── main.js                  # Boot orchestrator & frozen window.CalVerse facade
├── favicon.ico
├── index.html                   # Single-page application shell
├── manifest.json                # W3C Web App Manifest
├── sw.js                        # Offline-first Service Worker (calverse-v7.0.6)
├── LICENSE                      # MIT License
└── README.md
```

</details>

---

## Release Milestones

| Version | Highlights |
| :---: | :--- |
| **v7.0.6** | Designed a unified minimal flat calculator tile logo (`+`, `−`, `×`, emerald `=`) across [favicon.svg](assets/icons/favicon.svg), compact multi-res [favicon.ico](favicon.ico), desktop/PWA icons (`icon-192.png`, `icon-512.png`), Android adaptive `maskable` icons, iOS `apple-touch-icon.png`, sidebar `.logo-icon`, and README hero branding. |
| **v7.0.5** | Eliminated tap/click lag across all calculators via zero-delay `pointerdown` ripple feedback (`src/ui/touchFeedback.js`), fast GPU-composited button transitions, deferred closed-history DOM rendering, lazy `AudioContext` initialization when muted, and removal of blocking `touchmove` listeners while preserving original shapes and colors. |
| **v7.0.4** | Resolved Time Calculator sub-tab overlap (`#subtab-time-keypad`) under other tabs and redesigned the mobile Standard keypad into a clean full-screen rounded-rectangle grid matching Scientific, Programmer, and Time. |
| **v7.0.3** | Unified full-screen edge-to-edge mobile layouts across calculators and refined desktop/light-mode visual contrast. |
| **v7.0.2** | Comprehensive desktop, mobile (`360px`), offline SW, and engine hardening pass: fixed `sw.js` offline fallback `Response` handling, early `beforeinstallprompt` capture, live footer online/offline indicator, mobile `.sidebar`/header `z-index` layering, `.toast.show` rendering, wrapped tab bars, `%`/`( )`/`e -> ln`/`mod`/`fact` evaluation, and DOM/facade bindings across Financial, Date, Health, Time/Stopwatch, Programmer, Converter, Equations, and Statistics. |
| **v7.0.1** | Updated **GATE Virtual Calculator** to match official TCS iON `oscZenoedited.js` behavior (postfix unary rules, `logᵧx`, `ʸ√x` negative odd roots, `Exp`, `mod`, exam `%`, Lanczos Gamma factorials, dual layout & exam guidelines). |
| **v7.0** | Added **GATE Virtual Calculator**, Scientific **Ceiling (`ceil`) / Floor (`floor`) / Decimal (`frac`) / Round / Modulo** operations, and circular mobile phone ergonomics. |
| **v6.0** | Refactored entire suite to modular ES6+ OOP classes, frozen `CalVerse` facade API, hardened `MathEvaluator`, and added crisp Light Theme. |
| **v5.0** | Introduced offline-first PWA support (`sw.js`, `manifest.json`) and cross-platform install modal. |
| **v1.0 – v4.0** | Built Standard, Scientific, 2D Graphing, Programmer, Financial & FX, Unit Converter, Health, Date, Time, Discount/Tip, Equations, and Statistics modules. |

---

## Local Development

Zero install or build step required — clone and serve over any static HTTP server (HTTPS or `localhost` is required for Service Worker testing):

```bash
git clone https://github.com/eleshkapri/Calculator.git
cd Calculator

# Option 1: Python
python -m http.server 3000

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:3000` in your browser.

---

## Contributing & License

Contributions and bug reports are welcome via [Issues](https://github.com/eleshkapri/Calculator/issues) and [Pull Requests](https://github.com/eleshkapri/Calculator/pulls).

Built by **[Elesh Kapri](https://github.com/eleshkapri)** • Live at **[calverse-esk.vercel.app](https://calverse-esk.vercel.app/)** • Licensed under the **[MIT License](LICENSE)**.
