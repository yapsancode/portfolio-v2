use super::MoveResult;
use serde::Serialize;

pub type Board = [u32; 16];

#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
#[derive(Clone, Copy, Debug)]
pub enum Direction {
    Left,
    Right,
    Up,
    Down,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Slide {
    pub from: u8,
    pub to: u8,
    pub value: u32,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Merge {
    pub from: [u8; 2],
    pub to: u8,
    pub value: u32,
}

impl Direction {
    fn cell(self, line: usize, offset: usize) -> usize {
        match self {
            Self::Left => line * 4 + offset,
            Self::Right => line * 4 + 3 - offset,
            Self::Up => offset * 4 + line,
            Self::Down => (3 - offset) * 4 + line,
        }
    }
}

pub(crate) fn has_move(board: &Board) -> bool {
    board
        .iter()
        .enumerate()
        .any(|(i, &v)| v == 0 || (i % 4 < 3 && v == board[i + 1]) || (i < 12 && v == board[i + 4]))
}

pub(crate) fn shift(
    board: &Board,
    direction: Direction,
    result: &mut MoveResult,
) -> Result<Board, &'static str> {
    let mut next = [0; 16];
    for line in 0..4 {
        let mut sources = (0..4)
            .map(|i| direction.cell(line, i))
            .filter(|&i| board[i] != 0)
            .peekable();
        let mut offset = 0;
        while let Some(first) = sources.next() {
            let to = direction.cell(line, offset);
            offset += 1;
            let value = board[first];
            let mut slide = |from: usize| {
                if from != to {
                    result.slides.push(Slide {
                        from: from as u8,
                        to: to as u8,
                        value,
                    });
                }
            };
            slide(first);
            next[to] = if let Some(second) = sources.next_if(|&i| board[i] == value) {
                slide(second);
                let merged = value.checked_mul(2).ok_or("Tile limit reached")?;
                result.merges.push(Merge {
                    from: [first as u8, second as u8],
                    to: to as u8,
                    value: merged,
                });
                result.score_delta += u64::from(merged);
                merged
            } else {
                value
            };
        }
    }
    Ok(next)
}
