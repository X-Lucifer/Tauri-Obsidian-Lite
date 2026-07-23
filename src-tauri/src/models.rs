use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub children: Vec<FileNode>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedFile {
    pub name: String,
    pub path: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedFolder {
    pub root: FileNode,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file: Option<OpenedFile>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ApplicationInfo {
    pub version: &'static str,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub font_family: String,
    pub font_size: i32,
    pub theme: String,
    pub show_welcome: bool,
    pub shortcuts: HashMap<String, String>,
}
