
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

struct ProjectState(Mutex<Option<PathBuf>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    name: String,
    path: String,
    project_type: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AssetInfo {
    name: String,
    path: String,
    extension: String,
    asset_type: String,
    size: u64,
}

fn emit_build_log(app: &AppHandle, message: impl Into<String>) {
    let _ = app.emit("build-log", message.into());
}

fn get_active_project(
    state: &State<'_, ProjectState>,
) -> Result<PathBuf, String> {
    let project = state
        .0
        .lock()
        .map_err(|_| "Project state lock failed".to_string())?;

    project
        .clone()
        .ok_or_else(|| "No project is currently open".to_string())
}

fn copy_directory(source: &Path, destination: &Path) -> Result<(), String> {
    fs::create_dir_all(destination)
        .map_err(|e| format!("Failed to create directory: {}", e))?;

    let entries = fs::read_dir(source)
        .map_err(|e| format!("Failed to read template: {}", e))?;

    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let source_path = entry.path();
        let destination_path = destination.join(entry.file_name());

        if source_path.is_dir() {
            copy_directory(&source_path, &destination_path)?;
        } else {
            fs::copy(&source_path, &destination_path)
                .map_err(|e| format!("Failed to copy file: {}", e))?;
        }
    }

    Ok(())
}

fn get_asset_type(extension: &str) -> &'static str {
    match extension.to_lowercase().as_str() {
        "png" | "jpg" | "jpeg" | "webp" | "gif" | "svg" | "bmp" | "ico" => {
            "Image"
        }

        "mp3" | "wav" | "ogg" | "flac" | "aac" => "Audio",

        "mp4" | "webm" | "mov" | "avi" => "Video",

        "obj" | "fbx" | "gltf" | "glb" | "stl" => "Model",

        "ttf" | "otf" | "woff" | "woff2" => "Font",

        "js" | "ts" | "tsx" | "jsx" | "py" | "cpp" | "h" | "hpp"
        | "cs" | "java" | "lua" | "rs" => "Script",

        "json" | "xml" | "csv" | "yaml" | "yml" | "toml" => "Data",

        _ => "Unknown",
    }
}

fn create_unique_asset_path(
    assets_directory: &Path,
    file_name: &str,
) -> PathBuf {
    let original_path = assets_directory.join(file_name);

    if !original_path.exists() {
        return original_path;
    }

    let source = Path::new(file_name);

    let stem = source
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("asset");

    let extension = source
        .extension()
        .and_then(|value| value.to_str());

    for index in 1.. {
        let new_name = match extension {
            Some(extension) => {
                format!("{} ({}).{}", stem, index, extension)
            }
            None => {
                format!("{} ({})", stem, index)
            }
        };

        let candidate = assets_directory.join(new_name);

        if !candidate.exists() {
            return candidate;
        }
    }

    unreachable!()
}

fn build_asset_info(path: &Path) -> Result<AssetInfo, String> {
    let metadata = fs::metadata(path)
        .map_err(|e| format!("Failed to read asset metadata: {}", e))?;

    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or("Invalid asset filename")?
        .to_string();

    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_lowercase();

    Ok(AssetInfo {
        name: name.clone(),
        path: format!("Assets/{}", name),
        extension: extension.clone(),
        asset_type: get_asset_type(&extension).to_string(),
        size: metadata.len(),
    })
}

#[tauri::command]
fn get_project_path(
    state: State<'_, ProjectState>,
) -> Result<Option<String>, String> {
    let project = state
        .0
        .lock()
        .map_err(|_| "Project state lock failed".to_string())?;

    Ok(project
        .as_ref()
        .map(|path| path.to_string_lossy().to_string()))
}

#[tauri::command]
fn list_projects() -> Result<Vec<ProjectInfo>, String> {
    let mut projects = Vec::new();

    let locations = [
        ("D:/PLATFORM Projects", "game"),
        ("D:/PLATFORM Applications", "application"),
    ];

    for (directory, project_type) in locations {
        let root = PathBuf::from(directory);

        if !root.exists() {
            continue;
        }

        let entries =
            fs::read_dir(&root).map_err(|error| error.to_string())?;

        for entry in entries {
            let entry = entry.map_err(|error| error.to_string())?;
            let path = entry.path();

            if !path.is_dir() {
                continue;
            }

            let name = match path.file_name().and_then(|name| name.to_str()) {
                Some(name) => name.to_string(),
                None => continue,
            };

            let manifest = if project_type == "game" {
                path.join(format!("{}.platform", name))
            } else {
                path.join("application.platform")
            };

            if !manifest.exists() {
                continue;
            }

            projects.push(ProjectInfo {
                name,
                path: path.to_string_lossy().to_string(),
                project_type: project_type.to_string(),
            });
        }
    }

    Ok(projects)
}

#[tauri::command]
fn open_project(
    path: String,
    state: State<'_, ProjectState>,
) -> Result<String, String> {
    let project_path = PathBuf::from(&path);

    if !project_path.exists() || !project_path.is_dir() {
        return Err("Project folder does not exist".into());
    }

    let name = project_path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("Project")
        .to_string();

    let game_manifest = project_path.join(format!("{}.platform", name));
    let app_manifest = project_path.join("application.platform");

    if !game_manifest.exists() && !app_manifest.exists() {
        return Err("Invalid PLATFORM project".into());
    }

    // Har bir project uchun Assets papkasi mavjud bo'lishi kerak.
    fs::create_dir_all(project_path.join("Assets"))
        .map_err(|e| format!("Failed to create Assets folder: {}", e))?;

    let mut current = state
        .0
        .lock()
        .map_err(|_| "Project state lock failed".to_string())?;

    *current = Some(project_path.clone());

    Ok(project_path.to_string_lossy().to_string())
}

#[tauri::command]
fn import_assets(
    paths: Vec<String>,
    state: State<'_, ProjectState>,
) -> Result<Vec<AssetInfo>, String> {
    let project_path = get_active_project(&state)?;

    if !project_path.exists() || !project_path.is_dir() {
        return Err("Active project folder does not exist".into());
    }

    let assets_directory = project_path.join("Assets");

    fs::create_dir_all(&assets_directory)
        .map_err(|e| format!("Failed to create Assets folder: {}", e))?;

    let mut imported_assets = Vec::new();

    for source_string in paths {
        let source = PathBuf::from(&source_string);

        if !source.exists() || !source.is_file() {
            return Err(format!("Invalid asset file: {}", source_string));
        }

        let file_name = source
            .file_name()
            .and_then(|value| value.to_str())
            .ok_or("Invalid asset filename")?;

        let destination =
            create_unique_asset_path(&assets_directory, file_name);

        fs::copy(&source, &destination)
            .map_err(|e| format!("Failed to import {}: {}", file_name, e))?;

        imported_assets.push(build_asset_info(&destination)?);
    }

    Ok(imported_assets)
}

#[tauri::command]
fn list_assets(
    state: State<'_, ProjectState>,
) -> Result<Vec<AssetInfo>, String> {
    let project_path = get_active_project(&state)?;
    let assets_directory = project_path.join("Assets");

    fs::create_dir_all(&assets_directory)
        .map_err(|e| format!("Failed to create Assets folder: {}", e))?;

    let mut assets = Vec::new();

    let entries = fs::read_dir(&assets_directory)
        .map_err(|e| format!("Failed to read Assets folder: {}", e))?;

    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();

        if !path.is_file() {
            continue;
        }

        assets.push(build_asset_info(&path)?);
    }

    assets.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

    Ok(assets)
}

// Script faqat Assets ichidagi .ts yoki .js fayl bo'lishi mumkin
fn script_path(
    state: &State<'_, ProjectState>,
    name: &str,
) -> Result<PathBuf, String> {
    let lower = name.to_lowercase();
    let bad_char = |c: char| c.is_control() || "<>:\"/\\|?*".contains(c);

    if name.starts_with('.')
        || name.chars().any(bad_char)
        || !(lower.ends_with(".ts") || lower.ends_with(".js"))
    {
        return Err(format!("Invalid script name: {}", name));
    }

    Ok(get_active_project(state)?.join("Assets").join(name))
}

#[tauri::command]
fn create_script(
    name: String,
    content: String,
    state: State<'_, ProjectState>,
) -> Result<(), String> {
    let path = script_path(&state, &name)?;

    // create_new: mavjud fayl ustidan yozib yubormaydi
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .map_err(|e| format!("Failed to create {}: {}", name, e))?;

    std::io::Write::write_all(&mut file, content.as_bytes())
        .map_err(|e| format!("Failed to write {}: {}", name, e))
}

#[tauri::command]
fn read_script(
    name: String,
    state: State<'_, ProjectState>,
) -> Result<String, String> {
    fs::read_to_string(script_path(&state, &name)?)
        .map_err(|e| format!("Failed to read {}: {}", name, e))
}

/// Scriptni PLATFORM Coder'da ochadi.
#[tauri::command]
fn open_in_coder(
    name: String,
    state: State<'_, ProjectState>,
) -> Result<(), String> {
    let script = script_path(&state, &name)?;
    let assets = script.parent().ok_or("Assets folder not found")?;

    let current = std::env::current_exe().map_err(|e| e.to_string())?;

    // Launcher ichida coder.exe editor.exe yonida turadi
    let mut coder = current.with_file_name("coder.exe");

    if !coder.exists() {
        coder = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../coder/src-tauri/target/release/app.exe");
    }

    Command::new(&coder)
        .arg(assets)
        .arg(&name)
        .spawn()
        .map_err(|e| format!("Coder ochilmadi ({}): {}", coder.display(), e))?;

    Ok(())
}

#[tauri::command]
fn save_ui_scene(
    data: String,
    state: State<'_, ProjectState>,
) -> Result<String, String> {
    let project_path = get_active_project(&state)?;

    if !project_path.exists() || !project_path.is_dir() {
        return Err("Active project folder does not exist".into());
    }

    let scene_path = project_path.join("ui.scene.json");

    fs::write(&scene_path, data)
        .map_err(|error| format!("Failed to save UI scene: {}", error))?;

    Ok(scene_path.to_string_lossy().to_string())
}

#[tauri::command]
fn load_ui_scene(
    state: State<'_, ProjectState>,
) -> Result<Option<String>, String> {
    let project_path = get_active_project(&state)?;
    let scene_path = project_path.join("ui.scene.json");

    match fs::read_to_string(&scene_path) {
        Ok(data) => Ok(Some(data)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            Ok(None)
        }
        Err(error) => Err(format!("Failed to load scene: {}", error)),
    }
}

#[tauri::command]
async fn prepare_build(
    app: AppHandle,
    html: String,
    css: String,
    state: State<'_, ProjectState>,
) -> Result<String, String> {
    let project_path = get_active_project(&state)?;

    if !project_path.exists() || !project_path.is_dir() {
        return Err("Active project folder does not exist".into());
    }

    tauri::async_runtime::spawn_blocking(move || {
        emit_build_log(&app, "Preparing PLATFORM build...");

        let editor_directory = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .ok_or("Could not locate Editor directory")?
            .to_path_buf();

        let template_path = editor_directory.join("runtime-template");

        if !template_path.exists() {
            return Err(format!(
                "Runtime template not found: {}",
                template_path.display()
            ));
        }

        let build_path = project_path.join("build");
        let runtime_path = build_path.join("runtime");

        emit_build_log(&app, "Preparing build directory...");

        fs::create_dir_all(&build_path)
            .map_err(|e| format!("Failed to create build folder: {}", e))?;

        if runtime_path.exists() {
            emit_build_log(&app, "Cleaning previous build...");

            fs::remove_dir_all(&runtime_path)
                .map_err(|e| format!("Failed to clean old runtime: {}", e))?;
        }

        emit_build_log(&app, "Copying runtime template...");

        copy_directory(&template_path, &runtime_path)?;

        let dist_path = runtime_path.join("dist");

        fs::create_dir_all(&dist_path)
            .map_err(|e| format!("Failed to create dist folder: {}", e))?;

        emit_build_log(&app, "Generating application HTML...");

        fs::write(dist_path.join("index.html"), html)
            .map_err(|e| format!("Failed to write HTML: {}", e))?;

        fs::write(dist_path.join("style.css"), css)
            .map_err(|e| format!("Failed to write CSS: {}", e))?;

        let tauri_directory = runtime_path.join("src-tauri");

        emit_build_log(&app, "Starting Cargo release build...");
        emit_build_log(&app, "Compiling application...");

        let mut child = Command::new("cargo")
            .arg("build")
            .arg("--release")
            .current_dir(&tauri_directory)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| format!("Could not start Cargo: {}", e))?;

        let stdout = child
            .stdout
            .take()
            .ok_or("Could not capture Cargo stdout")?;

        let stderr = child
            .stderr
            .take()
            .ok_or("Could not capture Cargo stderr")?;

        let stdout_app = app.clone();
        let stdout_thread = thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                match line {
                    Ok(line) => emit_build_log(&stdout_app, line),
                    Err(error) => {
                        emit_build_log(
                            &stdout_app,
                            format!("Output read error: {}", error),
                        );
                        break;
                    }
                }
            }
        });

        let stderr_app = app.clone();
        let stderr_thread = thread::spawn(move || {
            for line in BufReader::new(stderr).lines() {
                match line {
                    Ok(line) => emit_build_log(&stderr_app, line),
                    Err(error) => {
                        emit_build_log(
                            &stderr_app,
                            format!("Error output read error: {}", error),
                        );
                        break;
                    }
                }
            }
        });

        let status = child
            .wait()
            .map_err(|e| format!("Failed waiting for Cargo: {}", e))?;

        let _ = stdout_thread.join();
        let _ = stderr_thread.join();

        if !status.success() {
            let message = format!(
                "Cargo build failed with exit status: {}",
                status
            );

            emit_build_log(&app, &message);
            return Err(message);
        }

        emit_build_log(&app, "Cargo compilation completed.");

        let exe_path = tauri_directory
            .join("target")
            .join("release")
            .join("platform-generated-app.exe");

        if !exe_path.exists() {
            let message = format!(
                "Build finished, but EXE was not found: {}",
                exe_path.display()
            );

            emit_build_log(&app, &message);
            return Err(message);
        }

        let result = exe_path.to_string_lossy().to_string();

        emit_build_log(&app, "BUILD SUCCESSFUL!");
        emit_build_log(&app, format!("Output: {}", result));

        Ok(result)
    })
    .await
    .map_err(|e| format!("Build task failed: {}", e))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let project_path = std::env::args_os()
                .nth(1)
                .map(PathBuf::from);

            app.manage(ProjectState(Mutex::new(project_path)));

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_project_path,
            list_projects,
            open_project,
            import_assets,
            list_assets,
            create_script,
            read_script,
            open_in_coder,
            save_ui_scene,
            load_ui_scene,
            prepare_build
        ])
        .run(tauri::generate_context!())
        .expect("error while running application");
}
