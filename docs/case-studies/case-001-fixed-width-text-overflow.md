# Case 001 - Fixed Width Text Overflow

## Context
- Target: mobile guess-chip style container from Figma
- Symptom: text wraps unexpectedly after px-to-rpx conversion

## Root cause
- Node uses `layoutSizingHorizontal: FIXED`
- Child text length exceeds converted container width on some devices
- Border-box assumptions are not explicitly checked in implementation

## How this toolkit helps
1. `figma-get-node-raw` confirms node sizing strategy and dimensions
2. `figma-to-css` surfaces warning for fixed-width node with text descendants
3. Engineer decides mitigation:
   - remove hard width and use horizontal padding
   - keep width but add non-wrapping / truncation strategy

## Recommended fix pattern
- Prefer content-driven chip width (`padding + auto width`) for short tags
- Use `white-space: nowrap` when strict single-line behavior is required
