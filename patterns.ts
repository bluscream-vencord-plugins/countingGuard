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
    menuItemId: "vc-counting-guard-toggle",
    channelMenu: "channel-context",
    formulaItemId: "vc-counting-guard-formula",
    composerMenu: "channel-attach",
    /** The bot's messages name the next number when someone breaks the count, a save is used or a number is deleted. */
    nextNumber: /(?:next number is|nächste zahl ist)\D{0,4}(\d(?:[\d.,]*\d)?)/i,
    /** In case the bot writes large numbers as 1,235 or 1.235. */
    digitSeparators: /[.,]/g,
    /** The bot "counting", whose math the formulas are made for. */
    botId: "510016054391734273",
    formula: {
        attempts: 50,
        maxLength: 90,
        /** How many of the ways to write a number each formula gets. */
        leavesPerFormula: 4,
        rulesPerFormula: 4,
        /** Numbers that get a formula that fills the whole message: 1, 10, 100, 1000 and so on. */
        milestone: /^10*$/,
        /** Numbers inside a formula stay below this. */
        largest: 1_000_000,
        factorials: [[3, 6], [4, 24], [5, 120], [6, 720], [7, 5040]],
        constants: [["pi", Math.PI], ["e", Math.E], ["tau", 2 * Math.PI], ["phi", (1 + Math.sqrt(5)) / 2]] as [string, number][],
        small: {
            0: ["sin(0)", "floor(cos(1))"],
            1: ["cos(0)", "round(sin(pi/2))", "floor(phi)"],
            2: ["floor(e)", "round(phi)"],
            3: ["floor(pi)", "ceil(e)"],
            4: ["ceil(pi)"],
            6: ["floor(tau)"],
            7: ["ceil(tau)", "floor(exp(2))"]
        } as Record<number, string[]>
    },
    /** Numbers that get a reaction when someone reaches them: 100, 1000, 10000 and so on. */
    celebrated: /^100+$/,
    /** One of these goes on a milestone someone reached. */
    milestoneReactions: ["🎉", "🎊", "🥂", "🍾", "🏆"],
    listSeparator: ",",
    defaults: {
        validReactions: "✅,☑️,💯",
        invalidReaction: "❌",
        resetPattern: "zerstört|ruined|broke|reset|wrong number"
    }
};
