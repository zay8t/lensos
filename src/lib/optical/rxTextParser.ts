/**
 * Reads prescription numbers from text recognised on the customer's device.
 *
 * Understands the slip layouts used in practice:
 *   A. label and numbers on one line:       "OD -2.50 -0.75 180"
 *   B. label on its own line (refractor):   "<R>  S  C  A" then "-3.00 -1.25 175"
 *   C. both eyes on one row of a table:     header "RIGHT EYE | LEFT EYE",
 *                                           row "D.V +1.25 -0.50 90 +1.00 -0.75 85"
 *      (a NEAR / N.V row with full powers gives the reading ADD)
 *   D. rows per value, columns per eye:     header "R  L", rows "SPH -1.75 -1.50", "CYL ...", "AXIS ...", "ADD ..."
 *
 * Deliberately strict: a value is returned only when its eye and column are
 * clear and it is a valid option. Anything unclear stays null so the customer
 * types it. Nothing is copied between eyes and nothing defaults to 0.00.
 */

export interface ScannedEye {sph: string | null; cyl: string | null; axis: string | null}
export interface ScannedPrescription {od: ScannedEye; os: ScannedEye; add: string | null; pd: string | null; found: number}

// Text recognition often reads the letter O as a zero, so 0D / 0S are accepted too.
const RIGHT = /^(?:R|RE|RT|[O0]D|[O0]\.\s?D\.?|RIGHT(?:\s+EYE)?)\b/;
const LEFT = /^(?:L|LE|LT|[O0]S|[O0]\.\s?S\.?|LEFT(?:\s+EYE)?)\b/;
// Text recognition sometimes joins "RIGHT EYE" into one word.
const RIGHT_WORD = /^(?:R|RE|RT|[O0]D|RIGHT|RIGHTEYE)$/;
const LEFT_WORD = /^(?:L|LE|LT|[O0]S|LEFT|LEFTEYE)$/;
const NEAR_ROW = /\b(?:NEAR|READING|N\.?\s?V\.?|NV)\b/;
// A diopter is written with two decimals, optionally signed: -2.50, +0.75, 1.25.
// A signed whole number such as -250 is a diopter whose decimal point was lost.
// Visual-acuity fractions (6/6, 20/20) and times/dates are skipped.
const TOKEN = /(\d{1,2}\s?\/\s?\d{1,3})|([+-]?\s?\d{1,2}[.,]\d{2})(?!\d)|\b(PLANO|PL|DS)\b|([+-]\s?\d{2,4})(?![\d.,/:])|(?<![\d.,/:])(\d{1,3})(?![\d.,/:])/g;

type Token = {kind: 'diopter'; value: string | null} | {kind: 'plano'} | {kind: 'ds'} | {kind: 'int'; value: number};

/** Recover "-250" as -2.50, only when the last two digits are a real quarter step. */
function lostDecimal(raw: string): string | null {
  const compact = raw.replace(/\s/g, '');
  const sign = /^[+-]/.test(compact) ? compact[0] : '';
  const digits = sign ? compact.slice(1) : compact;
  if (!/^\d{1,2}(?:00|25|50|75)$/.test(digits)) return null;
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function normalise(text: string): string {
  return text
    .toUpperCase()
    .replace(/[‒-―−]/g, '-')   // dashes and minus signs
    .replace(/<\s*([RL])\s*>/g, ' $1 ') // refractor labels <R> / <L>
    .replace(/[|]/g, ' ')
    .replace(/\t/g, ' ');
}

function stepped(raw: string, min: number, max: number): string | null {
  const value = Number(raw.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(value) || value < min || value > max) return null;
  if (Math.abs(value * 4 - Math.round(value * 4)) > 1e-6) return null; // must be a 0.25 step
  if (value === 0) return '0.00';
  return value > 0 ? `+${value.toFixed(2)}` : value.toFixed(2);
}

/** '?' marks a power whose sign or decimal point can't be trusted: it keeps its column but gives no value. */
const UNKNOWN = '?';

function tokens(text: string, explicitSigns = false): Token[] {
  const out: Token[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const [, fraction, written, word, signedWhole, integer] = match;
    if (fraction) continue;
    if (written) {
      const unsigned = !/^[+-]/.test(written) && Number(written.replace(',', '.')) !== 0;
      // On a slip that writes its signs, an unsigned power most likely lost its minus sign.
      out.push({kind: 'diopter', value: unsigned && explicitSigns ? UNKNOWN : written});
    }
    else if (word === 'PLANO' || word === 'PL') out.push({kind: 'plano'});
    else if (word === 'DS') out.push({kind: 'ds'});
    else if (signedWhole) out.push({kind: 'diopter', value: lostDecimal(signedWhole)});
    // "075" (a leading zero) is a power whose decimal point was lost, never an axis or a count.
    else if (integer && /^0\d{2}$/.test(integer)) out.push({kind: 'diopter', value: UNKNOWN});
    else if (integer) out.push({kind: 'int', value: Number(integer)});
  }
  return out;
}

/** Take one eye (SPH, CYL, AXIS) from the start of a token list; returns the eye and how many tokens it used. */
function takeEye(list: Token[], from = 0): {eye: ScannedEye; used: number} {
  const eye: ScannedEye = {sph: null, cyl: null, axis: null};
  let i = from, diopters = 0, sphericalOnly = false, garbled = false;
  for (; i < list.length; i++) {
    const t = list[i];
    if (t.kind === 'diopter') {
      // An unreadable power would shift every later value into the wrong column: stop here.
      if (t.value === null) {i++; break;}
      if (diopters === 2) break;
      const value = diopters === 0 ? stepped(t.value, -16, 16) : stepped(t.value, -6, 6);
      // A clearly read but impossible value (not a 0.25 step, out of range) means this eye's row
      // was misread, so none of it is trusted. A power whose sign alone is unsure ('?') only blanks itself.
      if (value === null && t.value !== UNKNOWN) garbled = true;
      if (diopters === 0) eye.sph = value; else eye.cyl = value;
      diopters++;
      continue;
    }
    if (t.kind === 'plano') {if (diopters === 0) {eye.sph = '0.00'; diopters = 1; continue;} break;}
    if (t.kind === 'ds') {sphericalOnly = true; if (diopters >= 1) {i++; break;} continue;}
    if (t.kind === 'int') {
      // A 3-4 digit number where a power should be lost both its sign and decimal point: hold the column.
      if (diopters < 2 && t.value >= 100) {diopters++; continue;}
      if (diopters === 2 && eye.axis === null && t.value >= 1 && t.value <= 180) {eye.axis = String(t.value); i++; break;}
      if (diopters === 2) break;
      if (diopters === 1 && eye.cyl === null) break; // an integer where CYL should be: stop
    }
  }
  if (garbled) return {eye: {sph: null, cyl: null, axis: null}, used: i - from};
  if (sphericalOnly && eye.sph !== null && eye.cyl === null) eye.cyl = '0.00';
  // An axis only means something with a non-zero cylinder.
  if (eye.cyl === null || eye.cyl === '0.00') eye.axis = null;
  return {eye, used: i - from};
}

const empty = (): ScannedEye => ({sph: null, cyl: null, axis: null});
const words = (line: string) => line.split(/[^A-Z0-9.]+/).filter(Boolean);

/** Where the right and left eye labels appear on a header line, or null if not both. */
function eyeOrder(line: string): 'right-first' | 'left-first' | null {
  const list = words(line.replace(/\./g, ''));
  const r = list.findIndex((word) => RIGHT_WORD.test(word));
  const l = list.findIndex((word) => LEFT_WORD.test(word));
  if (r < 0 || l < 0) return null;
  return r < l ? 'right-first' : 'left-first';
}

const diopterCount = (list: Token[]) => list.filter((t) => t.kind === 'diopter' || t.kind === 'plano').length;

export function parsePrescriptionText(text: string): ScannedPrescription {
  const lines = normalise(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  // Does the slip write signs on its powers? Then an unsigned power most likely lost its sign.
  const explicitSigns = /[+-]\s?\d{1,2}[.,]\d{2}(?!\d)/.test(normalise(text));
  let od = empty(), os = empty();
  let add: string | null = null;
  // Keep the reading of each eye with the most values (a later, fuller reading replaces a partial one).
  const filled = (eye: ScannedEye) => [eye.sph, eye.cyl, eye.axis].filter((value) => value !== null).length;
  const setRight = (eye: ScannedEye) => {if (filled(eye) > filled(od)) od = eye;};
  const setLeft = (eye: ScannedEye) => {if (filled(eye) > filled(os)) os = eye;};

  // A + B: lines that start with one eye's label.
  let pending: 'right' | 'left' | null = null;
  let pendingCandidates: ScannedEye[] = [];
  const flushPending = () => {
    if (pending && pendingCandidates.length) (pending === 'right' ? setRight : setLeft)(pendingCandidates[0]);
    pending = null; pendingCandidates = [];
  };
  for (const line of lines) {
    if (NEAR_ROW.test(line)) {flushPending(); continue;} // near rows repeat the eye label with reading powers
    if (eyeOrder(line)) {flushPending(); continue;} // a header naming both eyes: handled below as a table
    const isRight = RIGHT.test(line), isLeft = LEFT.test(line);
    if (isRight !== isLeft) {
      flushPending();
      const rest = line.replace(isRight ? RIGHT : LEFT, ' ');
      const list = tokens(rest, explicitSigns);
      if (diopterCount(list) > 0) {
        const {eye} = takeEye(list);
        (isRight ? setRight : setLeft)(eye);
      } else if (!/\d/.test(rest)) {
        pending = isRight ? 'right' : 'left'; // label on its own line: values follow
      }
      continue;
    }
    if (pending) {
      const list = tokens(line, explicitSigns);
      if (diopterCount(list) > 0) {
        const {eye} = takeEye(list);
        if (eye.sph !== null) {
          // Refractors print several readings and then a representative one in [brackets]; prefer it.
          if (/^\[/.test(line)) pendingCandidates.unshift(eye); else pendingCandidates.push(eye);
        }
      }
    }
  }
  flushPending();

  // C + D: a header naming both eyes, then table rows.
  for (let h = 0; h < lines.length; h++) {
    const order = eyeOrder(lines[h]);
    if (!order) continue;
    const firstIsRight = order === 'right-first';
    let distance: [ScannedEye, ScannedEye] | null = null;
    let near: [ScannedEye, ScannedEye] | null = null;
    const byRow: Record<string, [string | null, string | null]> = {};
    for (let i = h + 1; i < Math.min(lines.length, h + 8); i++) {
      const line = lines[i];
      if (eyeOrder(line) && i > h + 1) break; // another table starts
      const row = line.match(/^(SPH|SPHERE|SPH\.|CYL|CYLINDER|CYL\.|AXIS|AX|ADD)\b/);
      const list = tokens(row ? line.slice(row[0].length) : line, explicitSigns);
      if (row) {
        // D: one value per eye on a labelled row.
        const kind = row[1].startsWith('SPH') ? 'sph' : row[1].startsWith('CYL') ? 'cyl' : row[1].startsWith('AX') ? 'axis' : 'add';
        const values = list.map((t) => t.kind === 'diopter' ? t.value : t.kind === 'plano' ? '0.00' : t.kind === 'int' ? String(t.value) : null);
        if (values.length >= 2) byRow[kind] = [values[0], values[1]];
        continue;
      }
      if (diopterCount(list) < 2) continue;
      // C: both eyes on one row, in the header's order.
      const first = takeEye(list);
      const second = takeEye(list, first.used);
      // Both eyes must have taken something from the row; partly unreadable eyes keep what was clear.
      if (first.used === 0 || second.used === 0 || !filled(first.eye) || !filled(second.eye)) continue;
      const pair: [ScannedEye, ScannedEye] = [first.eye, second.eye];
      if (NEAR_ROW.test(line)) {if (!near) near = pair;}
      else if (!distance) distance = pair;
    }
    if (distance) {
      setRight(firstIsRight ? distance[0] : distance[1]);
      setLeft(firstIsRight ? distance[1] : distance[0]);
      if (near && !add) {
        // Reading ADD = near power minus distance power, when both eyes agree.
        const diff = (n: ScannedEye, d: ScannedEye) => n.sph !== null && d.sph !== null ? Number(n.sph) - Number(d.sph) : NaN;
        const a = diff(near[0], distance[0]), b = diff(near[1], distance[1]);
        if (Number.isFinite(a) && Math.abs(a - b) < 1e-6) add = stepped(String(a), 0.75, 3.5);
      }
    }
    if (byRow.sph) {
      const pick = (kind: string, index: 0 | 1) => byRow[kind]?.[firstIsRight ? index : (1 - index) as 0 | 1] ?? null;
      const eye = (index: 0 | 1): ScannedEye => {
        const sphRaw = pick('sph', index), cylRaw = pick('cyl', index), axisRaw = pick('axis', index);
        const sph = sphRaw ? stepped(sphRaw.includes('.') ? sphRaw : lostDecimal(sphRaw) ?? 'x', -16, 16) : null;
        const cyl = cylRaw ? stepped(cylRaw.includes('.') ? cylRaw : lostDecimal(cylRaw) ?? 'x', -6, 6) : null;
        const axisNumber = axisRaw && /^\d{1,3}$/.test(axisRaw) ? Number(axisRaw) : NaN;
        const axis = cyl && cyl !== '0.00' && axisNumber >= 1 && axisNumber <= 180 ? String(axisNumber) : null;
        return {sph, cyl, axis};
      };
      setRight(eye(0));
      setLeft(eye(1));
      if (!add && byRow.add) {
        const values = byRow.add.map((v) => v ? stepped(v.includes('.') ? v : lostDecimal(v) ?? 'x', 0.75, 3.5) : null);
        if (values[0] && (values[1] === null || values[1] === values[0])) add = values[0];
      }
    }
  }

  const joined = normalise(text);
  if (!add) {
    // "ADD +2.00", "ADD: 2.00", or "ADD +200" whose decimal point was lost (ADD is always positive).
    const addMatch = joined.match(/\bADD(?:ITION)?\b[^0-9+\n]{0,12}(\+?\s?\d[.,]\d{2}|\+?\s?\d{3})(?![\d.,])/);
    if (addMatch) {
      const raw = addMatch[1].replace(/\s/g, '');
      add = stepped(/[.,]/.test(raw) ? raw : lostDecimal(raw) ?? 'x', 0.75, 3.5);
    }
  }
  const pdMatch = joined.match(/(?:\b|I)P\.?\s?D\.?\b[^0-9\n]{0,12}(\d{2}(?:[.,]5|[.,]0)?)(?![\d.,])/);
  const pdValue = pdMatch ? Number(pdMatch[1].replace(',', '.')) : NaN;
  const pd = Number.isFinite(pdValue) && pdValue >= 50 && pdValue <= 76 ? String(pdValue) : null;
  const finalAdd = add && add.startsWith('+') ? add : null;
  const found = [od.sph, od.cyl, od.axis, os.sph, os.cyl, os.axis, finalAdd, pd].filter((value) => value !== null).length;
  return {od, os, add: finalAdd, pd, found};
}

/** True when both eyes have SPH and CYL, and an AXIS wherever CYL is not zero. */
export function isCompleteScan(scan: ScannedPrescription): boolean {
  const eye = (e: ScannedEye) => e.sph !== null && e.cyl !== null && (e.cyl === '0.00' || e.axis !== null);
  return eye(scan.od) && eye(scan.os);
}

/**
 * Combine several readings of the same photo. For each value, take the one most
 * readings agree on; on a tie, the earlier (preferred) reading wins. A value one
 * reading missed is filled from another.
 */
export function mergeScans(scans: ScannedPrescription[]): ScannedPrescription {
  const vote = (values: (string | null)[]): string | null => {
    const counts = new Map<string, number>();
    for (const value of values) if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
    let best: string | null = null, bestCount = 0;
    for (const value of values) if (value !== null && (counts.get(value) ?? 0) > bestCount) {best = value; bestCount = counts.get(value)!;}
    return best;
  };
  const eye = (side: 'od' | 'os'): ScannedEye => {
    const cyl = vote(scans.map((s) => s[side].cyl));
    const axis = cyl && cyl !== '0.00' ? vote(scans.filter((s) => s[side].cyl === cyl).map((s) => s[side].axis)) : null;
    return {sph: vote(scans.map((s) => s[side].sph)), cyl, axis};
  };
  const od = eye('od'), os = eye('os');
  const add = vote(scans.map((s) => s.add)), pd = vote(scans.map((s) => s.pd));
  const found = [od.sph, od.cyl, od.axis, os.sph, os.cyl, os.axis, add, pd].filter((value) => value !== null).length;
  return {od, os, add, pd, found};
}
