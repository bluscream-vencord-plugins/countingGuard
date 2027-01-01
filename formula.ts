/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { lodash } from "@webpack/common";

import { evaluate } from "./math";
import { PATTERNS } from "./patterns";

const { attempts, constants, factorials, largest, leavesPerFormula, maxLength, rulesPerFormula, small } = PATTERNS.formula;

type Leaf = (n: number) => string | undefined;
type Rule = (n: number, sub: (n: number) => string) => string | undefined;

interface Style {
    leaves: Leaf[];
    rules: Rule[];
}

const pick = <T>(options: readonly T[]) => options[lodash.random(options.length - 1)];

/** Functions that rarely give a whole number. Each returns what to put in to get about t, and how to write that. */
const CURVES: ((t: number) => [x: number, write: (x: string) => string])[] = [
    t => [t ** 2, x => `sqrt(${x})`],
    t => [t ** 3, x => `cbrt(${x})`],
    t => [Math.exp(t), x => `ln(${x})`],
    t => [10 ** t, x => `log10(${x})`],
    t => [2 ** t, x => `log2(${x})`],
    t => {
        const base = lodash.random(3, 12);
        return [base ** t, x => `log(${base},${x})`];
    },
    t => [Math.log(t), x => `exp(${x})`],
    t => {
        const base = lodash.random(2, 12);
        return [Math.log(t) / Math.log(base), x => x.startsWith("-") ? `pow(${base},${x})` : pick([`pow(${base},${x})`, `${base}^${x}`])];
    },
    t => [Math.sqrt(t), x => pick([`${x}²`, `${x}^2`, `pow(${x},2)`])],
    t => [Math.cbrt(t), x => pick([`${x}³`, `${x}^3`, `pow(${x},3)`])],
    t => [t * Math.PI / 180, x => `deg(${x})`],
    t => [t * 180 / Math.PI, x => `rad(${x})`],
    t => [Math.asinh(t), x => `sinh(${x})`],
    t => [Math.acosh(t), x => `cosh(${x})`],
    t => [Math.atan(t), x => `tan(${x})`],
    t => {
        const size = Math.ceil(t) + lodash.random(1, 50);
        return pick([[Math.asin(t / size), x => `${size}×sin(${x})`], [Math.acos(t / size), x => `${size}×cos(${x})`]]);
    },
    t => {
        const [name, value] = pick(constants);
        return pick([[t / value, x => `${name}×${x}`], [t * value, x => `${x}/${name}`]]);
    }
];

/** A curve that is rounded to n. It stays well away from where the rounding flips, in case the bot is a little less exact. */
function curve(n: number): string | undefined {
    const [rounding, offset] = pick([["floor", 0], ["trunc", 0], ["round", -0.5], ["ceil", -1]] as const);
    const target = n + offset + lodash.random(0.3, 0.7);
    if (target < 0) return undefined;
    const [x, write] = pick(CURVES)(target);
    if (!(x < largest)) return undefined;
    for (let digits = 0; digits < 6; digits++) {
        const inner = write(x.toFixed(digits));
        if (Math.abs((evaluate(inner) ?? NaN) - target) < 0.15) return `${rounding}(${inner})`;
    }
    return undefined;
}

/** A plain whole number. Not hex with an e at the end, because 0x1e+5 could be read as an exponent. */
const literal = (n: number) => pick([String(n), n % 16 === 14 ? String(n) : `0x${n.toString(16)}`, `0o${n.toString(8)}`, n < 256 ? `0b${n.toString(2)}` : String(n)]);

/** Ways to write a whole number that need no further numbers. Each returns undefined if it doesn't fit. */
const LEAVES: Leaf[] = [
    literal,
    curve,
    curve,
    curve,
    n => n > 0 && n % 100 === 0 ? `${n / 100}e2` : undefined,
    n => n * n < largest ? `sqrt(${n * n})` : undefined,
    n => n ** 3 < largest ? `round(cbrt(${n ** 3}))` : undefined,
    n => n > 0 && n < 20 ? `round(${pick([`log2(${2 ** n})`, `log(2,${2 ** n})`])})` : undefined,
    n => `${pick(["floor", "trunc"])}(${n}.${lodash.random(1, 99)})`,
    n => n > 0 ? `ceil(${n - 1}.${lodash.random(1, 99)})` : undefined,
    n => n > 0 ? `abs(~${n - 1})` : undefined,
    n => lodash.sample(small[n])
];

/** Ways to write a whole number with other whole numbers, which are written by `sub`. */
const RULES: Rule[] = [
    (n, sub) => {
        const part = lodash.random(0, n);
        return `(${sub(n - part)}+${sub(part)})`;
    },
    (n, sub) => {
        const extra = lodash.random(1, 99);
        return `(${sub(n + extra)}-${sub(extra)})`;
    },
    // A flat row of numbers
    (n, sub) => {
        const added = lodash.random(1, 50);
        const taken = lodash.random(1, 50);
        const part = lodash.random(0, n);
        return `(${sub(n - part + taken)}+${sub(added)}-${sub(taken)}+${sub(part)}-${sub(added)})`;
    },
    (n, sub) => {
        const extra = lodash.random(1, 99);
        return `(-${sub(extra)}+${sub(n + extra)})`;
    },
    (n, sub) => {
        const extra = lodash.random(1, 200);
        return `abs(${sub(extra)}-${sub(n + extra)})`;
    },
    // × instead of *, because Discord shows text between two * in italics
    (n, sub) => {
        const divisor = lodash.sample(lodash.range(2, Math.min(n, 100)).filter(d => n % d === 0));
        return divisor && `(${sub(divisor)}×${sub(n / divisor)})`;
    },
    (n, sub) => {
        if (n < 6) return undefined;
        const factor = lodash.random(2, Math.min(25, Math.floor(n / 2)));
        return `(${sub(factor)}×${sub(Math.floor(n / factor))}+${sub(n % factor)})`;
    },
    (n, sub) => {
        const divisor = lodash.random(2, 12);
        return `(${sub(n * divisor)}${pick(["/", "÷"])}${sub(divisor)})`;
    },
    (n, sub) => {
        const divisor = lodash.random(3, 30);
        return `(${sub(n * divisor + lodash.random(1, divisor - 1))}//${sub(divisor)})`;
    },
    (n, sub) => {
        const divisor = n + lodash.random(1, 50);
        return `(${sub(n + divisor * lodash.random(1, 5))}%${sub(divisor)})`;
    },
    (n, sub) => {
        if (n < 4) return undefined;
        const base = lodash.random(2, Math.floor(Math.sqrt(n)));
        return `(${pick([`${base}^2`, `${base}²`, `pow(${base},2)`])}+${sub(n - base ** 2)})`;
    },
    // Up to the next square and back down
    (n, sub) => {
        const base = Math.floor(Math.sqrt(n)) + lodash.random(1, 4);
        return `(${pick([`${base}^2`, `${base}²`, `pow(${base},2)`])}-${sub(base ** 2 - n)})`;
    },
    (n, sub) => {
        if (n < 8) return undefined;
        const base = lodash.random(2, Math.floor(Math.cbrt(n + 0.5)));
        return `(${pick([`${base}^3`, `${base}³`, `pow(${base},3)`])}+${sub(n - base ** 3)})`;
    },
    (n, sub) => {
        const factorial = lodash.findLast(factorials, ([, value]) => value <= n);
        if (!factorial) return undefined;
        const [k, value] = factorial;
        return `(${pick([`fac(${k})`, `gamma(${k + 1})`])}+${sub(n - value)})`;
    },
    (n, sub) => {
        const bits = lodash.random(1, 4);
        return `(${sub(n * 2 ** bits + lodash.random(0, 2 ** bits - 1))}>>${bits})`;
    },
    (n, sub) => {
        const bits = lodash.random(1, 4);
        return n < 2 ** bits ? undefined : `((${literal(n >> bits)}<<${bits})+${sub(n % 2 ** bits)})`;
    },
    n => {
        const mask = n | lodash.random(1, 255);
        return `(${literal(n | lodash.random(1, 1023) & ~mask)}&${literal(mask)})`;
    },
    n => {
        const part = n & lodash.random(1, 1023);
        return `(${literal(part)}|${literal(n & ~part | n & lodash.random(1, 1023))})`;
    }
];

/** Every formula only gets a few of the ways to write numbers, so that they don't all look like the same mix. */
const randomStyle = (): Style => ({ leaves: lodash.sampleSize(LEAVES, leavesPerFormula), rules: lodash.sampleSize(RULES, rulesPerFormula) });

function write(n: number, depth: number, style: Style): string {
    const sub = (part: number) => write(part, depth - lodash.random(1, 2), style);
    if (depth > 0 && n < largest) {
        for (const rule of lodash.shuffle(style.rules)) {
            const formula = rule(n, sub);
            if (formula) return formula;
        }
    }
    for (const leaf of lodash.shuffle(style.leaves)) {
        const formula = leaf(n);
        if (formula) return formula;
    }
    return literal(n);
}

/** A random formula without spaces that the counting bot reads as exactly this number. */
export function randomFormula(n: number): string {
    for (let i = 0; i < attempts; i++) {
        const formula = write(n, lodash.random(1, 4), randomStyle());
        if (formula.length <= maxLength && evaluate(formula) === n) return formula;
    }
    return String(n);
}

/** A formula for exactly this number that is exactly `length` characters long. It's one flat sum, so it isn't nested deeper than a short one. */
export function longFormula(n: number, length: number): string {
    let formula = randomFormula(n);
    let total = n;
    // The last 20 to 40 characters are for the number that brings the sum back to n
    while (length - formula.length > 40) {
        const value = lodash.random(1, 999);
        const term = write(value, lodash.random(3), randomStyle());
        if (formula.length + term.length + 1 > length - 20 || evaluate(term) !== value) continue;
        formula += (total > n ? "-" : "+") + term;
        total += total > n ? -value : value;
    }
    const last = `${total > n ? "-" : "+"}floor(${Math.abs(n - total)}.`;
    // Doesn't start with a 9, because many of them would round up to the next number
    const decimals = lodash.times(length - formula.length - last.length - 1, () => lodash.random(1, 8)).join("");
    return `${formula}${last}${decimals})`;
}
