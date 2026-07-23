#[cfg(windows)]
pub fn system_font_families() -> Result<Vec<String>, String> {
    use std::{collections::BTreeMap, mem::zeroed};
    use windows_sys::Win32::{
        Foundation::LPARAM,
        Graphics::Gdi::{
            DEFAULT_CHARSET, EnumFontFamiliesExW, GetDC, LOGFONTW, ReleaseDC, TEXTMETRICW,
        },
    };

    unsafe extern "system" fn callback(
        font: *const LOGFONTW,
        _: *const TEXTMETRICW,
        _: u32,
        context: LPARAM,
    ) -> i32 {
        let families = unsafe { &mut *(context as *mut BTreeMap<String, String>) };
        let face = unsafe { &(*font).lfFaceName };
        let length = face
            .iter()
            .position(|character| *character == 0)
            .unwrap_or(face.len());
        let name = String::from_utf16_lossy(&face[..length]).trim().to_owned();
        if !name.is_empty() && !name.starts_with('@') {
            families.entry(name.to_lowercase()).or_insert(name);
        }
        1
    }

    let hdc = unsafe { GetDC(std::ptr::null_mut()) };
    if hdc.is_null() {
        return Err("无法读取 Windows 字体设备上下文".into());
    }
    let mut families = BTreeMap::<String, String>::new();
    let mut filter: LOGFONTW = unsafe { zeroed() };
    filter.lfCharSet = DEFAULT_CHARSET;
    let result = unsafe {
        EnumFontFamiliesExW(
            hdc,
            &filter,
            Some(callback),
            &mut families as *mut _ as LPARAM,
            0,
        )
    };
    unsafe { ReleaseDC(std::ptr::null_mut(), hdc) };
    if result == 0 && families.is_empty() {
        return Err("Windows 没有返回可用字体".into());
    }
    Ok(families.into_values().collect())
}

#[cfg(not(windows))]
pub fn system_font_families() -> Result<Vec<String>, String> {
    Ok(Vec::new())
}
