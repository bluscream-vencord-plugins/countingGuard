/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export const PATTERNS = {
    /** One token: a number (comma or dot decimals), an operator or a parenthesis, with surrounding spaces. */
    token: /\s*(\d+(?:[.,]\d+)?|[-+*/%^()xX×·÷:−])\s*/,
    /** Other ways people write an operator, and the operator each one stands for. */
    operatorAliases: { "x": "*", "X": "*", "×": "*", "·": "*", "÷": "/", ":": "/", "−": "-" } as Record<string, string>,
    /** Discord's state of a message of yours that didn't send, which the bot never saw. */
    failedState: "SEND_FAILED",
    maxExpressionLength: 200,
    epsilon: 1e-9,
    menuItemId: "vc-counting-guard-toggle",
    channelMenu: "channel-context",
    listSeparator: ",",
    defaults: {
        validReaction: "✅",
        invalidReaction: "❌",
        resetPattern: "zerstört|ruined|broke|reset|wrong number"
    }
};
