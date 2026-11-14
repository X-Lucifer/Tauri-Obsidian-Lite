use crate::models::{FileNode, OpenedFile, OpenedFolder};
use std::{
    fs,
    path::{Component, Path, PathBuf},
};

const MAX_FILE_SIZE: u64 = 8 * 1024 * 1024;

fn markdown_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            matches!(
                extension.to_ascii_lowercase().as_str(),
                "md" | "markdown" | "mdx"
            )
        })
}

fn creatable_markdown_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| {
            matches!(extension.to_ascii_lowercase().as_str(), "md" | "markdown")
        })
}

fn display_path(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn decode_link_path(target: &str) -> Result<String, String> {
    let bytes = target.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' {
            let hex = bytes
                .get(index + 1..index + 3)
                .filter(|digits| digits.iter().all(u8::is_ascii_hexdigit))
                .and_then(|digits| std::str::from_utf8(digits).ok())
                .and_then(|digits| u8::from_str_radix(digits, 16).ok())
                .ok_or_else(|| "内部链接路径编码无效".to_string())?;
            decoded.push(hex);
            index += 3;
        } else {
            decoded.push(bytes[index]);
            index += 1;
        }
    }
    String::from_utf8(decoded).map_err(|_| "内部链接路径编码无效".into())
}

fn normalize_link_path(path: &Path) -> PathBuf {
    let mut normalized = PathBuf::new();
    for component in path.components() {
        match component {
            Component::CurDir => {}
            Component::ParentDir => {
                normalized.pop();
            }
            _ => normalized.push(component.as_os_str()),
        }
    }
    normalized
}

// Query strings and fragments are separated by the caller before resolving a file.
// Keep ordinary absolute paths so existing document tabs retain the same identity.
pub fn resolve_markdown_link(source_path: &Path, target: &str) -> Result<String, String> {
    let decoded = decode_link_path(target)?;
    if decoded.is_empty() {
        return Err("内部链接没有指定文件".into());
    }
    let target_path = Path::new(&decoded);
    let path = if target_path.is_absolute() {
        target_path.to_path_buf()
    } else {
        if !source_path.is_absolute() {
            return Err("当前文档尚未关联本地文件，无法定位相对链接".into());
        }
        source_path
            .parent()
            .ok_or_else(|| "当前文档尚未关联本地文件，无法定位相对链接".to_string())?
            .join(target_path)
    };
    let path = normalize_link_path(&path);
    if !path.is_absolute() {
        return Err("无法定位内部链接的绝对路径".into());
    }
    let candidates = if path.extension().is_none() {
        ["md", "markdown", "mdx"]
            .map(|extension| path.with_extension(extension))
            .to_vec()
    } else {
        if !markdown_extension(&path) {
            return Err("内部链接只能打开 .md、.markdown 或 .mdx 文件".into());
        }
        vec![path]
    };
    for candidate in &candidates {
        match fs::metadata(candidate) {
            Ok(metadata) if metadata.is_file() => return Ok(display_path(candidate)),
            Ok(_) if candidates.len() == 1 => {
                return Err("内部链接目标不是文件，请指定 Markdown 文件".into());
            }
            Ok(_) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(format!("无法访问内部链接文件：{error}")),
        }
    }
    Err(format!("未找到内部链接对应的 Markdown 文件：{target}"))
}

pub fn read_markdown(path: &Path) -> Result<OpenedFile, String> {
    if !markdown_extension(path) {
        return Err("请选择 Markdown 文件".into());
    }
    let metadata = fs::metadata(path).map_err(|error| error.to_string())?;
    if metadata.is_dir() {
        return Err("目标路径不是文件".into());
    }
    if metadata.len() > MAX_FILE_SIZE {
        return Err("文件过大, 无法打开".into());
    }
    let content = fs::read_to_string(path).map_err(|error| error.to_string())?;
    Ok(OpenedFile {
        name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        path: display_path(path),
        content,
    })
}

pub fn create_markdown(mut path: PathBuf) -> Result<OpenedFile, String> {
    if path.extension().is_none() {
        path.set_extension("md");
    }
    if !creatable_markdown_extension(&path) {
        return Err("新文件必须使用 .md 或 .markdown 扩展名".into());
    }
    fs::write(&path, []).map_err(|error| error.to_string())?;
    read_markdown(&path)
}

pub fn save_markdown(path: &Path, content: &str) -> Result<(), String> {
    if !markdown_extension(path) {
        return Err("只能保存 Markdown 文件".into());
    }
    let metadata = fs::metadata(path).map_err(|error| error.to_string())?;
    if metadata.is_dir() {
        return Err("目标路径不是文件".into());
    }
    fs::write(path, content).map_err(|error| error.to_string())
}

pub fn open_folder(path: &Path) -> Result<OpenedFolder, String> {
    let root = build_tree(path, 0)?;
    let file = first_markdown(&root)
        .map(|path| read_markdown(Path::new(path)))
        .transpose()?;
    Ok(OpenedFolder { root, file })
}

fn build_tree(path: &Path, depth: u8) -> Result<FileNode, String> {
    let mut node = FileNode {
        name: path
            .file_name()
            .unwrap_or(path.as_os_str())
            .to_string_lossy()
            .into_owned(),
        path: display_path(path),
        is_dir: true,
        children: Vec::new(),
    };
    if depth > 12 {
        return Ok(node);
    }

    let entries = fs::read_dir(path).map_err(|error| error.to_string())?;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') || name == "node_modules" || name == "vendor" {
            continue;
        }
        let entry_path = entry.path();
        if entry_path.is_dir() {
            if let Ok(child) = build_tree(&entry_path, depth + 1) {
                if !child.children.is_empty() {
                    node.children.push(child);
                }
            }
        } else if markdown_extension(&entry_path) {
            node.children.push(FileNode {
                name,
                path: display_path(&entry_path),
                is_dir: false,
                children: Vec::new(),
            });
        }
    }
    node.children.sort_by(|left, right| {
        right
            .is_dir
            .cmp(&left.is_dir)
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });
    Ok(node)
}

fn first_markdown(node: &FileNode) -> Option<&str> {
    if !node.is_dir {
        return Some(&node.path);
    }
    node.children.iter().find_map(first_markdown)
}

pub fn launch_markdown() -> Option<PathBuf> {
    std::env::args_os()
        .skip(1)
        .map(PathBuf::from)
        .find(|path| markdown_extension(path))
        .map(|path| {
            if path.is_absolute() {
                path
            } else {
                std::env::current_dir().unwrap_or_default().join(path)
            }
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    struct TestFolder(PathBuf);

    impl TestFolder {
        fn new() -> Self {
            use std::sync::atomic::{AtomicUsize, Ordering};
            static NEXT_ID: AtomicUsize = AtomicUsize::new(0);
            let path = std::env::temp_dir().join(format!(
                "obsidian-lite-link-test-{}-{}-{}",
                std::process::id(),
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_nanos(),
                NEXT_ID.fetch_add(1, Ordering::Relaxed),
            ));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }

        fn write(&self, relative: &str) {
            let path = self.0.join(relative);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, "# Link target").unwrap();
        }
    }

    impl Drop for TestFolder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn markdown_extensions_are_case_insensitive() {
        assert!(markdown_extension(Path::new("note.MD")));
        assert!(markdown_extension(Path::new("note.markdown")));
        assert!(markdown_extension(Path::new("note.mdx")));
        assert!(!markdown_extension(Path::new("note.txt")));
    }

    #[test]
    fn resolve_markdown_links_relative_paths_and_encoded_names() {
        let folder = TestFolder::new();
        for name in [
            "notes/current.md",
            "notes/next.md",
            "notes/sub/child.markdown",
            "notes/中文 文档.md",
            "notes/hash#name.md",
            "notes/100%.md",
            "notes/encoded%20.md",
            "notes/upper.MD",
            "sibling.md",
        ] {
            folder.write(name);
        }
        let source = folder.0.join("notes/current.md");
        for (target, expected) in [
            ("next.md", "notes/next.md"),
            ("./sub/../next.md", "notes/next.md"),
            ("../sibling.md", "sibling.md"),
            ("sub/child.markdown", "notes/sub/child.markdown"),
            (
                "%E4%B8%AD%E6%96%87%20%E6%96%87%E6%A1%A3.md",
                "notes/中文 文档.md",
            ),
            ("中文 文档.md", "notes/中文 文档.md"),
            ("hash%23name.md", "notes/hash#name.md"),
            ("100%25.md", "notes/100%.md"),
            ("encoded%2520.md", "notes/encoded%20.md"),
            ("upper.MD", "notes/upper.MD"),
        ] {
            assert_eq!(
                resolve_markdown_link(&source, target).unwrap(),
                display_path(&normalize_link_path(&folder.0.join(expected))),
                "target: {target}",
            );
        }
        let absolute = folder.0.join("sibling.md");
        assert_eq!(
            resolve_markdown_link(Path::new(""), &display_path(&absolute)).unwrap(),
            display_path(&absolute),
        );
        #[cfg(not(windows))]
        {
            folder.write("notes/hash#question?.md");
            assert_eq!(
                resolve_markdown_link(&source, "hash%23question%3F.md").unwrap(),
                display_path(&folder.0.join("notes/hash#question?.md")),
            );
        }
    }

    #[test]
    fn resolve_markdown_links_tries_only_supported_extensions_in_order() {
        let folder = TestFolder::new();
        for name in [
            "current.md",
            "preferred.md",
            "preferred.markdown",
            "preferred.mdx",
            "fallback.markdown",
            "fallback.mdx",
            "only-mdx.mdx",
        ] {
            folder.write(name);
        }
        let source = folder.0.join("current.md");
        for (target, expected) in [
            ("preferred", "preferred.md"),
            ("fallback", "fallback.markdown"),
            ("only-mdx", "only-mdx.mdx"),
        ] {
            assert_eq!(
                resolve_markdown_link(&source, target).unwrap(),
                display_path(&folder.0.join(expected)),
                "target: {target}",
            );
        }
    }

    #[test]
    fn resolve_markdown_links_reports_invalid_or_missing_targets() {
        let folder = TestFolder::new();
        folder.write("current.md");
        folder.write("elsewhere/unrelated.md");
        folder.write("explicit.md.markdown");
        folder.write("document.txt");
        fs::create_dir(folder.0.join("directory.md")).unwrap();
        let source = folder.0.join("current.md");
        for (target, message) in [
            ("", "没有指定文件"),
            ("missing.md", "未找到内部链接"),
            ("missing", "未找到内部链接"),
            ("unrelated", "未找到内部链接"),
            ("explicit.md", "未找到内部链接"),
            ("document.txt", "只能打开"),
            ("missing.pdf", "只能打开"),
            ("directory.md", "目标不是文件"),
            ("invalid%2.md", "编码无效"),
            ("invalid%GG.md", "编码无效"),
            ("invalid%+2.md", "编码无效"),
            ("invalid%FF.md", "编码无效"),
        ] {
            assert!(
                resolve_markdown_link(&source, target)
                    .unwrap_err()
                    .contains(message),
                "target: {target}",
            );
        }
        for source in [Path::new(""), Path::new("current.md")] {
            assert!(
                resolve_markdown_link(source, "next.md")
                    .unwrap_err()
                    .contains("当前文档尚未关联本地文件"),
            );
        }
        #[cfg(windows)]
        assert!(resolve_markdown_link(&source, "C:next.md").is_err());
    }
}
