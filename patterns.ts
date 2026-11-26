/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export const PATTERNS = {
    /** One token: a number (comma or dot decimals), an operator or a parenthesis, with surrounding spaces. */
    token: /\s*(\d+(?:[.,]\d+)?|[-+*/%^()xX×·÷:−])\s*/,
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
