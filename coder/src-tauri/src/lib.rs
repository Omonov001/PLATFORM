
mod terminal;

use serde::Serialize;
use std::{
    fs,
    fs::OpenOptions,
    io::Write,
    path::{Component, Path, PathBuf},
};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectFile {
    id: String,
    name: String,
    path: String,
    language: String,
    size: u64,
    is_folder: bool,
}

fn get_project_root(root: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(root);

    if !path.is_dir() {
        return Err("Project directory does not exist.".into());
    }

    path.canonicalize()
        .map_err(|error| format!("Cannot access project directory: {error}"))
}

fn validate_relative(relative: &str) -> Result<PathBuf, String> {
    if relative.trim().is_empty() {
        return Err("Path cannot be empty.".into());
    }

    let path = Path::new(relative);
    let mut has_component = false;

    for component in path.components() {
        match component {
            Component::Normal(_) => has_component = true,
            _ => return Err("Invalid relative path.".into()),
        }
    }

    if !has_component {
        return Err("Invalid relative path.".into());
    }

    Ok(path.to_path_buf())
}

fn resolve_path(root: &Path, relative: &str) -> Result<PathBuf, String> {
    let relative_path = validate_relative(relative)?;
    let target = root.join(relative_path);

    let mut ancestor = target.as_path();

    while !ancestor.exists() {
        ancestor = ancestor
            .parent()
            .ok_or_else(|| "Invalid project path.".to_string())?;
    }

    let canonical_ancestor = ancestor
        .canonicalize()
        .map_err(|error| format!("Cannot validate path: {error}"))?;

    if !canonical_ancestor.starts_with(root) {
        return Err("Access outside the project is not allowed.".into());
    }

    if target.exists() {
        let canonical_target = target
            .canonicalize()
            .map_err(|error| format!("Invalid path: {error}"))?;

        if !canonical_target.starts_with(root) {
            return Err("Access outside the project is not allowed.".into());
        }
    }

    Ok(target)
}

fn ensure_parent(root: &Path, relative: &str) -> Result<PathBuf, String> {
    let target = resolve_path(root, relative)?;

    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Cannot create parent directory: {error}"))?;
    }

    resolve_path(root, relative)
}

fn get_language(extension: &str) -> String {
    match extension.to_ascii_lowercase().as_str() {
        "ts" | "tsx" => "typescript",
        "js" | "jsx" | "mjs" | "cjs" => "javascript",
        "cpp" | "cc" | "cxx" | "h" | "hpp" => "cpp",
        "c" => "c",
        "py" => "python",
        "java" => "java",
        "cs" => "csharp",
        "rs" => "rust",
        "go" => "go",
        "html" => "html",
        "css" => "css",
        "json" => "json",
        "md" => "markdown",
        "sql" => "sql",
        "lua" => "lua",
        "xml" => "xml",
        "yaml" | "yml" => "yaml",
        "toml" => "toml",
        "sh" => "shell",
        "bat" => "bat",
        "ps1" => "powershell",
        _ => "plaintext",
    }
    .to_string()
}

fn ignored_directory(name: &str) -> bool {
    matches!(
        name,
        ".git" | "node_modules" | "target" | "dist" | ".next" | "build" | "out" | ".cache"
    )
}

fn collect_files(
    root: &Path,
    current: &Path,
    files: &mut Vec<ProjectFile>,
) -> Result<(), String> {
    let entries = fs::read_dir(current)
        .map_err(|error| format!("Cannot read directory: {error}"))?;

    for entry in entries {
        let entry = entry.map_err(|error| error.to_string())?;
        let path = entry.path();

        let file_type = entry
            .file_type()
            .map_err(|error| error.to_string())?;

        if file_type.is_symlink() {
            continue;
        }

        let name = entry.file_name().to_string_lossy().to_string();

        let relative = path
            .strip_prefix(root)
            .map_err(|error| error.to_string())?;

        let relative_string = relative
            .to_string_lossy()
            .replace('\\', "/");

        if file_type.is_dir() {
            if ignored_directory(&name) {
                continue;
            }

            // Papkani ham frontendga yuboramiz.
            files.push(ProjectFile {
                id: relative_string.clone(),
                name,
                path: relative_string,
                language: "folder".into(),
                size: 0,
                is_folder: true,
            });

            // Ichidagi elementlarni ham yig'amiz.
            collect_files(root, &path, files)?;

            continue;
        }

        if !file_type.is_file() {
            continue;
        }

        let extension = path
            .extension()
            .and_then(|value| value.to_str())
            .unwrap_or("");

        let size = entry
            .metadata()
            .map(|metadata| metadata.len())
            .unwrap_or(0);

        files.push(ProjectFile {
            id: relative_string.clone(),
            name,
            path: relative_string,
            language: get_language(extension),
            size,
            is_folder: false,
        });
    }

    Ok(())
}

#[tauri::command]
fn get_launch_args() -> Vec<String> {
    std::env::args().skip(1).collect()
}

#[tauri::command]
fn list_project_files(root: String) -> Result<Vec<ProjectFile>, String> {
    let root = get_project_root(&root)?;
    let mut files = Vec::new();

    collect_files(&root, &root, &mut files)?;

    files.sort_by(|a, b| {
        a.path.to_lowercase().cmp(&b.path.to_lowercase())
    });

    Ok(files)
}

#[tauri::command]
fn read_project_file(
    root: String,
    relative_path: String,
) -> Result<String, String> {
    let root = get_project_root(&root)?;
    let path = resolve_path(&root, &relative_path)?;

    if !path.is_file() {
        return Err("File does not exist.".into());
    }

    fs::read_to_string(path)
        .map_err(|error| format!("Cannot read file: {error}"))
}

#[tauri::command]
fn write_project_file(
    root: String,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let root = get_project_root(&root)?;
    let path = ensure_parent(&root, &relative_path)?;

    if path.exists() && !path.is_file() {
        return Err("Target is not a file.".into());
    }

    fs::write(path, content)
        .map_err(|error| format!("Cannot save file: {error}"))
}

#[tauri::command]
fn create_project_file(
    root: String,
    relative_path: String,
) -> Result<(), String> {
    let root = get_project_root(&root)?;
    let path = ensure_parent(&root, &relative_path)?;

    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|error| format!("Cannot create file: {error}"))?;

    file.write_all(b"")
        .map_err(|error| format!("Cannot initialize file: {error}"))?;

    Ok(())
}

#[tauri::command]
fn create_project_folder(
    root: String,
    relative_path: String,
) -> Result<(), String> {
    let root = get_project_root(&root)?;
    let path = resolve_path(&root, &relative_path)?;

    if path.exists() {
        return Err("An item with this name already exists.".into());
    }

    fs::create_dir_all(&path)
        .map_err(|error| format!("Cannot create folder: {error}"))?;

    let canonical = path
        .canonicalize()
        .map_err(|error| error.to_string())?;

    if !canonical.starts_with(&root) {
        return Err("Access outside the project is not allowed.".into());
    }

    Ok(())
}

#[tauri::command]
fn rename_project_entry(
    root: String,
    old_path: String,
    new_path: String,
) -> Result<(), String> {
    let root = get_project_root(&root)?;

    let source = resolve_path(&root, &old_path)?;
    let destination = resolve_path(&root, &new_path)?;

    if !source.exists() {
        return Err("Source item does not exist.".into());
    }

    if destination.exists() {
        return Err("An item with the new name already exists.".into());
    }

    if source.is_dir() && destination.starts_with(&source) {
        return Err("A folder cannot be moved inside itself.".into());
    }

    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Cannot create destination folder: {error}"))?;
    }

    let destination = resolve_path(&root, &new_path)?;

    fs::rename(source, destination)
        .map_err(|error| format!("Cannot rename item: {error}"))
}

#[tauri::command]
fn delete_project_entry(
    root: String,
    relative_path: String,
) -> Result<(), String> {
    let root = get_project_root(&root)?;
    let path = resolve_path(&root, &relative_path)?;

    if !path.exists() {
        return Err("Item does not exist.".into());
    }

    if path == root {
        return Err("Cannot delete the project root.".into());
    }

    let metadata = fs::symlink_metadata(&path)
        .map_err(|error| error.to_string())?;

    if metadata.file_type().is_symlink() {
        return Err("Deleting symbolic links is not supported.".into());
    }

    if metadata.is_dir() {
        fs::remove_dir_all(path)
            .map_err(|error| format!("Cannot delete folder: {error}"))
    } else {
        fs::remove_file(path)
            .map_err(|error| format!("Cannot delete file: {error}"))
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Match {
    path: String,
    line: usize,
    column: usize,
    text: String,
}

/// Loyihadagi barcha matn fayllardan qidirish (katta-kichik harf farqsiz).
#[tauri::command]
async fn search_project(root: String, query: String) -> Result<Vec<Match>, String> {
    const LIMIT: usize = 500;

    tauri::async_runtime::spawn_blocking(move || {
        let root = get_project_root(&root)?;
        let needle = query.to_lowercase();
        let mut matches = Vec::new();

        if needle.is_empty() {
            return Ok(matches);
        }

        let mut files = Vec::new();
        collect_files(&root, &root, &mut files)?;

        for file in files.iter().filter(|f| !f.is_folder && f.size < 1_000_000) {
            // Binar fayllar UTF-8 emas, o'tkazib yuboriladi
            let Ok(content) = fs::read_to_string(root.join(&file.path)) else {
                continue;
            };

            for (index, line) in content.lines().enumerate() {
                let lower = line.to_lowercase();

                if let Some(at) = lower.find(&needle) {
                    matches.push(Match {
                        path: file.path.clone(),
                        line: index + 1,
                        column: lower[..at].chars().map(char::len_utf16).sum::<usize>() + 1,
                        text: line.trim().chars().take(200).collect(),
                    });

                    if matches.len() >= LIMIT {
                        return Ok(matches);
                    }
                }
            }
        }

        Ok(matches)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(terminal::Terminals::default())
        .invoke_handler(tauri::generate_handler![
            get_launch_args,
            list_project_files,
            read_project_file,
            write_project_file,
            create_project_file,
            create_project_folder,
            rename_project_entry,
            delete_project_entry,
            search_project,
            terminal::list_shells,
            terminal::terminal_open,
            terminal::terminal_write,
            terminal::terminal_resize,
            terminal::terminal_close
        ])
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                terminal::close_all(&tauri::Manager::state::<terminal::Terminals>(window));
            }
        })
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
