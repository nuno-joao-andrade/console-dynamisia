//! RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30s period, ±1 interval skew) and
//! self-contained ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level M, Versions 1..10).
//! Zero external network calls so the strict Content-Security-Policy stays intact.

use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64_STD};
use hmac::{Hmac, Mac};
use rand::RngCore;
use sha1::Sha1;
use subtle::ConstantTimeEq;

type HmacSha1 = Hmac<Sha1>;

const BASE32_ALPHABET: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

pub fn generate_totp_secret_base32() -> String {
    let mut raw = [0u8; 20];
    rand::rngs::OsRng.fill_bytes(&mut raw);
    base32_encode(&raw)
}

pub fn base32_encode(data: &[u8]) -> String {
    let mut out = String::with_capacity((data.len() * 8).div_ceil(5));
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    for &b in data {
        buf = (buf << 8) | u32::from(b);
        bits += 8;
        while bits >= 5 {
            bits -= 5;
            let idx = ((buf >> bits) & 0x1F) as usize;
            out.push(BASE32_ALPHABET[idx] as char);
        }
    }
    if bits > 0 {
        let idx = ((buf << (5 - bits)) & 0x1F) as usize;
        out.push(BASE32_ALPHABET[idx] as char);
    }
    out
}

pub fn base32_decode(encoded: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(encoded.len() * 5 / 8);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    for ch in encoded.bytes() {
        if ch == b'=' || ch == b' ' || ch == b'-' {
            continue;
        }
        let val: u32 = match ch {
            b'A'..=b'Z' => u32::from(ch - b'A'),
            b'a'..=b'z' => u32::from(ch - b'a'),
            b'2'..=b'7' => u32::from(ch - b'2' + 26),
            _ => return None,
        };
        buf = (buf << 5) | val;
        bits += 5;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }
    Some(out)
}

fn percent_encode_uri_component(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

pub fn build_otpauth_uri(email: &str, secret_base32: &str) -> String {
    let label = format!("Dynamisia:{}", percent_encode_uri_component(email.trim()));
    format!(
        "otpauth://totp/{label}?secret={secret_base32}&issuer=Dynamisia&algorithm=SHA1&digits=6&period=30"
    )
}

pub fn compute_totp_code(secret_bytes: &[u8], counter: u64) -> String {
    let mut mac = HmacSha1::new_from_slice(secret_bytes).expect("HMAC-SHA1 accepts any key length");
    mac.update(&counter.to_be_bytes());
    let digest = mac.finalize().into_bytes();
    let offset = (digest[19] & 0x0F) as usize;
    let binary = ((u32::from(digest[offset]) & 0x7F) << 24)
        | (u32::from(digest[offset + 1]) << 16)
        | (u32::from(digest[offset + 2]) << 8)
        | u32::from(digest[offset + 3]);
    format!("{:06}", binary % 1_000_000)
}

/// Verify a 6-digit RFC 6238 TOTP code with ±1 adjacent 30s interval (`adjacentIntervals = 1`)
/// and strict single-use replay protection (`candidate_step > last_used_step`).
/// Returns `Some(matched_step)` on success.
pub fn verify_totp_code_strict(
    secret_base32: &str,
    submitted_code: &str,
    now_unix: u64,
    last_used_step: Option<i64>,
) -> Option<i64> {
    let clean: String = submitted_code
        .chars()
        .filter(|c| c.is_ascii_digit())
        .collect();
    if clean.len() != 6 {
        return None;
    }
    let secret_bytes = base32_decode(secret_base32)?;
    if secret_bytes.is_empty() {
        return None;
    }
    let step = (now_unix / 30) as i64;
    for delta in [-1i64, 0, 1] {
        let candidate_step = (step + delta).max(0);
        if last_used_step.is_some_and(|prev| candidate_step <= prev) {
            continue;
        }
        let expected = compute_totp_code(&secret_bytes, candidate_step as u64);
        if bool::from(expected.as_bytes().ct_eq(clean.as_bytes())) {
            return Some(candidate_step);
        }
    }
    None
}

/// Convenience wrapper without replay state (used by unit tests).
#[cfg(test)]
pub fn verify_totp_code(secret_base32: &str, submitted_code: &str, now_unix: u64) -> bool {
    verify_totp_code_strict(secret_base32, submitted_code, now_unix, None).is_some()
}

// ---------------------------------------------------------------------------
// ISO/IEC 18004 QR Code Generator (Byte Mode, ECC Level M, Versions 1..10)
// ---------------------------------------------------------------------------

struct QrVersionSpec {
    version: usize,
    total_codewords: usize,
    ec_per_block: usize,
    g1_blocks: usize,
    g1_data: usize,
    g2_blocks: usize,
    g2_data: usize,
    align_coords: &'static [usize],
}

// ISO/IEC 18004 Table 9 for Error Correction Level M (Versions 1..10, up to 213 bytes)
const QR_SPECS_M: &[QrVersionSpec] = &[
    QrVersionSpec { version: 1, total_codewords: 26, ec_per_block: 10, g1_blocks: 1, g1_data: 16, g2_blocks: 0, g2_data: 0, align_coords: &[] },
    QrVersionSpec { version: 2, total_codewords: 44, ec_per_block: 16, g1_blocks: 1, g1_data: 28, g2_blocks: 0, g2_data: 0, align_coords: &[6, 18] },
    QrVersionSpec { version: 3, total_codewords: 70, ec_per_block: 26, g1_blocks: 1, g1_data: 44, g2_blocks: 0, g2_data: 0, align_coords: &[6, 22] },
    QrVersionSpec { version: 4, total_codewords: 100, ec_per_block: 18, g1_blocks: 2, g1_data: 32, g2_blocks: 0, g2_data: 0, align_coords: &[6, 26] },
    QrVersionSpec { version: 5, total_codewords: 134, ec_per_block: 24, g1_blocks: 2, g1_data: 43, g2_blocks: 0, g2_data: 0, align_coords: &[6, 30] },
    QrVersionSpec { version: 6, total_codewords: 172, ec_per_block: 16, g1_blocks: 4, g1_data: 27, g2_blocks: 0, g2_data: 0, align_coords: &[6, 34] },
    QrVersionSpec { version: 7, total_codewords: 196, ec_per_block: 18, g1_blocks: 4, g1_data: 31, g2_blocks: 0, g2_data: 0, align_coords: &[6, 22, 38] },
    QrVersionSpec { version: 8, total_codewords: 242, ec_per_block: 22, g1_blocks: 2, g1_data: 38, g2_blocks: 2, g2_data: 39, align_coords: &[6, 24, 42] },
    QrVersionSpec { version: 9, total_codewords: 292, ec_per_block: 22, g1_blocks: 3, g1_data: 36, g2_blocks: 2, g2_data: 37, align_coords: &[6, 26, 46] },
    QrVersionSpec { version: 10, total_codewords: 346, ec_per_block: 26, g1_blocks: 4, g1_data: 43, g2_blocks: 1, g2_data: 44, align_coords: &[6, 28, 50] },
];

fn gf_mul(mut a: u8, mut b: u8) -> u8 {
    let mut res = 0u8;
    for _ in 0..8 {
        if (b & 1) != 0 {
            res ^= a;
        }
        let hi = (a & 0x80) != 0;
        a <<= 1;
        if hi {
            a ^= 0x1D; // primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
        }
        b >>= 1;
    }
    res
}

fn rs_generator_poly(degree: usize) -> Vec<u8> {
    let mut poly = vec![0u8; degree];
    poly[degree - 1] = 1;
    let mut root = 1u8;
    for _ in 0..degree {
        for j in 0..degree {
            poly[j] = gf_mul(poly[j], root);
            if j + 1 < degree {
                poly[j] ^= poly[j + 1];
            }
        }
        root = gf_mul(root, 0x02);
    }
    poly
}

fn rs_compute_remainder(data: &[u8], gen_poly: &[u8]) -> Vec<u8> {
    let mut rem = vec![0u8; gen_poly.len()];
    for &b in data {
        let factor = b ^ rem[0];
        rem.rotate_left(1);
        *rem.last_mut().unwrap() = 0;
        for (r, &g) in rem.iter_mut().zip(gen_poly.iter()) {
            *r ^= gf_mul(g, factor);
        }
    }
    rem
}

fn bch_format_info_level_m(mask: usize) -> u16 {
    // ECC Level M indicator = 00 (2 bits), followed by 3-bit mask ID
    let data = ((0u16) << 3) | (mask as u16 & 0x07);
    let mut rem = data << 10;
    for i in (0..=4).rev() {
        if (rem & (1 << (i + 10))) != 0 {
            rem ^= 0x537 << i;
        }
    }
    ((data << 10) | rem) ^ 0x5412
}

fn bch_version_info(version: usize) -> u32 {
    let data = version as u32;
    let mut rem = data << 12;
    for i in (0..=5).rev() {
        if (rem & (1 << (i + 12))) != 0 {
            rem ^= 0x1F25 << i;
        }
    }
    (data << 12) | rem
}

fn encode_qr_matrix(text: &str) -> Vec<Vec<bool>> {
    let payload = text.as_bytes();
    let spec = QR_SPECS_M
        .iter()
        .find(|s| {
            let data_cap = s.g1_blocks * s.g1_data + s.g2_blocks * s.g2_data;
            let header_bytes = if s.version <= 9 { 2 } else { 3 };
            payload.len() + header_bytes <= data_cap
        })
        .unwrap_or_else(|| QR_SPECS_M.last().unwrap());

    let data_cap = spec.g1_blocks * spec.g1_data + spec.g2_blocks * spec.g2_data;
    let mut bits: Vec<bool> = Vec::with_capacity(data_cap * 8);
    let push_bits = |bits: &mut Vec<bool>, val: u32, len: usize| {
        for i in (0..len).rev() {
            bits.push(((val >> i) & 1) != 0);
        }
    };

    // Byte mode indicator = 0100
    push_bits(&mut bits, 0b0100, 4);
    let count_bits = if spec.version <= 9 { 8 } else { 16 };
    let usable_len = payload.len().min(data_cap.saturating_sub(if spec.version <= 9 { 2 } else { 3 }));
    push_bits(&mut bits, usable_len as u32, count_bits);
    for &b in &payload[..usable_len] {
        push_bits(&mut bits, u32::from(b), 8);
    }
    // Terminator (up to 4 zero bits)
    let rem_bits = (data_cap * 8).saturating_sub(bits.len());
    push_bits(&mut bits, 0, rem_bits.min(4));
    // Pad to byte boundary
    while bits.len() % 8 != 0 {
        bits.push(false);
    }
    let mut data_codewords = Vec::with_capacity(data_cap);
    for chunk in bits.chunks(8) {
        let mut byte = 0u8;
        for &bit in chunk {
            byte = (byte << 1) | u8::from(bit);
        }
        data_codewords.push(byte);
    }
    // Pad bytes 0xEC, 0x11 alternating
    let pad_bytes = [0xECu8, 0x11u8];
    let mut pad_idx = 0;
    while data_codewords.len() < data_cap {
        data_codewords.push(pad_bytes[pad_idx % 2]);
        pad_idx += 1;
    }

    // Split into RS blocks & compute ECC
    let gen_poly = rs_generator_poly(spec.ec_per_block);
    let mut data_blocks: Vec<Vec<u8>> = Vec::new();
    let mut ec_blocks: Vec<Vec<u8>> = Vec::new();
    let mut offset = 0usize;
    for _ in 0..spec.g1_blocks {
        let blk = data_codewords[offset..offset + spec.g1_data].to_vec();
        ec_blocks.push(rs_compute_remainder(&blk, &gen_poly));
        data_blocks.push(blk);
        offset += spec.g1_data;
    }
    for _ in 0..spec.g2_blocks {
        let blk = data_codewords[offset..offset + spec.g2_data].to_vec();
        ec_blocks.push(rs_compute_remainder(&blk, &gen_poly));
        data_blocks.push(blk);
        offset += spec.g2_data;
    }

    // Interleave data codewords, then EC codewords
    let mut final_codewords = Vec::with_capacity(spec.total_codewords);
    let max_data_len = spec.g1_data.max(spec.g2_data);
    for i in 0..max_data_len {
        for blk in &data_blocks {
            if i < blk.len() {
                final_codewords.push(blk[i]);
            }
        }
    }
    for i in 0..spec.ec_per_block {
        for ec in &ec_blocks {
            final_codewords.push(ec[i]);
        }
    }

    let size = spec.version * 4 + 17;
    let mut modules = vec![vec![false; size]; size];
    let mut is_func = vec![vec![false; size]; size];

    let set_func = |modules: &mut [Vec<bool>], is_func: &mut [Vec<bool>], r: usize, c: usize, dark: bool| {
        modules[r][c] = dark;
        is_func[r][c] = true;
    };

    // Timing patterns
    for i in 0..size {
        set_func(&mut modules, &mut is_func, 6, i, i % 2 == 0);
        set_func(&mut modules, &mut is_func, i, 6, i % 2 == 0);
    }

    // Finder patterns + separators
    let draw_finder = |modules: &mut [Vec<bool>], is_func: &mut [Vec<bool>], cr: isize, cc: isize| {
        for dr in -4..=4 {
            for dc in -4..=4 {
                let r = cr + dr;
                let c = cc + dc;
                if r >= 0 && r < size as isize && c >= 0 && c < size as isize {
                    let dist = dr.abs().max(dc.abs());
                    let dark = dist != 2 && dist != 4;
                    set_func(modules, is_func, r as usize, c as usize, dark);
                }
            }
        }
    };
    draw_finder(&mut modules, &mut is_func, 3, 3);
    draw_finder(&mut modules, &mut is_func, 3, (size - 4) as isize);
    draw_finder(&mut modules, &mut is_func, (size - 4) as isize, 3);

    // Alignment patterns (skip only the 3 finder corners; allow overlap with timing patterns)
    let n_coords = spec.align_coords.len();
    for (ri, &r) in spec.align_coords.iter().enumerate() {
        for (ci, &c) in spec.align_coords.iter().enumerate() {
            if (ri == 0 && ci == 0)
                || (ri == 0 && ci == n_coords - 1)
                || (ri == n_coords - 1 && ci == 0)
            {
                continue;
            }
            for dr in -2isize..=2 {
                for dc in -2isize..=2 {
                    let dist = dr.abs().max(dc.abs());
                    set_func(
                        &mut modules,
                        &mut is_func,
                        (r as isize + dr) as usize,
                        (c as isize + dc) as usize,
                        dist != 1,
                    );
                }
            }
        }
    }

    // Reserve format info areas & dark module
    for i in 0..9 {
        if i != 6 {
            is_func[8][i] = true;
            is_func[i][8] = true;
        }
    }
    for i in 0..8 {
        is_func[8][size - 1 - i] = true;
        is_func[size - 1 - i][8] = true;
    }
    set_func(&mut modules, &mut is_func, size - 8, 8, true);

    // Version info for versions >= 7
    if spec.version >= 7 {
        let vbits = bch_version_info(spec.version);
        for i in 0..18 {
            let dark = ((vbits >> i) & 1) != 0;
            let a = size - 11 + (i % 3);
            let b = i / 3;
            set_func(&mut modules, &mut is_func, a, b, dark);
            set_func(&mut modules, &mut is_func, b, a, dark);
        }
    }

    // Place data + ECC bits in standard 2-column zigzag
    let mut bit_idx = 0usize;
    let total_bits = final_codewords.len() * 8;
    let mut right = (size as isize) - 1;
    let mut upward = true;
    while right >= 1 {
        if right == 6 {
            right -= 1;
        }
        for step in 0..size {
            let r = if upward { size - 1 - step } else { step };
            for dx in 0..2 {
                let c = (right - dx) as usize;
                if !is_func[r][c] {
                    let dark = if bit_idx < total_bits {
                        ((final_codewords[bit_idx / 8] >> (7 - (bit_idx % 8))) & 1) != 0
                    } else {
                        false
                    };
                    modules[r][c] = dark;
                    bit_idx += 1;
                }
            }
        }
        upward = !upward;
        right -= 2;
    }

    // Evaluate all 8 masks and pick the lowest penalty
    let apply_mask_and_format = |base: &[Vec<bool>], mask: usize| -> Vec<Vec<bool>> {
        let mut m = base.to_vec();
        for r in 0..size {
            for c in 0..size {
                if !is_func[r][c] {
                    let invert = match mask {
                        0 => (r + c) % 2 == 0,
                        1 => r % 2 == 0,
                        2 => c % 3 == 0,
                        3 => (r + c) % 3 == 0,
                        4 => ((r / 2) + (c / 3)) % 2 == 0,
                        5 => (r * c) % 2 + (r * c) % 3 == 0,
                        6 => ((r * c) % 2 + (r * c) % 3) % 2 == 0,
                        _ => ((r + c) % 2 + (r * c) % 3) % 2 == 0,
                    };
                    if invert {
                        m[r][c] = !m[r][c];
                    }
                }
            }
        }
        let fbits = bch_format_info_level_m(mask);
        for i in 0..=5 {
            m[8][i] = ((fbits >> (14 - i)) & 1) != 0;
        }
        m[8][7] = ((fbits >> 8) & 1) != 0;
        m[8][8] = ((fbits >> 7) & 1) != 0;
        m[7][8] = ((fbits >> 6) & 1) != 0;
        for i in 0..6 {
            m[5 - i][8] = ((fbits >> (5 - i)) & 1) != 0;
        }
        // Copy 2 (ISO/IEC 18004 Figure 25):
        // Top-right horizontal: (8, size-1) = bit 0 (LSB) .. (8, size-8) = bit 7
        // Bottom-left vertical: (size-1, 8) = bit 14 (MSB) .. (size-7, 8) = bit 8
        for i in 0..8 {
            m[8][size - 1 - i] = ((fbits >> i) & 1) != 0;
        }
        for i in 0..7 {
            m[size - 1 - i][8] = ((fbits >> (14 - i)) & 1) != 0;
        }
        m
    };

    let penalty_score = |m: &[Vec<bool>]| -> usize {
        let mut pen = 0usize;
        // N1: runs of >= 5 same-color modules in rows & cols
        for r in 0..size {
            let mut run = 1;
            for c in 1..size {
                if m[r][c] == m[r][c - 1] {
                    run += 1;
                } else {
                    if run >= 5 {
                        pen += 3 + (run - 5);
                    }
                    run = 1;
                }
            }
            if run >= 5 {
                pen += 3 + (run - 5);
            }
        }
        for c in 0..size {
            let mut run = 1;
            for r in 1..size {
                if m[r][c] == m[r - 1][c] {
                    run += 1;
                } else {
                    if run >= 5 {
                        pen += 3 + (run - 5);
                    }
                    run = 1;
                }
            }
            if run >= 5 {
                pen += 3 + (run - 5);
            }
        }
        // N2: 2x2 same-color blocks
        for r in 0..size - 1 {
            for c in 0..size - 1 {
                let v = m[r][c];
                if m[r][c + 1] == v && m[r + 1][c] == v && m[r + 1][c + 1] == v {
                    pen += 3;
                }
            }
        }
        // N4: dark/light balance
        let dark_count: usize = m.iter().flatten().filter(|&&b| b).count();
        let pct = (dark_count * 100) / (size * size);
        let diff = pct.abs_diff(50) / 5;
        pen += diff * 10;
        pen
    };

    let mut best_matrix = apply_mask_and_format(&modules, 0);
    let mut best_pen = penalty_score(&best_matrix);
    for mask in 1..8 {
        let candidate = apply_mask_and_format(&modules, mask);
        let pen = penalty_score(&candidate);
        if pen < best_pen {
            best_pen = pen;
            best_matrix = candidate;
        }
    }
    best_matrix
}

pub fn render_qr_svg_data_uri(text: &str) -> String {
    let matrix = encode_qr_matrix(text);
    let size = matrix.len();
    let quiet = 4usize;
    let total = size + quiet * 2;
    let mut path_d = String::with_capacity(size * size * 8);
    for (r, row) in matrix.iter().enumerate() {
        for (c, &dark) in row.iter().enumerate() {
            if dark {
                path_d.push_str(&format!("M{},{}h1v1h-1z", c + quiet, r + quiet));
            }
        }
    }
    let svg = format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {total} {total}\" width=\"220\" height=\"220\" shape-rendering=\"crispEdges\"><rect width=\"100%\" height=\"100%\" fill=\"#ffffff\"/><path d=\"{path_d}\" fill=\"#111827\"/></svg>"
    );
    format!("data:image/svg+xml;base64,{}", BASE64_STD.encode(svg.as_bytes()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc6238_sha1_test_vector_and_base32_roundtrip() {
        // Official RFC 6238 Appendix B SHA-1 test vector: secret = "12345678901234567890", T = 59s -> counter 1 -> 287082
        let secret_bytes = b"12345678901234567890";
        let b32 = base32_encode(secret_bytes);
        assert_eq!(base32_decode(&b32).unwrap(), secret_bytes);
        assert_eq!(compute_totp_code(secret_bytes, 1), "287082");
        assert!(verify_totp_code(&b32, "287082", 59));
        // Adjacent ±30s skew window accepted
        assert!(verify_totp_code(&b32, "287082", 89));
        assert!(!verify_totp_code(&b32, "000000", 59));
        // Strict replay protection: once step 1 is consumed, replaying "287082" must fail
        assert_eq!(verify_totp_code_strict(&b32, "287082", 59, None), Some(1));
        assert_eq!(verify_totp_code_strict(&b32, "287082", 59, Some(1)), None);
        assert_eq!(verify_totp_code_strict(&b32, "287082", 89, Some(1)), None);
    }

    #[test]
    fn qr_svg_encodes_otpauth_uri_cleanly() {
        let secret = generate_totp_secret_base32();
        assert_eq!(secret.len(), 32);
        let uri = build_otpauth_uri("marta@loopwise.io", &secret);
        assert!(uri.starts_with("otpauth://totp/Dynamisia:marta%40loopwise.io?secret="));
        let matrix = encode_qr_matrix(&uri);
        let n = matrix.len();
        assert!(n >= 41, "expected Version >= 6 for otpauth URI, got size {n}");
        // Verify top-left 7x7 finder pattern outer ring & center 3x3
        assert!(matrix[0][0] && matrix[0][6] && matrix[6][0] && matrix[6][6]);
        assert!(matrix[3][3] && !matrix[1][1]);
        // Verify dark module at (n - 8, 8)
        assert!(matrix[n - 8][8]);
        let data_uri = render_qr_svg_data_uri(&uri);
        assert!(data_uri.starts_with("data:image/svg+xml;base64,"));

        // Independent ISO/IEC 18004 structural verification:
        // 1. Copy 1 and Copy 2 format info bits must match identically
        let mut f1 = 0u16;
        for i in 0..=5 {
            f1 = (f1 << 1) | u16::from(matrix[8][i]);
        }
        f1 = (f1 << 1) | u16::from(matrix[8][7]);
        f1 = (f1 << 1) | u16::from(matrix[8][8]);
        f1 = (f1 << 1) | u16::from(matrix[7][8]);
        for i in (0..6).rev() {
            f1 = (f1 << 1) | u16::from(matrix[i][8]);
        }
        let mut f2 = 0u16;
        for i in 0..7 {
            f2 = (f2 << 1) | u16::from(matrix[n - 1 - i][8]);
        }
        for i in (0..8).rev() {
            f2 = (f2 << 1) | u16::from(matrix[8][n - 1 - i]);
        }
        assert_eq!(f1, f2, "Format info Copy 1 ({f1:#06x}) != Copy 2 ({f2:#06x})");
        let unmasked_fmt = f1 ^ 0x5412;
        let ecc_bits = (unmasked_fmt >> 13) & 0x03;
        assert_eq!(ecc_bits, 0b00, "Expected ECC Level M (00)");

        // 2. For Version 7 (size=45), verify alignment patterns at (6, 22), (22, 6), (22, 22), (22, 38), (38, 22), (38, 38)
        if n == 45 {
            for &(ar, ac) in &[(6usize, 22usize), (22, 6), (22, 22), (22, 38), (38, 22), (38, 38)] {
                assert!(matrix[ar][ac], "Alignment center ({ar},{ac}) must be dark");
                assert!(!matrix[ar - 1][ac], "Alignment inner ring ({ar},{ac}) must be light");
                assert!(matrix[ar - 2][ac - 2], "Alignment outer ring ({ar},{ac}) must be dark");
            }
            // Verify Version 7 BCH code (0x07C94) in both version info blocks
            let mut v_bl = 0u32;
            let mut v_tr = 0u32;
            for i in 0..18 {
                let a = n - 11 + (i % 3);
                let b = i / 3;
                if matrix[a][b] {
                    v_bl |= 1 << i;
                }
                if matrix[b][a] {
                    v_tr |= 1 << i;
                }
            }
            assert_eq!(v_bl, 0x07C94, "Bottom-left Version 7 BCH mismatch");
            assert_eq!(v_tr, 0x07C94, "Top-right Version 7 BCH mismatch");
        }
    }
}
