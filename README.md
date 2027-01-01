<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/assets/logo-dark.png">
    <img alt="justMark" src="src/assets/logo-light.png" width="420">
  </picture>
</p>

A lightweight screenshot markup editor for Windows 11. It replaces the Snipping Tool's **editor**, not its capture:
Win+Shift+S and PrtScn work as always, and every snip opens in justMark, ready to mark up.

- **Every snip opens on its own.** Snip, mark it up, Copy or Save, Esc.
- **Still on the clipboard.** Just pasting into an email? Snip, paste, Esc.
- **Light.** Idle, it's a tray icon using about 2–4 MB of RAM; no window exists until a snip arrives. Mouse-up to editor on screen is under a second.

## Requirements

- Windows 11 with the WebView2 runtime (built in).
- Snipping Tool's **Automatically save screenshots** turned on (Snipping Tool > Settings). justMark watches the
  Screenshots folder for new snips; it follows the folder if it moves (e.g. OneDrive backup of Pictures).

## Install

**Recommended: build it yourself.** Clone the repo (or **Code > Download ZIP** and extract it), install
[Node.js](https://nodejs.org) and [Rust](https://rustup.rs), then double-click `promote.cmd`. It builds the installer
and installs justMark for your account (`%LOCALAPPDATA%\justMark`, no admin needed), then starts it.

**Or download a build** from [Releases](https://github.com/kernelhappy/justMark/releases):

- `justMark_<version>_x64-setup.exe`: the installer. Adds Open with associations, Start menu entry and an uninstaller.
- `justMark_<version>_x64-portable.zip`: just `justmark.exe`. Extract it anywhere and run it. No Open with
  associations; to remove it, turn off Start at login and the right-click entry in Settings, then delete the exe.

Neither is code-signed, so Windows SmartScreen will say "Windows protected your PC": click **More info > Run
anyway**. That warning is why building it yourself is the recommended path.

Either way, justMark lives in the tray. Turn on **Start at login** in Settings to have it start with Windows.
Uninstall from Settings > Apps.

## Editing

| Tool | Key | | Tool | Key |
|---|---|---|---|---|
| Select | V | | Ellipse | E |
| Highlighter | H | | Cloud | C |
| Pen | P | | Polyline / Polygon | G |
| Line | L | | Text | T |
| Arrow | A | | Callout | B |
| Rectangle | R | | Crop | X |
| Number | N | | Obscure | M |
| Extract text | O | | | |

- **Ctrl+S** saves (PNG, JPG or PDF; the Save button shows which), the **Copy** button always copies the full annotated PNG, and Print is under Save's ▾.
- **Ctrl+C** copies the screenshot immediately after drawing or when nothing is selected. With **Select (V)** active and objects selected, **Ctrl+C** copies those objects and **Ctrl+X** cuts them. **Ctrl+V** pastes them in the same window. This object clipboard is separate from the Windows clipboard.
- In **Select**, Shift-click to toggle objects, drag around them to select fully enclosed objects, or press **Ctrl+A** for all. Drag a selected object to move the selection. Arrow keys nudge by one image pixel, or ten with Shift.
- **Ctrl+G** groups the selection and **Ctrl+Shift+G** ungroups it. Groups move as a unit. Ungroup to edit individual members. The alignment icons appear when you select multiple objects or a group. With one group selected they align its members. With multiple groups selected they move each group as a unit. Select at least three items to distribute them evenly.
- **Ctrl+Z / Ctrl+Y** undo and redo. **Esc** steps back (cancel crop, finish text, deselect), then closes; it asks
  first if there's markup you haven't saved or copied.
- Each tool remembers its own style: line, fill and text colors, weight, fill pattern, see-through opacity.
- Fills come solid or in patterns (hatches, grid, halftones, brick, checkerboard…) with a density slider.
- **Cloud (C)**: drag for a box cloud, or click points for a free shape (the first point closes it, double-click or Enter ends it open).
- Crop is never destructive: crop again to see the whole capture and adjust, or Reset.
- **Number (N)** places a numbered circle. Drag from a point to the circle to add a leader. Double-click a number or choose **Description** to edit its label. Turn on **Legend** to include a table below the screenshot in Copy, Save and Print. Click a legend description to type directly in the table. Enter saves, Tab advances and Esc cancels. The color swatch beside **Legend** changes the background and the text automatically switches between black and white. **Copy list** copies plain text separately. Only markers centered inside the crop are numbered, in creation order.
- **Obscure (M)** offers Redact, Pixelate and Blur. Choose the mode before dragging a rectangle. To change an existing region's mode, use **Select (V)** first. Redact covers the screenshot and any markup drawn before it. Markup drawn after it stays on top. Pixelate and Blur change only the screenshot.
- Use **Redact** for confidential content. Blur and pixelation can leave details recognizable. Copy, Save and **Ctrl+P** flatten the result. Browser-menu printing hides the live editor. The original Windows screenshot and any earlier clipboard copies may still contain the original information.

### Extract text and tables (experimental)

Press **O**, pick a mode in the bottom bar and drag over part of the screenshot.

- **Copy text** copies recognized lines directly. If the window loses focus, return to review and copy the result.
- **Review table** shows editable cells. Check prices, decimal points and column boundaries, then choose **Copy table** and paste into a spreadsheet. Formula-like values get a leading apostrophe. Select just the table for best results. Wrapped text, merged cells and closely spaced columns can cause errors.
- **Esc** dismisses the preview or cancels a pending result. Copying OCR text leaves annotations unsaved.

Recognition runs locally on demand using the Windows profile language. Only the flattened selection goes to OCR, including visible markup and redactions. Small selections are enlarged automatically. No models are bundled. If OCR is unavailable, check Windows language features. [Microsoft documents package identity as a requirement](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr?view=winrt-26100#remarks), so support on portable and NSIS installations can vary.

## Other ways in

- **Open with** justMark, or **right-click an image > justMark** in Explorer (Windows 11: under Show more options).
  Works for png, jpg, bmp, gif and webp.
- **Shift+Alt+S**, or a left-click on the tray icon, opens the image on the clipboard if something was copied since the last snip,
  else the most recent snip.
- **Mark up clipboard** in the tray menu opens an image you copied in another app.

## Settings

Right-click the tray icon > **Settings…**. Changes apply at once.

| Setting | Default | |
|---|---|---|
| Auto open on snip | on | Off: snips just land in the folder. |
| Open latest image | Shift+Alt+S | Global hotkey; record another, or clear it. |
| New snip opens a new window | on | Off: the snip goes into the last-used editor unless it has unsaved markup. |
| Max windows | 5 | One more closes the oldest, preferring one without unsaved markup. |
| Auto copy on focus loss | off | Leaving an editor with unsaved markup copies it. |
| Right-click "justMark" in Explorer | on | |
| Start at login | off | |

Settings are kept in `%APPDATA%\io.github.justmark\settings.json`.

## Building

Needs [Node.js](https://nodejs.org) and [Rust](https://rustup.rs).

```sh
npm install
npx tauri build               # → src-tauri/target/release/bundle/nsis/justMark_<version>_x64-setup.exe
npx tauri build --no-bundle   # → src-tauri/target/release/justmark.exe only
```

Three double-click scripts. Only one copy of justMark can run at a time, and a running copy locks its exe, so the first
two force-quit any running justMark first (open editors close unsaved, as tray Quit does):

- `promote.cmd` builds the installer, installs it silently (updating in place if it's already installed) and starts it.
  It leaves a copy of the installer in `release/installers/` and of the exe in `release/builds/`.
- `build-release.cmd` builds just the exe and starts it from `src-tauri/target/release`, for trying changes without
  touching the installed copy. A build under `target` leaves Start at login and the right-click entry pointing at the
  installed copy. Quit it from the tray and start justMark from the Start menu to go back. A copy of the exe goes to
  `release/builds/`.
- `release.cmd` builds the files to publish (exe, installer, portable zip) into `dist/<version>/`, keeping older
  versions. It installs nothing and quits only a dev copy running from `src-tauri/target/release`.

Tests: `node test.mjs` (editor) and `cargo test` in `src-tauri` (Rust side).

## How it's built

Tauri 2 with a vanilla HTML/JS editor, no bundler, no framework. The Rust side (`src-tauri/src/`) owns
the tray, the folder watcher, windows, file I/O and Windows OCR; the editor (`src/`) is an SVG markup editor shared with
JustSave. Each snip gets its own window, and when the last one closes, WebView2's processes exit, which is why idle
memory stays tiny.

## License

[MIT](LICENSE)
