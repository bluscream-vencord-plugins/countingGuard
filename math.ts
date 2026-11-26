/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { PATTERNS } from "./patterns";

const ALIASES: Record<string, string> = { "x": "*", "X": "*", "×": "*", "·": "*", "÷": "/", ":": "/", "−": "-" };

function tokenize(input: string): string[] | undefined {
    const tokens: string[] = [];
    const re = new RegExp(PATTERNS.token.source, "y");
    let index = 0;
    while (index < input.length) {
        re.lastIndex = index;
        const match = re.exec(input);
        if (!match) return undefined;
        index = re.lastIndex;
        if (match[1]) tokens.push(ALIASES[match[1]] ?? match[1].replace(",", "."));
    }
    return tokens;
}

/** Evaluates + - * / % ^ and parentheses without eval. Returns undefined for anything else. */
export function evaluate(input: string): number | undefined {
    const text = input.trim();
    if (!text || text.length > PATTERNS.maxExpressionLength) return undefined;
    const tokens = tokenize(text);
    if (!tokens?.length) return undefined;
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

    function primary(): number {
        const token = next();
        if (token === "(") {
            const value = expr();
            if (next() !== ")") throw new SyntaxError("Missing )");
            return value;
        }
        const value = Number(token);
        if (token === undefined || Number.isNaN(value)) throw new SyntaxError("Expected a number");
        return value;
    }

    function unary(): number {
        if (peek() === "-") { pos++; return -unary(); }
        if (peek() === "+") { pos++; return unary(); }
        return primary();
    }

    function power(): number {
        const base = unary();
        if (peek() !== "^") return base;
        pos++;
        return base ** power();
    }

    function term(): number {
        let value = power();
        while (peek() === "*" || peek() === "/" || peek() === "%") {
            const op = next();
            const right = power();
            value = op === "*" ? value * right : op === "/" ? value / right : value % right;
        }
        return value;
    }

    function expr(): number {
        let value = term();
        while (peek() === "+" || peek() === "-") value = next() === "+" ? value + term() : value - term();
        return value;
    }

    try {
        const value = expr();
        return pos === tokens.length && Number.isFinite(value) ? value : undefined;
    } catch {
        return undefined;
    }
}

export const sameNumber = (a: number, b: number) => Math.abs(a - b) < PATTERNS.epsilon;
