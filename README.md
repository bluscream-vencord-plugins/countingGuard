# CountingGuard

Equicord user plugin: stops you from breaking the count in counting channels. Before a message is sent in a channel you marked, it checks that the message is the next number, and blocks it with a toast if not.

## Usage

Right-click a text channel and choose **🔢 Mark as Counting Channel** (or **Unmark**). The marked channels are also listed in the settings.

## What gets through

- The next number, written plainly (`17`) or as simple math: `+ - * / % ^` and parentheses. `x`, `×`, `÷` and `:` work too, and `1,5` is read as 1.5. If the next number is 2, `1+1` passes; if it's 1, `1+1-1+1` (which is 2) doesn't.
- Nothing else: text, emojis, or a number followed by text are blocked.
- Optionally, nothing at all if you sent the last number, since most counting bots don't allow counting twice in a row.

## How it knows the next number

It reads the channel's loaded messages:

1. The newest number the counting bot marked as correct (✅ by default).
2. Correct messages it can't read, like an emoji number, still count as one step each.
3. The bot's message when someone breaks the count (matched by the *reset pattern*) means counting starts at 1 again.
4. Newer numbers the bot hasn't reacted to yet are counted if they're right and not marked wrong (❌).

If it can't tell (for example nothing counted is loaded, or you jumped to old messages so the newest ones aren't loaded), the message goes through unchecked. Messages of yours that failed to send don't count.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| Channels | empty | Comma separated counting channel ids. |
| Show menu item | on | Show the Mark/Unmark item in channel menus. |
| Block twice in a row | on | Block your message if you sent the last number. |
| Valid reaction / Invalid reaction | ✅ / ❌ | What the bot reacts with. |
| Reset pattern | `zerstört\|ruined\|broke\|reset\|wrong number` | Regular expression for the bot's "count broken" message. |

## Install

```sh
cd src/userplugins
git clone https://github.com/bluscream-vencord-plugins/countingGuard
```

Rebuild Equicord and enable CountingGuard.
