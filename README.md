# CountingGuard

Equicord user plugin: stops you from breaking the count in counting channels. Before a message is sent in a channel you marked, it checks how the counting bot would read it, and blocks wrong numbers with a toast. It follows the rules of the bot [counting](https://countingbot.com) (`510016054391734273`), worked out by trying them.

## Usage

Right-click a text channel and choose **🔢 Mark as Counting Channel** (or **Unmark**). The marked channels are also listed in the settings.

### Counting formula

On servers with the bot *counting*, the **+** menu next to the message box of a marked channel has **🔢 Insert Counting Formula**. It replaces what is in the message box with a random formula for the next number, such as `((gamma(4)+round(log(2,1024)))>>2)` for 4. Every formula gets its own random mix of styles, from bit operations to logarithms and angles. Nothing is sent until you press Enter, and the message is checked again then, in case someone else was faster.

For 1, 10, 100, 1000 and so on, the formula fills the whole message: 2000 characters, or 4000 with Nitro.

### Milestone reactions

Off by default. With *React to milestones* on, when the bot marks someone's 100, 1000, 10000 and so on as correct, the plugin reacts to it with 🎉, 🎊, 🥂, 🍾 or 🏆, picked at random. This needs permission to add reactions and to read the message history, and the message has to be loaded, so open the channel once after starting Discord.

## What gets through

- The next number, written plainly (`17`) or as math (see below).
- Messages that start with text, like `hi 5` or an emoji, because the bot ignores them. Turn off *Allow text* if the bot is in numbers only mode, where any text breaks the count.
- Not messages that look like a number but that the bot can't read, like `5!` or `(1 + 1)`. They wouldn't break the count, but they wouldn't count either.
- Optionally, no number at all if you sent the last one, since most counting bots don't allow counting twice in a row.

## Math the bot understands

**It only reads up to the first space.** `5 hello` counts as 5, and `1 + 1` counts as 1, not 2.

| Kind | What works |
| --- | --- |
| Operators | `+ - * / // % ^ **`, `× ÷ −`, `²` and other superscripts, `<< >> & \| ~`, parentheses |
| Numbers | `1.5`, `.5`, `1e3`, `1_000`, `0x10`, `0b11`, `0o17` |
| Constants | `pi`, `e`, `tau`, `phi` |
| Roots and powers | `sqrt`, `cbrt`, `pow(2,3)`, `exp` |
| Logarithms | `ln` and `log` (natural), `log(base,x)`, `log2`, `log10` |
| Rounding | `round`, `floor`, `ceil`, `trunc`, `abs` |
| Factorials | `fac`, `fact`, `gamma` |
| Angles (radians) | `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`, `deg`, `rad` |

Upper and lower case don't matter. `%` and `//` round down, so `-7%4` is 1. `1.4` counts as 1.

These don't work: `5!`, `+5`, `2(3)`, `2pi`, `√16`, `2x3`, `2·3`, `6:2`, `1,5`, `1,000`, `|-5|`, `[2+3]`, `min`, `max`, `mod`.

A message that is just `e` or starts with `pi ` is a number to the bot too, so it is checked like one.

## How it knows the next number

It reads the channel's loaded messages:

1. The newest number the counting bot marked as correct (✅, ☑️ or 💯 by default). Reactions that only people added don't count, but for messages from before Discord started it can't tell who reacted.
2. Correct messages it can't read, like an emoji number or an edited message, still count as one step each.
3. When the bot names the next number, in English or German, that number is used. For other bots, a message matched by the *reset pattern* means counting starts at 1 again.
4. Newer numbers the bot hasn't reacted to yet are counted if they're right and not marked wrong (❌).

If it can't tell (for example nothing counted is loaded, or you jumped to old messages so the newest ones aren't loaded), the message goes through unchecked. Messages of yours that failed to send don't count.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| Channels | empty | Comma separated counting channel ids. |
| Show menu item | on | Show the Mark/Unmark item in channel menus. |
| Show formula item | on | Show Insert Counting Formula in the + menu. |
| Block twice in a row | on | Block your message if you sent the last number. |
| Allow text | on | Let messages through that start with text. |
| React to milestones | off | React with a party emoji when the bot confirms 100, 1000, 10000 and so on. |
| Valid reactions / Invalid reaction | ✅,☑️,💯 / ❌ | What the bot reacts with. |
| Reset pattern | `zerstört\|ruined\|broke\|reset\|wrong number` | Regular expression for the bot's "count broken" message. |

## Install

```sh
cd src/userplugins
git clone https://github.com/bluscream-vencord-plugins/countingGuard
```

Rebuild Equicord and enable CountingGuard.
