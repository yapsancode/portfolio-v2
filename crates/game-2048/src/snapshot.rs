use super::{Board, Game, RULES_VERSION, SNAPSHOT_VERSION};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Snapshot {
    pub version: u8,
    pub rules_version: u8,
    pub seed: u32,
    pub rng_state: u32,
    pub board: Board,
    pub score: u64,
    pub moves: u64,
    pub win_acknowledged: bool,
}

impl Snapshot {
    pub(crate) fn decode(json: &str) -> Result<Self, &'static str> {
        if json.len() > 4096 {
            return Err("Snapshot too large");
        }
        let s: Self = serde_json::from_str(json).map_err(|_| "Invalid snapshot format")?;
        if s.version != SNAPSHOT_VERSION || s.rules_version != RULES_VERSION {
            return Err("Unsupported snapshot or rules version");
        }
        let mut mass = 0_u64;
        let mut potential = 0_u64;
        for v in s.board.iter().copied().filter(|&v| v != 0) {
            if v < 2 || !v.is_power_of_two() {
                return Err("Invalid tile");
            }
            mass += u64::from(v);
            potential += u64::from(v) * u64::from(v.ilog2() - 1);
        }
        if s.board.iter().filter(|&&v| v != 0).count() < 2
            || !s.board.iter().any(|&v| v == 2 || v == 4)
            || s.moves > mass / 2
        {
            return Err("Invalid board or move count");
        }
        // Total mass reveals how many 4s were spawned. Each merge adds its value
        // to the potential, and each spawned 4 contributes four unearned points.
        let spawns = s.moves + 2;
        if !(2 * spawns..=4 * spawns).contains(&mass) {
            return Err("Invalid tile mass");
        }
        let fours = (mass - 2 * spawns) / 2;
        if potential.checked_sub(4 * fours) != Some(s.score) {
            return Err("Invalid score");
        }
        let max = *s.board.iter().max().unwrap();
        if (s.win_acknowledged && max < 2048) || (!s.win_acknowledged && max > 2048) {
            return Err("Invalid win acknowledgement");
        }
        if s.moves == 0 && s != Game::new(s.seed).state {
            return Err("Invalid initial position");
        }
        Ok(s)
    }
}
