---
name: justmark
description: Spec for JustMark (formerly snarkymark), a lightweight Windows screenshot markup editor (Tauri 2 tray app + JustSave's vanilla-JS SVG editor). Load before changing how snips get in, window/tray lifecycle, the editor port, Save/Copy/Print, or anything that affects startup time or idle memory.
---

# JustMark — spec

Replaces the Windows Snipping Tool's **editor**, not its capture. Win+Shift+S / PrtScn keep taking the
screenshot; JustMark opens every snip for markup. Lightness is the point: measure startup and idle RAM
when changing anything structural (see Budgets).

## Behavior

- **Every snip opens the editor automatically** (default; see Settings). Snipping Tool's auto-save must be
  on; the tray process watches the Screenshots known folder (`FOLDERID_Screenshots`) for **file
  creations** of `.png/.jpg/.jpeg`. Renames and modifications are ignored on purpose (see Save). The
  folder's parent is watched too, only to notice the folder being moved away (Location > Move, OneDrive
  backup of Pictures); the location is looked up again then, never on a timer.
- The snip is still on the clipboard, so the "just paste into an email" case is: snip, paste, Esc.
- **Esc**: steps back (cancel crop / finish text / drop selection / back to Select), and with nothing left
  to step back from, closes the editor. If markup or a crop exists that hasn't been Saved or Copied since,
  it asks first (`confirm`). The window's X closes without asking (explicit act).
- One window per image. It opens hidden, the page loads the image, then asks Rust to size it (image at
  actual size + chrome, min 960×480 CSS px, max 90% of the work area) on the monitor under the cursor,
  center it there and show it.
- **Open with / second launch**: argv files go to the running instance (single-instance plugin) and open
  like a snip. The NSIS bundle registers png/jpg/jpeg as "Editor" associations.
- **Tray**: right-click menu "Mark up clipboard", "Settings…" (see Settings) and "Quit". Left-click = the Open latest
  image hotkey. Closing the last window never exits the process; only Quit does.
- **Clipboard images** (built 2026-10-29): mark up an image copied in another app (Word, a photo viewer) without
  snipping or saving it. Rust reads the registered `PNG` format if present, else `CF_DIB` with a BMP file header put in
  front (the page decodes it like a JPEG); the bytes stay in memory (no temp file), and the window is named
  `Clipboard HH.MM.SS` (also Save's suggested name). "Mark up clipboard" always opens the clipboard; nothing usable
  (e.g. a Word shape copied only as EMF) = a beep. An editor already holding that clipboard image (same clipboard
  sequence number) comes to the front instead. Otherwise it opens like a snip (New snip opens a new window, Max windows).
  Explorer file copies (`CF_HDROP`) and EMF are not read: the right-click verb covers files.
- **Save dialog errors look like Cancel** (known limit, accepted 2026-10-13): `rfd` maps a COM/dialog error to
  `None`. Fixing it means our own IFileDialog code; not worth it for a rare failure.

## Settings (built 2026-10-13)

A **Settings…** tray item opens a small settings window (`settings.html`; a WebView2 window like the
editor: ~100 MB only while open, nothing idle; one at a time, Esc closes it, not an editor so it never
counts toward Max windows). Every change applies at once, no Save button. Settings live in
`settings.json` in the app config dir (`%APPDATA%\io.github.justmark`), read by Rust (the
window-opening rules apply before any page exists); a missing file or field means the default.

| Setting | Default | Behavior |
|---|---|---|
| Auto open on snip | on | Off: snips only land in the folder. |
| Open latest image hotkey | Shift+Alt+S | Global hotkey (Tauri global-shortcut plugin; a tray left-click does the same) opens the clipboard's image when the clipboard changed since the last snip arrived (its sequence number is recorded then; Snipping Tool copies before it saves, so the snip itself doesn't count; at startup any image on the clipboard counts; our own Copy/Auto copy count too, accepted), else the most recent snip (newest image in the Screenshots folder by creation time), whatever Auto open is set to. If it's already open, its window comes to the front instead. Otherwise it follows New snip opens a new window, like a snip. Recorded in the window (a modifier is required, bare F-keys aside), can be cleared to none or reset to the default; the window shows "taken" when registration fails. PrtScn is left to Windows (never offered). Stored as global-hotkey syntax with DOM key codes (`Shift+Alt+KeyS`). |
| New snip opens a new window | on | Off: the snip replaces the image in the last-focused editor if it has no unsaved work; otherwise a new window opens. The replaced editor keeps its size and position, and the new image is fit to it (the page reloads: undo history starts over). Open with always gets a new window. |
| Max windows | 5 | Opening one more closes the oldest-**opened** window **without** unsaved work; if every window has unsaved work, the oldest closes anyway, silently (user's call: bounds memory on bursts, e.g. bulk copies or OneDrive sync-down). Counts every editor, however it was opened. |
| Auto copy on focus loss | off | When an editor loses focus and has unsaved work, it copies the marked-up PNG (same as Copy, so Esc then closes without asking; but it still counts as unsaved work for Max windows and replace-in-place, since taking a snip is itself a focus loss). Not for focus lost to its own Save/Print dialog or close confirm. |
| Start at login | off | HKCU Run entry, quoted exe path, via the `auto-launch` crate in CurrentUser mode. The checkbox flips the entry's real state (Task Manager can change it behind the window). Re-pointed at this exe at startup when on, except from a dev exe (any path under a `target` dir). |
| Right-click "JustMark" in Explorer | on | The classic verb on images (see Explorer right-click), written under HKCU when on, removed when off; re-pointed at this exe at startup, except from a dev exe. |

"Unsaved work" = the same check as Esc's confirm (markup or crop not Saved or Copied since), plus a text
being typed or a stroke being drawn. The page reports it to Rust (`dirty`) whenever it changes.

Auto copy can't use `navigator.clipboard` (Chromium refuses once the document isn't focused:
"Document is not focused"), so the page encodes the PNG plus a CF_DIB and Rust writes both (`clip`).
If anything was copied since the window lost focus (another app, or another editor left later whose
smaller image encoded first), Rust writes nothing and the markup stays unsaved: the newer copy wins.
That refused markup is not offered again on a later focus loss (it would overwrite what the other app
copied); Esc still asks, and Copy or a further change copies it. Temporary (2026-12-13): each editor
focus change and Auto copy decision is logged to `%TEMP%\justmark-autocopy.log` (`trace` in main.rs)
to trace a report of overwritten clipboards; remove once settled.

## Brand (2026-10-13)

- Shown as **justMark** everywhere a user reads it (tray tooltip/Quit, window titles, Explorer verb text via
  `MUIVerb`, productName). Internal names stay `JustMark`/`justmark` so nothing is orphaned: identifier
  `io.github.justmark` (settings dir), the verb key, the `JustMark.Image` ProgID, the Run entry name, crate/package.
- Masters live in `assets/brand/` (not shipped; local only, gitignored like `reports/`). App/tray icon = `icon_light` (teal plate reads on light and dark
  taskbars, so no theme swap) padded square → `npx tauri icon` → only `icon.ico` is kept in `src-tauri/icons/`.
- About = the Settings window's header: `src/assets/logo-{light,dark}.png` (480 px wide) swapped by
  `prefers-color-scheme`, plus the version.

## Architecture

- **Tauri 2, vanilla HTML/JS, no bundler.** `withGlobalTauri` → `window.__TAURI__.core.invoke`.
  Frontend is `src/` (served as `frontendDist`); Rust is `src-tauri/src/main.rs`, plus `ocr.rs` and
  `ocr/table.rs` for Extract text.
- **Option B lifecycle**: no window exists while idle — only the Rust event loop + tray + watcher.
  Each snip creates a WebView2 window; when the last closes, WebView2's processes exit. Option A
  (pre-loaded hidden window, ~100 MB idle, near-instant) is the fallback if B feels laggy.
- **Rust ↔ page contract** (app commands; no capabilities file needed):
  - `shot` (async) → raw bytes of this window's image (`Shots` map: window label → path, or in-memory bytes for a clipboard image). Waits for the
    PNG `IEND` / JPEG `FFD9` end marker first (watcher-created files only; Open with reads at once), so the window starts loading while Snipping Tool is
    still writing.
  - `ready(img, chrome, min)` → size/position/show. `img` = capture in image px; `chrome`, `min` in CSS px
    (Rust scales them by the target monitor's scale, not the hidden window's).
  - `save` → body = encoded bytes, header `ext` ∈ png|jpg|pdf. Rust shows the Windows Save dialog
    (`rfd`, parented to the editor), suggests `<image stem>.<ext>`, writes `<name>.part` then renames.
    Returns the file name or null on cancel.
  - `close` → destroy the window.
  - `extract_text` → body = PNG of the selection, header `mode` ∈ text|table; returns plain lines or TSV (see Extract text).
  - `dirty(d)` → this editor has unsaved work (see Settings). `clip` → body = PNG then CF_DIB, header
    `png` = the PNG's length; false when a newer copy happened (see Settings).
  - Settings window: `settings` → [settings, hotkey registered, Start at login on, app version]; `set_settings(s)` (also writes or
    removes the right-click verb when `contextMenu` changes) →
    hotkey registered; `login` → flips Start at login, returns the real state.
  - Page name: the URL hash carries the image stem (percent-encoded), used for `document.title`.
- **Editor = JustSave's** (`pdf.js` unchanged; `markup.js`, `editor.js`/`index.html` from
  `result.js`/`result.html` at JustSave `5cece1b`, since extended). JustMark's own modules: `selection.js` (groups, align,
  duplicate), `layers.js` (legend table, Pixelate/Blur), `ocr.js` (Extract text dialog). Shapes: highlighter, pen, line, arrow, rect, ellipse,
  cloud, polyline/polygon, text, callout, number, effect (see Editor features); markup is burned into every export, so opaque markup covers; crop; zoom; Save (PNG/JPG/PDF),
  Copy (PNG, `navigator.clipboard.write`), Print (`print()` of the burned-in PNG). JustMark-only
  changes: capture comes from `invoke('shot')` (JPEG normalized to PNG at load), always in markup
  (JustSave's Markup toggle is gone), Ctrl+S/Ctrl+C, Esc-to-close, no browser context menu (except in
  the text editor), and the UI below.
- **UI layout** (redesign 2026-10-12, `index.html` only; no framework, no icon font — inline SVG sprite):
  - *Top bar*: tool segment (each tool has a one-letter key in `data-key`, which is also the binding:
    V H P L A R E C G T O N M B; X = Crop) · Crop · Undo / Redo · Copy · Save split button. Save's
    label shows the format Ctrl+S will write; its ▾ opens a popover (Format, Quality for JPG/PDF, Print).
  - *Style dock* (floating, bottom center): only what applies to the selected shape, else the current
    tool (`KINDS` in editor.js → `#props[data-k]`); hidden for Select with nothing selected. While
    cropping it becomes the crop bar (hint, Reset, Cancel, Apply).
  - *Zoom pill* (bottom right): −, % (click = actual size), +, Fit, Fit width.
  - *Status* is a toast above the dock; Saved/Copied fade after 2.5 s, errors stay until clicked.
  - Theme: system light/dark via `light-dark()` tokens on `:root`; brand-teal accent (`#004b5e` light / `#0fa5b6` dark, from the logo) so UI state never looks
    like ink (no swatch is teal). Tooltips are CSS (`aria-label` + `data-tip`), not `title`.
- **Tests**: `node test.mjs` (markup/pdf/editor tests carried from JustSave + JustMark's); `cargo test`
  in `src-tauri` (end-marker wait).

## Budgets (measured 2026-10-12, release build, Win 11, WebView2 154)

| | measured |
|---|---|
| Idle (tray only, no window) | 1.6–4.4 MB private working set (2026-10-13 with Settings + hotkey: 1.6 MB at start, 3.9 MB after the settings window or editors closed; after the editor features: 1.6 MB at start, 3.7 MB after an editor closed) |
| One editor window open | ~100–105 MB private WS (7 processes; 99.9 MB after the editor features, 2026-10-13) |
| Watcher event → window shown | 0.44–0.60 s |
| Mouse-up → file created (Snipping Tool) | ~150–190 ms (clipboard is ~80–100 ms) |

So mouse-up → editor visible ≈ 0.6–0.8 s. Regressions past ~1 s or idle past ~10 MB need a reason.

## Editor features (decided and built 2026-10-13)

- **Style per tool, remembered** (built). Each tool keeps its own colors, weight, fill/pattern, see-through and
  text size; restyling a selected shape updates its tool's style. Kept in localStorage (`style.<tool>`, screen px; shared by every
  editor window, like Save's format), so it carries to the next shape and the next window.
- **Weight − value +** (built) replaces Thin/Medium/Thick: 1–16 screen px, step 1, default 4, for every tool
  with a weight (highlighter keeps its 4× drawn width; callout border). Holding − or + repeats: one step,
  then after 400 ms ~12 steps/s until release or the pointer leaves. Text size's −/+ repeat the same way.
  A held run on a selected shape is one undo step. Left of −, a preview of the line itself shows the weight: the
  line's color, its screen thickness (the highlighter's 4×), up to 16 px.
- **Callout tail stays drawn while its text is being typed** (built): the box and tail follow the editor live.
- **Free-form cloud** (built 2026-12-13): the Cloud tool (C) still drags a box cloud; a click instead starts placing
  points exactly as Polyline / Polygon does (first point closes, double-click or Enter ends it open, Backspace, Esc,
  Shift). Stored as a `poly` with `cloud: true`: its edges are drawn as the box cloud's scallops, bulging outward
  whichever way round it was clicked (an open one: to the left of its direction). Styled, filled and exported as a
  polygon; style changes on a selected one go to the Poly tool's style.
- **Polyline / Polygon (G)** (built; polyline 2026-10-13): click adds a point; clicking the first point closes it
  into a polygon (3+ points); double-click or Enter ends it open, a polyline (2+ points). Anything else that ends
  it (tool switch, Undo/Redo, Crop, Save/Copy/Print, Auto copy) ends it open too; too few points is dropped.
  Backspace drops the last point; Esc cancels the one in progress. Shift snaps the next edge to 45°. One type:
  `poly`, `open: true` for a polyline. A polygon has weight, Fill and patterns as rect; a polyline is styled like a
  line (color, weight, see-through; no Fill, no target picker) and has no arrowheads.
- **Fill = split button** (built; rect, ellipse, cloud, closed polygon; not a polyline, not the callout box). Click toggles the tool's
  last fill; ▾ opens a popover: none, solid, 13 patterns, and a density slider that scales every
  pattern's spacing. Patterns (SVG `<pattern>` in the fill color): `///`, `\\\`, `|||`, `===`, `###`
  grid, `×××` diagonal crosshatch, halftone light/medium/heavy (~15/35/60% dot coverage, by dot size),
  herringbone, running bond brick, checkerboard. The user will prune what proves useless.
- **See-through = split button** (built; pen, line, arrow, rect, ellipse, cloud, polyline/polygon; not text/callout): click
  toggles it; ▾ opens an Opacity slider, 10–90% in 10% steps, default 40% (the highlighter's). Moving the slider
  turns See-through on. The whole shape is drawn at that opacity, as a group so a stroke over its own fill
  doesn't double. Opacity is part of the tool's style. A drag on either slider (opacity, density) is one undo step.
- **Covering:** every export is flattened, so any opaque markup covers what's under it
  for good. See-through shapes and patterns don't. Fill's tooltip says "covers what's under it in every
  export" instead of naming black boxes; the tool for hiding content is Obscure's Redact.
- **Color targets** (built): a Line · Fill · Text segmented picker before the one swatch row; swatches set the
  chosen target and the picker shows each target's color. Callout: line (border + tail), fill (box,
  today #fff), text (today #111). Text: text + optional background fill. Rect, ellipse, cloud, polygon (not a polyline):
  Line · Fill, fill defaulting to the line color. The Fill target adds a "none" swatch.
- **Re-croppable crop** (built): a crop is a view of the original capture, never destructive. Crop again shows
  the whole original with the current crop as the box; the crop bar is Reset (whole capture) · Cancel ·
  Apply; each applied crop is one undo step. The Undo crop button goes.

## Selection, numbers, Obscure, Extract text (built by Codex 2026-12-30; decisions marked)

- **Ctrl+C** (decided 2026-12-30): with Select active and shapes selected it copies those shapes, for Ctrl+V in the same
  window; the Windows clipboard is left alone. With nothing selected, or right after drawing (still in the drawing
  tool), it copies the image. To get the image with shapes selected: the Copy button, or leaving the window with Auto
  copy on. Ctrl+X cuts shapes. Each paste lands 10 image px further down and right.
- **Multi-select**: Shift+click, a box around whole shapes, Ctrl+A. Drag or arrow keys move the selection (1 image px,
  Shift 10; a held key is one undo step). Ctrl+G / Ctrl+Shift+G group and ungroup; a group selects and moves as one.
  Align and distribute act on the members of a single selected group, otherwise on whole groups and shapes.
- **Number (N)**: click places a numbered circle, a drag adds a leader from the pressed point. Numbers follow creation
  order and count only markers centered inside the crop. Moving, pasting or drawing one stops at the image edge
  (2026-12-30): outside it a marker isn't drawn and couldn't be clicked again. Description: double-click, or type in
  the legend.
- **Legend**: an optional table under the image in Copy, Save and Print, listing the visible numbers. Its color is in the
  undo history only while there is a number, so an empty legend never counts as unsaved work. Copy list copies it as text.
- **Obscure (M)**: *Redact* is an opaque box drawn in shape order on whole pixels (decided 2026-12-30): it covers the
  screenshot and all markup drawn before it; later markup stays on top. *Pixelate* and *Blur* change only the
  screenshot, under all markup, and are not for confidential content; they never sample pixels a Redact hides.
- **Extract text (O, experimental)**: Windows OCR (`Windows.Media.Ocr`), local and on demand, on the flattened selection, so
  redacted pixels never reach it. Text is copied at once; a table opens for review first. Formula-like cells get a
  leading apostrophe, signed amounts (`-1,234.50`, `-$5.00`) don't. Copied text or legend lists aren't overwritten by
  Auto copy until the markup changes. Microsoft supports this API only for MSIX-packaged apps; it works unpackaged on
  the dev box and is unproven elsewhere.
- **Dialogs** (`#description`, `#ocrDialog`): F5/Ctrl+R stay blocked in them, and only text fields get the browser's
  right-click menu (elsewhere it offers Refresh, which wipes the markup).

## Explorer right-click (decided and built 2026-10-13)

- Classic verb **JustMark** on png, jpg, jpeg, bmp, gif, webp:
  `HKCU\Software\Classes\SystemFileAssociations\.<ext>\shell\JustMark\command` = `"<exe>" "%1"`. The app
  writes it per a Settings toggle (on by default) and re-points it at startup, like Start at login. On
  Windows 11 it shows under Show more options. File associations get bmp/gif/webp too; the watcher stays
  png/jpg/jpeg. The NSIS uninstaller removes the verb (`src-tauri/windows/hooks.nsh`, skipped with `/UPDATE`). Tauri's
  uninstall deletes the Run entry without `/UPDATE` (value "justMark" = our "JustMark"), as in a GUI upgrade's default
  "Uninstall before installing", so the installer reads it at GUI init and writes it back after installing. A real
  uninstall removes it.

## Release

Bump `version` in `tauri.conf.json` and `Cargo.toml`, commit, push, run `release.cmd`: it builds with
`CARGO_ENCODED_RUSTFLAGS=--remap-path-prefix=%USERPROFILE%=~` (unlike RUSTFLAGS, survives a space in the profile path; as `promote.cmd` does; otherwise the exe embeds
`C:\Users\<name>\.cargo\registry\…` paths) and puts `justmark.exe`, `justMark_X.Y.Z_x64-setup.exe` and
`justMark_X.Y.Z_x64-portable.zip` (exe + `LICENSE`) in `dist/X.Y.Z/` (gitignored; older versions are kept; `target/`
is only cargo's cache). The installer's finish page offers "Create desktop shortcut", unticked by default
(`hooks.nsh`; a silent first install still makes one, Tauri's behavior). Then `gh release create vX.Y.Z dist/X.Y.Z/*-setup.exe dist/X.Y.Z/*-portable.zip`. Both unsigned (README explains SmartScreen and recommends
building from source). 0.8.0 = first public release (2026-10-18); 0.8.1 was not
published; 0.9.0 (2027-01-01) adds groups, numbers and legend, Obscure, Extract text.

## Non-goals

Own capture overlay; taking over Win+Shift+S; MSIX packaging / `ms-screenclip` redirect (only if the
folder watch proves unreliable); Electron/.NET. Native Rust (egui or Win32+Direct2D, resvg for export)
stays the fallback only if idle memory becomes a problem — with B it hasn't.
