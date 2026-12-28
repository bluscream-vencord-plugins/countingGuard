/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { lodash } from "@webpack/common";

import { evaluate } from "./math";
import { PATTERNS } from "./patterns";

const { attempts, factorials, largest, maxLength, small } = PATTERNS.formula;

/** Ways to write a whole number that need no further numbers. Each returns undefined if it doesn't fit. */
const LEAVES: ((n: number) => string | undefined)[] = [
    n => String(n),
    // Not with an e at the end, because 0x1e+5 could be read as an exponent
    n => n % 16 === 14 ? undefined : `0x${n.toString(16)}`,
    n => n < 256 ? `0b${n.toString(2)}` : undefined,
    n => n * n < largest ? `sqrt(${n * n})` : undefined,
    n => n ** 3 < largest ? `round(cbrt(${n ** 3}))` : undefined,
    n => n > 0 && n < 20 ? `round(log2(${2 ** n}))` : undefined,
    n => n > 0 && n < 20 ? `round(log(2,${2 ** n}))` : undefined,
    n => `floor(${n}.${lodash.random(1, 99)})`,
    n => lodash.sample(small[n])
];

/** Ways to write a whole number with other whole numbers, which are written by `sub`. */
const RULES: ((n: number, sub: (n: number) => string) => string | undefined)[] = [
    (n, sub) => {
        const part = lodash.random(0, n);
        return `(${sub(n - part)}+${sub(part)})`;
    },
    (n, sub) => {
        const extra = lodash.random(1, 99);
        return `(${sub(n + extra)}-${sub(extra)})`;
    },
    // × instead of *, because Discord turns two * into italics
    (n, sub) => {
        const divisor = lodash.sample(lodash.range(2, Math.min(n, 100)).filter(d => n % d === 0));
        return divisor && `(${sub(divisor)}×${sub(n / divisor)})`;
    },
    (n, sub) => {
        const divisor = lodash.random(2, 12);
        return `(${sub(n * divisor)}/${sub(divisor)})`;
    },
    (n, sub) => {
        const divisor = n + lodash.random(1, 50);
        return `(${sub(n + divisor * lodash.random(1, 5))}%${sub(divisor)})`;
    },
    (n, sub) => {
        if (n < 4) return undefined;
        const base = lodash.random(2, Math.floor(Math.sqrt(n)));
        return `(${lodash.sample([`${base}^2`, `${base}²`, `pow(${base},2)`])}+${sub(n - base * base)})`;
    },
    (n, sub) => {
        const factorial = lodash.findLast(factorials, ([, value]) => value <= n);
        if (!factorial) return undefined;
        const [k, value] = factorial;
        return `(${lodash.sample([`fac(${k})`, `gamma(${k + 1})`])}+${sub(n - value)})`;
    },
    (n, sub) => {
        const bits = lodash.random(1, 4);
        return `(${sub(n * 2 ** bits + lodash.random(0, 2 ** bits - 1))}>>${bits})`;
    }
];

function write(n: number, depth: number): string {
    const options = depth > 0 && n < largest ? RULES : LEAVES;
    const sub = (part: number) => write(part, depth - lodash.random(1, 2));
    return options[lodash.random(options.length - 1)](n, sub) ?? write(n, depth);
}

/** A random formula without spaces that the counting bot reads as exactly this number. */
export function randomFormula(n: number): string {
    for (let i = 0; i < attempts; i++) {
        const formula = write(n, 3);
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
        const term = write(value, lodash.random(3));
        if (formula.length + term.length + 1 > length - 20 || evaluate(term) !== value) continue;
        formula += (total > n ? "-" : "+") + term;
        total += total > n ? -value : value;
    }
    const last = `${total > n ? "-" : "+"}floor(${Math.abs(n - total)}.`;
    // Doesn't start with a 9, because many of them would round up to the next number
    const decimals = lodash.times(length - formula.length - last.length - 1, () => lodash.random(1, 8)).join("");
    return `${formula}${last}${decimals})`;
}
