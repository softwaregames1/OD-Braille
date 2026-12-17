# OD Braille

An [OpenDraft](https://github.com/Proteus-Technologies-Private-Limited/OpenDraft)
add-on that exports the script as **Braille Ready Format (.brf)**, the file
braille embossers, notetakers and refreshable braille displays read.

- **File → Export → Braille, contracted UEB grade 2 (.brf)** and
  **Braille, uncontracted UEB grade 1 (.brf)**, in Unified English Braille.
- Translation by [liblouis](https://liblouis.io) 3.40, compiled to
  WebAssembly and run on the device. Nothing leaves it, and it works the
  same in the web, desktop and mobile apps.
- Pages laid out by BANA *Braille Formats 2016*: 40 cells × 25 lines by
  default, braille page numbers at the right of the last line, the title as a
  running head, centred scene headings, and the script formatted as BANA
  formats a play (section 14).
- Turn it on in **Settings → Add-ons → Braille Export**, which asks for the
  page size (40 × 25, 34 × 25, 33 × 28 A4, a continuous file for a braille
  display, or any size from 20 to 60 cells and 10 to 60 lines) and what goes
  on each page.

## How the script is formatted

BANA's rules for plays, applied to screenplay elements
([section 14](https://brailleauthority.org/formats/2016manual-web/section14.html);
cells are BANA's "margins", first line then runovers):

| Screenplay element | Braille | BANA |
|---|---|---|
| Scene heading, act, episode, end of act | centred heading, a blank line before and after | 14.3.1 |
| Action before the first speech of a scene (the setting) | blocked paragraphs at 1-1, a blank line before; a blank line before the dialogue | 14.3.1, 1.9.3 |
| Character and dialogue | the name in cell 1 with the speech on its line, runovers in cell 3 | 14.1.4, 14.5.1 |
| Parenthetical after the name | on the name's line, in its parentheses | 14.4.1 |
| Parenthetical or action between speeches | 7-7, no blank lines around it | 14.4.1, 14.5.3 |
| More dialogue from the same speaker after a direction | 5-3 | 14.5.1 |
| Lyrics | verse: the first line after the name at 1-5, the other lines at 3-5 | 14.6.1 |
| Dual dialogue | transcriber's notes "A and B together" before and "Solo" after the two speeches | 14.5.2 |
| Cast list | 1-3 | 14.2.1 |
| Shot | cell-5 heading | 4 |
| Transition | 7-7, as a direction | 14.4.1 |
| THE END, as the last element | centred, a blank line before and after | 14.8.1 |

Bold, italic and underlining stay as UEB emphasis, except on speaker names
and stage directions, where BANA leaves it out (14.1.3, 14.4.1). Capitals are
kept. Sections, notes and pictures are not printed, as in OpenDraft's other
exports; pending suggestions are left out by core before an exporter sees the
script.

Pages ([section 1](https://www.brailleauthority.org/formats/2016manual-web/section01.html)):
the braille page number goes at the right of the last line, three cells
clear of the text (1.15.1); the running head is centred on line 1 of every
page but the title page and the first page of text (1.8.2); a centred heading
is never the last thing on a page, and no page starts with a blank line. The
title page carries the title page fields and the braille code used.

Not yet done: print page indicators (the script's own page numbers, 1.11),
and braille in languages other than English.

## Building it into OpenDraft

The add-on is a plugin from outside core, built the way core's
`docs/PLUGIN_DEVELOPMENT.md` describes, like OD-Sidekick.

```bash
npm ci
npm run link-core            # ./core -> ../OpenDraft (or: npm run link-core -- <path>)

# Desktop, mobile and web builds: compile it in
OPENDRAFT_PLUGINS=$PWD/src/register.ts npm run build              # in core/frontend
OPENDRAFT_PLUGINS=$PWD/src/register.ts frontend/node_modules/.bin/tauri build   # in core/

# A web server: drop in a runtime plugin folder, no rebuild of core
npm run package              # -> build/runtime/od-braille/
cp -r build/runtime/od-braille <server>/backend/plugins/
```

liblouis is loaded only when the writer exports (its own 500 KB chunk,
140 KB gzipped, in a build-time build).

## Checks

```bash
npm test                     # unit tests, against core's registry
npm run typecheck
npm run e2e -- <core>/frontend/dist   # the built app in Chrome; CHROME_PATH for another Chromium
```

`npm run e2e` turns the add-on on in Settings → Add-ons, exports the sample
script in both grades and checks the pages.

## liblouis and the licence

OD Braille's own code is MIT. liblouis is LGPL-2.1+, so it is kept as a
separate module in `vendor/liblouis/`: the WebAssembly build, its licence and
the exact version and tables it was built from (`VERSION`). OpenDraft core
stays MIT and never includes it; only builds that add this add-on do.

`npm run build:liblouis` (with [emsdk](https://emscripten.org) active)
rebuilds it from the pinned liblouis release, or from a modified source with
`LIBLOUIS_SRC=<path>`. It embeds only the tables the add-on uses: the UEB
grade 1 and 2 tables, what they include, and the North American Braille ASCII
display table that writes BRF.
