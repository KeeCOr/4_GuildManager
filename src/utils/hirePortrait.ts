/**
 * Hire-popup display crop: removes ONLY the transparent margin of the existing 120×160
 * character frames. Each entry is the union alpha>0 bounds of all 4 animation frames
 * (2px padding kept), so frame switching never zooms or clips painted pixels.
 * Values: [left, top, right, bottom] blank px. Regenerate if frame art changes
 * (tests/hirePortrait.test.mjs re-measures every frame).
 */
const FRAME_W = 120
const FRAME_H = 160

const BLANK_EDGES: Record<string, readonly [number, number, number, number]> = {
  '드워프_남_궁수': [23, 49, 20, 34], '드워프_남_도적': [18, 49, 4, 34], '드워프_남_마법사': [18, 42, 6, 34],
  '드워프_남_성직자': [26, 50, 15, 34], '드워프_남_전사': [24, 46, 2, 34],
  '드워프_여_궁수': [29, 50, 28, 46], '드워프_여_도적': [29, 49, 14, 46], '드워프_여_마법사': [35, 48, 22, 46],
  '드워프_여_성직자': [26, 41, 24, 46], '드워프_여_전사': [32, 46, 13, 46],
  '수인_남_궁수': [20, 42, 19, 21], '수인_남_도적': [19, 35, 2, 21], '수인_남_마법사': [28, 45, 9, 22],
  '수인_남_성직자': [32, 48, 19, 21], '수인_남_전사': [22, 41, 2, 21],
  '수인_여_궁수': [22, 55, 26, 27], '수인_여_도적': [25, 53, 7, 27], '수인_여_마법사': [24, 52, 16, 26],
  '수인_여_성직자': [29, 49, 11, 27], '수인_여_전사': [24, 52, 2, 27],
  '엘프_남_궁수': [19, 44, 16, 19], '엘프_남_도적': [22, 45, 7, 22], '엘프_남_마법사': [25, 43, 6, 20],
  '엘프_남_성직자': [25, 44, 5, 20], '엘프_남_전사': [33, 50, 2, 20],
  '엘프_여_궁수': [7, 20, 6, 12], '엘프_여_도적': [30, 65, 1, 12], '엘프_여_마법사': [23, 33, 2, 12],
  '엘프_여_성직자': [19, 20, 3, 12], '엘프_여_전사': [38, 65, 2, 12],
  '인간_남_궁수': [19, 41, 19, 21], '인간_남_도적': [30, 60, 2, 21], '인간_남_마법사': [28, 35, 3, 21],
  '인간_남_성직자': [20, 40, 18, 20], '인간_남_전사': [25, 54, 1, 20],
  '인간_여_궁수': [21, 44, 14, 22], '인간_여_도적': [24, 62, 2, 22], '인간_여_마법사': [28, 47, 2, 22],
  '인간_여_성직자': [23, 43, 16, 22], '인간_여_전사': [31, 54, 1, 22],
}

/** Floor to 4 decimals so rounding can only shrink the crop, never cut painted pixels. */
const pct = (px: number, size: number): string => `${Math.floor((px / size) * 1e6) / 1e4}%`

/** CSS `object-view-box` value for the hire popup image; 'none' (no crop) for unknown identities. */
export function getHirePortraitViewBox(race: string, gender: string, mercenaryClass: string): string {
  const edges = BLANK_EDGES[`${race}_${gender}_${mercenaryClass}`]
  if (!edges) return 'none'
  const [l, t, r, b] = edges
  return `inset(${pct(t, FRAME_H)} ${pct(r, FRAME_W)} ${pct(b, FRAME_H)} ${pct(l, FRAME_W)})`
}
