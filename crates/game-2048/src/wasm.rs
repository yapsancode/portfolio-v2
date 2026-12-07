use super::{Direction, Game};
use serde::Serialize;
use wasm_bindgen::prelude::*;

// JSON is already the save format. Expose plain typed objects without another
// marshaling dependency; only Rust-produced records go through this converter.
#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = JSON, js_name = parse)]
    fn parse_record(json: &str) -> JsValue;
}

fn record(value: &impl Serialize) -> Result<JsValue, JsError> {
    let json = serde_json::to_string(value).map_err(|e| JsError::new(&e.to_string()))?;
    Ok(parse_record(&json))
}

fn checked_seed(value: f64) -> Result<u32, JsError> {
    if (0.0..=f64::from(u32::MAX)).contains(&value) && value.fract() == 0.0 {
        Ok(value as u32)
    } else {
        Err(JsError::new("Expected an unsigned 32-bit integer seed"))
    }
}

#[wasm_bindgen(typescript_custom_section)]
const RECORD_TYPES: &str = r#"
export type GameStatus = "playing" | "won" | "gameOver";
/** Row-major tile values. Zero denotes an empty cell. */
export interface Snapshot {
    version: number; rulesVersion: number; seed: number; rngState: number;
    board: number[]; score: number; moves: number; winAcknowledged: boolean;
}
export interface MoveResult {
    changed: boolean; scoreDelta: number; status: GameStatus;
    slides: { from: number; to: number; value: number }[];
    merges: { from: [number, number]; to: number; value: number }[];
    spawn: { at: number; value: number } | null;
}
"#;

#[wasm_bindgen]
pub struct Engine(Game);

#[wasm_bindgen]
impl Engine {
    #[wasm_bindgen(constructor)]
    pub fn new(seed: f64) -> Result<Engine, JsError> {
        Ok(Self(Game::new(checked_seed(seed)?)))
    }
    pub fn restart(&mut self, seed: f64) -> Result<(), JsError> {
        self.0.restart(checked_seed(seed)?);
        Ok(())
    }
    pub fn restore(json: &str) -> Result<Engine, JsError> {
        Game::restore(json).map(Engine).map_err(JsError::new)
    }
    #[wasm_bindgen(unchecked_return_type = "Snapshot")]
    pub fn snapshot(&self) -> Result<JsValue, JsError> {
        record(self.0.snapshot())
    }
    #[wasm_bindgen(getter, unchecked_return_type = "GameStatus")]
    pub fn status(&self) -> Result<JsValue, JsError> {
        record(&self.0.status())
    }
    #[wasm_bindgen(unchecked_return_type = "MoveResult")]
    pub fn step(
        &mut self,
        #[wasm_bindgen(unchecked_param_type = "Direction")] direction: f64,
    ) -> Result<JsValue, JsError> {
        let direction = [
            Direction::Left,
            Direction::Right,
            Direction::Up,
            Direction::Down,
        ]
        .into_iter()
        .find(|&d| f64::from(d as u8) == direction)
        .ok_or_else(|| JsError::new("Unknown direction"))?;
        record(&self.0.step(direction).map_err(JsError::new)?)
    }
    #[wasm_bindgen(js_name = acknowledgeWin)]
    pub fn acknowledge_win(&mut self) -> bool {
        self.0.acknowledge_win()
    }
}
