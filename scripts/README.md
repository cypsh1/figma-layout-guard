# Scripts

## `figma-get-node-raw.js`
Fetch raw node JSON from Figma REST API.

```bash
export FIGMA_ACCESS_TOKEN="your_token"
node scripts/figma-get-node-raw.js "<figma-url-with-node-id>" > node.json
```

## `figma-to-css.js`
Translate raw node JSON into CSS declarations and warnings.

```bash
node scripts/figma-to-css.js node.json
node scripts/figma-to-css.js node.json 1:2
```

## Suggested local flow
1. Fetch node JSON
2. Translate to CSS
3. Apply changes in your framework
4. Validate against design screenshot
