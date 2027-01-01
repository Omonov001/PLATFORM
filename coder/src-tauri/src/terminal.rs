// Haqiqiy terminal: shell PTY ichida ishlaydi, ekran xterm.js'da.
use std::{
    collections::HashMap,
    io::{Read, Write},
    path::Path,
    sync::{
        Mutex,
        atomic::{AtomicU32, Ordering},
    },
    thread,
};

use portable_pty::{ChildKiller, CommandBuilder, MasterPty, PtySize, native_pty_system};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

struct Session {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    killer: Box<dyn ChildKiller + Send + Sync>,
}

#[derive(Default)]
pub struct Terminals {
    next: AtomicU32,
    sessions: Mutex<HashMap<u32, Session>>,
}

#[derive(Clone, Serialize)]
pub struct Shell {
    id: &'static str,
    name: &'static str,
    path: String,
}

#[derive(Clone, Serialize)]
struct Output {
    id: u32,
    data: Vec<u8>,
}

/// Kompyuterda bor shell'lar. Birinchisi standart.
#[tauri::command]
pub fn list_shells() -> Vec<Shell> {
    let mut shells = Vec::new();
    let mut add = |id, name, path: String| {
        if !shells.iter().any(|shell: &Shell| shell.id == id) {
            shells.push(Shell { id, name, path });
        }
    };

    if cfg!(windows) {
        for variable in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
            if let Ok(base) = std::env::var(variable) {
                for folder in ["Git", "Programs/Git"] {
                    let bash = Path::new(&base).join(folder).join("bin").join("bash.exe");

                    if bash.is_file() {
                        add("bash", "Git Bash", bash.to_string_lossy().into_owned());
                    }
                }
            }
        }

        add("powershell", "PowerShell", "powershell.exe".into());
        add("cmd", "CMD", "cmd.exe".into());
    } else {
        let path = std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".into());
        add("bash", "Shell", path);
    }

    shells
}

#[tauri::command]
pub fn terminal_open(
    shell: String,
    cwd: String,
    cols: u16,
    rows: u16,
    app: AppHandle,
    terminals: State<'_, Terminals>,
) -> Result<u32, String> {
    // Faqat ro'yxatdagi shell ishga tushadi
    let shell = list_shells()
        .into_iter()
        .find(|item| item.id == shell)
        .ok_or("Shell topilmadi")?;

    let pair = native_pty_system()
        .openpty(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 })
        .map_err(|e| e.to_string())?;

    let mut command = CommandBuilder::new(&shell.path);

    if cfg!(windows) && shell.id == "bash" {
        command.args(["--login", "-i"]);
        command.env("CHERE_INVOKING", "1"); // login shell papkani almashtirmasin
    }

    command.cwd(&cwd);
    command.env("TERM", "xterm-256color");

    let mut child = pair.slave.spawn_command(command).map_err(|e| e.to_string())?;
    drop(pair.slave);

    let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
    let writer = pair.master.take_writer().map_err(|e| e.to_string())?;
    let id = terminals.next.fetch_add(1, Ordering::Relaxed) + 1;

    terminals.sessions.lock().map_err(|e| e.to_string())?.insert(
        id,
        Session { master: pair.master, writer, killer: child.clone_killer() },
    );

    let output = app.clone();

    thread::spawn(move || {
        let mut buffer = [0u8; 8192];

        loop {
            match reader.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(count) => {
                    let data = buffer[..count].to_vec();
                    let _ = output.emit("terminal-output", Output { id, data });
                }
            }
        }
    });

    thread::spawn(move || {
        let _ = child.wait();

        if let Ok(mut sessions) = app.state::<Terminals>().sessions.lock() {
            sessions.remove(&id);
        }

        let _ = app.emit("terminal-exit", id);
    });

    Ok(id)
}

#[tauri::command]
pub fn terminal_write(
    id: u32,
    data: String,
    terminals: State<'_, Terminals>,
) -> Result<(), String> {
    let mut sessions = terminals.sessions.lock().map_err(|e| e.to_string())?;
    let session = sessions.get_mut(&id).ok_or("Terminal yopilgan")?;

    session
        .writer
        .write_all(data.as_bytes())
        .and_then(|_| session.writer.flush())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn terminal_resize(
    id: u32,
    cols: u16,
    rows: u16,
    terminals: State<'_, Terminals>,
) -> Result<(), String> {
    let sessions = terminals.sessions.lock().map_err(|e| e.to_string())?;

    if let Some(session) = sessions.get(&id) {
        session
            .master
            .resize(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 })
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub fn terminal_close(id: u32, terminals: State<'_, Terminals>) -> Result<(), String> {
    let session = terminals.sessions.lock().map_err(|e| e.to_string())?.remove(&id);

    if let Some(mut session) = session {
        let _ = session.killer.kill();
    }

    Ok(())
}

/// Coder yopilganda ishlayotgan jarayonlar qolib ketmasin
pub fn close_all(terminals: &Terminals) {
    if let Ok(mut sessions) = terminals.sessions.lock() {
        for (_, mut session) in sessions.drain() {
            let _ = session.killer.kill();
        }
    }
}
