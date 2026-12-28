// Build: tayyor playerni nusxalab, yoniga ilova fayllarini qo'yadi.
use std::{
    collections::hash_map::DefaultHasher,
    fs,
    hash::{Hash, Hasher},
    path::{Path, PathBuf},
    process::Command,
};

use image::{imageops::FilterType, DynamicImage, ImageFormat, RgbaImage};
use tauri::State;

use crate::{get_active_project, ProjectState};

// Shu fayl bor papkani qayta yozish mumkin (boshqa papkaga tegmaymiz)
const MARKER: &str = "platform-build.json";

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildOptions {
    target: String,
    name: String,
    output: String,
    icon: String,
    /// data/config.json (player) yoki manifest (web) uchun
    config: String,
}

fn check_name(name: &str) -> Result<(), String> {
    let bad = |c: char| c.is_control() || "<>:\"/\\|?*".contains(c);

    if name.is_empty()
        || name.len() > 64
        || name.starts_with(['.', ' '])
        || name.ends_with(['.', ' '])
        || name.chars().any(bad)
    {
        return Err(format!("Noto'g'ri nom: {}", name));
    }

    Ok(())
}

#[tauri::command]
pub fn read_asset(
    name: String,
    state: State<'_, ProjectState>,
) -> Result<tauri::ipc::Response, String> {
    check_name(&name)?;

    let path = get_active_project(&state)?.join("Assets").join(&name);
    let bytes = fs::read(path).map_err(|e| format!("Failed to read {}: {}", name, e))?;

    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub fn load_build_settings(state: State<'_, ProjectState>) -> Option<String> {
    let project = get_active_project(&state).ok()?;
    fs::read_to_string(project.join("build-settings.json")).ok()
}

#[tauri::command]
pub fn save_build_settings(
    data: String,
    state: State<'_, ProjectState>,
) -> Result<(), String> {
    fs::write(get_active_project(&state)?.join("build-settings.json"), data)
        .map_err(|e| format!("Failed to save build settings: {}", e))
}

// Scriptlar HTML ichiga yozilgan, shuning uchun .ts/.js ko'chirilmaydi
fn copy_assets(source: &Path, destination: &Path) -> Result<(), String> {
    fs::create_dir_all(destination).map_err(|e| e.to_string())?;

    for entry in fs::read_dir(source).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        let target = destination.join(entry.file_name());

        let extension = path
            .extension()
            .and_then(|value| value.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();

        if kind.is_dir() {
            copy_assets(&path, &target)?;
        } else if kind.is_file() && extension != "ts" && extension != "js" {
            fs::copy(&path, &target)
                .map_err(|e| format!("Failed to copy {}: {}", path.display(), e))?;
        }
    }

    Ok(())
}

fn find_player(target: &str) -> Result<PathBuf, String> {
    let current = std::env::current_exe().map_err(|e| e.to_string())?;
    let source = Path::new(env!("CARGO_MANIFEST_DIR")).join("../player");

    // Launcher ichida (editor yonida), bo'lmasa loyiha papkasida
    let candidates = if target == "windows" {
        [
            current.with_file_name("player.exe"),
            source.join("target/release/platform-player.exe"),
        ]
    } else {
        [
            current.with_file_name("player-linux"),
            source.join("prebuilt/linux/platform-player"),
        ]
    };

    candidates
        .into_iter()
        .find(|path| path.is_file())
        .ok_or_else(|| "Player topilmadi. Avval `npm run build` qiling.".to_string())
}

// Kvadrat bo'lmagan rasm cho'zilib ketmaydi: shaffof 256x256 fonga o'rtaga qo'yiladi
fn load_icon(picture: &Path) -> Result<DynamicImage, String> {
    let source = image::open(picture).map_err(|e| format!("Icon ochilmadi: {}", e))?;
    let fitted = source.resize(256, 256, FilterType::Lanczos3).to_rgba8();
    let mut canvas = RgbaImage::new(256, 256);
    let x = (256 - fitted.width()) / 2;
    let y = (256 - fitted.height()) / 2;

    image::imageops::overlay(&mut canvas, &fitted, x.into(), y.into());

    Ok(DynamicImage::ImageRgba8(canvas))
}

// Player'ning standart ikonkasi va nomi o'rniga ilovanikini yozadi
fn brand_exe(
    executable: &Path,
    name: &str,
    config: &str,
    icon: Option<&DynamicImage>,
) -> Result<(), String> {
    let fail = |e: &dyn std::fmt::Display| format!(".exe sozlanmadi: {}", e);

    let mut image = editpe::Image::parse_file(executable).map_err(|e| fail(&e))?;
    let mut resources = image.resource_directory().cloned().unwrap_or_default();

    if let Some(icon) = icon {
        resources.remove_main_icon().map_err(|e| fail(&e))?;
        resources.set_main_icon(icon.clone()).map_err(|e| fail(&e))?;
    }

    let config: serde_json::Value = serde_json::from_str(config).unwrap_or_default();
    let version = config["version"].as_str().unwrap_or("1.0.0");
    let company = config["company"].as_str().unwrap_or("");

    let mut numbers = version
        .split('.')
        .map(|part| u32::from(part.trim().parse::<u16>().unwrap_or(0)));
    let mut next = || numbers.next().unwrap_or(0);
    let high = (next() << 16) | next();
    let low = (next() << 16) | next();

    let mut info = resources
        .get_version_info()
        .map_err(|e| fail(&e))?
        .unwrap_or_default();

    info.info.file_version.major = high;
    info.info.file_version.minor = low;
    info.info.product_version.major = high;
    info.info.product_version.minor = low;

    if info.strings.is_empty() {
        info.strings.push(editpe::VersionStringTable {
            key: "040904b0".into(),
            strings: Default::default(),
        });
    }

    let file = format!("{}.exe", name);

    for table in &mut info.strings {
        for (key, value) in [
            ("ProductName", name),
            ("FileDescription", name),
            ("InternalName", name),
            ("OriginalFilename", file.as_str()),
            ("CompanyName", company),
            ("FileVersion", version),
            ("ProductVersion", version),
        ] {
            table.strings.insert(key.to_string(), value.to_string());
        }
    }

    resources.set_version_info(&info).map_err(|e| fail(&e))?;
    image.set_resource_directory(resources).map_err(|e| fail(&e))?;
    image.write_file(executable).map_err(|e| fail(&e))
}

// Faqat o'zimiz yaratgan "icon-<16 hex>.ico" fayllar
fn icon_files(folder: &Path) -> Vec<PathBuf> {
    let ours = |name: &str| {
        name.strip_prefix("icon-")
            .and_then(|rest| rest.strip_suffix(".ico"))
            .is_some_and(|hash| hash.len() == 16 && hash.chars().all(|c| c.is_ascii_hexdigit()))
    };

    fs::read_dir(folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|entry| entry.file_name().to_str().is_some_and(ours))
        .map(|entry| entry.path())
        .collect()
}

// Windows ikonkani fayl yo'li bo'yicha eslab qoladi, shuning uchun
// har bir yangi rasm yangi nom oladi va eskisi o'chiriladi
fn write_ico(folder: &Path, icon: Option<&DynamicImage>) -> Result<(), String> {
    for old in icon_files(folder) {
        fs::remove_file(&old).map_err(|e| format!("Eski icon o'chmadi: {}", e))?;
    }

    if let Some(icon) = icon {
        let mut hasher = DefaultHasher::new();
        icon.as_bytes().hash(&mut hasher);

        icon.save_with_format(
            folder.join(format!("icon-{:016x}.ico", hasher.finish())),
            ImageFormat::Ico,
        )
        .map_err(|e| format!("Icon yozilmadi: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn export_build(
    options: BuildOptions,
    html: String,
    css: String,
    state: State<'_, ProjectState>,
) -> Result<String, String> {
    let project = get_active_project(&state)?;

    tauri::async_runtime::spawn_blocking(move || {
        check_name(&options.name)?;

        if !["windows", "linux", "web"].contains(&options.target.as_str()) {
            return Err(format!("Noma'lum platforma: {}", options.target));
        }

        let output = PathBuf::from(&options.output);

        if !output.is_absolute() || !output.is_dir() {
            return Err("Chiqarish papkasini tanlang".into());
        }

        let assets = project.join("Assets");
        let root = output.join(format!("{}-{}", options.name, options.target));

        if root.starts_with(&assets) {
            return Err("Assets ichiga build qilib bo'lmaydi".into());
        }

        let not_empty = fs::read_dir(&root)
            .map(|mut entries| entries.next().is_some())
            .unwrap_or(false);

        if not_empty && !root.join(MARKER).is_file() {
            return Err(format!(
                "{} papkasi bo'sh emas va PLATFORM build'i emas",
                root.display()
            ));
        }

        let web = options.target == "web";
        let data = if web { root.clone() } else { root.join("data") };

        fs::create_dir_all(&data).map_err(|e| e.to_string())?;

        let write = |path: PathBuf, content: &str| {
            fs::write(&path, content)
                .map_err(|e| format!("Failed to write {}: {}", path.display(), e))
        };

        write(root.join(MARKER), &options.config)?;
        write(data.join("index.html"), &html)?;
        write(data.join("style.css"), &css)?;

        // Eski assetlar qolib ketmasin
        let copied = data.join("Assets");

        if copied.exists() {
            fs::remove_dir_all(&copied).map_err(|e| e.to_string())?;
        }

        if assets.is_dir() {
            copy_assets(&assets, &copied)?;
        }

        let icon_path = data.join("icon.png");
        let _ = fs::remove_file(&icon_path);

        let icon = if options.icon.is_empty() {
            None
        } else {
            check_name(&options.icon)?;
            let icon = load_icon(&assets.join(&options.icon))?;

            icon.save_with_format(&icon_path, ImageFormat::Png)
                .map_err(|e| format!("Icon ko'chmadi: {}", e))?;

            Some(icon)
        };

        if web {
            write(root.join("manifest.webmanifest"), &options.config)?;
            return Ok(data.join("index.html").to_string_lossy().into_owned());
        }

        write(data.join("config.json"), &options.config)?;

        let file = if options.target == "windows" {
            format!("{}.exe", options.name)
        } else {
            options.name.clone()
        };

        let executable = root.join(&file);

        fs::copy(find_player(&options.target)?, &executable)
            .map_err(|e| format!("Player ko'chmadi (ilova ochiq emasmi?): {}", e))?;

        if options.target == "windows" {
            brand_exe(&executable, &options.name, &options.config, icon.as_ref())?;
            write_ico(&root, icon.as_ref())?;
        }

        if options.target == "linux" {
            // Windows'da "ishga tushirish huquqi" saqlanmaydi
            write(
                root.join("run.sh"),
                &format!(
                    "#!/bin/sh\ncd \"$(dirname \"$0\")\" || exit 1\nchmod +x './{0}'\nexec './{0}'\n",
                    file.replace('\'', "'\\''")
                ),
            )?;

            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = fs::set_permissions(&executable, fs::Permissions::from_mode(0o755));
            }
        }

        Ok(executable.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| format!("Build task failed: {}", e))?
}

/// Desktop'dagi Windows yorlig'ini (.lnk) yaratadi yoki yangilaydi.
/// `create` false bo'lsa, faqat shu ilovaning mavjud yorlig'i yangilanadi.
#[tauri::command]
pub fn create_shortcut(path: String, name: String, create: bool) -> Result<(), String> {
    check_name(&name)?;

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;

        let icon = Path::new(&path)
            .parent()
            .and_then(|folder| icon_files(folder).into_iter().next())
            .map(|file| file.to_string_lossy().into_owned())
            .unwrap_or_else(|| path.clone());

        // Qiymatlar muhit o'zgaruvchisi orqali beriladi: nomdagi ' yoki $
        // PowerShell buyrug'ini buzmaydi. GetFolderPath OneDrive'ni ham topadi.
        // Oxirida Windows'ning ikonka keshi yangilanadi.
        let script = "$ErrorActionPreference = 'Stop'; \
            $desktop = [Environment]::GetFolderPath('Desktop'); \
            $file = Join-Path $desktop ($env:PLATFORM_NAME + '.lnk'); \
            $exists = Test-Path -LiteralPath $file; \
            $link = (New-Object -ComObject WScript.Shell).CreateShortcut($file); \
            if ($env:PLATFORM_CREATE -eq '1' -or ($exists -and $link.TargetPath -eq $env:PLATFORM_EXE)) { \
              $link.TargetPath = $env:PLATFORM_EXE; \
              $link.WorkingDirectory = Split-Path -LiteralPath $env:PLATFORM_EXE; \
              $link.IconLocation = $env:PLATFORM_ICON + ',0'; \
              $link.Save() \
            }; \
            try { \
              Add-Type -Namespace Platform -Name Shell -MemberDefinition $env:PLATFORM_NOTIFY; \
              [Platform.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero); \
              & (Join-Path $env:SystemRoot 'System32\\ie4uinit.exe') -show \
            } catch {}";

        let notify = r#"[System.Runtime.InteropServices.DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, System.IntPtr a, System.IntPtr b);"#;

        let output = Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .env("PLATFORM_NAME", &name)
            .env("PLATFORM_EXE", &path)
            .env("PLATFORM_ICON", &icon)
            .env("PLATFORM_CREATE", if create { "1" } else { "0" })
            .env("PLATFORM_NOTIFY", notify)
            .creation_flags(0x08000000) // qora oyna chiqmasin
            .output()
            .map_err(|e| e.to_string())?;

        if !output.status.success() {
            return Err(String::from_utf8_lossy(&output.stderr).into_owned());
        }

        Ok(())
    }

    #[cfg(not(windows))]
    {
        let _ = (path, create);
        Err("Yorliq faqat Windows'da yaratiladi".into())
    }
}

/// "Build and Run" uchun
#[tauri::command]
pub fn run_build(path: String) -> Result<(), String> {
    Command::new(&path)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Ishga tushmadi: {}", e))
}
