use std::path::{Path, PathBuf};

use percent_encoding::percent_decode_str;
use tauri::http::{HeaderValue, Response, StatusCode, header};
use tauri::{AppHandle, Runtime};
use tauri_plugin_fs::FsExt;

/// The URL scheme local images are shown through (see `image_response`).
/// The frontend builds the URLs with `convertFileSrc(path, IMAGE_SCHEME)`.
const IMAGE_SCHEME: &str = "jmdimage";

const MARKDOWN_EXTENSIONS: &[&str] = &["md", "markdown", "mdown"];

fn extension(path: &Path) -> Option<String> {
    Some(path.extension()?.to_str()?.to_ascii_lowercase())
}

fn is_markdown(path: &Path) -> bool {
    extension(path).is_some_and(|ext| MARKDOWN_EXTENSIONS.contains(&ext.as_str()))
}

/// The MIME type of an image file, by its extension; `None` for anything else.
fn image_mime(path: &Path) -> Option<&'static str> {
    Some(match extension(path)?.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "svg" => "image/svg+xml",
        "bmp" => "image/bmp",
        "ico" => "image/x-icon",
        _ => return None,
    })
}

/// The file path in an image URL: `convertFileSrc` puts the whole path,
/// percent-encoded, in the URL path (`jmdimage://localhost/%2Fhome%2F…`).
fn path_from_url(url_path: &str) -> Option<PathBuf> {
    let encoded = url_path.strip_prefix('/')?;
    let path = PathBuf::from(percent_decode_str(encoded).decode_utf8().ok()?.as_ref());
    path.is_absolute().then_some(path)
}

fn status(code: StatusCode) -> Response<Vec<u8>> {
    let mut response = Response::new(Vec::new());
    *response.status_mut() = code;
    response
}

/// Serves local images to the editor, from any folder, but only image files:
/// the webview gets no general read access to the disk for showing images.
/// A symlink counts only if its target is an image file too.
fn image_response(url_path: &str) -> Response<Vec<u8>> {
    let Some(path) = path_from_url(url_path) else {
        return status(StatusCode::BAD_REQUEST);
    };
    let Ok(real) = std::fs::canonicalize(&path) else {
        return status(StatusCode::NOT_FOUND);
    };
    let (Some(mime), Some(_)) = (image_mime(&path), image_mime(&real)) else {
        return status(StatusCode::FORBIDDEN);
    };
    let Ok(bytes) = std::fs::read(&real) else {
        return status(StatusCode::NOT_FOUND);
    };
    let mut response = Response::new(bytes);
    let headers = response.headers_mut();
    headers.insert(header::CONTENT_TYPE, HeaderValue::from_static(mime));
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    // An SVG opened on its own must not run scripts.
    headers.insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_static("default-src 'none'; style-src 'unsafe-inline'"),
    );
    response
}

/// Let the frontend read and write `path`. Files picked in the open and save
/// dialogs are allowed by the dialog plugin; this is for the others.
fn allow_file<R: Runtime>(app: &AppHandle<R>, path: &Path) -> tauri::Result<()> {
    let scope = app.fs_scope();
    scope.allow_file(path)?;
    // The scope check may see the resolved path of a symlink.
    if let Ok(real) = std::fs::canonicalize(path)
        && real != path
    {
        scope.allow_file(&real)?;
    }
    Ok(())
}

/// The file named on the command line, as the frontend gets it.
#[derive(serde::Serialize, Debug, PartialEq)]
struct InitialFile {
    path: String,
    /// False for a new file (`jmd ideas.md`): the first save creates it.
    exists: bool,
}

/// Where `arg` points, relative to `cwd`, and whether the file is there.
/// An existing file of any kind may be opened; a new one must be a
/// markdown file in a folder that exists. Folders and the rest give `None`.
fn resolve_initial(arg: &str, cwd: &Path) -> Option<(PathBuf, bool)> {
    let path = cwd.join(arg);
    if let Ok(real) = std::fs::canonicalize(&path) {
        return real.is_file().then_some((real, true));
    }
    let parent = std::fs::canonicalize(path.parent()?).ok()?;
    if !parent.is_dir() || !is_markdown(&path) {
        return None;
    }
    Some((parent.join(path.file_name()?), false))
}

/// The markdown file passed on the command line (`jmd notes.md`), as an
/// absolute path, if there is one. The frontend may then read and write it.
#[tauri::command]
fn initial_file<R: Runtime>(app: AppHandle<R>) -> Option<InitialFile> {
    let arg = std::env::args().skip(1).find(|a| !a.starts_with('-'))?;
    let (path, exists) = resolve_initial(&arg, &std::env::current_dir().ok()?)?;
    allow_file(&app, &path).ok()?;
    // On Windows, canonicalize gives `\\?\C:\…`; the webview wants `C:\…`.
    let text = path.to_string_lossy().into_owned();
    let path = text.strip_prefix(r"\\?\").map(str::to_owned).unwrap_or(text);
    Some(InitialFile { path, exists })
}

/// Let the frontend read and write a markdown file that a Ctrl+clicked link
/// points to. Only existing markdown files (and symlinks to them) qualify,
/// so this can't be used to reach other files.
#[tauri::command]
fn allow_linked_file<R: Runtime>(app: AppHandle<R>, path: String) -> Result<(), String> {
    let path = PathBuf::from(path);
    let real = std::fs::canonicalize(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    if !real.is_file() || !is_markdown(&path) || !is_markdown(&real) {
        return Err(format!("{} is not a markdown file", path.display()));
    }
    allow_file(&app, &path).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .register_asynchronous_uri_scheme_protocol(IMAGE_SCHEME, |_ctx, request, responder| {
            // Read the file off the main thread.
            let url_path = request.uri().path().to_owned();
            tauri::async_runtime::spawn_blocking(move || {
                responder.respond(image_response(&url_path))
            });
        })
        .invoke_handler(tauri::generate_handler![initial_file, allow_linked_file])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("jmd-test-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn url_for(path: &Path) -> String {
        let encoded: String = percent_encoding::utf8_percent_encode(
            path.to_str().unwrap(),
            percent_encoding::NON_ALPHANUMERIC,
        )
        .collect();
        format!("/{encoded}")
    }

    #[test]
    fn recognises_markdown_and_image_extensions() {
        assert!(is_markdown(Path::new("/a/Notes.MD")));
        assert!(is_markdown(Path::new("/a/b.markdown")));
        assert!(!is_markdown(Path::new("/a/b.txt")));
        assert!(!is_markdown(Path::new("/a/md")));
        assert_eq!(image_mime(Path::new("/a/Cat.JPG")), Some("image/jpeg"));
        assert_eq!(image_mime(Path::new("/a/id_rsa")), None);
        assert_eq!(image_mime(Path::new("/a/notes.md")), None);
    }

    #[test]
    fn resolves_the_command_line_file() {
        let dir = std::fs::canonicalize(temp_dir("initial")).unwrap();
        std::fs::write(dir.join("notes.md"), "# hi").unwrap();
        std::fs::write(dir.join("notes.txt"), "hi").unwrap();

        assert_eq!(resolve_initial("notes.md", &dir), Some((dir.join("notes.md"), true)));
        assert_eq!(resolve_initial("notes.txt", &dir), Some((dir.join("notes.txt"), true)));
        let absolute = dir.join("notes.md");
        assert_eq!(resolve_initial(absolute.to_str().unwrap(), Path::new("/")), Some((absolute, true)));
        // New files: markdown only, in a folder that exists.
        assert_eq!(resolve_initial("new.md", &dir), Some((dir.join("new.md"), false)));
        assert_eq!(resolve_initial("new.txt", &dir), None);
        assert_eq!(resolve_initial("missing/new.md", &dir), None);
        assert_eq!(resolve_initial(".", &dir), None);

        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn decodes_paths_from_image_urls() {
        assert_eq!(
            path_from_url("/%2Fhome%2Fme%2Fcat%20photo.png"),
            Some(PathBuf::from("/home/me/cat photo.png"))
        );
        assert_eq!(path_from_url("/relative.png"), None);
        assert_eq!(path_from_url(""), None);
    }

    #[test]
    fn serves_image_files_only() {
        let dir = temp_dir("images");
        let image = dir.join("pic.png");
        let secret = dir.join("secret");
        let disguised = dir.join("secret.png");
        std::fs::write(&image, b"PNGDATA").unwrap();
        std::fs::write(&secret, b"TOKEN").unwrap();
        let _ = std::fs::remove_file(&disguised);
        #[cfg(unix)]
        std::os::unix::fs::symlink(&secret, &disguised).unwrap();

        let ok = image_response(&url_for(&image));
        assert_eq!(ok.status(), StatusCode::OK);
        assert_eq!(ok.body(), b"PNGDATA");
        assert_eq!(ok.headers()[header::CONTENT_TYPE], "image/png");

        assert_eq!(
            image_response(&url_for(&secret)).status(),
            StatusCode::FORBIDDEN
        );
        #[cfg(unix)]
        assert_eq!(
            image_response(&url_for(&disguised)).status(),
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            image_response(&url_for(&dir.join("missing.png"))).status(),
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            image_response("/not-absolute.png").status(),
            StatusCode::BAD_REQUEST
        );

        std::fs::remove_dir_all(&dir).unwrap();
    }
}
