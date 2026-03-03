# Architecture

## System flow

```mermaid
flowchart LR
    figmaDesign[FigmaDesign] --> mcpContext[MCPContext]
    figmaDesign --> rawApi[RawAPI]
    rawApi --> translator[JSONToCSSTranslator]
    mcpContext --> checker[DiffAndRiskChecker]
    translator --> checker
    checker --> cursorRule[CursorRuleTemplate]
    checker --> caseRepo[CaseRepository]
```

## Components

### 1) Data acquisition layer
- MCP tools (`get_design_context`, `get_metadata`, `get_screenshot`) provide fast implementation context.
- Figma REST API provides complete, source-of-truth node semantics.

### 2) Translation layer
- `figma-to-css` converts raw node properties into explicit CSS declarations.
- Output is intentionally mechanical to avoid semantic omission.

### 3) Risk layer
- Detect fragile patterns such as:
  - fixed width + text descendants
  - missing implicit border-box assumptions
  - overflow clipping risks

### 4) Execution policy layer
- Cursor rule captures workflow and translation guardrails.
- Used to keep outputs consistent across contributors and sessions.

## Design principles

- Truth over convenience: prefer raw semantics over generated snippets.
- Mechanical first, handcrafted second: translate all; optimize later.
- Observable quality: warnings and stats are first-class outputs.
