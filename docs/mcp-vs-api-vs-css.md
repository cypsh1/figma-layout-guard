# MCP vs API vs Copied CSS

## Summary

| Source | Strength | Limitation | Best use |
|---|---|---|---|
| Figma copied CSS | Fast visual values | weak structural semantics | quick local inspection |
| Figma MCP output | implementation hints and screenshots | not full raw auto-layout fields | accelerate coding |
| Figma REST API raw JSON | complete source semantics | needs parser/translator | layout truth and validation |

## Recommendation

Use all three in this order:
1. MCP for speed and context
2. API for semantic truth and validation
3. Copied CSS for spot checks during final polish
