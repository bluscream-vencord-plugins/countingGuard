/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { NavContextMenuPatchCallback } from "@api/ContextMenu";
import type { MessageSendListener } from "@api/MessageEvents";
import { definePluginSettings } from "@api/Settings";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import type { Channel, Message } from "@vencord/discord-types";
import { Menu, MessageStore, showToast, UserStore } from "@webpack/common";

import { evaluate, sameNumber } from "./math";
import { PATTERNS } from "./patterns";

const logger = new Logger("CountingGuard");

const settings = definePluginSettings({
    channels: {
        type: OptionType.STRING,
        description: "Comma separated ids of counting channels. Right-click a channel to add or remove it.",
        default: ""
    },
    showMenuItem: {
        type: OptionType.BOOLEAN,
        description: "Show \"Mark as Counting Channel\" in a channel's right-click menu.",
        default: true
    },
    blockTwiceInARow: {
        type: OptionType.BOOLEAN,
        description: "Block your message if you sent the last number.",
        default: true
    },
    validReaction: {
        type: OptionType.STRING,
        description: "The reaction the counting bot puts on correct numbers.",
        default: PATTERNS.defaults.validReaction
    },
    invalidReaction: {
        type: OptionType.STRING,
        description: "The reaction the counting bot puts on wrong numbers.",
        default: PATTERNS.defaults.invalidReaction
    },
    resetPattern: {
        type: OptionType.STRING,
        description: "Regular expression matching the bot's message when someone breaks the count, after which counting starts at 1 again.",
        default: PATTERNS.defaults.resetPattern,
        isValid(value: string) {
            try {
                new RegExp(value, "i");
                return true;
            } catch (e) {
                return e instanceof Error ? e.message : "That isn't a valid regular expression.";
            }
        }
    }
});

const channelIds = () => settings.store.channels.split(PATTERNS.listSeparator).map(id => id.trim()).filter(Boolean);
const isCounting = (channelId: string) => channelIds().includes(channelId);

function toggleChannel(channel: Channel) {
    const ids = channelIds();
    const marked = ids.includes(channel.id);
    settings.store.channels = (marked ? ids.filter(id => id !== channel.id) : [...ids, channel.id]).join(PATTERNS.listSeparator);
    showToast({ text: marked ? `#${channel.name} is no longer a counting channel.` : `#${channel.name} is now a counting channel.` });
}

const hasReaction = (message: Message, emoji: string) => message.reactions?.some(r => r.emoji.name === emoji) ?? false;

function integerOf(content: string) {
    const value = evaluate(content);
    if (value === undefined) return undefined;
    const rounded = Math.round(value);
    return sameNumber(value, rounded) ? rounded : undefined;
}

interface CountState {
    next: number;
    lastAuthor?: string;
}

/** Works out the next number from the loaded messages: the bot's correct reactions, its reset messages and numbers it hasn't reacted to yet. */
function countState(channelId: string): CountState | undefined {
    const loaded = MessageStore.getMessages(channelId);
    // After jumping to old messages the newest ones aren't loaded, so the count can't be read from them.
    if (!loaded || loaded.hasMoreAfter) return undefined;
    const messages: Message[] = loaded._array;
    const { validReaction, invalidReaction, resetPattern } = settings.store;
    // An empty pattern would match every bot message.
    const reset = resetPattern ? new RegExp(resetPattern, "i") : undefined;

    let last: number | undefined;
    let scanFrom = -1;
    let lastAuthor: string | undefined;
    let counted = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        if (message.author.bot) {
            if (!reset?.test(message.content)) continue;
            last = counted;
            if (scanFrom === -1) scanFrom = i;
            break;
        }
        if (!hasReaction(message, validReaction)) continue;
        if (scanFrom === -1) scanFrom = i;
        lastAuthor ??= message.author.id;
        const value = integerOf(message.content);
        if (value !== undefined) {
            last = value + counted;
            break;
        }
        counted++;
    }
    if (last === undefined) return undefined;

    const state: CountState = { next: last + 1, lastAuthor };
    for (const message of messages.slice(scanFrom + 1)) {
        if (message.author.bot || message.state === PATTERNS.failedState || hasReaction(message, invalidReaction) || integerOf(message.content) !== state.next) continue;
        state.next++;
        state.lastAuthor = message.author.id;
    }
    return state;
}

function block(text: string) {
    showToast({ text, variant: "critical" });
    return { cancel: true };
}

const onBeforeMessageSend: MessageSendListener = (channelId, message) => {
    if (!isCounting(channelId)) return;
    const state = countState(channelId);
    if (!state) {
        logger.info(`Couldn't work out the count in ${channelId}, letting the message through.`);
        return;
    }
    if (settings.store.blockTwiceInARow && state.lastAuthor === UserStore.getCurrentUser().id)
        return block(`You sent the last number. Wait for someone else, the next one is ${state.next}.`);
    const value = evaluate(message.content);
    if (value === undefined) return block(`That isn't a number. The next one is ${state.next}.`);
    if (!sameNumber(value, state.next)) return block(`That's ${value}, but the next number is ${state.next}.`);
};

const channelMenuPatch: NavContextMenuPatchCallback = (children, { channel }: { channel?: Channel; }) => {
    if (!channel || !settings.store.showMenuItem || channel.isPrivate() || channel.isCategory() || channel.isVocal()) return;
    const marked = isCounting(channel.id);
    children.push(
        <Menu.MenuItem
            id={PATTERNS.menuItemId}
            label={marked ? "🔢 Unmark as Counting Channel" : "🔢 Mark as Counting Channel"}
            action={() => toggleChannel(channel)}
        />
    );
};

export default definePlugin({
    name: "CountingGuard",
    description: "Checks your messages in counting channels before they're sent and blocks anything that isn't the next number. Simple math like 1+1 counts.",
    authors: [
        { name: "Bluscream", id: 467777925790564352n },
        { name: "Claude Opus 5.5", id: 0n }
    ],
    settings,

    contextMenus: {
        [PATTERNS.channelMenu]: channelMenuPatch
    },

    onBeforeMessageSend
});
