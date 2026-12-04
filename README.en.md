# Prompt mixer (dsh-prompt-mixer)

A DeepSeek Harness plugin. It turns short prompt snippets into an expandable panel in the composer and attaches the selected bodies, in order, before or after the next message. It is about mixing snippets, not about assigning an AI a role.

## Features

- **Composer entry**: a "🧩 Presets" button in the composer tool row opens a full-width panel.
- **Unlimited multi-select**: any number of presets at once; the button shows the count.
- **Custom presets**: create, edit, and delete presets from the panel.
- **Categories and ordering**: presets are grouped by category; drag a preset to reorder it or move it to another category; reorder categories with the up/down controls, and delete a category (its presets move into the first remaining one; the last category cannot be deleted).
- **Resizable panel**: drag the handle under the list to change its height; the height is remembered.
- **Official presets**: an "Official presets" button opens a built-in list grouped into six categories, with per-item and whole-category add buttons. Conflicts are shown in normal text; only the selected-conflict state is red.
- **Sticky flag**: mark a preset as sticky (★). Sticky presets stay checked; ordinary ones are unchecked as soon as a send is accepted, while steering messages in the same turn reuse what that turn already sent.
- **Conflict warnings**: while editing a preset, tick the presets it conflicts with; selecting conflicting presets marks them red and a hover tooltip names the conflict.
- **Insert position**: one global Before/After switch at the top of the panel.
- **Per-Session selection**: every conversation keeps its own selection.
- **Visible status**: when the panel is closed, a large badge above the composer lists "Will attach N presets (before/after)" and the preset names; each completed turn also shows "Attached this turn".

## How it works

- The Client half owns the UI and selection state. The library and selection are stored locally and served over an authenticated JSON route.
- The Host half listens to the `agent/pre-step` waterfall and inserts the preset bodies as extra text blocks at the start or end of the user message before it enters the next step. It never rewrites the draft and never touches another plugin's state.
- Non-sticky selections are consumed after injection; sticky selections stay.

## Install

```sh
dsh plugin add .
```

Or use **Plugins** → **Add plugin** in the Web UI and pick this directory.

## Data

The library lives in `presets.json` beside this plugin (git-ignored). It is presentation data and never enters a Session log.

## Known limitations

- Presets are injected into the **model-visible user message**; the original message bubble's body is not rewritten, and the UI reports what was attached with a badge.
- The per-turn badge relies on the running Host's in-memory record; historical turns lose it after a restart.
- The UI is available only in the Web-based DeepSeek Harness.

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).
