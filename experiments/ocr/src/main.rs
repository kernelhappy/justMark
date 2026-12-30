#[cfg(any(feature = "ocr", test))]
#[path = "../../../src-tauri/src/ocr/table.rs"]
mod table;
use std::{mem::size_of, time::Instant};
use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};
use windows_sys::Win32::System::{
    ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS_EX},
    Threading::GetCurrentProcess,
};

#[link(name = "runtimeobject")]
extern "system" {
    fn RoInitialize(kind: u32) -> i32;
    fn RoUninitialize();
}

fn memory(label: &str) {
    let mut m = PROCESS_MEMORY_COUNTERS_EX::default();
    let size = size_of::<PROCESS_MEMORY_COUNTERS_EX>() as u32;
    m.cb = size;
    // SAFETY: EX begins with PROCESS_MEMORY_COUNTERS and size includes the extra fields.
    if unsafe {
        GetProcessMemoryInfo(
            GetCurrentProcess(),
            (&mut m as *mut PROCESS_MEMORY_COUNTERS_EX).cast(),
            size,
        )
    } != 0
    {
        eprintln!(
            "{label}: working={} peak={} private={} KiB",
            m.WorkingSetSize / 1024,
            m.PeakWorkingSetSize / 1024,
            m.PrivateUsage / 1024
        );
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    memory("idle");
    let mut scale = 1;
    #[cfg(feature = "ocr")]
    let mut plain = false;
    for file in std::env::args_os().skip(1) {
        if file == "--2x" {
            scale = 2;
            continue;
        }
        #[cfg(feature = "ocr")]
        if file == "--text" {
            plain = true;
            continue;
        }
        let start = Instant::now();
        let data = std::fs::read(&file)?;
        let stream = InMemoryRandomAccessStream::new()?;
        let writer = DataWriter::CreateDataWriter(&stream)?;
        writer.WriteBytes(&data)?;
        writer.StoreAsync()?.join()?;
        writer.DetachStream()?;
        stream.Seek(0)?;
        let decoder = BitmapDecoder::CreateAsync(&stream)?.join()?;
        use windows::Graphics::Imaging::*;
        let transform = BitmapTransform::new()?;
        let (w, h) = (decoder.PixelWidth()?, decoder.PixelHeight()?);
        if w > 10000 / scale || h > 10000 / scale {
            return Err("Choose a smaller region".into());
        }
        transform.SetScaledWidth(w * scale)?;
        transform.SetScaledHeight(h * scale)?;
        let bitmap = decoder
            .GetSoftwareBitmapTransformedAsync(
                BitmapPixelFormat::Bgra8,
                BitmapAlphaMode::Premultiplied,
                &transform,
                ExifOrientationMode::IgnoreExifOrientation,
                ColorManagementMode::DoNotColorManage,
            )?
            .join()?;
        eprintln!(
            "{file:?} {}x{} decode {:?}",
            bitmap.PixelWidth()?,
            bitmap.PixelHeight()?,
            start.elapsed()
        );
        memory("decoded");
        #[cfg(feature = "ocr")]
        {
            use windows::Media::Ocr::OcrEngine;
            let timer = Instant::now();
            let engine = OcrEngine::TryCreateFromUserProfileLanguages()?;
            eprintln!(
                "language={} max={}",
                engine.RecognizerLanguage()?.LanguageTag()?,
                OcrEngine::MaxImageDimension()?
            );
            let result = engine.RecognizeAsync(&bitmap)?.join()?;
            eprintln!("OCR {:?} total {:?}", timer.elapsed(), start.elapsed());
            memory("recognized");
            if plain {
                for line in result.Lines()? {
                    println!("{}", line.Text()?);
                }
            } else {
                let mut words = Vec::new();
                for line in result.Lines()? {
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
                print!("{}", table::tsv(words));
            }
        }
        bitmap.Close()?;
    }
    std::thread::sleep(std::time::Duration::from_millis(500));
    memory("released");
    Ok(())
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    // SAFETY: initialize a fresh console thread as MTA, balance successful calls.
    windows::core::HRESULT(unsafe { RoInitialize(1) }).ok()?;
    let result = run();
    unsafe { RoUninitialize() };
    result
}
