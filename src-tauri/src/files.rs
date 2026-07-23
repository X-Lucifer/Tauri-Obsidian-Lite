use crate::models::{FileNode, OpenedFile, OpenedFolder};
use std::{
    fs,
    path::{Path, PathBuf},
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

    #[test]
    fn markdown_extensions_are_case_insensitive() {
        assert!(markdown_extension(Path::new("note.MD")));
        assert!(markdown_extension(Path::new("note.markdown")));
        assert!(markdown_extension(Path::new("note.mdx")));
        assert!(!markdown_extension(Path::new("note.txt")));
    }
}
