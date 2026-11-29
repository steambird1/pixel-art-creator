import type { Grid } from "./types.js";

/**
 * D4 变换：先水平翻转（可选），再顺时针旋转 rot 度。
 * 这 8 个组合覆盖正方形的全部旋转/翻转（二面体群 D4）。
 */
export type D4Rotation = 0 | 90 | 180 | 270;

export interface D4Transform {
  rot: D4Rotation;
  flipX: boolean;
}

export const D4_TRANSFORMS: readonly D4Transform[] = [
  { rot: 0, flipX: false },
  { rot: 90, flipX: false },
  { rot: 180, flipX: false },
  { rot: 270, flipX: false },
  { rot: 0, flipX: true },
  { rot: 90, flipX: true },
  { rot: 180, flipX: true },
  { rot: 270, flipX: true },
];

export function gridKey(grid: Grid): string {
  return grid.rows.map((row) => row.join("")).join("\n");
}

export function isSquareGrid(grid: Grid): boolean {
  const h = grid.rows.length;
  const w = grid.rows[0]?.length ?? 0;
  return h > 0 && w === h;
}

function cloneRows(grid: Grid): string[][] {
  return grid.rows.map((row) => [...row]);
}

function rotateGrid(grid: Grid, rot: D4Rotation): Grid {
  if (rot === 0) return { rows: cloneRows(grid) };
  const h = grid.rows.length;
  const w = grid.rows[0]?.length ?? 0;
  if ((rot === 90 || rot === 270) && w !== h) {
    throw new Error("90°/270° 旋转只支持正方形网格");
  }
  const out: string[][] = Array.from({ length: rot === 90 || rot === 270 ? w : h }, () =>
    Array<string>(rot === 90 || rot === 270 ? h : w).fill("."),
  );
  for (let y = 0; y < out.length; y++) {
    for (let x = 0; x < out[y].length; x++) {
      if (rot === 90) {
        // new[y][x] = old[h-1-x][y]
        out[y][x] = grid.rows[h - 1 - x]?.[y] ?? ".";
      } else if (rot === 180) {
        out[y][x] = grid.rows[h - 1 - y]?.[w - 1 - x] ?? ".";
      } else {
        // 270
        out[y][x] = grid.rows[x]?.[w - 1 - y] ?? ".";
      }
    }
  }
  return { rows: out };
}

function flipXGrid(grid: Grid): Grid {
  return { rows: grid.rows.map((row) => [...row].reverse()) };
}

/** 应用一个 D4 变换；不修改输入网格 */
export function transformGrid(grid: Grid, transform: D4Transform): Grid {
  const flipped = transform.flipX ? flipXGrid(grid) : grid;
  return rotateGrid(flipped, transform.rot);
}

/** D4 规范化 key：8 个变换里字典序最小的网格 key */
export function d4Key(grid: Grid): string {
  if (!isSquareGrid(grid)) return gridKey(grid);
  let best = gridKey(grid);
  for (const t of D4_TRANSFORMS) {
    const key = gridKey(transformGrid(grid, t));
    if (key < best) best = key;
  }
  return best;
}

/** 找到把 from 变成 to 的 D4 变换；找不到返回 null */
export function findD4Transform(from: Grid, to: Grid): D4Transform | null {
  const target = gridKey(to);
  if (gridKey(from) === target) return { rot: 0, flipX: false };
  if (!isSquareGrid(from) || !isSquareGrid(to)) return null;
  for (const t of D4_TRANSFORMS) {
    if (gridKey(transformGrid(from, t)) === target) return t;
  }
  return null;
}

/** D4 等价类数量；存在非正方形 tile 时返回 null（不做旋转归并） */
export function d4OrbitCount(grids: Grid[]): number | null {
  if (!grids.length) return 0;
  if (!grids.every(isSquareGrid)) return null;
  const keys = new Set<string>();
  for (const g of grids) keys.add(d4Key(g));
  return keys.size;
}

/** 生成紧凑源码里的变换表达式（canonical 变量名 -> 变体表达式） */
export function d4TransformExpr(name: string, t: D4Transform): string {
  const base = t.flipX ? `__flipX(${name})` : name;
  return t.rot === 0 ? base : `${base}.rotated(${t.rot})`;
}

export function d4TransformLabel(t: D4Transform): string {
  const parts: string[] = [];
  if (t.flipX) parts.push("flipX");
  if (t.rot !== 0) parts.push(`rot${t.rot}`);
  return parts.length ? parts.join("+") : "identity";
}

/** 用户 DSL 里的 flip 参数 */
export type UserFlip = "none" | "x" | "y" | "xy";

/**
 * 把 `rot` + `flip`（先 flip 后 rot）映射到 D4 表示（先 flipX 后 rot）。
 * flipY = rot180 ∘ flipX；flipXY = rot180。
 */
export function userTransformToD4(rot: D4Rotation, flip: UserFlip): D4Transform {
  switch (flip) {
    case "x":
      return { rot, flipX: true };
    case "y":
      return { rot: ((rot + 180) % 360) as D4Rotation, flipX: true };
    case "xy":
      return { rot: ((rot + 180) % 360) as D4Rotation, flipX: false };
    default:
      return { rot, flipX: false };
  }
}

export function parseD4Rotation(input: string): D4Rotation | null {
  const n = Number(input);
  return n === 0 || n === 90 || n === 180 || n === 270 ? (n as D4Rotation) : null;
}

export function parseUserFlip(input: string): UserFlip | null {
  const v = input.toLowerCase();
  return v === "none" || v === "x" || v === "y" || v === "xy" ? v : null;
}
