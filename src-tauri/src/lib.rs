mod files;
mod fonts;
mod models;
mod settings;

use models::{AppSettings, ApplicationInfo, OpenedFile, OpenedFolder};
use std::path::{Path, PathBuf};

#[tauri::command]
async fn read_markdown_file(path: String) -> Result<OpenedFile, String> {
    tauri::async_runtime::spawn_blocking(move || files::read_markdown(Path::new(&path)))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn resolve_markdown_link(source_path: String, target: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        files::resolve_markdown_link(Path::new(&source_path), &target)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn read_markdown_image(
    source_path: String,
    target: String,
    workspace_root: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        files::read_markdown_image(Path::new(&source_path), &target, Path::new(&workspace_root))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn create_markdown_file(path: String) -> Result<OpenedFile, String> {
    tauri::async_runtime::spawn_blocking(move || files::create_markdown(PathBuf::from(path)))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn open_markdown_folder(path: String) -> Result<OpenedFolder, String> {
    tauri::async_runtime::spawn_blocking(move || files::open_folder(Path::new(&path)))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn save_markdown_file(path: String, content: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || files::save_markdown(Path::new(&path), &content))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
fn get_application_info(app: tauri::AppHandle) -> ApplicationInfo {
    ApplicationInfo {
        version: app.package_info().version.to_string(),
    }
}

#[tauri::command]
async fn get_system_fonts() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(fonts::system_font_families)
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn get_settings() -> AppSettings {
    tauri::async_runtime::spawn_blocking(settings::get_settings)
        .await
        .unwrap_or_else(|_| settings::default_settings())
}

#[tauri::command]
fn get_default_settings() -> AppSettings {
    settings::default_settings()
}

#[tauri::command]
async fn save_settings(settings: AppSettings) -> Result<AppSettings, String> {
    tauri::async_runtime::spawn_blocking(move || settings::save_settings(settings))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn get_launch_markdown_file() -> Result<Option<OpenedFile>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        files::launch_markdown()
            .map(|path| files::read_markdown(&path))
            .transpose()
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            read_markdown_file,
            resolve_markdown_link,
            read_markdown_image,
            create_markdown_file,
            open_markdown_folder,
            save_markdown_file,
            get_application_info,
            get_system_fonts,
            get_settings,
            get_default_settings,
            save_settings,
            get_launch_markdown_file,
        ])
        .run(tauri::generate_context!())
        .expect("failed to run Obsidian-Lite");
}
