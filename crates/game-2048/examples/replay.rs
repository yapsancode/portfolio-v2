//! Emit native reference frames for the production WASM parity check.
use game_2048::{Direction, Game, Status};
use serde_json::json;

fn replay(seed: u32, moves: &str) -> Vec<serde_json::Value> {
    let mut game = Game::new(seed);
    let mut frames = vec![json!([null, game.snapshot()])];
    for input in moves.chars() {
        // Replays acknowledge a pending win before applying the next input.
        if game.status() == Status::Won {
            game.acknowledge_win();
        }
        let direction = match input {
            'L' => Direction::Left,
            'R' => Direction::Right,
            'U' => Direction::Up,
            'D' => Direction::Down,
            _ => panic!("unknown direction {input}"),
        };
        let result = game.step(direction).unwrap();
        frames.push(json!([result, game.snapshot()]));
    }
    frames
}

fn main() {
    let mut args = std::env::args().skip(1);
    let seed = args.next().expect("seed").parse().expect("u32 seed");
    let frames = replay(seed, &args.next().expect("moves"));
    println!("{}", serde_json::to_string(&frames).unwrap());
}

#[test]
fn golden_replays_reach_the_recorded_snapshots() {
    #[derive(serde::Deserialize)]
    struct Fixture {
        seed: u32,
        moves: String,
        #[serde(rename = "final")]
        expected: serde_json::Value,
    }
    let fixtures: Vec<Fixture> =
        serde_json::from_str(include_str!("../fixtures/replay-v1.json")).unwrap();
    for fixture in fixtures {
        let frames = replay(fixture.seed, &fixture.moves);
        assert_eq!(frames.last().unwrap()[1], fixture.expected);
    }
}
