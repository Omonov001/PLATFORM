
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use std::os::windows::process::CommandExt;

use tauri::Manager;

const CREATE_NO_WINDOW: u32 = 0x08000000;

struct ServerProcesses(Mutex<Vec<Child>>);

fn write_log(message: &str) {
    let log_dir = std::env::temp_dir().join("PLATFORM");

    let _ = fs::create_dir_all(&log_dir);

    let log_path = log_dir.join("startup.log");

    if let Ok(mut file) = OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_path)
    {
        let _ = writeln!(file, "{}", message);
    }
}

#[tauri::command]
fn open_editor(
    app: tauri::AppHandle,
    path: String,
) -> Result<(), String> {
    let editor_path = if cfg!(debug_assertions) {
        PathBuf::from(
            "D:/PLATFORM/editor/src-tauri/target/release/editor.exe"
        )
    } else {
        app.path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("editor.exe")
    };

    write_log(&format!(
        "Opening editor: {}",
        editor_path.display()
    ));

    Command::new(&editor_path)
        .creation_flags(CREATE_NO_WINDOW)
        .arg(path)
        .spawn()
        .map_err(|e| format!("Editor launch failed: {}", e))?;

    Ok(())
}

fn start_server(
    resource_dir: &PathBuf,
    folder: &str,
    name: &str,
) -> Result<Child, String> {
    let server_dir = resource_dir.join(folder);
    let executable = server_dir.join(name);

    write_log(&format!(
        "Starting server: {}",
        executable.display()
    ));

    if !executable.exists() {
        let error = format!(
            "Executable not found: {}",
            executable.display()
        );

        write_log(&error);
        return Err(error);
    }

    let log_dir = std::env::temp_dir().join("PLATFORM");

    fs::create_dir_all(&log_dir)
        .map_err(|e| e.to_string())?;

    let stdout = File::create(
        log_dir.join(format!("{}-stdout.log", folder))
    )
    .map_err(|e| e.to_string())?;

    let stderr = File::create(
        log_dir.join(format!("{}-stderr.log", folder))
    )
    .map_err(|e| e.to_string())?;

    let child = Command::new(&executable)
        .creation_flags(CREATE_NO_WINDOW)
        .current_dir(&server_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::from(stdout))
        .stderr(Stdio::from(stderr))
        .spawn()
        .map_err(|e| {
            format!(
                "Failed to start {}: {}",
                executable.display(),
                e
            )
        })?;

    write_log(&format!(
        "{} started. PID: {}",
        folder,
        child.id()
    ));

    Ok(child)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .setup(|app| {
            let _ = fs::remove_file(
                std::env::temp_dir()
                    .join("PLATFORM")
                    .join("startup.log")
            );

            write_log("PLATFORM startup started");

            app.manage(ServerProcesses(Mutex::new(Vec::new())));

            if !cfg!(debug_assertions) {
                let resource_dir = app
                    .path()
                    .resource_dir()
                    .map_err(std::io::Error::other)?;

                write_log(&format!(
                    "Resource directory: {}",
                    resource_dir.display()
                ));

                let mut backend = start_server(
                    &resource_dir,
                    "backend",
                    "backend.exe",
                )
                .map_err(std::io::Error::other)?;

                thread::sleep(Duration::from_millis(1000));

                if let Some(status) = backend
                    .try_wait()
                    .map_err(std::io::Error::other)?
                {
                    write_log(&format!(
                        "Backend exited early: {}",
                        status
                    ));
                }

                let mut controller = start_server(
                    &resource_dir,
                    "controller",
                    "controller.exe",
                )
                .map_err(std::io::Error::other)?;

                thread::sleep(Duration::from_millis(1000));

                if let Some(status) = controller
                    .try_wait()
                    .map_err(std::io::Error::other)?
                {
                    write_log(&format!(
                        "Controller exited early: {}",
                        status
                    ));
                }

                let state = app.state::<ServerProcesses>();

                let mut processes = state
                    .0
                    .lock()
                    .map_err(|_| {
                        std::io::Error::other(
                            "Server process lock failed"
                        )
                    })?;

                processes.push(backend);
                processes.push(controller);

                write_log("Server startup sequence completed");
            } else {
                write_log(
                    "Debug mode: automatic server startup skipped"
                );
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            open_editor
        ])
        .build(tauri::generate_context!())
        .expect("Failed to build PLATFORM");

    app.run(|handle, event| {
        if let tauri::RunEvent::Exit = event {
            write_log("PLATFORM shutting down");

            let state = handle.state::<ServerProcesses>();

            if let Ok(mut processes) = state.0.lock() {
                for process in processes.iter_mut() {
                    let _ = process.kill();
                    let _ = process.wait();
                }
            }
        }
    });
}
