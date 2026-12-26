//! Antarmuka WebAssembly mentah tanpa wasm-bindgen.
//!
//! Protokolnya sederhana: JavaScript menulis teks UTF-8 ke buffer masukan,
//! memanggil `scan(panjang, bitmask_kategori)`, lalu membaca JSON hasil
//! dari buffer keluaran sepanjang nilai kembalian.

use crate::scan::scan_text;

const INPUT_CAP: usize = 256 * 1024;
const OUTPUT_CAP: usize = 512 * 1024;

static mut INPUT: [u8; INPUT_CAP] = [0; INPUT_CAP];
static mut OUTPUT: [u8; OUTPUT_CAP] = [0; OUTPUT_CAP];

#[no_mangle]
pub extern "C" fn input_ptr() -> *mut u8 {
    // Aman: buffer statis hanya diakses dari satu utas browser.
    core::ptr::addr_of_mut!(INPUT) as *mut u8
}

#[no_mangle]
pub extern "C" fn input_cap() -> usize {
    INPUT_CAP
}

#[no_mangle]
pub extern "C" fn output_ptr() -> *const u8 {
    core::ptr::addr_of!(OUTPUT) as *const u8
}

#[no_mangle]
pub extern "C" fn output_cap() -> usize {
    OUTPUT_CAP
}

/// Pindai `len` byte pertama buffer masukan. Mengembalikan panjang JSON
/// hasil di buffer keluaran, atau 0 bila masukan tidak valid.
#[no_mangle]
pub extern "C" fn scan(len: usize, rule_mask: u32) -> usize {
    if len > INPUT_CAP {
        return 0;
    }
    let bytes = unsafe { &*core::ptr::addr_of!(INPUT) };
    let text = match core::str::from_utf8(&bytes[..len]) {
        Ok(t) => t,
        Err(_) => return 0,
    };
    let json = scan_text(text, rule_mask).to_json();
    let out = json.as_bytes();
    let written = out.len().min(OUTPUT_CAP);
    let output = unsafe { &mut *core::ptr::addr_of_mut!(OUTPUT) };
    output[..written].copy_from_slice(&out[..written]);
    written
}
