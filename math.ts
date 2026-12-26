/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { PATTERNS } from "./patterns";

function factorial(n: number): number {
    if (!Number.isInteger(n) || n < 0) throw new RangeError("Expected a whole number");
    let value = 1;
    // Past 170 it's Infinity anyway
    for (let i = 2; i <= Math.min(n, 171); i++) value *= i;
    return value;
}

const CONSTANTS = new Map([["pi", Math.PI], ["e", Math.E], ["tau", 2 * Math.PI], ["phi", (1 + Math.sqrt(5)) / 2]]);

/** The bot's functions. Its log takes the base first. */
const FUNCTIONS = new Map<string, (a: number, b?: number) => number>([
    ["sqrt", a => Math.sqrt(a)],
    ["cbrt", a => Math.cbrt(a)],
    ["abs", a => Math.abs(a)],
    ["round", a => Math.round(a)],
    ["floor", a => Math.floor(a)],
    ["ceil", a => Math.ceil(a)],
    ["trunc", a => Math.trunc(a)],
    ["exp", a => Math.exp(a)],
    ["ln", a => Math.log(a)],
    ["log", (a, b) => b === undefined ? Math.log(a) : Math.log(b) / Math.log(a)],
    ["log2", a => Math.log2(a)],
    ["log10", a => Math.log10(a)],
    ["pow", (a, b) => a ** (b ?? NaN)],
    ["fac", factorial],
    ["fact", factorial],
    ["gamma", a => factorial(a - 1)],
    ["sin", a => Math.sin(a)],
    ["cos", a => Math.cos(a)],
    ["tan", a => Math.tan(a)],
    ["asin", a => Math.asin(a)],
    ["acos", a => Math.acos(a)],
    ["atan", a => Math.atan(a)],
    ["sinh", a => Math.sinh(a)],
    ["cosh", a => Math.cosh(a)],
    ["tanh", a => Math.tanh(a)],
    ["deg", a => a * 180 / Math.PI],
    ["rad", a => a * Math.PI / 180]
]);

/** Operators that take a value on both sides, loosest first. Division and remainder round down like the bot's. */
const BINARY: Record<string, (a: number, b: number) => number>[] = [
    { "|": (a, b) => a | b },
    { "&": (a, b) => a & b },
    { "<<": (a, b) => a * 2 ** b, ">>": (a, b) => Math.floor(a / 2 ** b) },
    { "+": (a, b) => a + b, "-": (a, b) => a - b },
    { "*": (a, b) => a * b, "/": (a, b) => a / b, "//": (a, b) => Math.floor(a / b), "%": (a, b) => a - b * Math.floor(a / b) }
];

function tokenize(input: string): string[] | undefined {
    const tokens: string[] = [];
    const re = new RegExp(PATTERNS.token);
    while (re.lastIndex < input.length) {
        const match = re.exec(input);
        if (!match) return undefined;
        tokens.push(PATTERNS.operatorAliases[match[0]] ?? match[0]);
    }
    return tokens;
}

/** Reads a message like the counting bot: only up to the first space, as a number or math. Returns undefined for what the bot ignores. */
export function evaluate(input: string): number | undefined {
    const text = input.trim().split(PATTERNS.whitespace, 1)[0].toLowerCase()
        .replace(PATTERNS.superscripts, digits => "^" + Array.from(digits, d => PATTERNS.superscriptDigits.indexOf(d)).join(""));
    if (!text || text.length > PATTERNS.maxExpressionLength) return undefined;
    const tokens = tokenize(text);
    if (!tokens) return undefined;
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    const expect = (token: string) => {
        if (next() !== token) throw new SyntaxError(`Missing ${token}`);
    };

    function primary(): number {
        const token = next();
        if (token === "(") {
            const value = binary(0);
            expect(")");
            return value;
        }
        const fn = FUNCTIONS.get(token);
        if (fn) {
            expect("(");
            const first = binary(0);
            let second: number | undefined;
            if (fn.length !== 1 && peek() === ",") {
                pos++;
                second = binary(0);
            }
            expect(")");
            return fn(first, second);
        }
        const value = CONSTANTS.get(token) ?? Number(token?.replaceAll("_", ""));
        if (Number.isNaN(value)) throw new SyntaxError("Expected a number");
        return value;
    }

    function power(): number {
        const base = primary();
        if (peek() !== "^") return base;
        pos++;
        return base ** unary();
    }

    function unary(): number {
        if (peek() === "-") { pos++; return -unary(); }
        if (peek() === "~") { pos++; return ~unary(); }
        return power();
    }

    function binary(level: number): number {
        if (level === BINARY.length) return unary();
        let value = binary(level + 1);
        while (Object.hasOwn(BINARY[level], peek())) value = BINARY[level][next()](value, binary(level + 1));
        return value;
    }

    try {
        const value = binary(0);
        return pos === tokens.length && Number.isFinite(value) ? value : undefined;
    } catch {
        return undefined;
    }
}

/** The number the bot counts a value as. It accepts 1.4 as 1, but nobody knows about 1.6, so that has none. */
export function countOf(value: number | undefined): number | undefined {
    if (value === undefined) return undefined;
    const rounded = Math.round(value);
    return rounded === Math.floor(value) ? rounded : undefined;
}
