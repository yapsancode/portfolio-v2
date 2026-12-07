/// Rules v1: a full-period Weyl counter and a bijective 32-bit integer mixer.
/// Every u32, including zero, is a valid seed and resumable state.
pub(crate) struct Rng(pub u32);

impl Rng {
    pub fn next(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9);
        let mut z = self.0;
        z = (z ^ (z >> 16)).wrapping_mul(0x21f0_aaad);
        z = (z ^ (z >> 15)).wrapping_mul(0x735a_2d97);
        z ^ (z >> 15)
    }

    pub fn below(&mut self, bound: u32) -> u32 {
        // Reject the short interval so every residue occurs equally often.
        let threshold = bound.wrapping_neg() % bound;
        loop {
            let value = self.next();
            if value >= threshold {
                return value % bound;
            }
        }
    }
}
