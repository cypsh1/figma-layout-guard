# Case 002 - Missing LayoutMode Flex Mapping

## Context
- Symptom: visual result appears almost correct, but spacing and alignment drift over time

## Root cause
- Figma node has `layoutMode: VERTICAL`
- Implementation skipped explicit `display: flex` and direction mapping
- Block layout happened to look similar in a narrow scenario

## Why it is dangerous
- Future child additions break layout
- Different framework defaults produce inconsistent rendering
- Harder to reason about and review

## Guardrail
- Any node with `layoutMode` must map to explicit flex declaration
- Translator output should be treated as a checklist, not optional hints
