# Windows OCR feasibility probe

This separate Windows console program reads local images, writes TSV to stdout and sends diagnostics to stderr. Use --text for plain lines. It uses the current user's OCR language. It does not modify the clipboard, install language packs or ship with justMark. Review spreadsheet input for formula-like content before pasting.

## Reproduce in PowerShell

Run from experiments/ocr with Rust and Python with Pillow. The optional --chromium comparison uses Python Playwright with Chromium installed. Python is only used for fixtures and benchmarking.

    cargo build --release --locked
    Copy-Item target/release/justmark-ocr-probe.exe target/decode.exe
    cargo build --release --locked --features ocr
    cargo test --locked --features ocr
    python fixtures.py --chromium
    python measure.py
    ./target/release/justmark-ocr-probe.exe target/grid.png
    ./target/release/justmark-ocr-probe.exe --text target/text.png

## Measurements

Windows 11 Pro build 26200, en-US, unpackaged console process. Five fresh launches per size and configuration, medians. Time starts before reading the file and ends after decode or recognition. It excludes process launch, TSV formatting and the deliberate 500 ms wait after resource release. Working set includes shared pages. The 1080p fixture is the same small table on a white background.

| Build | Input | Idle KiB | Peak KiB | After release KiB | Time ms |
|---|---|---:|---:|---:|---:|
| Decode only | 960 x 300 | 6088 | 13352 | 12180 | 14.5 |
| OCR and TSV | 960 x 300 | 6088 | 17500 | 14232 | 28.8 |
| Decode only | 1920 x 1080 | 6084 | 20360 | 12176 | 15.9 |
| OCR and TSV | 1920 x 1080 | 6088 | 37020 | 14192 | 45.3 |

Release files were 171008 and 219648 bytes. The 48640-byte difference isolates recognition and TSV over an existing WinRT decoder. The size change in a linked Tauri build remains unknown.

## Recognition

The sample sentence matched. Both 24 px tables matched all 20 cells with and without borders. The 14 px grid matched 12/20, Windows default 2x scaling matched 14/20, and both Chromium canvas 2x smoothing and Pillow Lanczos 2x matched 20/20. Counts include headers and two empty cells. These are variants of one table. Windows default scaling turned $12.00 into $1200.

The parser sorts by word centers and uses continuous whitespace between columns. Multiword labels, right-aligned numbers and empty cells worked on this fixture. Wrapped text, merged cells, empty columns, skew, tight spacing and mixed fonts need more testing. Use an editable preview before copying. Limit OCR to the chosen region of the flattened image so masked pixels stay private. Prefer canvas smoothing for small text and avoid enlarging full screens.

[Microsoft's support statement](https://learn.microsoft.com/en-us/uwp/api/windows.media.ocr?view=winrt-26100#remarks) requires package identity. Unpackaged recognition succeeded here, but cannot be guaranteed for portable or NSIS installs. Check availability on demand, handle missing languages, and keep the feature experimental until other machines and packaged builds are tested.
