# Case 003 - Box Model Mismatch

## Context
- Symptom: container with `width: 100%` overflows horizontally after padding and border are applied

## Root cause
- Browser default is `box-sizing: content-box`
- Figma auto-layout semantics are effectively border-box
- Direct translation without global box model policy introduces drift

## Detection path
1. API data confirms node has fill behavior and non-zero padding
2. Runtime inspection shows actual width exceeds parent width
3. Overflow appears in browser or webview preview

## Fix strategy
- Set global border-box policy:
  - `*, *::before, *::after { box-sizing: border-box; }`
- Re-run translation and verify no horizontal overflow remains
