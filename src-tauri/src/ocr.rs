use windows::{
    Graphics::Imaging::{BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat},
    Media::Ocr::OcrEngine,
    Storage::Streams::{DataWriter, InMemoryRandomAccessStream},
};

mod table;
#[link(name = "runtimeobject")]
extern "system" {
    fn RoInitialize(kind: u32) -> i32;
    fn RoUninitialize();
}

struct Apartment;
impl Drop for Apartment {
    fn drop(&mut self) {
        // SAFETY: this guard stays on the worker that initialized WinRT.
        unsafe { RoUninitialize() };
    }
}

// Run synchronously on the blocking pool. No engine, language models or
// screenshot data are held in tray state between user requests.
pub fn recognize(data: &[u8], as_table: bool) -> Result<String, String> {
    if !data.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("Expected a PNG selection.".into());
    }
    // SAFETY: initialize MTA on this thread and balance S_OK and S_FALSE.
    windows::core::HRESULT(unsafe { RoInitialize(1) })
        .ok()
        .map_err(|_| "Windows OCR is unavailable on this system.")?;
    let _apartment = Apartment;
    let engine = OcrEngine::TryCreateFromUserProfileLanguages().map_err(|_| {
        "Windows OCR is unavailable. Check your installed Windows language features."
    })?;
    let limit = OcrEngine::MaxImageDimension().map_err(|e| e.to_string())?;
    let read = || -> windows::core::Result<String> {
        let stream = InMemoryRandomAccessStream::new()?;
        let writer = DataWriter::CreateDataWriter(&stream)?;
        writer.WriteBytes(data)?;
        writer.StoreAsync()?.join()?;
        writer.DetachStream()?;
        stream.Seek(0)?;
        let decoder = BitmapDecoder::CreateAsync(&stream)?.join()?;
        let (w, h) = (decoder.PixelWidth()?, decoder.PixelHeight()?);
        if w.max(h) > limit || w.saturating_mul(h) > 9_000_000 {
            return Err(windows::core::Error::new(
                windows::core::HRESULT(0x80070057u32 as i32),
                "Choose a smaller OCR region.",
            ));
        }
        let bitmap = decoder
            .GetSoftwareBitmapConvertedAsync(
                BitmapPixelFormat::Bgra8,
                BitmapAlphaMode::Premultiplied,
            )?
            .join()?;
        let result = engine.RecognizeAsync(&bitmap)?.join()?;
        bitmap.Close()?;
        let mut lines = Vec::new();
        let mut words = Vec::new();
        for line in result.Lines()? {
            if !as_table {
                lines.push(line.Text()?.to_string());
                continue;
            }
            for word in line.Words()? {
                let r = word.BoundingRect()?;
                words.push(table::Word {
                    x: r.X,
                    y: r.Y,
                    w: r.Width,
                    h: r.Height,
                    text: word.Text()?.to_string(),
                });
            }
        }
        Ok(if as_table {
            table::tsv(words)
        } else {
            lines.join("\n")
        })
    };
    read().map_err(|e| format!("Could not read the selection. {e}"))
}

#[test]
fn rejects_non_png() {
    assert!(recognize(b"not an image", false).is_err());
}

#[test]
#[ignore = "requires Windows English OCR and experiments/ocr/fixtures.py images"]
fn windows_fixtures() {
    let base = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../experiments/ocr/target");
    let app = tauri::test::mock_builder()
        .invoke_handler(tauri::generate_handler![crate::extract_text])
        .build(tauri::test::mock_context(tauri::test::noop_assets()))
        .unwrap();
    let window = tauri::WebviewWindowBuilder::new(&app, "ocr-test", Default::default())
        .build()
        .unwrap();
    let read = |name: &str, table: bool| {
        let mut request = tauri::webview::InvokeRequest {
            cmd: "extract_text".into(),
            callback: tauri::ipc::CallbackFn(0),
            error: tauri::ipc::CallbackFn(1),
            url: "http://tauri.localhost".parse().unwrap(),
            body: tauri::ipc::InvokeBody::Raw(std::fs::read(base.join(name)).unwrap()),
            headers: Default::default(),
            invoke_key: tauri::test::INVOKE_KEY.to_string(),
        };
        request.headers.insert(
            "mode",
            (if table { "table" } else { "text" }).parse().unwrap(),
        );
        tauri::test::get_ipc_response(&window, request)
            .unwrap()
            .deserialize::<String>()
            .unwrap()
    };
    assert_eq!(
        read("text.png", false),
        "Copy the selected text into the report."
    );
    let expected = std::fs::read_to_string(base.join("grid.tsv"))
        .unwrap()
        .replace("\r\n", "\n");
    for file in ["grid.png", "large.png", "canvas.png"] {
        assert_eq!(read(file, true), expected);
    }
}
