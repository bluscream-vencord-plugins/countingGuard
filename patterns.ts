/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export const PATTERNS = {
    /** One token: a number (also 1e3, 1_000, 0x10, 0b11 and 0o17), a name, an operator, a parenthesis or a comma. */
    token: /0x[\da-f]+|0b[01]+|0o[0-7]+|(?:\d[\d_]*\.?\d*|\.\d+)(?:e[-+]?\d+)?|[a-z][a-z\d]*|\*\*|\/\/|<<|>>|[-+*/%^()|&~,×÷−]/y,
    /** Other ways people write an operator, and the operator each one stands for. */
    operatorAliases: { "**": "^", "×": "*", "÷": "/", "−": "-" } as Record<string, string>,
    superscripts: /[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,
    superscriptDigits: "⁰¹²³⁴⁵⁶⁷⁸⁹",
    /** The bot reads a message only up to here. */
    whitespace: /\s/,
    /** Something meant as a number, not as text. */
    looksLikeMath: /^[-+−~√∛(|[]*\.?\d/,
    /** Discord's state of a message of yours that didn't send, which the bot never saw. */
    failedState: "SEND_FAILED",
    maxExpressionLength: 200,
    menuItemId: "vc-counting-guard-toggle",
    channelMenu: "channel-context",
    listSeparator: ",",
    defaults: {
        validReactions: "✅,☑️,💯",
        invalidReaction: "❌",
        resetPattern: "zerstört|ruined|broke|reset|wrong number"
    }
};
