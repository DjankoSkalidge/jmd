use std::path::PathBuf;

/// The markdown file passed on the command line (`jmd notes.md`), as an
/// absolute path, if there is one.
#[tauri::command]
fn initial_file() -> Option<String> {
    let arg = std::env::args().skip(1).find(|a| !a.starts_with('-'))?;
    let path = PathBuf::from(arg);
    let path = std::fs::canonicalize(&path).unwrap_or(path);
    if !path.is_file() {
        return None;
    }
    // On Windows, canonicalize gives `\\?\C:\…`; the webview wants `C:\…`.
    let text = path.to_string_lossy().into_owned();
    Some(text.strip_prefix(r"\\?\").map(str::to_owned).unwrap_or(text))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .invoke_handler(tauri::generate_handler![initial_file])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
