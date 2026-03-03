#!/usr/bin/env node
/**
 * Fetch raw Figma node JSON (including auto layout fields) via Figma REST API.
 *
 * Usage:
 *   FIGMA_ACCESS_TOKEN=xxx node scripts/figma-get-node-raw.js <fileKey> [nodeId]
 *   FIGMA_ACCESS_TOKEN=xxx node scripts/figma-get-node-raw.js "https://www.figma.com/design/<fileKey>/...?node-id=1-2"
 */

const token = process.env.FIGMA_ACCESS_TOKEN;
let fileKey = process.argv[2];
let nodeId = process.argv[3];

if (!token) {
  console.error(
    "Missing FIGMA_ACCESS_TOKEN. Create one in Figma Settings > Account > Personal access tokens."
  );
  process.exit(1);
}

if (!fileKey) {
  console.error("Usage:");
  console.error("  node scripts/figma-get-node-raw.js <fileKey> [nodeId]");
  console.error('  node scripts/figma-get-node-raw.js "https://www.figma.com/design/...?...node-id=1-2"');
  process.exit(1);
}

if (fileKey.startsWith("http")) {
  try {
    const url = new URL(fileKey);
    const match = url.pathname.match(/\/design\/([^/]+)/);
    if (match) fileKey = match[1];
    const n = url.searchParams.get("node-id");
    if (n) nodeId = n.replace(/-/g, ":");
  } catch (error) {
    console.error("Invalid URL:", error.message);
    process.exit(1);
  }
}

const LAYOUT_KEYS = [
  "layoutMode",
  "primaryAxisAlignItems",
  "counterAxisAlignItems",
  "primaryAxisSizingMode",
  "counterAxisSizingMode",
  "itemSpacing",
  "itemReverseZIndex",
  "stretchCounterAxis",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "paddingBottom",
  "layoutWrap",
  "counterAxisAlignContent",
  "counterAxisSpacing",
  "layoutSizingHorizontal",
  "layoutSizingVertical",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight"
];

function pickLayoutProps(node) {
  if (!node || typeof node !== "object") return null;
  const out = {};
  for (const key of LAYOUT_KEYS) {
    if (node[key] !== undefined && node[key] !== null) out[key] = node[key];
  }
  return Object.keys(out).length > 0 ? out : null;
}

function summarizeNode(node, depth = 0) {
  const indent = "  ".repeat(depth);
  const layout = pickLayoutProps(node);
  const info = {
    id: node.id,
    name: node.name,
    type: node.type,
    ...(node.absoluteBoundingBox && {
      width: node.absoluteBoundingBox.width,
      height: node.absoluteBoundingBox.height
    }),
    ...(layout && { autoLayout: layout })
  };
  console.log(indent + JSON.stringify(info));
  if (Array.isArray(node.children)) {
    for (const child of node.children) summarizeNode(child, depth + 1);
  }
}

function findNodeById(node, id) {
  if (node.id === id) return node;
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      const found = findNodeById(child, id);
      if (found) return found;
    }
  }
  return null;
}

async function main() {
  const res = await fetch(`https://api.figma.com/v1/files/${fileKey}`, {
    headers: { "X-Figma-Token": token }
  });

  if (!res.ok) {
    const text = await res.text();
    console.error(`Figma API error: ${res.status} ${text}`);
    process.exit(1);
  }

  const data = await res.json();
  if (!data.document) {
    console.error("No document field returned by Figma API.");
    process.exit(1);
  }

  const root = data.document;
  const target = nodeId ? findNodeById(root, nodeId) : root;
  if (!target) {
    console.error(`Node not found: ${nodeId}`);
    process.exit(1);
  }

  console.log("--- Node raw JSON ---");
  console.log(JSON.stringify(target, null, 2));
  console.log("\n--- Auto-layout summary (recursive) ---");
  summarizeNode(target);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
