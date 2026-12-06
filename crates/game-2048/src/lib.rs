/// Delivery probe only. The replay rules and random generator start in M2.
#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn seed_probe(seed: u32) -> u32 {
    seed.rotate_left(7).wrapping_add(1)
}

#[cfg(test)]
mod tests {
    use super::seed_probe;

    #[test]
    fn seed_vectors() {
        assert_eq!(seed_probe(2048), 262145);
        assert_eq!(seed_probe(0x8000_0000), 65);
        assert_eq!(seed_probe(u32::MAX), 0);
    }
}
