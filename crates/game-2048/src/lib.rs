mod board;
mod rng;
mod snapshot;
#[cfg(test)]
mod tests;
#[cfg(target_arch = "wasm32")]
mod wasm;

pub use board::{Board, Direction, Merge, Slide};
use rng::Rng;
use serde::Serialize;
pub use snapshot::Snapshot;

pub const RULES_VERSION: u8 = 1;
pub const SNAPSHOT_VERSION: u8 = 1;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Playing,
    Won,
    GameOver,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Spawn {
    pub at: u8,
    pub value: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MoveResult {
    pub changed: bool,
    pub slides: Vec<Slide>,
    pub merges: Vec<Merge>,
    pub spawn: Option<Spawn>,
    pub score_delta: u64,
    pub status: Status,
}

#[derive(Clone, Debug)]
pub struct Game {
    state: Snapshot,
}

impl Game {
    pub fn new(seed: u32) -> Self {
        let mut state = Snapshot {
            version: SNAPSHOT_VERSION,
            rules_version: RULES_VERSION,
            seed,
            rng_state: seed,
            board: [0; 16],
            score: 0,
            moves: 0,
            win_acknowledged: false,
        };
        spawn(&mut state);
        spawn(&mut state);
        Self { state }
    }

    pub fn restart(&mut self, seed: u32) {
        *self = Self::new(seed);
    }
    pub fn snapshot(&self) -> &Snapshot {
        &self.state
    }
    pub fn restore(json: &str) -> Result<Self, &'static str> {
        Ok(Self {
            state: Snapshot::decode(json)?,
        })
    }
    pub fn status(&self) -> Status {
        if !self.state.win_acknowledged && self.state.board.iter().any(|&v| v >= 2048) {
            Status::Won
        } else if board::has_move(&self.state.board) {
            Status::Playing
        } else {
            Status::GameOver
        }
    }
    pub fn acknowledge_win(&mut self) -> bool {
        if self.status() != Status::Won {
            return false;
        }
        self.state.win_acknowledged = true;
        true
    }

    pub fn step(&mut self, direction: Direction) -> Result<MoveResult, &'static str> {
        let status = self.status();
        let mut result = MoveResult {
            changed: false,
            slides: vec![],
            merges: vec![],
            spawn: None,
            score_delta: 0,
            status,
        };
        if status != Status::Playing {
            return Ok(result);
        }

        // Plan off-board. An invalid move or arithmetic error commits no part of a turn.
        let next = board::shift(&self.state.board, direction, &mut result)?;
        if next == self.state.board {
            return Ok(result);
        }
        let score = self
            .state
            .score
            .checked_add(result.score_delta)
            .ok_or("Score limit reached")?;
        let moves = self
            .state
            .moves
            .checked_add(1)
            .ok_or("Move limit reached")?;
        self.state.board = next;
        self.state.score = score;
        self.state.moves = moves;
        result.spawn = Some(spawn(&mut self.state));
        result.changed = true;
        result.status = self.status();
        Ok(result)
    }
}

// Both initial placements and every successful shift have at least one empty cell.
fn spawn(state: &mut Snapshot) -> Spawn {
    let mut rng = Rng(state.rng_state);
    let mut empty = state.board.iter().enumerate().filter(|(_, v)| **v == 0);
    let pick = rng.below(empty.clone().count() as u32);
    let (at, _) = empty.nth(pick as usize).expect("empty cell after shift");
    let value = if rng.below(10) == 0 { 4 } else { 2 };
    state.board[at] = value;
    state.rng_state = rng.0;
    Spawn {
        at: at as u8,
        value,
    }
}
