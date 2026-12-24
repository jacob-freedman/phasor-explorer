/*
 * physics.js — PM comb -> all-pass ring -> photodiode beatnotes.
 *
 * Same conventions as GHz_amp_mod_character/phasor_diagrams.py:
 *   time dependence e^{-i w t}; |s|^2 = optical power
 *   gamma_i, gamma_e are FIELD decay rates;  Q = w_r / (2 gamma)
 *   Delta = w_L - w_r   (Delta > 0: laser on the blue side of the resonance)
 *   t(d)  = (gamma_i - gamma_e - i d) / (gamma_i + gamma_e - i d),  d = w - w_r
 *   c_n   = J_n(beta) t(Delta + n Omega)
 *   Several rings in series (each with its own Delta_j, gamma_i, gamma_e): the comb passes
 *   through each in turn, so t -> prod_j t_j(Delta_j + n Omega) and arg t -> sum_j arg t_j.
 *   b_{n,k} = c_n conj(c_{n-k}),   D_k = sum_n b_{n,k}
 *   P(t)  = P0 [D_0 + sum_{k>=1} 2|D_k| cos(k Omega t - arg D_k)]
 * Units: angular rates in rad/ns, frequencies in GHz. Complex numbers are [re, im].
 * No DOM access here.
 */
"use strict";

const Physics = (() => {
  const C_LIGHT = 299792458;
  const FACT = [1];
  for (let i = 1; i <= 80; i++) FACT[i] = FACT[i - 1] * i;

  /** Bessel J_n(x) for integer n (power series; accurate for the |x| <~ 6 used here). */
  function besselJ(n, x) {
    if (n < 0) return (n % 2 === 0 ? 1 : -1) * besselJ(-n, x);
    const h = 0.5 * x;
    let term = Math.pow(h, n) / FACT[n];
    let sum = term;
    for (let m = 1; m < 300; m++) {
      term *= (-h * h) / (m * (m + n));
      sum += term;
      if (Math.abs(term) < 1e-18 * Math.max(1, Math.abs(sum))) break;
    }
    return sum;
  }

  /** Field decay rates (rad/ns). Gammas (field decay rate / 2pi, GHz) take priority over Qs. */
  function rates({ wavelengthNm, Qi, Qe, gammaIGHz = null, gammaEGHz = null }) {
    const omegaR = ((2 * Math.PI * C_LIGHT) / (wavelengthNm * 1e-9)) * 1e-9;
    if (gammaIGHz != null && gammaEGHz != null) {
      return { gi: 2 * Math.PI * gammaIGHz, ge: 2 * Math.PI * gammaEGHz, omegaR };
    }
    return { gi: omegaR / (2 * Qi), ge: omegaR / (2 * Qe), omegaR };
  }

  /** All-pass ring field transmission t(delta), delta = w - w_r (rad/ns). */
  function transmission(delta, gi, ge) {
    const a = gi - ge, b = -delta, c = gi + ge, d = -delta;
    const den = c * c + d * d;
    return [(a * c + b * d) / den, (b * c - a * d) / den];
  }

  /** arg t(delta), continuous in delta, -> 0 as delta -> -inf (overcoupled: rises to 2 pi). */
  function transmissionPhase(delta, gi, ge) {
    const a = gi - ge, g = gi + ge;
    let phiNum;
    if (a > 0) phiNum = -Math.atan(delta / a);
    else if (a < 0) phiNum = Math.PI + Math.atan(delta / -a);
    else phiNum = delta < 0 ? Math.PI / 2 : (3 * Math.PI) / 2;
    return phiNum + Math.atan(delta / g);
  }

  function truncationOrder(beta, extra = 15) {
    return Math.ceil(beta) + extra;
  }

  /** Comb after the ring: lines n = -N..N with J_n, t_n, c_n = J_n t(Delta + n Omega). */
  function comb(beta, Delta, Omega, gi, ge, N = truncationOrder(beta)) {
    const n = [], J = [], t = [], c = [];
    for (let m = -N; m <= N; m++) {
      const j = besselJ(m, beta);
      const tt = transmission(Delta + m * Omega, gi, ge);
      n.push(m); J.push(j); t.push(tt); c.push([j * tt[0], j * tt[1]]);
    }
    return { n, J, t, c, N };
  }

  /** Rings in series: rings = [{ Delta, gi, ge }]; field transmission at offset w from the laser
   *  (rad/ns), t = prod_j t_j(Delta_j + w). */
  function transmissionRings(w, rings) {
    let re = 1, im = 0;
    for (const r of rings) {
      const t = transmission(r.Delta + w, r.gi, r.ge);
      const a = re * t[0] - im * t[1];
      im = re * t[1] + im * t[0]; re = a;
    }
    return [re, im];
  }
  /** Continuous arg of the series transmission: the sum of each ring's continuous phase. */
  function transmissionPhaseRings(w, rings) {
    let ph = 0;
    for (const r of rings) ph += transmissionPhase(r.Delta + w, r.gi, r.ge);
    return ph;
  }

  /** Comb after rings in series: like comb(), with t_n = prod_j t_j(Delta_j + n Omega). */
  function combRings(beta, rings, Omega, N = truncationOrder(beta)) {
    const n = [], J = [], t = [], c = [];
    for (let m = -N; m <= N; m++) {
      const j = besselJ(m, beta);
      const tt = transmissionRings(m * Omega, rings);
      n.push(m); J.push(j); t.push(tt); c.push([j * tt[0], j * tt[1]]);
    }
    return { n, J, t, c, N };
  }

  /** Beatnotes b_{n,k} = c_n conj(c_{n-k}) for all n with n, n-k in range, increasing n. */
  function beatnotes(cb, k) {
    const { n, c } = cb, n0 = n[0], n1 = n[n.length - 1], out = [];
    for (let i = 0; i < n.length; i++) {
      const m = n[i] - k;
      if (m < n0 || m > n1) continue;
      const p = c[i], q = c[m - n0];
      out.push({ n: n[i], b: [p[0] * q[0] + p[1] * q[1], p[1] * q[0] - p[0] * q[1]] });
    }
    return out;
  }

  /** D_k = sum_n b_{n,k}. */
  function harmonic(cb, k) {
    let re = 0, im = 0;
    for (const { b } of beatnotes(cb, k)) { re += b[0]; im += b[1]; }
    return [re, im];
  }

  return { besselJ, rates, transmission, transmissionPhase, transmissionRings, transmissionPhaseRings,
           truncationOrder, comb, combRings, beatnotes, harmonic };
})();
