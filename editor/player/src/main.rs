// Tayyor player: ilova kodini kompilyatsiya qilmaydi,
// yonidagi "data" papkasidan o'qiydi. Shuning uchun build bir zumda bo'ladi.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{fs, path::PathBuf};
use tauri::{http::Response, Manager, WebviewUrl, WebviewWindowBuilder};

#[derive(serde::Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Config {
    name: String,
    width: f64,
    height: f64,
    resizable: bool,
    fullscreen: bool,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            name: "PLATFORM Application".into(),
            width: 1200.0,
            height: 800.0,
            resizable: true,
            fullscreen: false,
        }
    }
}

fn data_directory() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|parent| parent.join("data")))
        .unwrap_or_else(|| PathBuf::from("data"))
}

// URL dagi %20 kabi belgilarni ochadi
fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut output = Vec::with_capacity(bytes.len());
    let mut i = 0;

    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or("");

            if let Ok(value) = u8::from_str_radix(hex, 16) {
                output.push(value);
                i += 3;
                continue;
            }
        }

        output.push(bytes[i]);
        i += 1;
    }

    String::from_utf8_lossy(&output).into_owned()
}

fn mime(path: &str) -> &'static str {
    let extension = path.rsplit('.').next().unwrap_or("").to_ascii_lowercase();

    match extension.as_str() {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css",
        "js" => "text/javascript",
        "json" => "application/json",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "ttf" => "font/ttf",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    }
}

fn main() {
    let data = data_directory();

    let config: Config = fs::read_to_string(data.join("config.json"))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default();

    let files = data.clone();

    tauri::Builder::default()
        .register_uri_scheme_protocol("app", move |_context, request| {
            let path = percent_decode(request.uri().path().trim_start_matches('/'));

            // data papkasidan tashqariga chiqib bo'lmaydi
            let safe = !path.split(['/', '\\']).any(|part| part == ".." || part.contains(':'));
            let body = if safe { fs::read(files.join(&path)).ok() } else { None };

            let (status, body) = match body {
                Some(body) => (200, body),
                None => (404, Vec::new()),
            };

            Response::builder()
                .status(status)
                .header("Content-Type", mime(&path))
                .body(body)
                .expect("response")
        })
        .setup(move |app| {
            let address = if cfg!(windows) {
                "http://app.localhost/index.html"
            } else {
                "app://localhost/index.html"
            };

            // Har bir ilovaning xotirasi (platform.save) alohida papkada
            let folder: String = config
                .name
                .chars()
                .filter(|c| !"<>:\"/\\|?*".contains(*c) && !c.is_control())
                .collect();
            let folder = folder.trim_matches(['.', ' ']);
            let storage = app
                .path()
                .local_data_dir()?
                .join("PLATFORM Apps")
                .join(if folder.is_empty() { "App" } else { folder });

            let window = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::CustomProtocol(address.parse()?),
            )
            .title(&config.name)
            .inner_size(config.width, config.height)
            .resizable(config.resizable)
            .fullscreen(config.fullscreen)
            .data_directory(storage)
            .build()?;

            // data/icon.png bo'lsa, oyna ikonkasi o'shanday bo'ladi
            if let Ok(icon) = tauri::image::Image::from_path(data.join("icon.png")) {
                let _ = window.set_icon(icon);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Failed to launch application");
}
