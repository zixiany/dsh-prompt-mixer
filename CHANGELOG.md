# Changelog

All notable changes to this package.

## 0.2.2 — 2026-12-03

- Fixed one-shot presets staying checked after a send. The checkbox is now cleared as soon as the send is accepted, while a per-turn cache still reuses those presets for steering messages in the same turn.
- Removed the reliance on a session `turn/end` event for consuming the selection, which could leave it stuck.

## 0.2.1 — 2026-12-03

- Fixed presets not being attached to steering/interjection messages or to later messages in the same turn. A one-shot selection is now cleared from the checkbox as soon as the send is accepted, while steering messages in that turn reuse the presets already sent in it.
- Fixed the checkbox staying checked after a send.
- Fixed injection landing on synthetic user-role context (runtime/time snapshots, skill catalog) instead of the message the user actually sent. Only user-authored sources are targeted now.
- Presets are appended to the real user message even when its text contains newlines.

## 0.2.0 — 2026-12-02

- Renamed the package from `dsh-preset-prompts` to `dsh-prompt-mixer` and refocused it on mixing short prompt snippets rather than assigning a role to the model.
- Added per-preset conflict definitions: the editor can mark which presets a preset conflicts with; selecting conflicting presets turns them red, and a hover tooltip names the conflict.
- Official presets are the reviewed set across six categories with conflict definitions; the picker groups them by category, supports per-item and per-category add, and shows conflicts in normal text while red is reserved for the selected-conflict state.

## 0.1.1

- Categories can now be deleted; their presets move into the first remaining category, and the last category cannot be removed.
- The expanded panel can be resized by dragging the handle under its list, and the height is remembered.
- Added an "Official presets" picker that copies built-in presets into your own library in one click. The copy is placeholder text for now and will be replaced later.

## 0.1.0

First release.

- Adds an expandable preset-prompt panel to the composer, with unlimited multi-select, custom preset creation and editing, categories, and drag ordering across categories.
- Adds a per-preset sticky flag: sticky selections survive a send, ordinary selections are consumed by one send.
- Adds one global Before/After switch for where the preset bodies are attached.
- Keeps the selection per Session and persists the library in `presets.json` beside the plugin.
- Injects the selected bodies into the model-visible user message through the `agent/pre-step` waterfall.
- Shows a large attachment badge above the composer and a per-turn badge in Chat.
