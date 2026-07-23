use crate::models::AppSettings;
use std::{
    collections::{BTreeMap, HashMap},
    fs,
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
};

static SETTINGS_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

const SHORTCUTS: &[(&str, &str)] = &[
    ("newFile", "Ctrl+N"),
    ("openFile", "Ctrl+O"),
    ("openFolder", "Ctrl+Shift+O"),
    ("save", "Ctrl+S"),
    ("closeFile", "Ctrl+W"),
    ("viewSource", "Ctrl+1"),
    ("viewPreview", "Ctrl+2"),
    ("viewSplit", "Ctrl+3"),
    ("toggleSidebar", "Ctrl+Backslash"),
    ("toggleOutline", "Ctrl+Shift+Backslash"),
    ("bold", "Ctrl+B"),
    ("italic", "Ctrl+I"),
    ("insertLink", "Ctrl+K"),
    ("inlineCode", "Ctrl+Backtick"),
    ("heading1", "Ctrl+Alt+1"),
    ("heading2", "Ctrl+Alt+2"),
    ("heading3", "Ctrl+Alt+3"),
    ("orderedList", "Ctrl+Shift+7"),
    ("unorderedList", "Ctrl+Shift+8"),
    ("codeBlock", "Ctrl+Shift+K"),
    ("find", "Ctrl+F"),
    ("undo", "Ctrl+Z"),
    ("redo", "Ctrl+Y"),
    ("showShortcuts", "F1"),
    ("openSettings", "Ctrl+,"),
    ("toggleZen", "F11"),
];

pub fn default_settings() -> AppSettings {
    AppSettings {
        font_family: "system".into(),
        font_size: 16,
        theme: "system".into(),
        show_welcome: true,
        shortcuts: SHORTCUTS
            .iter()
            .map(|(key, value)| ((*key).into(), (*value).into()))
            .collect(),
    }
}

fn settings_path() -> Result<PathBuf, String> {
    dirs::config_dir()
        .map(|root| root.join("Obsidian-Lite").join("settings.ini"))
        .ok_or_else(|| "无法确定用户设置目录".into())
}

pub fn get_settings() -> AppSettings {
    let _guard = SETTINGS_LOCK
        .get_or_init(|| Mutex::new(()))
        .lock()
        .unwrap_or_else(|error| error.into_inner());
    let path = match settings_path() {
        Ok(path) => path,
        Err(_) => return default_settings(),
    };
    match load_from(&path) {
        Ok(settings) => settings,
        Err(_) => {
            let settings = default_settings();
            let _ = write_to(&path, &settings);
            settings
        }
    }
}

pub fn save_settings(settings: AppSettings) -> Result<AppSettings, String> {
    let _guard = SETTINGS_LOCK
        .get_or_init(|| Mutex::new(()))
        .lock()
        .unwrap_or_else(|error| error.into_inner());
    let validated = validate(settings)?;
    write_to(&settings_path()?, &validated)?;
    Ok(validated)
}

fn load_from(path: &Path) -> Result<AppSettings, String> {
    let source = fs::read_to_string(path).map_err(|error| error.to_string())?;
    let mut settings = default_settings();
    let mut section = String::new();
    for raw_line in source.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with(';') || line.starts_with('#') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            section = line[1..line.len() - 1].trim().to_ascii_lowercase();
            continue;
        }
        let Some((raw_key, raw_value)) = line.split_once('=') else {
            continue;
        };
        let key = raw_key.trim();
        let value = raw_value.trim();
        match section.as_str() {
            "appearance" => match key.to_ascii_lowercase().as_str() {
                "fontfamily" => settings.font_family = value.into(),
                "fontsize" => {
                    if let Ok(size) = value.parse() {
                        settings.font_size = size
                    }
                }
                "theme" => settings.theme = value.into(),
                "showwelcome" => {
                    if let Ok(show) = value.parse() {
                        settings.show_welcome = show
                    }
                }
                _ => {}
            },
            "shortcuts" if SHORTCUTS.iter().any(|(known, _)| *known == key) => {
                settings.shortcuts.insert(key.into(), value.into());
            }
            _ => {}
        }
    }
    validate(settings)
}

fn validate(mut settings: AppSettings) -> Result<AppSettings, String> {
    let legacy = HashMap::from([
        ("segoe-ui", "Segoe UI"),
        ("microsoft-yahei", "Microsoft YaHei"),
        ("simsun", "SimSun"),
        ("cascadia-code", "Cascadia Code"),
    ]);
    let trimmed = settings.font_family.trim();
    settings.font_family = legacy
        .get(trimmed.to_ascii_lowercase().as_str())
        .copied()
        .unwrap_or(trimmed)
        .into();
    if settings.font_family.is_empty()
        || settings.font_family.len() > 256
        || settings.font_family.contains(['\r', '\n', '\0'])
    {
        return Err("字体名称无效".into());
    }
    if !(12..=24).contains(&settings.font_size) {
        return Err("字体大小必须在 12 到 24 之间".into());
    }
    if !matches!(settings.theme.as_str(), "system" | "light" | "dark") {
        return Err("不支持的主题选项".into());
    }

    let mut validated = HashMap::with_capacity(SHORTCUTS.len());
    let mut used = HashMap::<String, &str>::with_capacity(SHORTCUTS.len());
    for (action, fallback) in SHORTCUTS {
        let shortcut = settings
            .shortcuts
            .get(*action)
            .map(|value| value.trim())
            .filter(|value| !value.is_empty())
            .unwrap_or(fallback);
        let canonical = canonical_shortcut(shortcut)
            .map_err(|error| format!("快捷键 {action} 无效: {error}"))?;
        let lookup = canonical.to_lowercase();
        if let Some(previous) = used.insert(lookup, action) {
            return Err(format!(
                "快捷键冲突: {previous} 与 {action} 都使用 {canonical}"
            ));
        }
        validated.insert((*action).into(), canonical);
    }
    settings.shortcuts = validated;
    Ok(settings)
}

fn canonical_shortcut(value: &str) -> Result<String, String> {
    let mut ctrl = false;
    let mut alt = false;
    let mut shift = false;
    let mut meta = false;
    let mut key = None;
    for raw in value.split('+') {
        let part = raw.trim();
        match part.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => ctrl = true,
            "alt" => alt = true,
            "shift" => shift = true,
            "meta" | "win" | "cmd" => meta = true,
            "" => return Err("包含空按键".into()),
            _ if key.is_some() => return Err("只能包含一个实际按键".into()),
            _ => key = Some(canonical_key(part)),
        }
    }
    let key = key.ok_or_else(|| "必须包含一个实际按键".to_string())?;
    let mut parts = Vec::with_capacity(5);
    if ctrl {
        parts.push("Ctrl".into())
    }
    if alt {
        parts.push("Alt".into())
    }
    if shift {
        parts.push("Shift".into())
    }
    if meta {
        parts.push("Meta".into())
    }
    parts.push(key);
    Ok(parts.join("+"))
}

fn canonical_key(value: &str) -> String {
    match value.to_ascii_lowercase().as_str() {
        "\\" | "backslash" => "Backslash".into(),
        "`" | "backtick" => "Backtick".into(),
        " " | "space" => "Space".into(),
        "escape" | "esc" => "Escape".into(),
        _ if value.chars().count() == 1 => value.to_uppercase(),
        _ => {
            let mut characters = value.chars();
            characters
                .next()
                .map(|first| {
                    first.to_uppercase().collect::<String>() + &characters.as_str().to_lowercase()
                })
                .unwrap_or_default()
        }
    }
}

fn write_to(path: &Path, settings: &AppSettings) -> Result<(), String> {
    let directory = path.parent().ok_or_else(|| "设置路径无效".to_string())?;
    fs::create_dir_all(directory).map_err(|error| error.to_string())?;
    let mut output = format!(
        "; Obsidian-Lite settings. Managed by the application.\n[Appearance]\nfontFamily={}\nfontSize={}\ntheme={}\nshowWelcome={}\n\n[Shortcuts]\n",
        settings.font_family, settings.font_size, settings.theme, settings.show_welcome
    );
    let shortcuts: BTreeMap<_, _> = settings.shortcuts.iter().collect();
    for (key, value) in shortcuts {
        output.push_str(&format!("{key}={value}\n"));
    }
    let temporary = directory.join(format!(
        "settings-{}-{}.tmp",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
    ));
    let result = (|| {
        use std::io::Write;
        let mut file = fs::File::create(&temporary).map_err(|error| error.to_string())?;
        file.write_all(output.as_bytes())
            .map_err(|error| error.to_string())?;
        file.sync_all().map_err(|error| error.to_string())?;
        if path.exists() {
            fs::remove_file(path).map_err(|error| error.to_string())?;
        }
        fs::rename(&temporary, path).map_err(|error| error.to_string())
    })();
    let _ = fs::remove_file(temporary);
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonicalizes_shortcuts() {
        assert_eq!(
            canonical_shortcut("shift+control+o").unwrap(),
            "Ctrl+Shift+O"
        );
        assert_eq!(canonical_shortcut("ctrl+\\").unwrap(), "Ctrl+Backslash");
        assert!(canonical_shortcut("Ctrl+A+B").is_err());
    }

    #[test]
    fn rejects_duplicate_shortcuts() {
        let mut settings = default_settings();
        settings.shortcuts.insert("save".into(), "Ctrl+N".into());
        assert!(validate(settings).unwrap_err().contains("快捷键冲突"));
    }
}
