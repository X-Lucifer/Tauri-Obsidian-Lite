# Obsidian-Lite

## 功能

- 新建、打开、编辑、保存 `.md`、`.markdown`、`.mdx`，单文件上限 8 MB。
- 文件夹工作区、Markdown 文件树、多标签页和未保存状态确认。
- 源码、预览、实时分栏三种视图及双向滚动同步。
- CodeMirror 6 编辑、查找替换、Markdown 快捷编辑和完整语言数据。
- markdown-it、Highlight.js、DOMPurify、目录导航、任务列表、表格和代码复制。
- 系统/亮色/暗色主题、Windows 系统字体、字号、欢迎页和可配置快捷键。
- 无边框原生窗口、命令行/文件关联启动、外链安全打开。
- 当前用户 NSIS 安装包和 Markdown 文件关联。

设置文件路径与格式：

```text
%AppData%\Obsidian-Lite\settings.ini
```

## 技术栈

- Tauri 2.11 / Rust 2024
- Vue 3.5 / TypeScript 5.7 / Vite 6
- CodeMirror 6 / markdown-it / Highlight.js / DOMPurify
- Tauri Dialog 与 Opener 官方插件

## 开发与验证

```powershell
pnpm install
pnpm tauri dev
```

```powershell
pnpm run type:check
cargo test --manifest-path .\src-tauri\Cargo.toml
pnpm tauri build
```

产物：

```text
src-tauri\target\release\Obsidian-Lite.exe
src-tauri\target\release\bundle\nsis\Obsidian-Lite_x64-setup.exe
```

## 版本更新与发布

发布新版本时，请同步修改以下三个版本号，三处均使用语义化版本格式：

```text
package.json                 前端项目版本
src-tauri\Cargo.toml         Rust 程序版本及“关于”页面版本
src-tauri\tauri.conf.json    Tauri 应用与 NSIS 安装包版本
```

例如发布修复版本时，将三处 `1.0.0` 同步更新为 `1.0.1`。版本号建议遵循：

- 修复问题：`1.0.0` → `1.0.1`
- 新增兼容功能：`1.0.0` → `1.1.0`
- 包含不兼容改动：`1.0.0` → `2.0.0`

修改完成后重新生成应用和 NSIS 安装包：

```powershell
pnpm run type:check
cargo test --manifest-path .\src-tauri\Cargo.toml
pnpm tauri build
```

新版安装包位于 `src-tauri\target\release\bundle\nsis\`。自定义
`src-tauri\windows\installer.nsi` 使用 Tauri 注入的 `{{version}}`，无需手动修改模板中的版本变量。
安装器会比较新旧版本；版本号升高后，运行新版安装包即可进入覆盖升级流程。

重新构建安装包不会自动推送给已安装用户。若需要应用内检查、下载和安装新版本，需要另外接入并配置 Tauri Updater。

## 项目结构

```text
src/                         Vue UI 与完整编辑/预览逻辑
src/services/native.ts       Tauri 命令、窗口、对话框和外链桥接
src-tauri/src/files.rs       Markdown 文件与目录树
src-tauri/src/settings.rs    INI 设置、快捷键校验与持久化
src-tauri/src/fonts.rs       Windows GDI 字体枚举
src-tauri/src/lib.rs         Tauri 命令注册与任务调度
src-tauri/tauri.conf.json    窗口、打包和文件关联
```
