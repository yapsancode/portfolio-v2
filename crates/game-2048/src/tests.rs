use super::*;
use Direction::*;
use serde_json::json;

const DIRS: [Direction; 4] = [Left, Right, Up, Down];

fn game_with(board: Board) -> Game {
    let mut game = Game::new(7);
    game.state.board = board;
    game
}

fn mass(board: Board) -> u64 {
    board.into_iter().map(u64::from).sum()
}

fn saved(game: &Game) -> String {
    serde_json::to_string(game.snapshot()).unwrap()
}

fn before_spawn(game: &Game, result: &MoveResult) -> Board {
    let mut board = game.state.board;
    if let Some(spawn) = &result.spawn {
        assert_eq!(board[usize::from(spawn.at)], spawn.value);
        assert!(matches!(spawn.value, 2 | 4));
        board[usize::from(spawn.at)] = 0;
    }
    board
}

#[test]
fn lines_merge_in_travel_order_once_per_tile() {
    for (row, direction, after, score) in [
        ([2, 2, 2, 2], Left, [4, 4, 0, 0], 8),
        ([2, 2, 2, 0], Right, [0, 0, 2, 4], 4),
        ([0, 2, 0, 2], Left, [4, 0, 0, 0], 4),
        ([2, 2, 4, 0], Left, [4, 4, 0, 0], 4),
        ([4, 4, 8, 8], Right, [0, 0, 8, 16], 24),
        ([0, 2, 4, 8], Left, [2, 4, 8, 0], 0),
    ] {
        let mut board = [0; 16];
        board[..4].copy_from_slice(&row);
        let mut game = game_with(board);
        let turn = game.step(direction).unwrap();
        assert!(turn.changed && turn.spawn.is_some());
        assert_eq!(turn.score_delta, score);
        assert_eq!(game.state.score, score);
        assert_eq!(&before_spawn(&game, &turn)[..4], &after);
    }
}

#[test]
fn columns_use_the_same_rules_and_report_original_coordinates() {
    for (dir, destination, sources) in [(Up, 1, [5, 13]), (Down, 13, [13, 5])] {
        let mut board = [0; 16];
        board[5] = 8;
        board[13] = 8;
        let mut game = game_with(board);
        let turn = game.step(dir).unwrap();
        assert_eq!(
            turn.merges,
            [Merge {
                from: sources,
                to: destination,
                value: 16
            }]
        );
        let expected: Vec<_> = sources
            .into_iter()
            .filter(|&from| from != destination)
            .map(|from| Slide {
                from,
                to: destination,
                value: 8,
            })
            .collect();
        assert_eq!(turn.slides, expected);
        let mut after = [0; 16];
        after[destination as usize] = 16;
        assert_eq!(before_spawn(&game, &turn), after);
    }
}

#[test]
fn blocked_move_preserves_every_field_and_has_no_events() {
    let mut game = game_with([2, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    let before = game.snapshot().clone();
    let turn = game.step(Left).unwrap();
    assert_eq!(game.snapshot(), &before);
    assert!(!turn.changed);
    assert!(turn.slides.is_empty() && turn.merges.is_empty() && turn.spawn.is_none());
    assert_eq!(turn.score_delta, 0);
    assert_eq!(turn.status, Status::Playing);
}

#[test]
fn win_pauses_once_then_allows_4096_and_restart_resets_everything() {
    let mut game = game_with([1024, 1024, 1024, 1024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert!(!game.acknowledge_win());
    assert_eq!(game.step(Left).unwrap().status, Status::Won);
    let pending = game.state.clone();
    assert!(!game.step(Right).unwrap().changed);
    assert_eq!(game.state, pending);
    assert!(game.acknowledge_win());
    assert!(!game.acknowledge_win());
    let next = game.step(Left).unwrap();
    assert_eq!(next.status, Status::Playing);
    assert_eq!(game.state.board[0], 4096);
    game.restart(0);
    assert_eq!(game.state, Game::new(0).state);
    assert_eq!(game.state.board.iter().filter(|&&v| v != 0).count(), 2);
    assert_ne!(game.state, Game::new(u32::MAX).state);
}

#[test]
fn game_over_checks_both_axes_and_the_final_spawn() {
    let dead = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    let mut game = game_with(dead);
    for dir in DIRS {
        assert_eq!(game.step(dir).unwrap().status, Status::GameOver);
        assert_eq!(game.state.board, dead);
    }
    for cell in [1, 4] {
        let mut board = std::array::from_fn(|i| 2 << i);
        board[cell] = 2;
        assert!(board::has_move(&board));
    }
    // A single sliding tile vacates the final hole; the spawn can end this turn.
    let mut game = game_with([0, 4, 8, 2, 2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4]);
    let turn = game.step(Left).unwrap();
    assert_eq!(turn.spawn.as_ref().unwrap().at, 3);
    // Pick a last column whose neighbours differ from either possible spawn.
    let mut game = game_with([0, 4, 8, 16, 2, 4, 2, 8, 4, 2, 4, 2, 2, 4, 2, 4]);
    assert_eq!(game.step(Left).unwrap().status, Status::GameOver);
}

#[test]
fn snapshot_roundtrips_pending_win_and_terminal_acknowledgement() {
    let mut game = game_with([2048, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]);
    // Construct a conservation-consistent save assuming all spawns were 2s.
    game.state.moves = mass(game.state.board) / 2 - 2;
    game.state.score = game
        .state
        .board
        .iter()
        .map(|&v| u64::from(v) * u64::from(v.ilog2() - 1))
        .sum();
    let mut restored = Game::restore(&saved(&game)).unwrap();
    assert_eq!(restored.status(), Status::Won);
    assert!(restored.acknowledge_win());
    assert_eq!(
        Game::restore(&saved(&restored)).unwrap().status(),
        Status::GameOver
    );
}

#[test]
fn malformed_and_incompatible_saves_are_rejected() {
    let initial = serde_json::to_value(Game::new(0).snapshot()).unwrap();
    for (key, value) in [
        ("version", json!(2)),
        ("rulesVersion", json!(9)),
        ("seed", json!(-1)),
        ("seed", json!(4294967296_u64)),
        ("rngState", json!(0.25)),
        ("rngState", json!(1)),
        ("moves", json!(u64::MAX)),
        ("moves", json!(3)),
        ("score", json!(4)),
        ("score", json!(u64::MAX)),
        ("board", json!([2, 2])),
        ("board", json!([0_u32; 16].as_slice())),
        ("winAcknowledged", json!(true)),
        ("extra", json!(true)),
    ] {
        let mut bad = initial.clone();
        bad[key] = value;
        assert!(Game::restore(&bad.to_string()).is_err(), "{bad}");
    }
    for tile in [1, 3, 12] {
        let mut bad = initial.clone();
        bad["board"][0] = json!(tile);
        assert!(Game::restore(&bad.to_string()).is_err());
    }
    for input in ["{", "null", "[]", "{}", &" ".repeat(4097)] {
        assert!(Game::restore(input).is_err());
    }
    let mut missing = initial;
    missing.as_object_mut().unwrap().remove("winAcknowledged");
    assert!(Game::restore(&missing.to_string()).is_err());
}

#[test]
fn excessive_values_are_atomic_errors() {
    let mut game = game_with([2, 2, 1 << 31, 1 << 31, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    game.state.win_acknowledged = true;
    let before = game.state.clone();
    assert_eq!(game.step(Left), Err("Tile limit reached"));
    assert_eq!(game.state, before);
    game.state.board[2..4].fill(0);
    game.state.score = u64::MAX;
    let before = game.state.clone();
    assert_eq!(game.step(Left), Err("Score limit reached"));
    assert_eq!(game.state, before);
}

#[test]
fn seeded_spawning_covers_every_cell_and_both_values() {
    let mut fours = 0;
    let mut coverage = [false; 16];
    for seed in 0..10_000 {
        let game = Game::new(seed);
        let mut count = 0;
        for (i, &v) in game
            .state
            .board
            .iter()
            .enumerate()
            .filter(|(_, v)| **v != 0)
        {
            assert!(matches!(v, 2 | 4));
            count += 1;
            coverage[i] = true;
            fours += usize::from(v == 4);
        }
        assert_eq!(count, 2);
    }
    assert!(coverage.into_iter().all(|v| v));
    assert!((1800..=2200).contains(&fours), "{fours} fours out of 20000");
}

#[test]
fn randomized_turns_conserve_tiles_score_and_animation_sources() {
    let mut input = Rng(9081);
    for seed in 0..128 {
        let mut game = Game::new(seed);
        for _ in 0..512 {
            let before = game.state.clone();
            let turn = game.step(DIRS[input.below(4) as usize]).unwrap();
            if !turn.changed {
                assert_eq!(game.state, before);
                if turn.status == Status::GameOver {
                    break;
                }
                continue;
            }
            let shifted = before_spawn(&game, &turn);
            assert_eq!(mass(shifted), mass(before.board));
            let sum: u64 = turn.merges.iter().map(|m| u64::from(m.value)).sum();
            assert_eq!(
                (turn.score_delta, game.state.score),
                (sum, before.score + sum)
            );
            assert_eq!(game.state.moves, before.moves + 1);
            // Replay slides simultaneously, summing arrivals at each destination.
            let mut rendered = before.board;
            for s in &turn.slides {
                assert_eq!(rendered[s.from as usize], s.value);
                rendered[s.from as usize] = 0;
            }
            for s in &turn.slides {
                rendered[s.to as usize] += s.value;
            }
            assert_eq!(rendered, shifted);
            let mut consumed = [false; 16];
            for m in &turn.merges {
                for i in m.from {
                    assert!(!consumed[i as usize]);
                    consumed[i as usize] = true;
                    assert_eq!(before.board[i as usize] * 2, m.value);
                }
                assert_eq!(shifted[m.to as usize], m.value);
            }
            assert_eq!(Game::restore(&saved(&game)).unwrap().state, game.state);
            if turn.status == Status::Won {
                game.acknowledge_win();
            }
        }
    }
}

#[test]
fn mid_run_restore_preserves_future_frames() {
    let mut game = Game::new(u32::MAX);
    for dir in DIRS {
        game.step(dir).unwrap();
    }
    let mut restored = Game::restore(&saved(&game)).unwrap();
    let mut inputs = Rng(100);
    for _ in 0..100 {
        let dir = DIRS[inputs.below(4) as usize];
        assert_eq!(restored.step(dir), game.step(dir));
        assert_eq!(restored.snapshot(), game.snapshot());
    }
}
