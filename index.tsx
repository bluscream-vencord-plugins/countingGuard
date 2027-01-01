/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { NavContextMenuPatchCallback } from "@api/ContextMenu";
import type { MessageSendListener } from "@api/MessageEvents";
import { definePluginSettings } from "@api/Settings";
import { getCurrentChannel, insertTextIntoChatInputBox } from "@utils/discord";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import type { Channel, Message } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { ChannelStore, ComponentDispatch, Constants, FluxDispatcher, GuildMemberStore, lodash, Menu, MessageStore, PermissionsBits, PermissionStore, RestAPI, showToast, UserStore } from "@webpack/common";

import { longFormula, randomFormula } from "./formula";
import { countOf, evaluate } from "./math";
import { PATTERNS } from "./patterns";

const logger = new Logger("CountingGuard");
const ChannelSectionStore: { getCurrentSidebarChannelId(channelId: string): string | null; } = findStoreLazy("ChannelSectionStore");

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
    showFormulaItem: {
        type: OptionType.BOOLEAN,
        description: "Show \"Insert Counting Formula\" in the + menu of counting channels, in servers with the counting bot.",
        default: true
    },
    blockTwiceInARow: {
        type: OptionType.BOOLEAN,
        description: "Block your message if you sent the last number.",
        default: true
    },
    allowText: {
        type: OptionType.BOOLEAN,
        description: "Let messages through that start with text, which the bot ignores. Turn this off if the bot is in numbers only mode, where text breaks the count.",
        default: true
    },
    reactToMilestones: {
        type: OptionType.BOOLEAN,
        description: "React with a random party emoji when the bot confirms that someone reached 100, 1000, 10000 and so on.",
        default: false
    },
    validReactions: {
        type: OptionType.STRING,
        description: "Comma separated reactions the counting bot puts on correct numbers.",
        default: PATTERNS.defaults.validReactions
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

const validReactions = () => settings.store.validReactions.split(PATTERNS.listSeparator).map(emoji => emoji.trim());
/** Messages seen getting a correct reaction, and whether a bot was among those who added it. */
const confirmedByBot = new Map<string, boolean>();
const hasReaction = (message: Message, emojis: string[]) => message.reactions?.some(r => emojis.includes(r.emoji.name)) ?? false;

interface ReactionTarget {
    channelId: string;
    messageId: string;
}

interface Reaction {
    emoji: { name?: string; };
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
    const { invalidReaction, resetPattern } = settings.store;
    const valid = validReactions();
    // An empty pattern would match every bot message.
    const reset = resetPattern ? new RegExp(resetPattern, "i") : undefined;

    let last: number | undefined;
    let scanFrom = -1;
    let lastAuthor: string | undefined;
    let counted = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        if (message.author.bot) {
            const named = message.author.id === PATTERNS.botId && PATTERNS.nextNumber.exec(message.content);
            if (named) {
                last = Number(named[1].replace(PATTERNS.digitSeparators, "")) - 1 + counted;
                if (scanFrom === -1) scanFrom = i;
                break;
            }
            if (!reset?.test(message.content)) continue;
            last = counted;
            if (scanFrom === -1) scanFrom = i;
            break;
        }
        // People react too, for example with 💯 on a chat message
        if (!hasReaction(message, valid) || confirmedByBot.get(message.id) === false) continue;
        if (scanFrom === -1) scanFrom = i;
        lastAuthor ??= message.author.id;
        // After an edit it no longer shows the number the bot read
        const value = message.editedTimestamp ? undefined : countOf(evaluate(message.content));
        if (value !== undefined) {
            last = value + counted;
            break;
        }
        counted++;
    }
    if (last === undefined) return undefined;

    const state: CountState = { next: last + 1, lastAuthor };
    for (const message of messages.slice(scanFrom + 1)) {
        if (message.author.bot || message.state === PATTERNS.failedState || hasReaction(message, [invalidReaction]) || countOf(evaluate(message.content)) !== state.next) continue;
        state.next++;
        state.lastAuthor = message.author.id;
    }
    return state;
}

let lastCelebrated: string | undefined;

/** Remembers who marked a message as correct, and reacts to a milestone once the bot did. */
async function onReaction(channelId: string, messageId: string, emoji: string | undefined, userIds: string[]) {
    if (!isCounting(channelId) || !emoji || !validReactions().includes(emoji)) return;
    const byBot = userIds.some(id => id === PATTERNS.botId || UserStore.getUser(id)?.bot);
    const message = MessageStore.getMessage(channelId, messageId);
    // If the same reaction was there before, it may have been the bot's
    const isFirst = (message?.reactions?.find(r => r.emoji.name === emoji)?.count ?? 0) <= userIds.length;
    if (byBot || isFirst && !confirmedByBot.has(messageId)) confirmedByBot.set(messageId, byBot);
    if (!byBot || !settings.store.reactToMilestones || messageId === lastCelebrated) return;
    if (!message || message.author.bot || !PATTERNS.celebrated.test(String(countOf(evaluate(message.content))))) return;
    const channel = ChannelStore.getChannel(channelId);
    if (!PermissionStore.can(PermissionsBits.ADD_REACTIONS, channel) || !PermissionStore.can(PermissionsBits.READ_MESSAGE_HISTORY, channel)) return;
    lastCelebrated = messageId;
    await RestAPI.put({ url: Constants.Endpoints.REACTION(channelId, messageId, PATTERNS.milestoneReactions[lodash.random(PATTERNS.milestoneReactions.length - 1)], "@me") });
}

function block(text: string) {
    showToast({ text, variant: "critical" });
    return { cancel: true };
}

const onBeforeMessageSend: MessageSendListener = (channelId, message) => {
    if (!isCounting(channelId)) return;
    const value = evaluate(message.content);
    if (value === undefined && settings.store.allowText && !PATTERNS.looksLikeMath.test(message.content.trim())) return;
    const state = countState(channelId);
    if (!state) {
        logger.info(`Couldn't work out the count in ${channelId}, letting the message through.`);
        return;
    }
    if (settings.store.blockTwiceInARow && state.lastAuthor === UserStore.getCurrentUser().id)
        return block(`You sent the last number. Wait for someone else, the next one is ${state.next}.`);
    if (value === undefined) return block(`The bot can't read that as a number. The next one is ${state.next}.`);
    if (countOf(value) !== state.next) return block(`The bot reads that as ${value}, but the next number is ${state.next}.`);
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

const composerMenuPatch: NavContextMenuPatchCallback = (children, { channel }: { channel: Channel; }) => {
    if (!settings.store.showFormulaItem || !isCounting(channel.id) || !GuildMemberStore.isMember(channel.guild_id, PATTERNS.botId)) return;
    children.push(
        <Menu.MenuItem
            id={PATTERNS.formulaItemId}
            label="🔢 Insert Counting Formula"
            action={() => {
                // The text goes to the message box that opened last, which would be the one of the other chat
                if (getCurrentChannel()?.id !== channel.id || ChannelSectionStore.getCurrentSidebarChannelId(channel.id))
                    return showToast({ text: "Close the other chat next to this one first.", variant: "critical" });
                const state = countState(channel.id);
                if (!state) return showToast({ text: "Couldn't work out the next number from the loaded messages.", variant: "critical" });
                if (settings.store.blockTwiceInARow && state.lastAuthor === UserStore.getCurrentUser().id)
                    return showToast({ text: "You sent the last number. Wait for someone else.", variant: "critical" });
                ComponentDispatch.dispatchToLastSubscribed("CLEAR_TEXT");
                insertTextIntoChatInputBox(PATTERNS.formula.milestone.test(String(state.next))
                    ? longFormula(state.next, UserStore.getCurrentUser().premiumType === 2 ? 4000 : 2000)
                    : randomFormula(state.next));
            }}
        />
    );
};

export default definePlugin({
    name: "CountingGuard",
    description: "Checks your messages in counting channels before they're sent and blocks wrong numbers. Understands the same math as the counting bot and lets text through.",
    authors: [
        { name: "Bluscream", id: 467777925790564352n },
        { name: "Claude Opus 5.5", id: 0n }
    ],
    settings,

    contextMenus: {
        [PATTERNS.channelMenu]: channelMenuPatch,
        [PATTERNS.composerMenu]: composerMenuPatch
    },

    flux: {
        // Big servers only load members on demand, and the + menu needs to know whether the bot is one.
        CHANNEL_SELECT({ guildId, channelId }: { guildId?: string | null; channelId?: string | null; }) {
            if (guildId && channelId && isCounting(channelId) && !GuildMemberStore.isMember(guildId, PATTERNS.botId))
                FluxDispatcher.dispatch({ type: "GUILD_MEMBERS_REQUEST", guildIds: [guildId], userIds: [PATTERNS.botId] });
        },

        MESSAGE_REACTION_ADD({ channelId, messageId, userId, emoji }: ReactionTarget & Reaction & { userId: string; }) {
            return onReaction(channelId, messageId, emoji.name, [userId]);
        },

        // Busy channels get their reactions in groups
        async MESSAGE_REACTION_ADD_MANY({ channelId, messageId, reactions }: ReactionTarget & { reactions: (Reaction & { users: string[]; })[]; }) {
            for (const { emoji, users } of reactions) await onReaction(channelId, messageId, emoji.name, users);
        }
    },

    onBeforeMessageSend
});
