/* tslint:disable */
/* eslint-disable */
export enum Direction {
  Left = 0,
  Right = 1,
  Up = 2,
  Down = 3,
}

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


export class Engine {
  free(): void;
  [Symbol.dispose](): void;
  acknowledgeWin(): boolean;
  constructor(seed: number);
  step(direction: Direction): MoveResult;
  restart(seed: number): void;
  static restore(json: string): Engine;
  snapshot(): Snapshot;
  readonly status: GameStatus;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly __wbg_engine_free: (a: number, b: number) => void;
  readonly engine_acknowledgeWin: (a: number) => number;
  readonly engine_new: (a: number, b: number) => void;
  readonly engine_restart: (a: number, b: number, c: number) => void;
  readonly engine_restore: (a: number, b: number, c: number) => void;
  readonly engine_snapshot: (a: number, b: number) => void;
  readonly engine_status: (a: number, b: number) => void;
  readonly engine_step: (a: number, b: number, c: number) => void;
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
  readonly __wbindgen_export: (a: number, b: number) => number;
  readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;
/**
* Instantiates the given `module`, which can either be bytes or
* a precompiled `WebAssembly.Module`.
*
* @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
*
* @returns {InitOutput}
*/
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
* If `module_or_path` is {RequestInfo} or {URL}, makes a request and
* for everything else, calls `WebAssembly.instantiate` directly.
*
* @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
*
* @returns {Promise<InitOutput>}
*/
export default function __wbg_init (module_or_path: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
