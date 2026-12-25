/*
 * app.js — interactive phasor explorer (rendering, sliders, animation).
 * Physics lives in physics.js (same conventions as phasor_diagrams.py).
 * Open index.html directly in a browser; no server or build step needed.
 */
"use strict";

// =============================================================================
// USER PARAMETERS
// =============================================================================

// --- System ------------------------------------------------------------------
const WAVELENGTH_NM = 730.0;
const F_MOD_GHZ = 2.5;
const QI = 1e6;
const QRATIO_INIT = 3;              // Qi/Qe at load (> 1: over-coupled)
const QE = QI / QRATIO_INIT;
const GAMMA_I_GHZ = null;            // field decay rate / 2pi; both set -> override QI, QE
const GAMMA_E_GHZ = null;
const Q_MIN = 1e4;                   // range of the scrubbable Qi display
const Q_MAX = 1e8;
const QRATIO_MIN = 0.01;             // range of the scrubbable Qi/Qe display
const QRATIO_MAX = 100;
// Scrolling over a digit steps that digit by one (with carry); over the exponent, x10.
const Q_WHEEL_PX_PER_STEP = 28;      // trackpad: scroll distance per one-digit step
const Q_WHEEL_IDLE_MS = 250;         // leftover scroll distance is dropped after this pause
// Speed-dependent gain (like pointer acceleration): slow scrolling moves exactly one unit of
// the digit per Q_WHEEL_PX_PER_STEP; faster scrolling multiplies that smoothly by
// gain = 1 + (speed / Q_SCROLL_V0)^Q_SCROLL_POW, capped at Q_SCROLL_GAIN_MAX.
const Q_SCROLL_V0 = 700;             // px/s at which the gain reaches 2
const Q_SCROLL_POW = 1.5;
const Q_SCROLL_GAIN_MAX = 25;
const Q_SCROLL_SPEED_TAU_MS = 60;    // smoothing of the measured scroll speed
const Q_DRAG_PX_PER_DECADE = 250;    // drag up/right to raise Q (continuous)
const Q_FINE_FACTOR = 0.2;           // hold Shift (or Alt) while dragging for fine control
const Q_TOUCH_PX_PER_STEP = 14;      // touch: drag up/down on a digit, one step of it per this many px
const FLIP_MS = 260;                 // flip-card digit change: top flap falls, then bottom flap lands

// --- Controls ------------------------------------------------------------------
const SPEC_HALF_SPAN_GHZ = 24.0;     // comb x axis is +/- this; detuning slider spans the same range
const DETUNING_INIT_GHZ = 4 * F_MOD_GHZ;   // Delta/2pi at load: ring resonance on the n = -4 line (-10 GHz)
const DETUNING_STEP_GHZ = 0.01;
const RING_DOUBLE_TAP_MS = 320;      // detuning slider: two taps within this time add a ring (on the track)
                                     // or remove one (on its dot); a single tap on the track moves the
                                     // selected ring there after this delay
const RING_DOUBLE_TAP_PX = 24;       // ... and within this distance of each other
const RING_DRAG_START_PX = 5;        // finger / mouse travel that turns a press into a drag
const RES_LINE_UNSELECTED_FRAC = 0.5; // several rings: unselected rings' resonance lines at this x the alpha
const BETA_MIN = 0.0;
const BETA_MAX_INIT = 6.0;           // top of the beta slider at load; double-click / double-tap the beta
                                     // dot to type another
const BETA_MAX_RANGE = [0.5, 20.0];  // allowed values of that maximum
const BETA_RESCALE_MS = 300;         // the beta dot sliding to its place on the new scale
const BETA_INIT = 1.0;
const BETA_STEP = 0.01;
const HARMONICS = [1, 2, 3, 4, 5, 6];
const HARMONIC_INIT = 1;

// --- Animation -------------------------------------------------------------------
const SPRING_OMEGA = 20.0;           // rad/s; displayed Delta, beta follow the sliders through this spring
const SPRING_ZETA = 0.82;            // < 1: a slight, soft overshoot
const FADE_TAU_S = 0.12;             // arrows / comb lines fading in and out, overlap offsets
const VIEW_TAU_S = 0.22;             // phasor-plane zoom and pan
const VIEW_SHRINK_FRAC = 0.6;        // zoom in only when the chain is smaller than this fraction of the view
const MORPH_DURATION_S = 0.5;        // chain morph when the harmonic changes
const INTRO_FROM_BETA = 0.0;         // on load beta springs from here to BETA_INIT
const OPT_GLIDE_S = 2.4;             // "Maximize |D_k|": each leg of the glide (beta first, then detuning)
const OPT_GRID_D_STEP_GHZ = 0.1;     // optimizer coarse grid (then refined by pattern search)
const OPT_GRID_BETA_STEP = 0.05;
const OPT_MULTI_SAMPLES = 20000;     // several rings: scattered (beta, every ring's detuning) points scored, per ring ...
const OPT_MULTI_STARTS = 40;         // ... and the best this many polished by pattern search
const OPT_MULTI_SEED = 12345;        // fixed, so the answer never depends on the current settings
const TUTORIAL_ON = true;            // show the slider tips on a first visit
const TUTORIAL_ONCE = true;          // remember (localStorage) that the tips were seen
const TUTORIAL_DELAY_S = 0.5;        // tips appear this long after load
const TUTORIAL_SPOT_PAD_PX = 6;      // margin around the phasor axes left undimmed in the phasor step

// --- Phasor panel -------------------------------------------------------------------
const HOVER_DIM_ALPHA = 0.25;        // hovering a phasor dims the other arrows and comb lines to this
const HOVER_FADE_TAU_S = 0.11;       // time constant of the hover highlight fading in / out / across
const HOVER_HIT_PX = 16;             // hover target width around each arrow (SVG px)
const HOVER_BRACKET_GAP_PX = 34;     // bracket sits this far above the highest unfiltered-comb bar
const HOVER_BRACKET_LW = 2.0;
const HOVER_BRACKET_CORNER_PX = 5;   // rounded corners where the bracket meets the risers
const HOVER_BRACKET_END_GAP_PX = { desktop: 8, portrait: 3 };  // gap between the bracket's down-turned ends and the risers' tops
const HOVER_RISER_LW = 1.6;          // dashed risers from the two comb lines up to the bracket
const HOVER_RISER_DASH = "4 4";
const HOVER_COMB_IN_S = 0.75;        // comb-plot hover marker: risers grow, then the bracket draws (total time)
const HOVER_COMB_OUT_S = 0.35;       // ... and retracts in reverse when the mouse leaves
const HOVER_RISE_FRAC = 0.6;         // fraction of HOVER_COMB_IN_S spent growing the risers
const PHASOR_MIN_LEN = 0.03;         // don't draw |b_{n,k}| below this (units of P0; still summed).
                                     // 0.03 ~ one arrowhead length on the +/-1 axes, so no bare-head stubs.
                                     // If nothing passes, the arrowhead of the beat between the carrier and line +k is still shown.
const PHASOR_PAD_FRAC = 0.12;
const PHASOR_LW = 3.0;               // px in the 600-px panel
const PHASOR_ALPHA = 1.0;
const HEAD_LEN_PER_LW = 2.5;         // head length / stroke width (same for every arrow)
const HEAD_WIDTH_RATIO = 0.4;        // head half-width / head length
const PHASOR_COLOR_BY = "lower";     // "upper": line n, "lower": line n-k, "center": n - k/2
const OVERLAP_OFFSET_PX = 4.5;       // sideways shift between overlapping arrows
const OVERLAP_ANGLE_TOL = 0.05;
const OVERLAP_DIST_FRAC = 0.01;
const SHOW_RESULTANT = false;
const RESULTANT_ALPHA = 0.45;
const RESULTANT_LW = 3.0;
const ZERO_TOL_REL = 1e-12;          // D_k treated as zero below this * sum|b|
const PHASOR_XLIM = null;            // [min, max] to fix the view, or null = auto
const PHASOR_YLIM = null;
const FIXED_LIMITS_INIT = true;      // "Fix axes" toggle state at load (desktop)
const PHONE_FIXED_LIMITS_INIT = false; // ... and on a phone: axes track the current settings
// Comb (phone and desktop): ymax follows COMB_TRACK_PAD x the largest line power.
// Phone only:
// Phasor plane: centred on the origin, half-width one of PHONE_PH_LEVELS. It steps out a level
// once the chain reaches PHONE_PH_OUT_FRAC of the current half-width, and back in only once the
// chain fits inside PHONE_PH_IN_FRAC of the smaller one (hysteresis: no flicker at a threshold).
const COMB_TRACK_PAD = 1.5;          // headroom above the tallest line for the hover risers + bracket
const COMB_TRACK_MIN_YMAX = 0.02;    // smallest comb ymax (fraction of P0)
const PHONE_PH_LEVELS = [0.1, 0.25, 0.65, 1.0];   // |D| units; |D_k| <= 1 so 1.0 always holds it
const PHONE_PH_OUT_FRAC = 0.9;
const PHONE_PH_IN_FRAC = 0.8;
const FIXED_PHASOR_HALF = 1.0;       // fixed phasor view: Re, Im in [-1, 1] (chain can never leave it)
const FIXED_COMB_YLIM = [0, 1.1];      // fixed line-power axis (used only if COMB_FOLLOWS_FIX)
const COMB_FOLLOWS_FIX = false;        // false: "Fix axes" fixes only the phasor plane and the comb
                                       // plot always tracks (COMB_TRACK_PAD); true: it fixes both

// --- Spectrum panel -----------------------------------------------------------------
const SPEC_MIN_POWER = 1e-4;         // show comb lines with |J_n|^2 above this
const SPEC_YLIM = null;              // [min, max] for line power, or null = auto
const T2_YLIM = [0, 1.05];
const PHONE_SMALL_PANEL_PAD = 0.12;  // phone: |t|^2 and phase panels get this fraction of their
                                     // range as headroom above the top tick and below the bottom one
const ARG_YLIM = [-0.35, 2 * Math.PI + 0.35];
const BEFORE_BAR_COLOR = null;      // null = same colour as its comb line
const BEFORE_BAR_ALPHA = 1.0;
const BEFORE_BAR_LW = 2.5;
const BEFORE_BAR_WIDTH_FRAC = 0.3;   // fraction of the line spacing
const AFTER_STEM_LW = 3.0;
const AFTER_STEM_ALPHA = 1.0;
const AFTER_BALL_R = 4.5;
const AFTER_BALL_FACE_ALPHA = 1.0;
const AFTER_BALL_EDGE_ALPHA = 1.0;
const T2_ALPHA = 0.9;
const T2_LW = 2.0;
const T2_DASH = "";
const ARG_ALPHA = 0.9;
const ARG_LW = 2.0;
const ARG_DASH = "";                 // solid
const RES_LINE_ALPHA = 0.55;
const RES_LINE_LW = 1.4;
const RES_LINE_DASH = "2 5";

// --- Colour themes (the page opens in THEME_INIT; exports always use "light") ----
const THEME_INIT = "dark";
const THEMES = {
  light: {
    axes: "#000000", text: "#1d1d1f", grid: "#000000", origin: "#000000", unitCircle: "#000000",
    t2: "#6a3d9a", arg: "#6a3d9a", resLine: "#000000", resultant: "#808080", trace: "#c47a00",
    negNear: "#e0302a",   // n = -1
    negFar: "#5c0a1e",    // outermost significant lower sideband (maroon)
    carrier: "#2e9e44",   // n = 0
    posNear: "#1f6fd1",   // n = +1
    posFar: "#7a1fa2",    // outermost significant upper sideband (violet)
  },
  dark: {
    axes: "#80858e", text: "#a9aeb6", grid: "#9aa0a8", origin: "#9aa0a8", unitCircle: "#9aa0a8",
    t2: "#a487cf", arg: "#a487cf", resLine: "#b0b5bd", resultant: "#7d828b", trace: "#f0b54a",
    negNear: "#ff5d52", negFar: "#b2324f", carrier: "#46c46b", posNear: "#4f9dff", posFar: "#b56ced",
  },
};
// The sideband colour ramps span only the sidebands with significant power: the outermost
// order with |J_n(beta)|^2 > COLOR_SIG_POWER gets the far colour. Rescales smoothly with beta.
const COLOR_SIG_POWER = 1e-4;        // same cut as the comb lines shown (SPEC_MIN_POWER)
const COLOR_N_FLOOR = 1;             // never fewer than this many orders in the ramp
const COLOR_RESCALE_TAU_S = 0.25;    // easing of the ramp when the significant range changes
const CARRIER_HALFWIDTH = 0.25;

// --- Axes / grid / z-order (SVG draw order) -------------------------------------
const AXES_LW = 2.0;
const TICK_LEN_DESKTOP = 6;           // tick length (viewBox units) ...
const PHONE_TICK_SCALE = 0.5;         // ... and on the phone, as a fraction of that
let TICK_LEN = TICK_LEN_DESKTOP;       // set by setGeometry
const TICK_W = 2.0;
const FONT_PX = 15;
const GRID_PHASOR = true;
const GRID_SPECTRUM = false;
const GRID_ALPHA = 0.1;
const GRID_LW = 1.0;
const ORIGIN_LINE_ALPHA = 0.45;
const ORIGIN_LINE_LW = 1.0;
const UNIT_CIRCLE_ON = true;         // |D_k| = 1: infinitely many equal-power lines, all in phase
const UNIT_CIRCLE_ALPHA = 0.35;
const UNIT_CIRCLE_LW = 1.2;
const UNIT_CIRCLE_DASH = "";
// --- shading of |D| > 1 (outside the unit circle, inside the axes) in the 1x view -------------
// shown when the plot is at +/-1: the phone's 1.00x level, or desktop with "Fix axes" on; fades in
// as the view's half-width goes from OUTSIDE_SHADE_FADE[0] to OUTSIDE_SHADE_FADE[1]
const OUTSIDE_SHADE_ON = true;
const OUTSIDE_SHADE_COLOR = { light: "#000000", dark: "#000000" };
const OUTSIDE_SHADE_ALPHA = { light: 0.07, dark: 0.28 };
const OUTSIDE_SHADE_FADE = [0.8, 0.97];
// --- Trace mode (desktop): the path of the D_k tip as parameters change --------------------
// Each harmonic keeps its own trace; traces of the other harmonics stay drawn (fainter, labelled)
// until the trace button is turned off or Clear is pressed.
const TRACE_LW = 1.8;
const TRACE_ALPHA = 0.95;             // the shown harmonic's trace
const TRACE_OTHER_ALPHA = 0.35;       // traces recorded at other harmonics
const TRACE_DASH = "";
const TRACE_MIN_STEP_FRAC = 0.002;    // a new point once the tip moves this fraction of the view half-width
const TRACE_FILL_STEP_FRAC = 0.004;  // between two frames, D_k is also computed at in-between parameters
                                      // (halving the step) until the points are at most this fraction of
                                      // the view half-width apart, so a fast slider move still traces finely
const TRACE_FILL_MAX_DEPTH = 9;       // ... at most 2^this sub-steps per frame
const TRACE_DRAW_MIN_PX = 0.75;       // drawing skips points closer than this (viewBox px) to the last one
const TRACE_MAX_POINTS = 20000;       // all traces together; the oldest points are dropped beyond this
const TRACE_CLEAR_MS = 240;           // the Clear button sliding out of / back into the trace button
const Z_ORDER_PHASOR = ["outside", "grid", "origin", "unit", "trace", "arrows", "resultant"];   // frame always on top
const Z_ORDER_SPECTRUM = ["grid", "resonance", "curves", "stems", "bars", "hover", "frame"];

// =============================================================================
// GEOMETRY (SVG viewBox units) AND DERIVED CONSTANTS
// =============================================================================

// Desktop panels are 600 x 600 units. On a phone the panels get a smaller viewBox with the same
// margins, so text and strokes stay a readable size when the panel is ~350 px wide.
// Two layouts. Desktop: spectrum | beta slider | phasors. Phone (narrow window): everything on
// one screen, top to bottom: Maximize + Q displays, spectrum, phasor plot (full width), sliders
// in a bottom dock; settings in a pull-up sheet. On the phone the |t|^2 and phase panels are
// short, tick labels are smaller (TICK_PX), the phasor axes are labelled only at three corners
// (INSIDE), a column right of the (left-aligned) phasor axes holds the zoom and the |D_k| and
// arg D_k score cards, and the heights of both plots are fitted to the screen (fitPhone).
// (T2H = 0 would draw |t|^2 on the comb axes instead of in its own panel.)
const MOBILE_MAX_WIDTH_PX = 760;     // phone layout at or below this window width
const GEOM = {
  desktop:  { spec: { W: 600, H: 600, B: 66, T2H: 96, ARGH: 96, GAP: 14, TICK_PX: 15, XLAB_DY: 12 },
              ph: { W: 600, H: 600, L: 92, T: 22, S: 488, INSIDE: false, TICK_PX: 15 } },
  // phone phasor: L0/R0 = side margins, B0 = room under the axes; H, S and L are set by fitPhone
  portrait: { spec: { W: 400, H: 260, B: 46, T2H: 46, ARGH: 46, GAP: 12, TICK_PX: 12.5, XLAB_DY: 5 },
              ph: { W: 400, H: 300, L: 38, T: 8, S: 268, L0: 38, R0: 2, B0: 26, RDW: 86, INSIDE: true, TICK_PX: 12.5 } },
};
const PHONE_SPEC_H_RANGE = [250, 470]; // limits on the fitted spectrum height (viewBox units)
const PHONE_PH_MIN_H = 230;            // the phasor plot is never shorter than this (viewBox units)
// Phone phasor panel: a column right of the axes holds the zoom (relative to the +/-1 view) at
// the top and, centred in the space below it, flip-card displays of |D_k| and arg D_k.
// phone "Phasor zoom" selector (HTML, beneath the score cards): the levels of PHONE_PH_LEVELS as
// zoom factors relative to the +/-1 view, in a grid; a glass marker slides to the current level
const ZOOM_GRID_COLS = 2;              // levels per row
const ZOOM_SIG_FIGS = 3;               // 1.00x, 1.54x, 4.00x, 10.0x
const ZOOM_GLASS_MS = 520;             // slide time of the glass marker (CSS transition)
const ZOOM_DOUBLE_TAP_MS = 350;        // two taps on a level within this time lock/unlock the zoom
const SCORE_MIN_INTERVAL_MS = 120;    // score cards change at most this often (no flicker while dragging)
const SCORE_ARG_DECIMALS = { portrait: 0, desktop: 1 };   // arg D_k score card (whole degrees fit the phone column)

const SPEC = { W: 600, H: 600, L: 78, R: 22, T: 14, B: 66, T2H: 96, ARGH: 96, GAP: 14 };
const PH = { W: 600, H: 600, L: 92, T: 22, S: 488 };
function setGeometry(mode) {
  const g = GEOM[mode];
  Object.assign(SPEC, g.spec);
  Object.assign(PH, g.ph);
  TICK_LEN = TICK_LEN_DESKTOP * (mode === "portrait" ? PHONE_TICK_SCALE : 1);
  deriveSpec();
}
function deriveSpec() {                // T2H = 0: no |t|^2 panel (curve drawn on the comb axes)
  const gaps = (SPEC.T2H > 0 ? 2 : 1) * SPEC.GAP;
  SPEC.PW = SPEC.W - SPEC.L - SPEC.R;
  SPEC.COMBH = SPEC.H - SPEC.T - SPEC.B - SPEC.T2H - SPEC.ARGH - gaps;
  SPEC.T2_TOP = SPEC.T;
  SPEC.COMB_TOP = SPEC.T2H > 0 ? SPEC.T2_TOP + SPEC.T2H + SPEC.GAP : SPEC.T;
  SPEC.ARG_TOP = SPEC.COMB_TOP + SPEC.COMBH + SPEC.GAP;
}
setGeometry("desktop");

let RATES = Physics.rates({ wavelengthNm: WAVELENGTH_NM, Qi: QI, Qe: QE,
                              gammaIGHz: GAMMA_I_GHZ, gammaEGHz: GAMMA_E_GHZ });
const OMEGA = 2 * Math.PI * F_MOD_GHZ;
let betaMax = BETA_MAX_INIT;          // current top of the beta slider
let N_TRUNC = Physics.truncationOrder(betaMax);
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// =============================================================================
// HELPERS
// =============================================================================

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, f) => a + (b - a) * f;
const easeInOutCubic = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const r2 = (v) => (Math.round(v * 100) / 100).toString();
const minus = (s) => s.replace(/-/g, "\u2212");

function hexToRgb(h) {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function mixHex(a, b, f) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((x, i) => Math.round(lerp(x, B[i], f))).join(",")})`;
}
/** Colour for comb index x: green at 0, red -> maroon below, blue -> violet above. */
let TH = THEMES[THEME_INIT];        // theme used by the render functions
function lineColor(x) {
  if (Math.abs(x) < CARRIER_HALFWIDTH) return TH.carrier;
  const N = state.colorN;
  const f = N <= 1 ? 0 : clamp((Math.abs(x) - 1) / (N - 1), 0, 1);
  return x < 0 ? mixHex(TH.negNear, TH.negFar, f) : mixHex(TH.posNear, TH.posFar, f);
}
function niceStep(span, target = 5) {
  const raw = span / target;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
}
function fmtTick(v, step) {
  const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  let s = v.toFixed(d);
  if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
  return minus(s);
}
function approach(cur, tgt, dt, tau) {
  if (REDUCED_MOTION) return tgt;
  return tgt + (cur - tgt) * Math.exp(-dt / tau);
}

class Spring {
  constructor(x, target = x) { this.x = x; this.v = 0; this.target = target; }
  step(dt) {
    if (REDUCED_MOTION) { this.x = this.target; this.v = 0; return; }
    const w = SPRING_OMEGA, z = SPRING_ZETA;
    const a = w * w * (this.target - this.x) - 2 * z * w * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
  }
  busy(tol) { return Math.abs(this.target - this.x) > tol || Math.abs(this.v) > 5 * tol; }
}

// =============================================================================
// STATE AND PER-FRAME UPDATE
// =============================================================================

// One ring: { D: Spring (Delta/2pi, GHz), qi, ratio (Qi/Qe), gi, ge (field decay rates, rad/ns) }.
// Several rings act on the comb in series (their transmissions multiply; see physics.js).
function makeRing(Dghz, qi, ratio, rates = null) {
  const r = { D: new Spring(Dghz), qi, ratio, gi: 0, ge: 0 };
  if (rates) { r.gi = rates.gi; r.ge = rates.ge; } else ringRates(r);
  return r;
}
function ringRates(r) {
  const x = Physics.rates({ wavelengthNm: WAVELENGTH_NM, Qi: r.qi, Qe: r.qi / r.ratio });
  r.gi = x.gi; r.ge = x.ge;
}

const state = {
  rings: [makeRing(DETUNING_INIT_GHZ,
                   GAMMA_I_GHZ == null ? QI : RATES.omegaR / (2 * RATES.gi),
                   GAMMA_I_GHZ == null ? QRATIO_INIT : RATES.ge / RATES.gi, RATES)],
  sel: 0,                   // index of the selected ring (the Q settings and the slider bubble show it)
  beta: new Spring(INTRO_FROM_BETA, BETA_INIT),
  k: HARMONIC_INIT,
  morph: null,              // { snap: Map(n -> [x, y]), t }
  alpha: new Map(),         // phasor n -> opacity factor
  combAlpha: new Map(),     // comb line n -> opacity factor
  offsets: new Map(),       // phasor n -> [dx, dy] px
  view: null,               // { cx, cy, half, goal }
  ymax: null,
  colorN: null,             // outermost significant sideband order (eased), sets the colour ramp
  hoverN: null,             // phasor n under the mouse (highlights its comb-line pair)
  hl: new Map(),            // phasor n -> highlight weight 0..1 (eased toward the hovered one)
  hlc: new Map(),           // phasor n -> comb-marker progress 0..1 (linear in time; slower, staged)
  fixed: window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH_PX}px)`).matches
    ? PHONE_FIXED_LIMITS_INIT : FIXED_LIMITS_INIT,   // fixed axis limits (toggle)
  viewFixed: null,          // mode the view goal was last set in
  lastVerts: new Map(),     // phasor n -> displayed end vertex (data)
  trace: { on: false, segs: [], lastK: null, count: 0 },   // segs: [{ k, pts: [[re, im], ...] }]
  scene: null,
};
Object.defineProperty(state, "D", { get: () => state.rings[state.sel].D });   // the selected ring's detuning
const selRing = () => state.rings[state.sel];

// rings: [{ D (GHz), gi, ge, sel }]
function computeModel(rings, beta, k) {
  const cb = Physics.combRings(beta, rings.map((r) => ({ Delta: 2 * Math.PI * r.D, gi: r.gi, ge: r.ge })), OMEGA, N_TRUNC);
  const pairs = Physics.beatnotes(cb, k);
  let bmax = 0, sumAbs = 0, Bre = 0, Bim = 0;
  for (const { b } of pairs) {
    const a = Math.hypot(b[0], b[1]);
    bmax = Math.max(bmax, a); sumAbs += a; Bre += b[0]; Bim += b[1];
  }
  const B0 = Physics.harmonic(cb, 0)[0];
  return { cb, pairs, bmax, sumAbs, B: [Bre, Bim], B0, rings, beta, k };
}

function segmentsOverlap(a0, a1, b0, b1, distTol) {
  const ax = a1[0] - a0[0], ay = a1[1] - a0[1], La = Math.hypot(ax, ay);
  const bx = b1[0] - b0[0], by = b1[1] - b0[1], Lb = Math.hypot(bx, by);
  if (La === 0 || Lb === 0) return false;
  const ux = ax / La, uy = ay / La;
  if (Math.abs(ux * (by / Lb) - uy * (bx / Lb)) > OVERLAP_ANGLE_TOL) return false;
  const rel = [b0, b1].map((p) => {
    const dx = p[0] - a0[0], dy = p[1] - a0[1];
    return [dx * ux + dy * uy, -dx * uy + dy * ux];
  });
  if (Math.max(Math.abs(rel[0][1]), Math.abs(rel[1][1])) > distTol) return false;
  const s0 = Math.min(rel[0][0], rel[1][0]), s1 = Math.max(rel[0][0], rel[1][0]);
  return Math.min(s1, La) - Math.max(s0, 0) > distTol;
}

function update(dt) {
  for (const r of state.rings) r.D.step(dt);
  state.beta.step(dt);
  let busy = state.rings.some((r) => r.D.busy(1e-4)) || state.beta.busy(1e-5);

  const beta = clamp(state.beta.x, BETA_MIN, betaMax);
  const m = computeModel(state.rings.map((r, i) => ({ D: r.D.x, gi: r.gi, ge: r.ge, sel: i === state.sel })),
                         beta, state.k);

  // --- colour ramp range: outermost order with significant unfiltered power ---
  let nSig = COLOR_N_FLOOR;
  for (let i = 0; i < m.cb.n.length; i++) {
    if (m.cb.J[i] ** 2 > COLOR_SIG_POWER) nSig = Math.max(nSig, Math.abs(m.cb.n[i]));
  }
  state.colorN = state.colorN == null ? nSig : approach(state.colorN, nSig, dt, COLOR_RESCALE_TAU_S);
  if (Math.abs(state.colorN - nSig) > 1e-3) busy = true;

  // --- phasor chain (data coordinates), with harmonic-change morph ---
  let e = 1, snap = null;
  if (state.morph) {
    state.morph.t += dt;
    const p = REDUCED_MOTION ? 1 : clamp(state.morph.t / MORPH_DURATION_S, 0, 1);
    e = easeInOutCubic(p);
    snap = state.morph.snap;
    if (p >= 1) state.morph = null; else busy = true;
  }
  const verts = new Map();
  let x = 0, y = 0;
  for (const { n, b } of m.pairs) {
    x += b[0]; y += b[1];
    const s = snap && snap.get(n);
    verts.set(n, s ? [lerp(s[0], x, e), lerp(s[1], y, e)] : [x, y]);
  }
  state.lastVerts = verts;

  // --- arrow opacity (fade in / out across the skip threshold) ---
  const arrows = [];
  let prev = [0, 0];
  const anyVisible = m.pairs.some(({ b }) => Math.hypot(b[0], b[1]) >= PHASOR_MIN_LEN);
  for (const { n, b } of m.pairs) {
    const len = Math.hypot(b[0], b[1]);
    const headOnly = !anyVisible && n === m.k;      // nothing visible: keep the (carrier, +k) beatnote's arrowhead
    const tgt = len >= PHASOR_MIN_LEN || headOnly ? 1 : 0;
    const cur = state.alpha.has(n) ? state.alpha.get(n) : (state.morph ? 0 : tgt);
    const a = approach(cur, tgt, dt, FADE_TAU_S);
    if (Math.abs(a - tgt) > 1e-3) busy = true;
    state.alpha.set(n, a);
    const p1 = verts.get(n);
    if (a > 0.004) {
      const key = PHASOR_COLOR_BY === "lower" ? n - m.k : PHASOR_COLOR_BY === "center" ? n - m.k / 2 : n;
      const arrow = { n, p0: prev, p1, ckey: key, alpha: a * PHASOR_ALPHA };
      if (headOnly) arrow.headDir = len > 0 ? [b[0] / len, b[1] / len] : [1, 0];
      arrows.push(arrow);
    }
    prev = p1;
  }
  const Bp = [x, y];

  // --- view: follow the chain, zoom out at once, zoom in only when well inside ---
  let xmin = 0, xmax = 0, ymin = 0, ymax = 0;
  for (const a of arrows) {
    if (a.alpha < 0.02) continue;
    for (const p of [a.p0, a.p1]) {
      xmin = Math.min(xmin, p[0]); xmax = Math.max(xmax, p[0]);
      ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]);
    }
  }
  if (SHOW_RESULTANT) { xmin = Math.min(xmin, Bp[0]); xmax = Math.max(xmax, Bp[0]);
                        ymin = Math.min(ymin, Bp[1]); ymax = Math.max(ymax, Bp[1]); }
  const track = document.documentElement.dataset.layout === "portrait";   // phone: tight tracking
  let halfT;
  if (track) {                                  // phone: discrete origin-centred levels
    const ext = Math.max(-xmin, xmax, -ymin, ymax), lv = PHONE_PH_LEVELS;
    let i = clamp(state.phLevel ?? 0, 0, lv.length - 1);
    while (i < lv.length - 1 && ext > PHONE_PH_OUT_FRAC * lv[i]) i++;
    while (i > 0 && ext < PHONE_PH_IN_FRAC * lv[i - 1]) i--;
    state.phLevel = i;
    halfT = lv[i];
  } else {
    halfT = Math.max(Math.max(xmax - xmin, ymax - ymin) / 2 * (1 + 2 * PHASOR_PAD_FRAC), 1e-6);
  }
  const cxT = track ? 0 : (xmin + xmax) / 2, cyT = track ? 0 : (ymin + ymax) / 2;
  // fixed mode: centre on the origin, half-width FIXED_PHASOR_HALF
  const cxG = state.fixed ? 0 : cxT, cyG = state.fixed ? 0 : cyT;
  const halfG = state.fixed ? FIXED_PHASOR_HALF : halfT;
  if (!state.view) state.view = { cx: cxG, cy: cyG, half: halfG, goal: halfG };
  const v = state.view;
  if (track && state.zoomPick != null) v.goal = state.zoomPick;   // phone: level tapped in the zoom selector
  else if (state.viewFixed !== state.fixed) { v.goal = halfG; state.viewFixed = state.fixed; }
  else if (state.fixed) v.goal = halfG;
  else if (track || halfT > v.goal || halfT < VIEW_SHRINK_FRAC * v.goal) v.goal = halfT;
  v.half = approach(v.half, v.goal, dt, VIEW_TAU_S);
  v.cx = approach(v.cx, cxG, dt, VIEW_TAU_S);
  v.cy = approach(v.cy, cyG, dt, VIEW_TAU_S);
  const vt = 1e-3 * v.half;
  if (Math.abs(v.half - v.goal) > vt || Math.abs(v.cx - cxG) > vt || Math.abs(v.cy - cyG) > vt) busy = true;
  const view = currentView(v);
  recordTrace(m.k, m.B, beta);

  // --- overlap offsets (px), smoothed ---
  const toPx = (p) => [PH.L + (p[0] - view.x0) * view.scale, PH.T + (view.y1 - p[1]) * view.scale];
  const placed = [];
  for (const a of arrows) {
    const q0 = toPx(a.p0), q1 = toPx(a.p1);
    const used = new Set(placed.filter((pl) => segmentsOverlap(pl.q0, pl.q1, q0, q1, OVERLAP_DIST_FRAC * PH.S))
                               .map((pl) => pl.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    placed.push({ q0, q1, slot });
    let tgt = [0, 0];
    const L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
    if (slot > 0 && L > 0) {
      let ux = (q1[0] - q0[0]) / L, uy = (q1[1] - q0[1]) / L;
      if (ux < -1e-12 || (Math.abs(ux) <= 1e-12 && uy < 0)) { ux = -ux; uy = -uy; }
      const mlt = Math.ceil(slot / 2) * (slot % 2 ? 1 : -1);
      tgt = [-uy * mlt * OVERLAP_OFFSET_PX, ux * mlt * OVERLAP_OFFSET_PX];
    }
    const cur = state.offsets.get(a.n) || tgt;
    const off = [approach(cur[0], tgt[0], dt, FADE_TAU_S), approach(cur[1], tgt[1], dt, FADE_TAU_S)];
    if (Math.abs(off[0] - tgt[0]) + Math.abs(off[1] - tgt[1]) > 0.05) busy = true;
    state.offsets.set(a.n, off);
    a.off = off;
  }

  // --- comb lines ---
  const lines = [];
  let J2max = 0;
  for (let i = 0; i < m.cb.n.length; i++) {
    const n = m.cb.n[i], f = n * F_MOD_GHZ;
    if (Math.abs(f) > SPEC_HALF_SPAN_GHZ + 1e-9) continue;
    const J2 = m.cb.J[i] ** 2, c = m.cb.c[i], c2 = c[0] * c[0] + c[1] * c[1];
    const tgt = J2 > SPEC_MIN_POWER ? 1 : 0;
    const cur = state.combAlpha.has(n) ? state.combAlpha.get(n) : tgt;
    const a = approach(cur, tgt, dt, FADE_TAU_S);
    if (Math.abs(a - tgt) > 1e-3) busy = true;
    state.combAlpha.set(n, a);
    J2max = Math.max(J2max, J2);
    if (a > 0.004) lines.push({ n, f, J2, c2, alpha: a });
  }
  const combFixed = COMB_FOLLOWS_FIX && state.fixed;
  const yTgt = combFixed ? FIXED_COMB_YLIM[1] : Math.max(COMB_TRACK_MIN_YMAX, COMB_TRACK_PAD * J2max);
  state.ymax = state.ymax == null ? yTgt : approach(state.ymax, yTgt, dt, VIEW_TAU_S);
  if (Math.abs(state.ymax - yTgt) > 1e-4) busy = true;

  state.scene = {
    spec: { rings: m.rings, lines, ymax: SPEC_YLIM ? SPEC_YLIM[1] : state.ymax,
            ymin: SPEC_YLIM ? SPEC_YLIM[0] : combFixed ? FIXED_COMB_YLIM[0] : 0 },
    ph: { view, arrows, Bp, half: state.view.goal, showResultant: SHOW_RESULTANT && m.sumAbs > 0 &&
          Math.hypot(m.B[0], m.B[1]) >= ZERO_TOL_REL * m.sumAbs, k: m.k },
    model: m,
  };
  // --- hover highlight weights (ease in / out / cross-fade between arrows) ---
  if (state.hoverN != null && !state.hl.has(state.hoverN)) state.hl.set(state.hoverN, 0);
  for (const [n, w] of state.hl) {
    const t = n === state.hoverN ? 1 : 0;
    const w2 = approach(w, t, dt, HOVER_FADE_TAU_S);
    if (t === 0 && w2 < 2e-3) { state.hl.delete(n); continue; }
    if (Math.abs(w2 - t) > 2e-3) busy = true;
    state.hl.set(n, w2);
  }

  // comb-plot marker progress: linear in time so the stages (risers, then bracket) read clearly
  if (state.hoverN != null && !state.hlc.has(state.hoverN)) state.hlc.set(state.hoverN, 0);
  for (const [n, p] of state.hlc) {
    const on = n === state.hoverN;
    const p2 = REDUCED_MOTION ? (on ? 1 : 0)
      : clamp(p + (on ? dt / HOVER_COMB_IN_S : -dt / HOVER_COMB_OUT_S), 0, 1);
    if (!on && p2 <= 0) { state.hlc.delete(n); continue; }
    if (on ? p2 < 1 : true) busy = true;
    state.hlc.set(n, p2);
  }

  return busy;
}

// trace mode is desktop only: on the phone nothing is recorded or drawn (the trace is kept)
function traceActive() { return state.trace.on && document.documentElement.dataset.layout !== "portrait"; }
// the parameters D_k depends on, this frame; in-between frames are interpolated from these
// (detunings and beta linearly, the decay rates logarithmically)
function traceParams(beta) {
  return { beta, rings: state.rings.map((r) => ({ D: r.D.x, gi: r.gi, ge: r.ge })) };
}
function lerpParams(a, b, u) {
  const lg = (x, y) => x * Math.pow(y / x, u);
  return { beta: lerp(a.beta, b.beta, u),
           rings: a.rings.map((r, i) => ({ D: lerp(r.D, b.rings[i].D, u), gi: lg(r.gi, b.rings[i].gi),
                                           ge: lg(r.ge, b.rings[i].ge) })) };
}
function recordTrace(k, B, beta) {
  if (!traceActive()) { state.trace.prev = null; return; }
  const t = state.trace, P = traceParams(beta);
  const prev = t.prev;
  t.prev = { k, P, B: [B[0], B[1]] };
  if (t.lastK !== k) { t.segs.push({ k, pts: [] }); t.lastK = k; }   // new harmonic: a new piece
  const seg = t.segs[t.segs.length - 1];
  const minStep = TRACE_MIN_STEP_FRAC * state.view.goal, fill = TRACE_FILL_STEP_FRAC * state.view.goal;
  const push = (q) => {
    const last = seg.pts[seg.pts.length - 1];
    if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < minStep) return;
    seg.pts.push([q[0], q[1]]); t.count++;
  };
  // fill in between last frame and this one when the tip jumped (same harmonic and set of rings)
  const fillBetween = (Pa, Ba, Pb, Bb, depth) => {
    if (depth >= TRACE_FILL_MAX_DEPTH || Math.hypot(Bb[0] - Ba[0], Bb[1] - Ba[1]) <= fill) return;
    const Pm = lerpParams(Pa, Pb, 0.5);
    const Bm = computeModel(Pm.rings, Pm.beta, k).B;
    fillBetween(Pa, Ba, Pm, Bm, depth + 1);
    push(Bm);
    fillBetween(Pm, Bm, Pb, Bb, depth + 1);
  };
  if (prev && prev.k === k && prev.P.rings.length === P.rings.length && seg.pts.length) {
    fillBetween(prev.P, prev.B, P, B, 0);
  }
  push(B);
  if (t.count <= TRACE_MAX_POINTS) return;
  const drop = Math.ceil(TRACE_MAX_POINTS / 10);       // drop the oldest tenth at once
  while (t.count > TRACE_MAX_POINTS - drop && t.segs.length) {
    const s0 = t.segs[0], n = Math.min(s0.pts.length, t.count - (TRACE_MAX_POINTS - drop));
    s0.pts.splice(0, n); t.count -= n;
    if (!s0.pts.length) t.segs.shift();
  }
  if (!t.segs.length) t.lastK = null;
}
function clearTrace() {
  const t = state.trace;
  t.segs = []; t.lastK = null; t.count = 0; t.prev = null;
}

function currentView(v) {
  let x0 = v.cx - v.half, x1 = v.cx + v.half, y0 = v.cy - v.half, y1 = v.cy + v.half;
  if (PHASOR_XLIM) [x0, x1] = PHASOR_XLIM;
  if (PHASOR_YLIM) [y0, y1] = PHASOR_YLIM;
  const scale = Math.min(PH.S / (x1 - x0), PH.S / (y1 - y0));
  return { x0, x1, y0, y1, scale };
}

// =============================================================================
// RENDERING (SVG strings; pub = no axis labels and no tick labels)
// =============================================================================

function axesFrame(x, y, w, h) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${TH.axes}" stroke-width="${AXES_LW}"/>`;
}
function tickLine(x1, y1, x2, y2) {
  return `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${TH.axes}" stroke-width="${TICK_W}" stroke-linecap="round"/>`;
}
function text(x, y, s, anchor = "middle", extra = "", size = FONT_PX) {
  return `<text x="${r2(x)}" y="${r2(y)}" text-anchor="${anchor}" font-size="${size}" fill="${TH.text}" ${extra}>${s}</text>`;
}
function vLabel(x, y, s) {
  return `<text transform="translate(${r2(x)},${r2(y)}) rotate(-90)" text-anchor="middle" font-size="${FONT_PX}" fill="${TH.text}">${s}</text>`;
}
// rotated label over two lines (first line further from the axis)
function vLabel2(x, y, l1, l2, lead = 18) {
  return vLabel(x - lead / 2, y, l1) + vLabel(x + lead / 2, y, l2);
}
// subscript s, then return to the baseline for the text `after`
const SUB = (s, after) => `<tspan font-size="${FONT_PX * 0.72}" dy="4">${s}</tspan><tspan dy="-4">${after}</tspan>`;
const SUP = (s) => `<tspan font-size="${FONT_PX * 0.72}" dy="-6">${s}</tspan>`;

function renderSpectrum(sc, pub, id, hv = null) {
  const g = SPEC, X = SPEC_HALF_SPAN_GHZ;
  const xs = (f) => g.L + ((f + X) / (2 * X)) * g.PW;
  const layers = { grid: "", resonance: "", curves: "", stems: "", bars: "", hover: "", frame: "" };
  const overlay = g.T2H === 0;          // phone: |t|^2 drawn on the comb axes
  const combAx = { name: "comb", top: g.COMB_TOP, h: g.COMBH, ylim: [sc.ymin, sc.ymax] };
  const padLim = (lim) => {                       // phone: keep the end ticks off the frame
    if (layoutMode() !== "portrait") return lim;
    const d = PHONE_SMALL_PANEL_PAD * (lim[1] - lim[0]);
    return [lim[0] - d, lim[1] + d];
  };
  // phase axis: each over-coupled ring adds 2 pi across the span
  const nOver = Math.max(1, sc.rings.filter((r) => r.ge > r.gi).length);
  const argTop = 2 * Math.PI * nOver;
  const argAx = { name: "arg", top: g.ARG_TOP, h: g.ARGH,
                  ylim: padLim([ARG_YLIM[0], argTop + (ARG_YLIM[1] - 2 * Math.PI)]) };
  const t2Ax = overlay ? combAx : { name: "t2", top: g.T2_TOP, h: g.T2H, ylim: padLim(T2_YLIM) };
  const axesList = overlay ? [combAx, argAx] : [t2Ax, combAx, argAx];
  const ys = (ax, v) => ax.top + (1 - (v - ax.ylim[0]) / (ax.ylim[1] - ax.ylim[0])) * ax.h;
  let defs = "";
  for (const ax of axesList) {
    const pad = ax.name === "comb" ? AFTER_BALL_R + 2 : 0;   // a line at the top limit keeps its whole ball
    defs += `<clipPath id="${id}-clip-${ax.name}"><rect x="${g.L}" y="${ax.top - pad}" width="${g.PW}" height="${ax.h + pad}"/></clipPath>`;
  }

  // transmission curves of all the rings together (from the displayed detunings)
  const NPTS = 500;
  const rr = sc.rings.map((r) => ({ Delta: 2 * Math.PI * r.D, gi: r.gi, ge: r.ge }));
  let dT2 = "", dArg = "";
  for (let i = 0; i < NPTS; i++) {
    const f = -X + (2 * X * i) / (NPTS - 1);
    const t = Physics.transmissionRings(2 * Math.PI * f, rr);
    const ph = Physics.transmissionPhaseRings(2 * Math.PI * f, rr);
    dT2 += `${i ? "L" : "M"}${r2(xs(f))},${r2(ys(t2Ax, t[0] * t[0] + t[1] * t[1]))}`;
    dArg += `${i ? "L" : "M"}${r2(xs(f))},${r2(ys(argAx, ph))}`;
  }
  layers.curves +=
    `<path d="${dT2}" fill="none" stroke="${TH.t2}" stroke-opacity="${T2_ALPHA}" stroke-width="${T2_LW}" stroke-dasharray="${T2_DASH}" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#${id}-clip-${t2Ax.name})"/>` +
    `<path d="${dArg}" fill="none" stroke="${TH.arg}" stroke-opacity="${ARG_ALPHA}" stroke-width="${ARG_LW}" stroke-dasharray="${ARG_DASH}" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#${id}-clip-arg)"/>`;

  // resonance markers in the comb axes, one per ring (the selected one stronger when there are several)
  const comb = combAx;
  for (const ring of sc.rings) {
    const fr = -ring.D;
    if (Math.abs(fr) > X) continue;
    const a = RES_LINE_ALPHA * (hv && !pub ? 1 - hv.g : 1) * (sc.rings.length > 1 && !ring.sel ? RES_LINE_UNSELECTED_FRAC : 1);
    layers.resonance += `<line x1="${r2(xs(fr))}" y1="${comb.top}" x2="${r2(xs(fr))}" y2="${comb.top + comb.h}" stroke="${TH.resLine}" stroke-opacity="${r2(a)}" stroke-width="${RES_LINE_LW}" stroke-dasharray="${RES_LINE_DASH}" stroke-linecap="round"/>`;
  }

  // comb: filtered ball-and-stick, plus a bar at the pre-ring power
  const base = ys(comb, comb.ylim[0]);
  const halfBar = 0.5 * BEFORE_BAR_WIDTH_FRAC * F_MOD_GHZ;
  for (const ln of sc.lines) {
    const color = lineColor(ln.n);
    const x = xs(ln.f), yc = ys(comb, ln.c2), yJ = ys(comb, ln.J2);
    const dim = hv ? hv.lineFac(ln.n) : 1;
    layers.stems +=
      `<g opacity="${r2(ln.alpha * dim)}" clip-path="url(#${id}-clip-comb)">` +
      `<line x1="${r2(x)}" y1="${r2(base)}" x2="${r2(x)}" y2="${r2(yc)}" stroke="${color}" stroke-opacity="${AFTER_STEM_ALPHA}" stroke-width="${AFTER_STEM_LW}" stroke-linecap="round"/>` +
      `<circle cx="${r2(x)}" cy="${r2(yc)}" r="${AFTER_BALL_R}" fill="${color}" fill-opacity="${AFTER_BALL_FACE_ALPHA}" stroke="${color}" stroke-opacity="${AFTER_BALL_EDGE_ALPHA}"/></g>`;
    layers.bars +=
      `<line x1="${r2(xs(ln.f - halfBar))}" y1="${r2(yJ)}" x2="${r2(xs(ln.f + halfBar))}" y2="${r2(yJ)}" stroke="${BEFORE_BAR_COLOR || color}" stroke-opacity="${r2(BEFORE_BAR_ALPHA * ln.alpha * (hv ? 1 - hv.g : 1))}" stroke-width="${BEFORE_BAR_LW}" stroke-linecap="round" clip-path="url(#${id}-clip-comb)"/>`;
  }

  // hovered beatnote(s): dashed risers grow up out of the two comb lines to just above the
  // highest unfiltered-comb bar, then a bracket draws outward from the middle to join them
  if (hv && !pub) {
    const topBar = sc.lines.reduce((mx, ln) => (ln.alpha > 0.05 ? Math.max(mx, ln.J2) : mx), 0);
    const level = Math.max(comb.top + 4, ys(comb, topBar) - HOVER_BRACKET_GAP_PX);
    for (const [hi, h] of hv.combList.entries()) {
      const rise = easeInOutCubic(clamp(h.p / HOVER_RISE_FRAC, 0, 1));
      const draw = easeInOutCubic(clamp((h.p - HOVER_RISE_FRAC) / (1 - HOVER_RISE_FRAC), 0, 1));
      const xl = xs(h.m * F_MOD_GHZ), xr = xs(h.n * F_MOD_GHZ);      // lower (red) and upper line
      const r = Math.min(HOVER_BRACKET_CORNER_PX, Math.abs(xr - xl) / 4);
      const riserTop = level + r + HOVER_BRACKET_END_GAP_PX[layoutMode()];   // just below the bracket's ends
      let g2 = "";
      for (const [x, pw, j] of [[xl, h.pm, h.m], [xr, h.pn, h.n]]) {
        const y0 = ys(comb, pw) - AFTER_BALL_R - 3;
        const y1 = y0 + (Math.min(riserTop, y0) - y0) * rise;
        if (y0 - y1 > 0.5) {
          // drawn from the tip down, so the dash pattern always starts with a dash at the tip
          g2 += `<line x1="${r2(x)}" y1="${r2(y1)}" x2="${r2(x)}" y2="${r2(y0)}" stroke="${lineColor(j)}" ` +
                `stroke-width="${HOVER_RISER_LW}" stroke-dasharray="${HOVER_RISER_DASH}" stroke-linecap="round"/>`;
        }
      }
      if (draw > 0.001) {
        // two halves drawn from the centre outward, each ending in a rounded corner turning down;
        // the stroke runs continuously from the lower line's colour to the upper line's colour
        const cx = (xl + xr) / 2, gid = `${id}-brg-${hi}`;
        g2 += `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${r2(xl)}" y1="0" x2="${r2(xr)}" y2="0">` +
              `<stop offset="0" stop-color="${lineColor(h.m)}"/><stop offset="1" stop-color="${lineColor(h.n)}"/></linearGradient></defs>`;
        const half = (xe, sgn) =>
          `<path d="M${r2(cx)},${r2(level)} L${r2(xe - sgn * r)},${r2(level)} Q${r2(xe)},${r2(level)} ${r2(xe)},${r2(level + r)}" ` +
          `pathLength="1" stroke-dasharray="${r2(draw)} 1" fill="none" stroke="url(#${gid})" ` +
          `stroke-width="${HOVER_BRACKET_LW}" stroke-linecap="round" stroke-linejoin="round"/>`;
        g2 += half(xl, -1) + half(xr, 1);
      }
      layers.hover += `<g opacity="${r2(Math.min(1, h.p / 0.08))}" clip-path="url(#${id}-clip-comb)">${g2}</g>`;
    }
  }

  // axes, ticks, labels
  const xticks = [];
  for (let f = Math.ceil(-X / 5) * 5; f <= X + 1e-9; f += 5) xticks.push(f);
  for (const ax of axesList) {
    layers.frame += axesFrame(g.L, ax.top, g.PW, ax.h);
    for (const f of xticks) {
      layers.frame += tickLine(xs(f), ax.top + ax.h, xs(f), ax.top + ax.h - TICK_LEN);
      if (GRID_SPECTRUM) layers.grid += `<line x1="${r2(xs(f))}" y1="${ax.top}" x2="${r2(xs(f))}" y2="${ax.top + ax.h}" stroke="${TH.grid}" stroke-opacity="${GRID_ALPHA}" stroke-width="${GRID_LW}"/>`;
    }
    let yt;
    if (ax.name === "t2") yt = [[0, "0"], [0.5, "0.5"], [1, "1"]];
    else if (ax.name === "arg") {
      yt = nOver === 1 ? [[0, "0"], [Math.PI, "\u03c0"], [2 * Math.PI, "2\u03c0"]]
        : Array.from({ length: nOver + 1 }, (_, j) => [2 * Math.PI * j, j ? `${2 * j}\u03c0` : "0"]);
    }
    else {
      const st = niceStep(ax.ylim[1] - ax.ylim[0], 4);
      yt = [];
      for (let v = Math.ceil(ax.ylim[0] / st) * st; v <= ax.ylim[1] + 1e-12; v += st) yt.push([v, fmtTick(v, st)]);
    }
    for (const [v, lab] of yt) {
      const yy = ys(ax, v);
      layers.frame += tickLine(g.L, yy, g.L + TICK_LEN, yy);
      if (GRID_SPECTRUM) layers.grid += `<line x1="${g.L}" y1="${r2(yy)}" x2="${g.L + g.PW}" y2="${r2(yy)}" stroke="${TH.grid}" stroke-opacity="${GRID_ALPHA}" stroke-width="${GRID_LW}"/>`;
      // a comb label on the top edge would collide with the |t|^2 axis's "0" just above
      const onTopEdge = !overlay && ax.name === "comb" && yy - ax.top < 8;
      if (!pub && !onTopEdge) layers.frame += text(g.L - 9, yy + 0.33 * g.TICK_PX, lab, "end", "", g.TICK_PX);
    }
  }
  if (!pub) {
    for (const f of xticks) {
      if (SPEC.PW < 280 && Math.abs(f) % 10 !== 0) continue;   // narrow panel: label every other tick
      layers.frame += text(xs(f), argAx.top + argAx.h + 6 + g.TICK_PX, fmtTick(f, 5), "middle", "", g.TICK_PX);
    }
    layers.frame += text(g.L + g.PW / 2, g.H - g.XLAB_DY, "Detuning from carrier");
    const shortPanels = g.T2H > 0 && g.T2H < 80;   // phone: panels too short for two-word labels
    if (!overlay && shortPanels) layers.frame += vLabel(30, g.T2_TOP + g.T2H / 2, "Power");
    else if (!overlay) layers.frame += vLabel2(24, g.T2_TOP + g.T2H / 2, "Power", "transmission");
    if (overlay) layers.frame += vLabel2(24, g.COMB_TOP + g.COMBH / 2, "Comb-line power,", "transmission");
    else layers.frame += vLabel(shortPanels ? 30 : 24, g.COMB_TOP + g.COMBH / 2, shortPanels ? "Comb lines" : "Comb-line power");
    if (overlay || shortPanels) layers.frame += vLabel(30, g.ARG_TOP + g.ARGH / 2, "Phase");
    else layers.frame += vLabel2(24, g.ARG_TOP + g.ARGH / 2, "Phase", "transmission");
  }
  return `<defs>${defs}</defs>` + Z_ORDER_SPECTRUM.map((k) => layers[k]).join("");
}

function arrowPolygon(q0, q1, lw) {
  const L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
  if (L === 0) return "";
  const ux = (q1[0] - q0[0]) / L, uy = (q1[1] - q0[1]) / L, vx = -uy, vy = ux;
  const w = lw / 2, h = HEAD_LEN_PER_LW * lw, hw = HEAD_WIDTH_RATIO * h;
  const bx = q1[0] - h * ux, by = q1[1] - h * uy;
  let pts;
  if (L > h) {
    pts = [[bx + w * vx, by + w * vy], [bx + hw * vx, by + hw * vy], q1,
           [bx - hw * vx, by - hw * vy], [bx - w * vx, by - w * vy]];
    for (let i = 11; i >= 0; i--) {            // round tail cap
      const th = Math.PI / 2 + (Math.PI * i) / 11;
      pts.push([q0[0] + w * (Math.cos(th) * ux + Math.sin(th) * vx),
                q0[1] + w * (Math.cos(th) * uy + Math.sin(th) * vy)]);
    }
  } else {
    pts = [[bx + hw * vx, by + hw * vy], q1, [bx - hw * vx, by - hw * vy]];
  }
  return pts.map((p) => `${r2(p[0])},${r2(p[1])}`).join(" ");
}

function renderPhasor(sc, pub, id, hv = null) {
  const { view } = sc;
  const X = (x) => PH.L + (x - view.x0) * view.scale;
  const Y = (y) => PH.T + (view.y1 - y) * view.scale;
  const layers = { outside: "", grid: "", origin: "", unit: "", trace: "", arrows: "", resultant: "", frame: "" };
  const x1px = PH.L + PH.S, y1px = PH.T + PH.S;
  const defs = `<clipPath id="${id}-clip-ph"><rect x="${PH.L}" y="${PH.T}" width="${PH.S}" height="${PH.S}"/></clipPath>`;

  const step = niceStep(Math.max(view.x1 - view.x0, view.y1 - view.y0), 5);
  if (!PH.INSIDE) {
    for (let v = Math.ceil(view.x0 / step) * step; v <= view.x1 + 1e-12 * step; v += step) {
      const xx = X(v);
      if (xx < PH.L - 0.5 || xx > x1px + 0.5) continue;
      if (GRID_PHASOR) layers.grid += `<line x1="${r2(xx)}" y1="${PH.T}" x2="${r2(xx)}" y2="${y1px}" stroke="${TH.grid}" stroke-opacity="${GRID_ALPHA}" stroke-width="${GRID_LW}"/>`;
      layers.frame += tickLine(xx, y1px, xx, y1px - TICK_LEN);
      if (!pub) layers.frame += text(xx, y1px + 21, fmtTick(v, step));
    }
    for (let v = Math.ceil(view.y0 / step) * step; v <= view.y1 + 1e-12 * step; v += step) {
      const yy = Y(v);
      if (yy < PH.T - 0.5 || yy > y1px + 0.5) continue;
      if (GRID_PHASOR) layers.grid += `<line x1="${PH.L}" y1="${r2(yy)}" x2="${x1px}" y2="${r2(yy)}" stroke="${TH.grid}" stroke-opacity="${GRID_ALPHA}" stroke-width="${GRID_LW}"/>`;
      layers.frame += tickLine(PH.L, yy, PH.L + TICK_LEN, yy);
      // skip the label on the bottom edge: it would collide with the first x label in the corner
      if (!pub && yy < y1px - 4) layers.frame += text(PH.L - 9, yy + 5, fmtTick(v, step), "end");
    }
  } else if (!pub) {
    // phone: no ticks; the limits are written at the bottom-left, bottom-right and top-left corners
    const tp = PH.TICK_PX, h = sc.half;
    const fmt = (v) => minus(String(+v.toPrecision(3)));
    const lab = (x, y, s, anchor) => text(x, y, s, anchor, "", tp);
    layers.frame += lab(PH.L - 4, y1px + tp + 2, fmt(-h), "end");            // (-h, -h)
    layers.frame += lab(x1px, y1px + tp + 2, fmt(h), "middle");              // x = +h
    layers.frame += lab(PH.L - 4, PH.T + 0.7 * tp, fmt(h), "end");           // y = +h
  }
  const ox = X(0), oy = Y(0);
  if (ox >= PH.L && ox <= x1px) layers.origin += `<line x1="${r2(ox)}" y1="${PH.T}" x2="${r2(ox)}" y2="${y1px}" stroke="${TH.origin}" stroke-opacity="${ORIGIN_LINE_ALPHA}" stroke-width="${ORIGIN_LINE_LW}"/>`;
  if (oy >= PH.T && oy <= y1px) layers.origin += `<line x1="${PH.L}" y1="${r2(oy)}" x2="${x1px}" y2="${r2(oy)}" stroke="${TH.origin}" stroke-opacity="${ORIGIN_LINE_ALPHA}" stroke-width="${ORIGIN_LINE_LW}"/>`;

  if (OUTSIDE_SHADE_ON && (PH.INSIDE || state.fixed)) {
    const halfNow = (view.x1 - view.x0) / 2, [f0, f1] = OUTSIDE_SHADE_FADE;
    const f = clamp((halfNow - f0) / (f1 - f0), 0, 1);
    if (f > 0) {
      const mode = TH === THEMES.dark ? "dark" : "light", R = view.scale, cx = X(0), cy = Y(0);
      layers.outside += `<path fill-rule="evenodd" fill="${OUTSIDE_SHADE_COLOR[mode]}" fill-opacity="${(f * OUTSIDE_SHADE_ALPHA[mode]).toFixed(3)}" d="M${PH.L} ${PH.T}h${PH.S}v${PH.S}h${-PH.S}Z M${r2(cx - R)} ${r2(cy)}a${r2(R)} ${r2(R)} 0 1 0 ${r2(2 * R)} 0a${r2(R)} ${r2(R)} 0 1 0 ${r2(-2 * R)} 0Z"/>`;
    }
  }
  if (UNIT_CIRCLE_ON) {
    layers.unit += `<circle cx="${r2(X(0))}" cy="${r2(Y(0))}" r="${r2(view.scale)}" fill="none" stroke="${TH.unitCircle}" stroke-opacity="${UNIT_CIRCLE_ALPHA}" stroke-width="${UNIT_CIRCLE_LW}" stroke-dasharray="${UNIT_CIRCLE_DASH}"/>`;
  }
  if (traceActive()) {
    const lastOf = new Map();                        // harmonic -> its newest point (for the label)
    for (const sg of state.trace.segs) {
      let d = "", px = null, py = null;
      for (const p of sg.pts) {
        const qx = X(p[0]), qy = Y(p[1]);
        if (px != null && Math.hypot(qx - px, qy - py) < TRACE_DRAW_MIN_PX) continue;
        d += `${d ? "L" : "M"}${r2(qx)} ${r2(qy)}`; px = qx; py = qy;
      }
      const lp = sg.pts[sg.pts.length - 1];
      if (lp) lastOf.set(sg.k, lp);
      if (!d.includes("L")) continue;
      const a = sg.k === sc.k ? TRACE_ALPHA : TRACE_OTHER_ALPHA;
      layers.trace += `<path d="${d}" fill="none" stroke="${TH.trace}" stroke-opacity="${a}" stroke-width="${TRACE_LW}" ` +
        `stroke-linejoin="round" stroke-linecap="round"${TRACE_DASH ? ` stroke-dasharray="${TRACE_DASH}"` : ""}/>`;
    }
    for (const [k, p] of lastOf) {                   // name the traces of the other harmonics
      if (k === sc.k) continue;
      layers.trace += text(X(p[0]) + 6, Y(p[1]) - 6, `<tspan font-style="italic">D</tspan>${SUB(k, "")}`, "start",
        `fill-opacity="${Math.min(1, 2 * TRACE_OTHER_ALPHA)}" style="fill:${TH.trace}"`);
    }
  }
  let hits = "";
  for (const a of sc.arrows) {
    const q0 = [X(a.p0[0]) + a.off[0], Y(a.p0[1]) + a.off[1]];
    const q1 = [X(a.p1[0]) + a.off[0], Y(a.p1[1]) + a.off[1]];
    const h = HEAD_LEN_PER_LW * PHASOR_LW;          // head-only arrow: a bare head ending at p1
    const pts = a.headDir
      ? arrowPolygon([q1[0] - h * a.headDir[0], q1[1] + h * a.headDir[1]], q1, PHASOR_LW)
      : arrowPolygon(q0, q1, PHASOR_LW);
    const dim = hv ? hv.arrowFac(a.n) : 1;
    if (pts) layers.arrows += `<polygon points="${pts}" fill="${lineColor(a.ckey)}" fill-opacity="${r2(a.alpha * dim)}"/>`;
    if (!pub) {
      hits += a.headDir || Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) < 2
        ? `<circle data-n="${a.n}" cx="${r2(q1[0])}" cy="${r2(q1[1])}" r="${HOVER_HIT_PX / 2 + 2}" fill="transparent"/>`
        : `<line data-n="${a.n}" x1="${r2(q0[0])}" y1="${r2(q0[1])}" x2="${r2(q1[0])}" y2="${r2(q1[1])}" ` +
          `stroke="transparent" stroke-width="${HOVER_HIT_PX}" stroke-linecap="round"/>`;
    }
  }
  if (sc.showResultant) {
    const pts = arrowPolygon([X(0), Y(0)], [X(sc.Bp[0]), Y(sc.Bp[1])], RESULTANT_LW);
    if (pts) layers.resultant += `<polygon points="${pts}" fill="${TH.resultant}" fill-opacity="${RESULTANT_ALPHA}"/>`;
  }

  layers.frame += axesFrame(PH.L, PH.T, PH.S, PH.S);
  if (!pub) {
    const lab = `<tspan font-style="italic">D</tspan>${SUB(sc.k, "")}`;
    if (PH.INSIDE) {                     // axis names right against the axes
      layers.frame += text(PH.L + PH.S / 2, y1px + 18, `Re ${lab}`);
      layers.frame += vLabel(PH.L - 10, PH.T + PH.S / 2, `Im ${lab}`);
    } else {
      layers.frame += text(PH.L + PH.S / 2, PH.H - 12, `Re ${lab}`);
      layers.frame += vLabel(20, PH.T + PH.S / 2, `Im ${lab}`);
    }
  }
  return `<defs>${defs}</defs>` +
    `<g clip-path="url(#${id}-clip-ph)">${Z_ORDER_PHASOR.map((k) => layers[k]).join("")}</g>` +
    layers.frame + (hits ? `<g class="hits">${hits}</g>` : "");
}

// =============================================================================
// DOM: SLIDERS, HARMONIC PICKER, READOUTS, EXPORT
// =============================================================================

const svgSpec = document.getElementById("spec");
const svgPh = document.getElementById("phasor");
const readoutsEl = document.getElementById("readouts");

function createSlider(root, o) {
  // o: { vertical, min, max, step, value, toPos, fromPos, label, format, ariaLabel, onChange }
  root.innerHTML = `<div class="track"></div><div class="hit"></div>
    <div class="bubble"></div><div class="slider-label">${o.label}</div>
    <div class="thumb" role="slider" tabindex="0"></div>`;
  const track = root.querySelector(".track"), thumb = root.querySelector(".thumb");
  const bubble = root.querySelector(".bubble");
  thumb.setAttribute("aria-label", o.ariaLabel);
  function orient() {
    root.classList.toggle("vslider", !!o.vertical);
    root.classList.toggle("hslider", !o.vertical);
    thumb.setAttribute("aria-orientation", o.vertical ? "vertical" : "horizontal");
    for (const el of [thumb, bubble]) { el.style.top = ""; el.style.left = ""; }
  }
  thumb.setAttribute("aria-valuemin", o.min);
  thumb.setAttribute("aria-valuemax", o.max);
  let value = o.value;

  const quant = (v) => clamp(Math.round(v / o.step) * o.step, o.min, o.max);
  let editing = false;                 // the bubble holds an editor (o.onThumbDoubleTap): leave it alone
  function draw() {
    const p = o.toPos(value);
    if (o.vertical) { thumb.style.top = `${(1 - p) * 100}%`; bubble.style.top = `${(1 - p) * 100}%`; }
    else { thumb.style.left = `${p * 100}%`; bubble.style.left = `${p * 100}%`; }
    if (editing) return;
    bubble.innerHTML = o.format(value);
    thumb.setAttribute("aria-valuenow", value.toFixed(2));
    thumb.setAttribute("aria-valuetext", bubble.textContent);
  }
  function set(v) {
    const q = quant(v);
    if (q === value) return;
    value = q; draw(); o.onChange(value);
  }
  function posFromEvent(ev) {
    const r = track.getBoundingClientRect();
    return o.vertical ? clamp(1 - (ev.clientY - r.top) / r.height, 0, 1)
                      : clamp((ev.clientX - r.left) / r.width, 0, 1);
  }
  let dragging = false;
  // two presses on the thumb close together in time and place: o.onThumbDoubleTap, on the release
  let lastThumbTap = { t: -1e9, x: 0, y: 0 }, dblPending = false;
  root.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    if (editing) return;
    if (o.onThumbDoubleTap && thumb.contains(ev.target)) {
      const now = performance.now();
      const dbl = now - lastThumbTap.t < RING_DOUBLE_TAP_MS &&
        Math.hypot(ev.clientX - lastThumbTap.x, ev.clientY - lastThumbTap.y) < RING_DOUBLE_TAP_PX;
      lastThumbTap = dbl ? { t: -1e9, x: 0, y: 0 } : { t: now, x: ev.clientX, y: ev.clientY };
      if (dbl) { dblPending = true; ev.preventDefault(); return; }   // the value stays where it is
    }
    if (o.onInput) o.onInput();
    dragging = true; root.setPointerCapture(ev.pointerId);
    thumb.classList.add("dragging"); thumb.focus({ preventScroll: true });
    set(o.fromPos(posFromEvent(ev))); ev.preventDefault();
  });
  root.addEventListener("pointermove", (ev) => { if (dragging) set(o.fromPos(posFromEvent(ev))); });
  const end = () => { dragging = false; thumb.classList.remove("dragging"); };
  root.addEventListener("pointerup", (ev) => {
    end();
    if (dblPending) { dblPending = false; o.onThumbDoubleTap(); }   // on the release: iOS lets it focus a field
  });
  root.addEventListener("pointercancel", end);
  thumb.addEventListener("keydown", (ev) => {
    if (o.onThumbDoubleTap && ev.key === "Enter") { ev.preventDefault(); o.onThumbDoubleTap(); return; }
    const dp = (o.step / (o.max - o.min)) * (ev.shiftKey ? 10 : 1);
    let p = o.toPos(value);
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") p += dp;
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") p -= dp;
    else if (ev.key === "PageUp") p += 10 * dp;
    else if (ev.key === "PageDown") p -= 10 * dp;
    else if (ev.key === "Home") p = 0;
    else if (ev.key === "End") p = 1;
    else return;
    ev.preventDefault();
    if (o.onInput) o.onInput();
    set(o.fromPos(clamp(p, 0, 1)));
  });
  orient();
  draw();
  // new top of the range: the value is clamped into it, and the thumb slides to its new place
  function setMax(m) {
    o.max = m;
    thumb.setAttribute("aria-valuemax", m);
    root.style.setProperty("--rescale-ms", `${BETA_RESCALE_MS}ms`);
    root.classList.add("rescale");
    clearTimeout(setMax.timer);
    setMax.timer = setTimeout(() => root.classList.remove("rescale"), BETA_RESCALE_MS + 50);
    const q = quant(value);
    if (q !== value) { value = q; o.onChange(value); }
    draw();
  }
  return { set, get: () => value, thumb, root, bubble, setMax,
           setEditing: (on) => { editing = on; bubble.classList.toggle("editing", on); if (!on) draw(); },
           setVertical: (v) => { if (!!v === !!o.vertical) return; o.vertical = v; orient(); draw(); } };
}

function placeSliders() {
  const det = document.getElementById("det-slider");
  const beta = document.getElementById("beta-slider");
  if (layoutMode() === "portrait") {                  // in the bottom dock: CSS places them
    for (const el of [det, beta]) for (const k of ["left", "right", "top", "bottom"]) el.style[k] = "";
    return;
  }
  // detuning track spans exactly the comb x axis; beta track spans the spectrum stack
  det.style.left = `${(SPEC.L / SPEC.W) * 100}%`;
  det.style.right = `${(SPEC.R / SPEC.W) * 100}%`;
  det.style.top = "0"; det.style.bottom = "0";
  beta.style.left = "0"; beta.style.right = "0";
  beta.style.top = `${(SPEC.T / SPEC.H) * 100}%`;
  beta.style.bottom = `${(SPEC.B / SPEC.H) * 100}%`;
}

const signed = (v, d = 2) => minus((v >= 0 ? "+" : "") + v.toFixed(d));

// The detuning slider has one dot per ring, each over that ring's resonance (offset -Delta_j from
// the laser). Drag a dot (or the track) to move a ring; tap a dot to select its ring (the Q
// settings then set that ring); double-tap the track to add a ring there (it starts with the
// selected ring's Qs); double-tap a dot to remove its ring (not the last one).
function createRingSlider(root, o) {
  // o: { min, max, step, label, format, onInput }
  root.innerHTML = `<div class="track"></div><div class="hit"></div>
    <div class="bubble"></div><div class="slider-label">${o.label}</div><div class="thumbs"></div>`;
  root.classList.add("hslider");
  const track = root.querySelector(".track"), bubble = root.querySelector(".bubble");
  const thumbsEl = root.querySelector(".thumbs");
  const X = o.max;
  const toPos = (D) => (-D + X) / (2 * X);
  const fromPos = (p) => -(-X + 2 * X * p);
  const quant = (v) => clamp(Math.round(v / o.step) * o.step, o.min, o.max);
  let thumbs = [];

  function build() {
    thumbsEl.innerHTML = "";
    thumbs = state.rings.map(() => {
      const t = document.createElement("div");
      t.className = "thumb";
      t.tabIndex = 0;
      t.setAttribute("role", "slider");
      t.setAttribute("aria-orientation", "horizontal");
      t.setAttribute("aria-valuemin", o.min);
      t.setAttribute("aria-valuemax", o.max);
      t.addEventListener("focus", () => selectRing(+t.dataset.i));
      t.addEventListener("keydown", (ev) => {
        if (ev.key === "Delete" || ev.key === "Backspace") {
          ev.preventDefault();
          if (removeRing(+t.dataset.i)) thumbs[state.sel].focus({ preventScroll: true });
          else nope(t);
          return;
        }
        const dp = (o.step / (o.max - o.min)) * (ev.shiftKey ? 10 : 1);
        let p = toPos(selRing().D.target);
        if (ev.key === "ArrowRight" || ev.key === "ArrowUp") p += dp;
        else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") p -= dp;
        else if (ev.key === "PageUp") p += 10 * dp;
        else if (ev.key === "PageDown") p -= 10 * dp;
        else if (ev.key === "Home") p = 0;
        else if (ev.key === "End") p = 1;
        else return;
        ev.preventDefault();
        o.onInput();
        set(fromPos(clamp(p, 0, 1)));
      });
      thumbsEl.appendChild(t);
      return t;
    });
  }
  function draw() {
    if (thumbs.length !== state.rings.length) build();
    const multi = state.rings.length > 1;
    state.rings.forEach((r, i) => {
      const t = thumbs[i];
      t.dataset.i = i;
      t.style.left = `${toPos(r.D.target) * 100}%`;
      t.classList.toggle("sel", i === state.sel);
      t.classList.toggle("other", multi && i !== state.sel);
      t.setAttribute("aria-valuenow", r.D.target.toFixed(2));
      t.setAttribute("aria-label", multi
        ? `Ring ${i + 1} of ${state.rings.length}: detuning Delta over 2 pi, GHz (dot marks the ring resonance)`
        : "Detuning Delta over 2 pi, GHz (thumb marks the ring resonance)");
    });
    const r = selRing();
    bubble.style.left = `${toPos(r.D.target) * 100}%`;
    bubble.innerHTML = o.format(r.D.target);
    thumbs[state.sel].setAttribute("aria-valuetext", bubble.textContent);
  }
  function set(v) {                                  // move the selected ring
    const q = quant(v), r = selRing();
    if (q === r.D.target) return;
    r.D.target = q; draw(); wake();
  }
  function nope(t) {                                 // the last ring can't be removed: a short shake
    t.classList.remove("nope"); void t.offsetWidth; t.classList.add("nope");
  }
  const posFromEvent = (ev) => {
    const r = track.getBoundingClientRect();
    return clamp((ev.clientX - r.left) / r.width, 0, 1);
  };

  let press = null;      // { x, kind: "thumb" | "track", moved } while the pointer is down
  let lastTap = null;    // { t, kind, i, x }: the previous tap, for double taps
  let jumpTimer = null;  // a single tap on the track moves the selected ring after the double-tap window
  root.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    o.onInput();
    const th = ev.target.closest(".thumb");
    const kind = th ? "thumb" : "track", i = th ? +th.dataset.i : null;
    const dbl = lastTap && ev.timeStamp - lastTap.t < RING_DOUBLE_TAP_MS && lastTap.kind === kind &&
      (kind === "thumb" ? lastTap.i === i : Math.abs(ev.clientX - lastTap.x) < RING_DOUBLE_TAP_PX);
    lastTap = null;
    if (dbl) {
      clearTimeout(jumpTimer); jumpTimer = null;
      press = null;
      if (kind === "thumb") { if (!removeRing(i)) nope(thumbs[state.sel]); }
      else addRing(quant(fromPos(posFromEvent(ev))));
      return;
    }
    if (th) { selectRing(i); thumbs[state.sel].focus({ preventScroll: true }); }
    press = { x: ev.clientX, kind, moved: false };
    try { root.setPointerCapture(ev.pointerId); } catch {}
  });
  root.addEventListener("pointermove", (ev) => {
    if (!press) return;
    if (!press.moved) {
      if (Math.abs(ev.clientX - press.x) < RING_DRAG_START_PX) return;
      press.moved = true;
      clearTimeout(jumpTimer); jumpTimer = null;
      thumbs[state.sel].classList.add("dragging");
    }
    set(fromPos(posFromEvent(ev)));
  });
  const end = (ev, cancelled) => {
    if (!press) return;
    const p = press;
    press = null;
    for (const t of thumbs) t.classList.remove("dragging");
    if (cancelled || p.moved) return;
    lastTap = { t: ev.timeStamp, kind: p.kind, i: p.kind === "thumb" ? state.sel : null, x: p.x };
    if (p.kind === "track") {
      const v = fromPos(posFromEvent(ev));
      clearTimeout(jumpTimer);
      jumpTimer = setTimeout(() => { jumpTimer = null; set(v); }, RING_DOUBLE_TAP_MS);
    }
  };
  root.addEventListener("pointerup", (ev) => end(ev, false));
  root.addEventListener("pointercancel", (ev) => end(ev, true));
  draw();
  return { set, get: () => selRing().D.target, draw, root, get thumb() { return thumbs[state.sel]; } };
}

function selectRing(i) {
  if (i === state.sel || i == null || i >= state.rings.length) return;
  state.sel = i;
  stopGlide();
  showRingParams(true);
  detSlider.draw();
  wake();
}
function addRing(Dghz) {
  const s0 = selRing();
  state.rings.push(makeRing(Dghz, s0.qi, s0.ratio, { gi: s0.gi, ge: s0.ge }));
  state.sel = state.rings.length - 1;
  stopGlide(); zoomAuto();
  showRingParams(true);
  detSlider.draw();
  wake();
}
function removeRing(i) {
  if (state.rings.length <= 1) return false;
  state.rings.splice(i, 1);
  if (state.sel > i || state.sel >= state.rings.length) state.sel = Math.max(0, state.sel - 1);
  stopGlide(); zoomAuto();
  showRingParams(true);
  detSlider.draw();
  wake();
  return true;
}

const detSlider = createRingSlider(document.getElementById("det-slider"), {
  min: -SPEC_HALF_SPAN_GHZ, max: SPEC_HALF_SPAN_GHZ, step: DETUNING_STEP_GHZ,
  label: "\u0394/2\u03c0",
  format: (D) => `<span class="bprefix">\u0394/2\u03c0 = </span><span class="pval">${signed(D)} GHz</span>`,
  onInput: () => { stopGlide(); zoomAuto(); tutorialEvent("det"); },
});
const betaSlider = createSlider(document.getElementById("beta-slider"), {
  vertical: true,
  min: BETA_MIN, max: betaMax, step: BETA_STEP, value: BETA_INIT,
  toPos: (b) => (b - BETA_MIN) / (betaMax - BETA_MIN),
  fromPos: (p) => BETA_MIN + p * (betaMax - BETA_MIN),
  label: "\u03b2",
  format: (b) => `<span class="pval">${b.toFixed(2)} rad</span>`,
  ariaLabel: "Modulation depth beta, radians",
  onChange: (b) => { state.beta.target = b; wake(); },
  onInput: () => { stopGlide(); zoomAuto(); tutorialEvent("beta"); },
  onThumbDoubleTap: () => editBetaMax(),
});
betaSlider.thumb.title = "Double-click to change the maximum \u03b2";
// Edit the top of the beta slider in its bubble: Enter or clicking away applies, Escape cancels.
// A value outside BETA_MAX_RANGE is brought into it.
function editBetaMax() {
  if (betaSlider.bubble.classList.contains("editing")) return;
  stopGlide();
  betaSlider.setEditing(true);
  const b = betaSlider.bubble;
  b.innerHTML = `<label><span class="bm-k"><span class="bm-b">\u03b2 </span>max</span><input type="text" ` +
    `inputmode="decimal" enterkeyhint="done" aria-label="Maximum beta, radians" value="${+betaMax.toFixed(2)}">` +
    `<span class="bm-u">rad</span></label>`;
  const inp = b.querySelector("input");
  let done = false;
  const finish = (apply) => {
    if (done) return;
    done = true;
    const v = parseFloat(inp.value.replace(",", "."));
    betaSlider.setEditing(false);
    if (apply && Number.isFinite(v)) setBetaMax(v);
    betaSlider.thumb.focus({ preventScroll: true });
  };
  inp.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); finish(true); }
    else if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
  });
  inp.addEventListener("blur", () => finish(true));
  inp.focus({ preventScroll: true });
  inp.select();
}
function setBetaMax(v) {
  betaMax = +clamp(v, BETA_MAX_RANGE[0], BETA_MAX_RANGE[1]).toFixed(2);
  N_TRUNC = Physics.truncationOrder(betaMax);
  betaSlider.setMax(betaMax);
  update(0); render(); wake();
}
// --- layouts: desktop / phone (one screen; sliders in a bottom dock, settings in a sheet) ---
const narrowMQ = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH_PX}px)`);
const coarseMQ = window.matchMedia("(pointer: coarse)");
function layoutMode() { return narrowMQ.matches ? "portrait" : "desktop"; }
let layoutNow = null, layoutLive = false;      // layoutLive: rest of the page initialised
function setViewBoxes() {
  for (const [svg, g] of [[svgSpec, SPEC], [svgPh, PH]]) {
    svg.setAttribute("viewBox", `0 0 ${g.W} ${g.H}`);
    svg.style.aspectRatio = `${g.W} / ${g.H}`;
  }
}
// iPhone Safari does not size these SVGs from their aspect ratio inside the phone grid, so on
// the phone each one gets an explicit pixel height from its width
function sizePhoneSvg(svg, g) {
  if (layoutMode() !== "portrait") { svg.style.height = ""; return; }
  const w = svg.parentElement.clientWidth;
  if (w > 0) svg.style.height = `${(w * g.H) / g.W}px`;
}
// phone: split the height left between the header, the Q bar and the dock between the two plots.
// The phasor plot gets as much as it can (up to the full width) while the spectrum keeps at least
// PHONE_SPEC_H_RANGE[0].
function fitPhone() {
  if (layoutMode() !== "portrait") { sizePhoneSvg(svgSpec, SPEC); sizePhoneSvg(svgPh, PH); return false; }
  const stage = document.querySelector(".stage");
  const header = document.querySelector(".top"), dock = document.getElementById("dock");
  const bar = document.querySelector(".readouts");
  const cs = getComputedStyle(stage);
  const used = header.offsetHeight + bar.offsetHeight + dock.offsetHeight +
    parseFloat(cs.paddingTop) + 2 * parseFloat(cs.rowGap || 0) + 8;
  const wpx = svgSpec.parentElement.clientWidth || stage.clientWidth;
  const availU = ((window.innerHeight - used) * SPEC.W) / wpx;      // both plots share width W
  const g = GEOM.portrait.ph;
  const sFull = PH.W - g.L0 - g.R0 - g.RDW;                         // room left for the readout column
  const phH = Math.round(clamp(availU - PHONE_SPEC_H_RANGE[0], PHONE_PH_MIN_H, PH.T + sFull + g.B0));
  const specH = Math.round(clamp(availU - phH, PHONE_SPEC_H_RANGE[0], PHONE_SPEC_H_RANGE[1]));
  const changed = specH !== SPEC.H || phH !== PH.H;
  if (changed) {
    SPEC.H = specH; deriveSpec();
    PH.H = phH; PH.S = phH - PH.T - g.B0;
    PH.L = g.L0;
    setViewBoxes();
  }
  const sc = document.getElementById("ph-score").style;
  sc.left = `${((PH.L + PH.S) / PH.W) * 100}%`;
  sc.top = `${(PH.T / PH.H) * 100}%`;
  sc.bottom = `${(g.B0 / PH.H) * 100}%`;
  sizePhoneSvg(svgSpec, SPEC); sizePhoneSvg(svgPh, PH);
  return changed;
}
function applyLayout() {
  const mode = layoutMode();
  if (mode === layoutNow) return;
  layoutNow = mode;
  document.documentElement.dataset.layout = mode;
  const det = detSlider.root, beta = betaSlider.root;
  const controls = document.querySelector(".controls");
  if (mode === "portrait") {
    document.getElementById("dock-det").appendChild(det);
    document.getElementById("dock-beta").appendChild(beta);
    document.getElementById("sheet-body").appendChild(controls);
    document.getElementById("params").prepend(document.getElementById("optimize"));
  } else {
    document.querySelector(".det-cell").appendChild(det);
    document.querySelector(".beta-cell").appendChild(beta);
    document.querySelector(".top").appendChild(controls);
    document.querySelector(".opt-cell").prepend(document.getElementById("optimize"));
    closeSheet();
  }
  betaSlider.setVertical(mode !== "portrait");
  setGeometry(mode);
  setViewBoxes();
  placeSliders();
  fitPhone();
  if (!layoutLive) return;
  update(0); render();
  restartTutorialForLayout();
}
window.addEventListener("resize", () => {
  if (fitPhone() && layoutLive) { update(0); render(); }
});

// --- phone settings sheet (harmonic, fixed axes, theme, tips) ---
const sheet = document.getElementById("sheet");
// phone: the page itself never moves. Block pinch zoom (iOS gesture events), page panning /
// rubber-banding (touchmove) and text selection; sliders, Q digits and phasor picking all use
// pointer events, which still arrive.
const phoneLocked = () => layoutMode() === "portrait";
for (const t of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(t, (e) => { if (phoneLocked()) e.preventDefault(); }, { passive: false });
}
document.addEventListener("touchmove", (e) => {
  if (phoneLocked() && e.cancelable) e.preventDefault();
}, { passive: false });
document.addEventListener("selectstart", (e) => { if (phoneLocked()) e.preventDefault(); });
document.addEventListener("contextmenu", (e) => { if (phoneLocked()) e.preventDefault(); });
document.addEventListener("dblclick", (e) => { if (phoneLocked()) e.preventDefault(); }, { passive: false });

// phone: pull to refresh. The page is locked (above), which also turns off the browser's own
// pull-to-refresh, so this mimics it: a downward swipe that starts anywhere except the phasor
// axes and the controls that use drags (Q digits, slider dock, settings sheet, buttons) pulls the
// whole page down with rubber-band resistance, revealing a spinner. Released past PULL_REFRESH_PX
// of page travel it reloads; released sooner the page springs back.
const PULL_MAX_PX = 130;               // page travel approaches this however far the finger goes
const PULL_REFRESH_PX = 60;            // page travel that arms the reload
const PULL_HOLD_PX = 56;               // where the page rests while reloading
const PULL_SPRING = "transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1)";
const ptrEl = document.createElement("div");
ptrEl.className = "ptr";
ptrEl.setAttribute("aria-hidden", "true");
ptrEl.innerHTML = `<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19.5 4.5v4h-4"/></svg>`;
document.documentElement.appendChild(ptrEl);   // outside <body>, so it stays put while the page moves
let pull = null;                       // { id, y0, off } while a pull may be in progress
const rubber = (dy) => PULL_MAX_PX * (1 - Math.exp(-Math.max(0, dy) / (1.5 * PULL_MAX_PX)));
function setPull(off, animate) {
  const body = document.body.style;
  body.transition = animate ? PULL_SPRING : "none";
  body.transform = off > 0 ? `translateY(${off}px)` : "";
  ptrEl.style.transition = animate ? `${PULL_SPRING}, opacity 200ms ease` : "none";
  ptrEl.style.opacity = String(clamp(off / 30, 0, 1));
  const t = Math.min(off, PULL_REFRESH_PX) / PULL_REFRESH_PX;
  ptrEl.style.transform = `translate(-50%, ${Math.max(0, off / 2 - 18)}px) rotate(${t * 270}deg)`;
  ptrEl.classList.toggle("ready", off >= PULL_REFRESH_PX);
}
document.addEventListener("pointerdown", (ev) => {
  if (ev.pointerType !== "touch" || !phoneLocked() || pull) return;
  const t = ev.target;
  if (t.closest && t.closest(".scrub, .dock, .sheet, .sheet-backdrop, button, .coach, .ph-zoom")) return;
  if (svgPh.contains(t) && scanPhasor(ev.clientX, ev.clientY) !== undefined) return;   // phasor picking
  pull = { id: ev.pointerId, y0: ev.clientY, off: 0 };
});
document.addEventListener("pointermove", (ev) => {
  if (!pull || ev.pointerId !== pull.id) return;
  pull.off = rubber(ev.clientY - pull.y0);
  setPull(pull.off, false);
});
const endPull = (ev) => {
  if (!pull || ev.pointerId !== pull.id) return;
  const off = pull.off;
  pull = null;
  if (ev.type === "pointerup" && off >= PULL_REFRESH_PX) {
    setPull(PULL_HOLD_PX, true);
    ptrEl.classList.add("spin");
    setTimeout(() => location.reload(), 250);
  } else if (off > 0) {
    setPull(0, true);
  }
};
document.addEventListener("pointerup", endPull);
document.addEventListener("pointercancel", endPull);

function openSheet() {
  sheet.classList.add("open");
  document.getElementById("sheet-backdrop").classList.add("open");
  document.getElementById("settings-btn").setAttribute("aria-expanded", "true");
  if (layoutLive) dismissTutorial();             // the sheet is the tutorial's last stop
}
function closeSheet() {
  sheet.classList.remove("open");
  document.getElementById("sheet-backdrop").classList.remove("open");
  document.getElementById("settings-btn").setAttribute("aria-expanded", "false");
}
document.getElementById("settings-btn").addEventListener("click", () =>
  (sheet.classList.contains("open") ? closeSheet() : openSheet()));
document.getElementById("sheet-backdrop").addEventListener("click", closeSheet);
document.getElementById("sheet-done").addEventListener("click", closeSheet);
applyLayout();
narrowMQ.addEventListener("change", applyLayout);

function applyTheme(name) {
  TH = THEMES[name];
  document.documentElement.dataset.theme = name;
  darkToggle.setAttribute("aria-checked", String(name === "dark"));
  if (state.scene) render();
}
const darkToggle = document.getElementById("dark-mode");
darkToggle.addEventListener("click", () => { applyTheme(TH === THEMES.dark ? "light" : "dark"); tutorialEvent("theme"); });
applyTheme(THEME_INIT);

const fixToggle = document.getElementById("fix-axes");
fixToggle.setAttribute("aria-checked", String(state.fixed));
fixToggle.addEventListener("click", () => {
  state.fixed = !state.fixed;
  zoomAuto();
  fixToggle.setAttribute("aria-checked", String(state.fixed));
  tutorialEvent("fix");
  wake();
});

const picker = document.getElementById("harmonic-picker");
for (const k of HARMONICS) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("role", "radio");
  btn.setAttribute("aria-checked", k === state.k ? "true" : "false");
  btn.innerHTML = `<i>k</i> = ${k}`;
  btn.addEventListener("click", () => { setHarmonic(k); tutorialEvent("k"); });
  picker.appendChild(btn);
}
function setHarmonic(k) {
  if (k === state.k) return;
  const snap = new Map(state.lastVerts);
  state.morph = { snap, t: 0 };
  state.alpha = new Map([...state.alpha].filter(([n]) => snap.has(n)));
  state.k = k;
  zoomAuto();
  [...picker.children].forEach((b, i) => b.setAttribute("aria-checked", HARMONICS[i] === k ? "true" : "false"));
  labelOptButton();
  wake();
}

// score cards: |D_k| and arg D_k as flip-card displays, numbers in pale green. Desktop: in the
// readout row above the phasor plot; phone: in the column beside the phasor axes.
const scoreEl = document.getElementById("ph-score-cards");
let scoreK = null, scoreHost = null, scoreLast = 0, scoreShown = "";
function renderScore(m) {
  const mode = layoutMode(), host = mode === "portrait" ? scoreEl : readoutsEl;
  const absB = Math.hypot(m.B[0], m.B[1]);
  const zero = !(m.sumAbs > 0) || absB < ZERO_TOL_REL * m.sumAbs;
  const deg = Math.atan2(m.B[1], m.B[0]) * 180 / Math.PI;
  const absS = absB.toFixed(3);
  // arg D_k always has the same number of cards (room for "-180" plus any decimals), padded with
  // blank cards on the left, so the display never changes width
  const dec = SCORE_ARG_DECIMALS[mode], width = 4 + (dec ? dec + 1 : 0);
  const argS = (zero ? (dec ? "\u2014." + "\u2014".repeat(dec) : "\u2014")
                     : minus(deg.toFixed(dec))).padStart(width, " ");
  if (scoreK !== m.k || scoreHost !== host) {
    if (scoreHost && scoreHost !== host) scoreHost.innerHTML = "";
    scoreK = m.k; scoreHost = host;
    const D = `<i>D</i><sub>${m.k}</sub>`;
    host.innerHTML =
      `<div class="stat score"><span class="k">|${D}|</span><span class="flipdisp sc-abs"></span></div>` +
      `<div class="stat score"><span class="k">arg ${D}</span><span class="flipdisp sc-arg"></span></div>`;
    for (const c of ["sc-abs", "sc-arg"]) buildFlip(host.querySelector("." + c), false);
    host.querySelector(".sc-arg").insertAdjacentHTML("beforeend", `<span class="fd-deg">\u00b0</span>`);
    scoreShown = "";
  }
  const key = absS + "|" + argS, now = performance.now();
  if (key === scoreShown) return;
  if (scoreShown && now - scoreLast < SCORE_MIN_INTERVAL_MS) { wake(); return; }   // try again next frame
  const animate = scoreShown !== "";
  setFlip(host.querySelector(".sc-abs"), { m: absS }, animate);
  setFlip(host.querySelector(".sc-arg"), { m: argS }, animate);
  scoreShown = key; scoreLast = now;
}

function hoverInfo(sc) {
  if (!state.hl.size && !state.hlc.size) return null;
  const { cb, k } = sc.model;
  const pow = (j) => { const c = cb.c[j - cb.n[0]]; return c ? c[0] * c[0] + c[1] * c[1] : 0; };
  const list = [];
  for (const [n, w] of state.hl) {
    const a = sc.ph.arrows.find((q) => q.n === n);
    if (!a || w < 2e-3) continue;
    list.push({ n, m: n - k, w, color: lineColor(a.ckey), pn: pow(n), pm: pow(n - k) });
  }
  const combList = [];
  for (const [n, p] of state.hlc) {
    const a = sc.ph.arrows.find((q) => q.n === n);
    if (!a || p <= 0) continue;
    combList.push({ n, m: n - k, p, color: lineColor(a.ckey), pn: pow(n), pm: pow(n - k) });
  }
  if (!list.length && !combList.length) return null;
  const g = Math.min(1, list.reduce((acc, h) => acc + h.w, 0));   // overall dimming amount
  const fac = (own) => 1 - (1 - HOVER_DIM_ALPHA) * Math.max(0, g - Math.min(1, own));
  return {
    list, combList, g,
    arrowFac: (n) => fac(list.reduce((acc, h) => acc + (h.n === n ? h.w : 0), 0)),
    lineFac: (j) => fac(list.reduce((acc, h) => acc + (h.n === j || h.m === j ? h.w : 0), 0)),
  };
}

function setHover(n) {
  if (n == null && state.hoverPin != null) n = state.hoverPin;   // tutorial demo: never back to none
  if (n === state.hoverN) return;
  state.hoverN = n;
  if (n != null) tutorialEvent("hover");
  wake();
}
svgPh.addEventListener("pointermove", (ev) => {
  if (ev.pointerType === "touch") return;              // touch: handled by tap below
  const t = ev.target.closest && ev.target.closest("[data-n]");
  setHover(t ? +t.dataset.n : null);
});
svgPh.addEventListener("pointerleave", (ev) => { if (ev.pointerType !== "touch") setHover(null); });
// touch: put a finger anywhere on the phasor axes and slide left to right to scan through the
// phasors from red (lowest n) to blue (highest n): the axes are split into equal vertical strips,
// one per drawn phasor, whatever the phasors' positions. The highlight stays after lifting;
// tapping the same strip again, or anywhere off the axes, clears it.
const TOUCH_AXES_SLOP = 14;            // viewBox units around the axes that still count as on them
const TOUCH_MOVE_PX = 8;               // finger travel (px) that turns a tap into a slide
// phasor picked by a touch point: its n, null if none is drawn, undefined if off the axes
function scanPhasor(clientX, clientY) {
  const ctm = svgPh.getScreenCTM();
  if (!ctm || !state.scene) return undefined;
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  const s = TOUCH_AXES_SLOP;
  if (p.x < PH.L - s || p.x > PH.L + PH.S + s || p.y < PH.T - s || p.y > PH.T + PH.S + s) return undefined;
  const ns = [...new Set(state.scene.ph.arrows.filter((a) => a.alpha >= 0.05).map((a) => a.n))].sort((x, y) => x - y);
  if (!ns.length) return null;
  const f = clamp((p.x - PH.L) / PH.S, 0, 0.999999);
  return ns[Math.floor(f * ns.length)];
}
let touchPick = null;                  // { id, x, y, n0, prev, moved } while a finger is down on the axes
svgPh.addEventListener("pointerdown", (ev) => {
  if (ev.pointerType !== "touch") return;
  const n = scanPhasor(ev.clientX, ev.clientY);
  if (n === undefined) return;                       // off the axes: the document handler clears
  ev.preventDefault();
  try { svgPh.setPointerCapture(ev.pointerId); } catch (e) { /* keep going without capture */ }
  touchPick = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, n0: n, prev: state.hoverN, moved: false };
  setHover(n);
});
svgPh.addEventListener("pointermove", (ev) => {
  if (!touchPick || ev.pointerId !== touchPick.id) return;
  if (Math.hypot(ev.clientX - touchPick.x, ev.clientY - touchPick.y) > TOUCH_MOVE_PX) touchPick.moved = true;
  const n = scanPhasor(ev.clientX, ev.clientY);
  if (n !== undefined) setHover(n);
});
const endTouchPick = (ev) => {
  if (!touchPick || ev.pointerId !== touchPick.id) return;
  // a tap (no slide) on the phasor that was already highlighted clears it
  if (!touchPick.moved && touchPick.prev != null && touchPick.prev === touchPick.n0) setHover(null);
  touchPick = null;
};
svgPh.addEventListener("pointerup", endTouchPick);
svgPh.addEventListener("pointercancel", endTouchPick);
document.addEventListener("pointerdown", (ev) => {
  if (ev.pointerType !== "touch") return;
  if (svgPh.contains(ev.target) && scanPhasor(ev.clientX, ev.clientY) !== undefined) return;
  setHover(null);                                    // a tap anywhere off the phasor axes
});

function render() {
  const sc = state.scene;
  const hv = hoverInfo(sc);
  svgSpec.innerHTML = renderSpectrum(sc.spec, false, "live-spec", hv);
  svgPh.innerHTML = renderPhasor(sc.ph, false, "live-ph", hv);
  renderScore(sc.model);
  renderZoomSel(sc.ph);
}

// phone zoom selector: built once; the glass marker is moved (CSS transition) when the level changes.
// Tapping a level zooms the plot there until any parameter changes (zoomAuto), then it auto-selects again.
// Double-tapping a level locks it (glass turns pale red): auto-zoom is off, parameter changes keep the
// level, a single tap moves the lock to another level, and a second double tap unlocks.
const zoomSelEl = document.getElementById("ph-zoom");
let zoomLastTap = { t: -1e9, i: null };
function zoomAuto() { if (state.zoomPick != null && !state.zoomLock) { state.zoomPick = null; wake(); } }
function setZoomLock(on) {
  state.zoomLock = on;
  zoomSelEl.querySelector(".zglass")?.classList.toggle("locked", on);
  zoomSelEl.classList.toggle("locked", on);
}
zoomSelEl.addEventListener("click", (e) => {
  const c = e.target.closest && e.target.closest(".zl");
  if (!c) return;
  const i = +c.dataset.i, now = performance.now();
  const dbl = now - zoomLastTap.t < ZOOM_DOUBLE_TAP_MS && zoomLastTap.i === i;
  zoomLastTap = dbl ? { t: -1e9, i: null } : { t: now, i };   // a third tap starts a new pair
  state.zoomPick = PHONE_PH_LEVELS[i];
  if (dbl) {
    setZoomLock(!state.zoomLock);
    if (!state.zoomLock) state.zoomPick = null;              // unlocked: back to auto at once
  }
  wake();
});
let zoomSelIdx = null;
function renderZoomSel(ph) {
  if (layoutMode() !== "portrait") return;
  const lv = PHONE_PH_LEVELS;
  if (!zoomSelEl.dataset.built) {
    zoomSelEl.style.setProperty("--zcols", ZOOM_GRID_COLS);
    zoomSelEl.style.setProperty("--zglass-ms", `${REDUCED_MOTION ? 0 : ZOOM_GLASS_MS}ms`);
    const order = lv.map((h, i) => i).sort((a, b) => lv[b] - lv[a]);      // least zoomed (1x) first
    zoomSelEl.innerHTML = `<span class="k">Phasor zoom</span><div class="zgrid"><span class="zglass"></span>${
      order.map((i, j) => `<span class="zl" data-i="${i}" data-slot="${j}">${(1 / lv[i]).toPrecision(ZOOM_SIG_FIGS)}\u00d7</span>`).join("")}</div>`;
    zoomSelEl.dataset.built = "1";
  }
  // level shown: the one nearest the current goal half-width
  let idx = 0;
  for (let i = 1; i < lv.length; i++) if (Math.abs(lv[i] - ph.half) < Math.abs(lv[idx] - ph.half)) idx = i;
  if (idx === zoomSelIdx) return;
  zoomSelIdx = idx;
  const cell = zoomSelEl.querySelector(`.zl[data-i="${idx}"]`), slot = +cell.dataset.slot;
  const g = zoomSelEl.querySelector(".zglass");
  g.style.setProperty("--zc", slot % ZOOM_GRID_COLS);
  g.style.setProperty("--zr", Math.floor(slot / ZOOM_GRID_COLS));
  for (const c of zoomSelEl.querySelectorAll(".zl")) c.classList.toggle("on", c === cell);
}



// =============================================================================
// SCRUBBABLE Q READOUTS (scroll / drag / arrow keys; double-click resets)
// =============================================================================

// --- flip-card digit display ---------------------------------------------------------------
//   Each digit is a card split at a hinge. On a change the top half of the old digit folds
//   down while the bottom half of the new one swings into place (classic split-flap, drawn flat).
const cardHTML = (ch) =>
  `<span class="fc"><span class="fc-half fc-top"><b>${ch}</b></span><span class="fc-half fc-bot"><b>${ch}</b></span>` +
  `<span class="fc-half fc-top fc-flap fc-flap-top"><b></b></span><span class="fc-half fc-bot fc-flap fc-flap-bot"><b></b></span></span>`;
const shape = (str) => str.replace(/[0-9]/g, "d");

function flipCard(cell, from, to, animate) {
  const q = (sel) => cell.querySelector(sel);
  for (const a of cell._anims || []) a.cancel();
  cell._anims = [];
  cell._ch = to;
  q(".fc-top:not(.fc-flap) b").textContent = to;
  if (!animate || REDUCED_MOTION || from === to) { q(".fc-bot:not(.fc-flap) b").textContent = to; return; }
  q(".fc-bot:not(.fc-flap) b").textContent = from;
  q(".fc-flap-top b").textContent = from;
  q(".fc-flap-bot b").textContent = to;
  const half = FLIP_MS / 2;
  const a1 = q(".fc-flap-top").animate(
    [{ transform: "rotateX(0deg)", opacity: 1, filter: "brightness(1)" },
     { transform: "rotateX(-90deg)", opacity: 1, filter: "brightness(0.7)" }],
    { duration: half, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)", fill: "forwards" });
  const a2 = q(".fc-flap-bot").animate(
    [{ transform: "rotateX(90deg)", opacity: 1, filter: "brightness(1.25)" },
     { transform: "rotateX(0deg)", opacity: 1, filter: "brightness(1)" }],
    { duration: half, delay: half, easing: "cubic-bezier(0.2, 0.7, 0.3, 1.15)", fill: "both" });
  cell._anims = [a1, a2];
  a2.onfinish = () => {
    if (cell._ch !== to) return;
    q(".fc-bot:not(.fc-flap) b").textContent = to;
    a1.cancel(); a2.cancel();
  };
}

function setFlipGroup(group, str, animate) {
  const prev = group._str ?? "";
  if (shape(prev) !== shape(str)) {
    // digit count or decimal-point position changed: rebuild, keeping old digits aligned from the right
    const oldDigits = prev.replace(/\./g, "").split("");
    let k = oldDigits.length - (str.replace(/\./g, "").length);
    group.innerHTML = [...str].map((c) => {
      if (c === ".") return `<span class="fc-dot">.</span>`;
      const old = k >= 0 && k < oldDigits.length ? oldDigits[k] : "";
      k++;
      return cardHTML(old);
    }).join("");
    let j = 0;
    for (const cell of group.querySelectorAll(".fc")) cell._ch = cell.querySelector(".fc-top b").textContent, j++;
  }
  const digits = str.replace(/\./g, "").split("");
  group.querySelectorAll(".fc").forEach((cell, i) => {
    if (cell._ch !== digits[i]) flipCard(cell, cell._ch, digits[i], animate);
  });
  group._str = str;
}

function buildFlip(holder, sci) {
  holder.innerHTML = `<span class="fd-num"></span>` +
    (sci ? `<span class="fd-times">\u00d710</span><span class="fd-exp"></span>` : "");
}
function digitPlaces(str) {             // power of ten of each digit, left to right
  const dot = str.indexOf("."), intLen = dot < 0 ? str.length : dot;
  const out = [];
  for (let i = 0; i < intLen; i++) out.push(intLen - 1 - i);
  for (let j = 1; dot >= 0 && j < str.length - dot; j++) out.push(-j);
  return out;
}
function setFlip(holder, parts, animate) {
  const num = holder.querySelector(".fd-num");
  setFlipGroup(num, parts.m, animate);
  const base = parts.e != null ? +parts.e : 0;
  const places = digitPlaces(parts.m);
  num.querySelectorAll(".fc").forEach((c, i) => { c.dataset.place = String(places[i] + base); });
  if (parts.e != null) {
    const ex = holder.querySelector(".fd-exp");
    setFlipGroup(ex, parts.e, animate);
    ex.querySelectorAll(".fc").forEach((c) => { c.dataset.place = "exp"; });
  }
}

// --- the two scrubbable parameters: Qi and Qi/Qe ----------------------------------------
function ledQ(q) {                        // { m: "8.00", e: "5" }
  let e = Math.floor(Math.log10(q));
  let m = +(q / 10 ** e).toFixed(2);
  if (m >= 10) { m /= 10; e += 1; }
  return { m: m.toFixed(2), e: String(e) };
}
function ledRatio(r) { return { m: (+r.toPrecision(3)).toPrecision(3) }; }   // 1.78, 0.0500, 12.0
function textQ(q) { const { m, e } = ledQ(q); return `${m} \u00d7 10^${e}`; }

// The Q settings show and set the selected ring's Qi and Qi/Qe (ring.qi, ring.ratio).
const PARAMS = {
  qi:    { min: Q_MIN, max: Q_MAX, value: GAMMA_I_GHZ == null ? QI : RATES.omegaR / (2 * RATES.gi), led: ledQ, text: textQ,
           label: `<i>Q</i><sub>i</sub>`, aria: "Intrinsic Q" },
  ratio: { min: QRATIO_MIN, max: QRATIO_MAX, value: GAMMA_I_GHZ == null ? QRATIO_INIT : RATES.ge / RATES.gi, led: ledRatio, text: (r) => ledRatio(r).m,
           label: `<i>Q</i><sub>i</sub> / <i>Q</i><sub>e</sub>`, aria: "Ratio of intrinsic to external Q" },
};
for (const P of Object.values(PARAMS)) P.init = P.value;   // exact start values (display rounds)
const paramsEl = document.getElementById("params");

function applyParams() {
  const r = selRing();
  r.qi = PARAMS.qi.value; r.ratio = PARAMS.ratio.value;
  ringRates(r);
  wake();
}
// another ring was selected (or added / removed): the Q displays turn to its values
function showRingParams(animate) {
  const r = selRing();
  for (const key of ["qi", "ratio"]) {
    const P = PARAMS[key], v = r[key];
    if (v === P.value) continue;
    P.value = v;
    const el = paramsEl.querySelector(`[data-param="${key}"]`);
    setFlip(el.querySelector(".flipdisp"), P.led(v), animate);
    el.setAttribute("aria-valuenow", String(v));
    el.setAttribute("aria-valuetext", P.text(v));
  }
}
function setParam(key, v) {
  const P = PARAMS[key];
  v = v === P.init ? v : +clamp(v, P.min, P.max).toPrecision(3);
  if (v === P.value) return;
  P.value = v;
  zoomAuto();
  tutorialEvent(key);                              // "qi" or "ratio"
  const el = paramsEl.querySelector(`[data-param="${key}"]`);
  setFlip(el.querySelector(".flipdisp"), P.led(v), true);
  el.setAttribute("aria-valuenow", String(v));
  el.setAttribute("aria-valuetext", P.text(v));
  applyParams();
}
// step one digit: place = power of ten of the digit, or "exp" for the exponent card
function stepParam(key, place, dir, units = 1) {
  const P = PARAMS[key];
  let v;
  if (place === "exp") v = P.value * 10 ** dir;
  else {
    v = P.value + dir * units * 10 ** place;
    if (v <= 0 && units > 1) v = P.value + dir * 10 ** place;   // big step would cross zero: single step
    if (v <= 0) return;                                   // can't step a digit below zero
    v = +v.toPrecision(12);                               // drop float dust before rounding
  }
  setParam(key, v);
}

for (const [key, P] of Object.entries(PARAMS)) {
  const el = document.createElement("div");
  el.className = "stat scrub";
  el.dataset.param = key;
  el.tabIndex = 0;
  el.setAttribute("role", "slider");
  el.setAttribute("aria-label", P.aria);
  el.setAttribute("aria-valuemin", String(P.min));
  el.setAttribute("aria-valuemax", String(P.max));
  el.setAttribute("aria-valuenow", String(P.value));
  el.setAttribute("aria-valuetext", P.text(P.value));
  el.innerHTML = `<span class="k">${P.label}</span><span class="flipdisp"></span>`;
  paramsEl.appendChild(el);
  buildFlip(el.querySelector(".flipdisp"), key === "qi");
  setFlip(el.querySelector(".flipdisp"), P.led(P.value), false);

  // the digit to step: the card under the pointer, else the last mantissa digit
  const lastPlace = () => {
    const cards = el.querySelectorAll(".fd-num .fc");
    return +cards[cards.length - 1].dataset.place;
  };
  const placeAt = (target) => {
    const c = target && target.closest && target.closest(".fc");
    if (!c) return lastPlace();
    return c.dataset.place === "exp" ? "exp" : +c.dataset.place;
  };
  let stepAcc = 0, lastT = -1e9, speed = 0, lastDir = 0;
  el.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const raw = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
    if (raw === 0) return;
    const place = placeAt(ev.target);
    const dir = raw < 0 ? 1 : -1;                           // scroll up = increase
    // a wheel notch (line mode or a big pixel jump) counts as one step's worth of distance
    const notch = ev.deltaMode !== 0 || Math.abs(raw) >= 50;
    const px = notch ? Q_WHEEL_PX_PER_STEP : Math.abs(raw);
    const dt = ev.timeStamp - lastT;
    lastT = ev.timeStamp;
    if (dt > Q_WHEEL_IDLE_MS || dir !== lastDir) { stepAcc = 0; speed = 0; }
    lastDir = dir;
    if (dt <= Q_WHEEL_IDLE_MS) {                            // smoothed scroll speed, px/s
      const inst = (px / Math.max(dt, 8)) * 1000;
      const a = 1 - Math.exp(-Math.max(dt, 8) / Q_SCROLL_SPEED_TAU_MS);
      speed += a * (inst - speed);
    }
    const gain = place === "exp" ? 1 : Math.min(Q_SCROLL_GAIN_MAX, 1 + (speed / Q_SCROLL_V0) ** Q_SCROLL_POW);
    stepAcc += (px / Q_WHEEL_PX_PER_STEP) * gain;
    const n = Math.floor(stepAcc + 1e-9);
    if (n < 1) return;
    stepAcc -= n;
    if (place === "exp") for (let i = 0; i < n; i++) stepParam(key, place, dir);
    else stepParam(key, place, dir, n);
  }, { passive: false });

  let drag = null;
  el.addEventListener("pointerdown", (ev) => {
    drag = { x: ev.clientX, y: ev.clientY, v: P.value,
             touch: ev.pointerType === "touch", place: placeAt(ev.target), done: 0 };
    el.setPointerCapture(ev.pointerId);
    el.classList.add("dragging");
    ev.preventDefault();
  });
  el.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    if (drag.touch) {                                     // like a picker wheel: one digit step per few px
      const want = Math.trunc((drag.y - ev.clientY) / Q_TOUCH_PX_PER_STEP);
      while (drag.done !== want) {
        const dir = want > drag.done ? 1 : -1;
        stepParam(key, drag.place, dir);
        drag.done += dir;
      }
      return;
    }
    const fine = ev.shiftKey || ev.altKey ? Q_FINE_FACTOR : 1;
    const px = (ev.clientX - drag.x) - (ev.clientY - drag.y);
    setParam(key, drag.v * 10 ** ((px / Q_DRAG_PX_PER_DECADE) * fine));
  });
  const end = () => { drag = null; el.classList.remove("dragging"); };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("dblclick", () => setParam(key, P.init));
  // keyboard: Left/Right choose the digit, Up/Down step it, Home/Enter reset
  let kIdx = null;                                        // index into the display's cards
  const cardsAll = () => [...el.querySelectorAll(".fc")];
  const markKbd = () => cardsAll().forEach((c, i) => c.classList.toggle("kbd", i === kIdx));
  el.addEventListener("focus", () => { if (kIdx == null) kIdx = el.querySelectorAll(".fd-num .fc").length - 1; markKbd(); });
  el.addEventListener("blur", () => cardsAll().forEach((c) => c.classList.remove("kbd")));
  el.addEventListener("keydown", (ev) => {
    const cards = cardsAll();
    if (kIdx == null || kIdx >= cards.length) kIdx = el.querySelectorAll(".fd-num .fc").length - 1;
    if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
      ev.preventDefault();
      kIdx = clamp(kIdx + (ev.key === "ArrowRight" ? 1 : -1), 0, cards.length - 1);
    } else if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      ev.preventDefault();
      const c = cards[kIdx];
      stepParam(key, c.dataset.place === "exp" ? "exp" : +c.dataset.place, ev.key === "ArrowUp" ? 1 : -1);
    } else if (ev.key === "Home" || ev.key === "Enter") { ev.preventDefault(); setParam(key, P.init); }
    else return;
    markKbd();
  });
}

// =============================================================================
// "MAXIMIZE |D_k|": optimum (Delta, beta) for the current Qi, Qi/Qe, k; sliders glide there
// =============================================================================

function absHarmonic(Ds, J, k) {
  // |D_k| for comb amplitudes J[n + N] (n = -N..N) with ring j at detuning Ds[j] (GHz)
  const N = (J.length - 1) / 2, R = state.rings.length;
  const cr = new Float64Array(J.length), ci = new Float64Array(J.length);
  for (let i = 0; i < J.length; i++) {
    let re = J[i], im = 0;
    for (let j = 0; j < R; j++) {
      const r = state.rings[j];
      const t = Physics.transmission(2 * Math.PI * Ds[j] + (i - N) * OMEGA, r.gi, r.ge);
      const a = re * t[0] - im * t[1];
      im = re * t[1] + im * t[0]; re = a;
    }
    cr[i] = re; ci[i] = im;
  }
  let re = 0, im = 0;
  for (let i = k; i < J.length; i++) {           // b = c_n conj(c_{n-k})
    const j = i - k;
    re += cr[i] * cr[j] + ci[i] * ci[j];
    im += ci[i] * cr[j] - cr[i] * ci[j];
  }
  return Math.hypot(re, im);
}
const besselRow = (beta) => { const J = []; for (let n = -N_TRUNC; n <= N_TRUNC; n++) J.push(Physics.besselJ(n, beta)); return J; };

// Pattern search from (Ds, b): step every coordinate up and down, keep any improvement, halve the
// steps when nothing improves.
function polish(start, f) {
  const X = SPEC_HALF_SPAN_GHZ;
  let best = { Ds: start.Ds.slice(), b: start.b, f: start.f };
  let sD = OPT_GRID_D_STEP_GHZ, sB = OPT_GRID_BETA_STEP;
  while (sD > 1e-4) {
    let moved = false;
    for (let c = 0; c <= best.Ds.length && !moved; c++) {
      for (const dir of [1, -1]) {
        const Ds = best.Ds.slice();
        let b = best.b;
        if (c < Ds.length) Ds[c] = clamp(Ds[c] + dir * sD, -X, X);
        else b = clamp(b + dir * sB, BETA_MIN, betaMax);
        const v = f(Ds, b);
        if (v > best.f + 1e-13) { best = { Ds, b, f: v }; moved = true; break; }
      }
    }
    if (!moved) { sD /= 2; sB /= 2; }
  }
  return best;
}

function findOptimum(k) {
  // The beta and the detunings of all the rings that maximize |D_k|. Returns { Ds, beta, absB }.
  const X = SPEC_HALF_SPAN_GHZ, R = state.rings.length;
  const f = (Ds, b) => absHarmonic(Ds, besselRow(b), k);
  let best;
  if (R === 1) {
    // One ring: |D_k(-Delta)| = |D_k(Delta)|, so grid-search Delta >= 0 and beta, refine, and
    // mirror to the side the laser is on.
    best = { Ds: [0], b: 0, f: -1 };
    for (let b = 0; b <= betaMax + 1e-9; b += OPT_GRID_BETA_STEP) {
      const J = besselRow(b);
      for (let D = 0; D <= X + 1e-9; D += OPT_GRID_D_STEP_GHZ) {
        const v = absHarmonic([D], J, k);
        if (v > best.f) best = { Ds: [D], b, f: v };
      }
    }
    best = polish(best, (Ds, b) => f([Math.max(0, Ds[0])], b));
    best.Ds[0] = Math.max(0, best.Ds[0]);
    if (state.rings[0].D.target < 0) best.Ds[0] = -best.Ds[0];
  } else {
    // Several rings: too many dimensions for a grid. Score scattered points (a fixed pseudo-random
    // set, beta snapped to a coarse grid so its Bessel row can be reused), then polish the best ones.
    let seed = OPT_MULTI_SEED;
    const rand = () => {                           // mulberry32
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const nB = Math.round(betaMax / OPT_GRID_BETA_STEP);
    const rows = [];
    for (let i = 0; i <= nB; i++) rows.push(besselRow(i * OPT_GRID_BETA_STEP));
    const top = [];                                // the best OPT_MULTI_STARTS, best first
    for (let s = 0; s < OPT_MULTI_SAMPLES * R; s++) {
      const bi = Math.floor(rand() * (nB + 1));
      const Ds = Array.from({ length: R }, () => -X + 2 * X * rand());
      const v = absHarmonic(Ds, rows[bi], k);
      if (top.length < OPT_MULTI_STARTS || v > top[top.length - 1].f) {
        top.push({ Ds, b: bi * OPT_GRID_BETA_STEP, f: v });
        top.sort((p, q) => q.f - p.f);
        if (top.length > OPT_MULTI_STARTS) top.pop();
      }
    }
    best = { f: -1 };
    for (const st of top) {
      const p = polish(st, f);
      if (p.f > best.f) best = p;
    }
    // D_k is unchanged if every detuning changes sign: keep the selected ring on its current side
    const sel = state.sel;
    if (Math.sign(best.Ds[sel]) !== Math.sign(state.rings[sel].D.target) && state.rings[sel].D.target !== 0) {
      best.Ds = best.Ds.map((D) => -D);
    }
  }
  return { Ds: best.Ds, beta: best.b, absB: best.f };
}

let glide = null;
function stopGlide() { glide = null; }
// Ds: target detuning of every ring (GHz)
function setRingTargets(Ds) {
  const q = (v) => clamp(Math.round(v / DETUNING_STEP_GHZ) * DETUNING_STEP_GHZ, -SPEC_HALF_SPAN_GHZ, SPEC_HALF_SPAN_GHZ);
  state.rings.forEach((r, j) => { r.D.target = q(Ds[j]); });
  detSlider.draw(); wake();
}
function glideTo(Ds1, b1) {
  if (REDUCED_MOTION) { betaSlider.set(b1); setRingTargets(Ds1); return; }
  // beta first, then the detunings (all rings together); a leg with nothing to move is skipped
  const legs = [];
  const b0 = betaSlider.get(), Ds0 = state.rings.map((r) => r.D.target);
  if (Math.abs(b1 - b0) >= BETA_STEP / 2) legs.push((e) => betaSlider.set(b0 + (b1 - b0) * e));
  if (Ds1.some((D, j) => Math.abs(D - Ds0[j]) >= DETUNING_STEP_GHZ / 2)) {
    legs.push((e) => setRingTargets(Ds0.map((D, j) => D + (Ds1[j] - D) * e)));
  }
  if (!legs.length) return;
  glide = { t: 0, last: null };
  const g = glide;
  const step = (ts) => {
    if (glide !== g) return;                       // cancelled or replaced
    const dt = g.last == null ? 0 : Math.min((ts - g.last) / 1000, 1 / 30);
    g.last = ts; g.t += dt;
    const leg = Math.min(Math.floor(g.t / OPT_GLIDE_S), legs.length - 1);
    for (let i = 0; i < leg; i++) legs[i](1);       // finish earlier legs exactly
    legs[leg](easeInOutCubic(clamp(g.t / OPT_GLIDE_S - leg, 0, 1)));
    if (g.t < legs.length * OPT_GLIDE_S) requestAnimationFrame(step); else glide = null;
  };
  requestAnimationFrame(step);
}

const optButton = document.getElementById("optimize");
function labelOptButton() { optButton.innerHTML = `Maximize |<i>D</i><sub>${state.k}</sub>|`; }
labelOptButton();
optButton.title = "Find the detunings of all the rings and the \u03b2 that maximize |D_k| for the current Qs and harmonic, and slide there";
optButton.addEventListener("click", () => {
  zoomAuto();
  tutorialEvent("opt");
  const o = findOptimum(state.k);
  glideTo(o.Ds, o.beta);
});

// "TRACE" (desktop): records the D_k tip; Clear slides out of the button while it is on.
// Turning it off erases every trace and tucks Clear back in.
const traceButton = document.getElementById("trace");
const traceClear = document.getElementById("trace-clear");
document.querySelector(".trace-group").style.setProperty("--trace-clear-ms", `${REDUCED_MOTION ? 0 : TRACE_CLEAR_MS}ms`);
traceButton.title = "Trace the path of the D_k tip as you change the parameters";
traceClear.title = "Erase the traces (tracing stays on)";
function setTrace(on) {
  state.trace.on = on;
  clearTrace();
  traceButton.setAttribute("aria-pressed", String(on));
  traceButton.parentElement.classList.toggle("on", on);
  traceClear.tabIndex = on ? 0 : -1;
  traceClear.setAttribute("aria-hidden", String(!on));
  update(0); render();
}
traceButton.addEventListener("click", () => setTrace(!state.trace.on));
traceClear.addEventListener("click", () => { clearTrace(); update(0); render(); });

// =============================================================================
// FIRST-VISIT TIPS pointing at the two sliders
// =============================================================================

const TUTORIAL_KEY = "phasor-explorer-tips-seen";
// One bubble at a time with Next / Done; a step also advances when its control is used.
// step: { target(), side, text(), pulse() -> elements to pulse, on: control kinds that advance it }
// on-screen rectangle of the phasor axes (for the tutorial's spotlight)
function phasorAxesRect() {
  const ctm = svgPh.getScreenCTM();
  if (!ctm) return svgPh.getBoundingClientRect();
  const p0 = new DOMPoint(PH.L, PH.T).matrixTransform(ctm);
  const p1 = new DOMPoint(PH.L + PH.S, PH.T + PH.S).matrixTransform(ctm);
  return { left: p0.x, top: p0.y, right: p1.x, bottom: p1.y, width: p1.x - p0.x, height: p1.y - p0.y };
}
// on-screen rectangle of the comb-line power axes
function combAxesRect() {
  const ctm = svgSpec.getScreenCTM();
  if (!ctm) return svgSpec.getBoundingClientRect();
  const p0 = new DOMPoint(SPEC.L, SPEC.COMB_TOP).matrixTransform(ctm);
  const p1 = new DOMPoint(SPEC.L + SPEC.PW, SPEC.COMB_TOP + SPEC.COMBH).matrixTransform(ctm);
  return { left: p0.x, top: p0.y, right: p1.x, bottom: p1.y, width: p1.x - p0.x, height: p1.y - p0.y };
}
// tutorial demo: highlight the longest phasor, as if the user had picked it
function demoSelectPhasor() {
  const arrows = state.scene ? state.scene.ph.arrows.filter((a) => a.alpha >= 0.05 && !a.headDir) : [];
  if (!arrows.length) return;
  const len = (a) => Math.hypot(a.p1[0] - a.p0[0], a.p1[1] - a.p0[1]);
  const a = arrows.reduce((m, x) => (len(x) > len(m) ? x : m));
  state.hoverN = a.n;                             // set directly: not a user action, so no tutorial event
  state.hoverPin = a.n;                           // ... and kept until the step ends (setHover)
  wake();
}
function tutorialSteps() {
  const mode = layoutMode(), touch = coarseMQ.matches, phone = mode === "portrait";
  const flip = (key) => () => document.querySelector(`[data-param="${key}"] .flipdisp`);
  const steps = [];
  if (phone) {
    steps.push({ target: () => document.getElementById("dock"), side: "above", on: ["det", "beta"],
      pulse: () => [detSlider.thumb, betaSlider.thumb],
      text: () => `Drag \u0394 to detune the laser from the ring resonance, and \u03b2 to set the phase-modulation depth. Double-tap the \u0394 track to add another ring, or the \u03b2 dot to change its maximum.` });
  } else {
    steps.push({ target: () => detSlider.thumb, side: "below", on: ["det"],
      text: () => touch
        ? `Drag to detune the laser from the ring resonance (\u0394). Double-tap the track to add another ring; double-tap a ring's dot to remove it.`
        : `Drag to detune the laser from the ring resonance (\u0394). Double-click the track to add another ring; double-click a ring's dot to remove it.` });
    steps.push({ target: () => betaSlider.thumb, side: "right", on: ["beta"],
      text: () => touch
        ? `Drag to set the phase-modulation depth (\u03b2). Double-tap the dot to change the maximum.`
        : `Drag to set the phase-modulation depth (\u03b2). Double-click the dot to change the maximum.` });
  }
  steps.push({ target: flip("qi"), side: "below", on: ["qi"],
    text: () => touch || phone
      ? `Drag these digits to set the ring's intrinsic quality factor.`
      : `Scroll over or drag these digits to set the ring's intrinsic quality factor. Double-click to reset.` });
  steps.push({ target: flip("ratio"), side: "below", on: ["ratio"],
    text: () => `Set the degree of over-coupling here.` });
  steps.push({ target: () => optButton, side: phone ? "below" : "above", on: ["opt"],
    text: () => `Press this button to go to the \u0394 and \u03b2 that maximize amplitude modulation at the chosen harmonic.` });
  steps.push({ target: () => svgPh, side: phone ? "above" : "left", on: [],
    spot: () => [phasorAxesRect()], pulse: () => [],
    text: () => `Each phasor in this plane is the beatnote between a pair of comb lines.` });
  // the same, with one phasor picked for the user and the comb plot undimmed to show its pair
  // (phone: the bubble hangs below the comb axes, over the dimmed phase panel, so it hides neither
  // plot; its pointer is drawn on its bottom edge, aimed down at the phasor plot)
  steps.push({ target: () => (phone ? { getBoundingClientRect: combAxesRect } : svgPh), side: phone ? "below" : "left",
    caret: phone ? "above" : null, on: [],
    spot: () => [phasorAxesRect(), combAxesRect()], pulse: () => [],
    onShow: demoSelectPhasor, onHide: () => { state.hoverPin = null; if (!touchPick) setHover(null); },
    text: () => touch || phone
      ? `Drag your finger from left to right across the phasor plot to indicate which beatnote pairs they are.`
      : `Hover over a phasor to indicate which pair of comb lines it comes from.` });
  if (phone) {
    steps.push({ target: () => document.getElementById("settings-btn"), side: "below", on: ["settings"],
      text: () => `Control the AM harmonic and other settings in this menu.` });
  } else {
    steps.push({ target: () => picker, side: "below", on: ["k"],
      text: () => `Control the AM harmonic here.` });
    steps.push({ target: () => fixToggle, side: "below", on: ["fix", "theme"],
      text: () => `Fix the phasor axes at \u00b11 or let them follow the settings, and switch dark mode next to it. The ? button replays these tips.` });
  }
  return steps;
}
let tips = [];                                    // the bubble on screen (0 or 1 entries)
let tutorial = null;                              // { steps, i, pending }
function placeTips() {
  for (const t of tips) {
    if (t.spotEl) {                              // dim sheet with a rounded hole per rectangle
      const W = window.innerWidth, H = window.innerHeight, pad = TUTORIAL_SPOT_PAD_PX, rr = 8;
      let d = `M0 0H${W}V${H}H0Z`;
      for (const r of t.spot()) {
        const x = r.left - pad, y = r.top - pad, w = r.width + 2 * pad, h = r.height + 2 * pad;
        d += `M${x + rr} ${y}H${x + w - rr}A${rr} ${rr} 0 0 1 ${x + w} ${y + rr}V${y + h - rr}` +
             `A${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}H${x + rr}A${rr} ${rr} 0 0 1 ${x} ${y + h - rr}` +
             `V${y + rr}A${rr} ${rr} 0 0 1 ${x + rr} ${y}Z`;
      }
      t.spotEl.setAttribute("viewBox", `0 0 ${W} ${H}`);
      // sized to the visible window in px: on iPhone Safari 100vh is taller than the visible area,
      // which would stretch the sheet and push the holes down
      Object.assign(t.spotEl.style, { width: `${W}px`, height: `${H}px` });
      t.spotEl.innerHTML = `<path d="${d}" fill-rule="evenodd"/>`;
    }
    const r = t.target.getBoundingClientRect();
    const w = t.el.offsetWidth, vw = window.innerWidth, pad = 10;
    const cx = r.left + r.width / 2;
    let left, top = "", bottom = "";
    if (t.side === "above" || t.side === "below") {
      left = clamp(cx - 30, pad, vw - w - pad);
      t.el.style.setProperty("--ax", `${clamp(cx - left - 6, 14, w - 26)}px`);
      if (t.side === "above") bottom = `${window.innerHeight - r.top + 12}px`;
      else top = `${r.bottom + 14}px`;
    } else if (t.side === "right") {
      left = r.right + 16; top = `${r.top + r.height / 2 - 22}px`;
    } else {                                       // left of the target
      left = Math.max(pad, r.left - w - 16); top = `${Math.max(pad, r.top + r.height / 2 - 22)}px`;
    }
    Object.assign(t.el.style, { left: `${left}px`, top, bottom });
  }
}
function clearTip() {
  for (const t of tips) {
    const el = t.el;
    el.classList.remove("show");
    for (const p of t.pulse) p.classList.remove("coach-pulse");
    setTimeout(() => el.remove(), 250);
    if (t.spotEl) { const sp = t.spotEl; sp.classList.remove("show"); setTimeout(() => sp.remove(), 250); }
    if (t.onHide) t.onHide();
  }
  tips = [];
}
function dismissTutorial(markSeen = true) {
  if (!tutorial) return;
  if (markSeen && TUTORIAL_ONCE) { try { localStorage.setItem(TUTORIAL_KEY, "1"); } catch (e) { /* storage blocked */ } }
  clearTip();
  tutorial = null;
  window.removeEventListener("resize", placeTips);
  window.removeEventListener("scroll", placeTips);
}
function showStep(i) {
  clearTip();
  const st = tutorial.steps[i], n = tutorial.steps.length, last = i === n - 1;
  const el = document.createElement("div");
  el.className = `coach coach-${st.caret || st.side}`;
  el.setAttribute("role", "note");
  el.innerHTML = `<div>${st.text()}</div><div class="coach-bar">
      <span class="coach-count">${i + 1} of ${n}</span>
      ${last ? "" : `<button type="button" class="coach-skip">Skip</button>`}
      <button type="button" class="coach-ok">${last ? "Done" : "Next"}</button></div>`;
  document.body.appendChild(el);
  const target = st.target();
  const t = { el, target, side: st.side, pulse: st.pulse ? st.pulse() : [target], spot: st.spot || null, spotEl: null,
              onHide: st.onHide || null };
  if (t.spot) {                                 // dim everything but this rectangle
    t.spotEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    t.spotEl.setAttribute("class", "coach-spot");
    document.body.appendChild(t.spotEl);
  }
  tips = [t];
  el.querySelector(".coach-ok").addEventListener("click", () => nextStep());
  el.querySelector(".coach-skip")?.addEventListener("click", () => dismissTutorial());
  if (layoutMode() === "portrait" && st.side !== "above" && target.scrollIntoView) {
    const r = target.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight - 140) target.scrollIntoView({ block: "center", behavior: REDUCED_MOTION ? "auto" : "smooth" });
  }
  placeTips();
  void el.offsetWidth;                          // commit the hidden state so the fade-in runs
  el.classList.add("show");
  if (t.spotEl) t.spotEl.classList.add("show");
  if (st.onShow) st.onShow();
  for (const p of t.pulse) p.classList.add("coach-pulse");
}
function nextStep() {
  if (!tutorial) return;
  if (tutorial.i >= tutorial.steps.length - 1) { dismissTutorial(); return; }
  tutorial.i++;
  showStep(tutorial.i);
}
// called when a control is used; advances the tutorial if it was pointing at that control
function tutorialEvent(kind) {
  if (!tutorial) return;
  const st = tutorial.steps[tutorial.i];
  if (!st.on.includes(kind) || tutorial.pending) return;
  tutorial.pending = true;
  setTimeout(() => { if (tutorial) { tutorial.pending = false; nextStep(); } }, 700);
}
function showTutorial() {
  dismissTutorial(false);
  tutorial = { steps: tutorialSteps(), i: 0, pending: false };
  showStep(0);
  window.addEventListener("resize", placeTips);
  window.addEventListener("scroll", placeTips, { passive: true });
}
function restartTutorialForLayout() {        // layout changed mid-tutorial: rebuild steps, keep going
  if (!tutorial) return;
  const kinds = tutorial.steps[tutorial.i].on;
  tutorial.steps = tutorialSteps();
  tutorial.i = Math.max(0, tutorial.steps.findIndex((st) => st.on.some((k) => kinds.includes(k))));
  showStep(tutorial.i);
}
document.getElementById("show-tips").addEventListener("click", () => { closeSheet(); showTutorial(); });
let tipsSeen = false;
try { tipsSeen = localStorage.getItem(TUTORIAL_KEY) === "1"; } catch (e) { /* storage blocked */ }
// first visit: the tips start shortly after load
if (new URLSearchParams(location.search).get("tips") === "0") tipsSeen = true;   // ?tips=0: skip (testing)
{ // ?tipstep=N (testing): open the tutorial at step N (1-based) once the page has settled
  const n = +new URLSearchParams(location.search).get("tipstep");
  if (n > 0) { tipsSeen = true; setTimeout(() => { showTutorial(); for (let i = 1; i < n; i++) nextStep(); }, 2500); }
}
if (TUTORIAL_ON && !(TUTORIAL_ONCE && tipsSeen)) setTimeout(showTutorial, TUTORIAL_DELAY_S * 1000);

// =============================================================================
// ANIMATION LOOP (runs only while something is moving)
// =============================================================================

let running = false, lastTs = null;
layoutLive = true;
function tick(ts) {
  const dt = lastTs == null ? 1 / 60 : Math.min((ts - lastTs) / 1000, 1 / 30);
  lastTs = ts;
  const busy = update(dt);
  render();
  if (busy) requestAnimationFrame(tick);
  else { running = false; lastTs = null; }
}
function wake() {
  if (running) return;
  running = true; lastTs = null;
  requestAnimationFrame(tick);
}
// draw the first frame immediately (a tab opened in the background gets no
// animation frames until it is shown), then let the intro animation run
update(1 / 60);
render();
wake();
