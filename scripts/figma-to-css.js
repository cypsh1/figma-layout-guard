#!/usr/bin/env node
/**
 * Translate Figma raw JSON nodes into CSS properties with risk warnings.
 *
 * Usage:
 *   node scripts/figma-to-css.js <json-file> [nodeId]
 *   cat node.json | node scripts/figma-to-css.js
 */

const fs = require("fs");
const path = require("path");

const JUSTIFY_MAP = {
  MIN: "flex-start",
  CENTER: "center",
  MAX: "flex-end",
  SPACE_BETWEEN: "space-between"
};

const ALIGN_MAP = {
  MIN: "flex-start",
  CENTER: "center",
  MAX: "flex-end"
};

const TEXT_ALIGN_MAP = {
  LEFT: "left",
  CENTER: "center",
  RIGHT: "right",
  JUSTIFIED: "justify"
};

function round(v, precision = 2) {
  if (v === undefined || v === null) return v;
  const factor = Math.pow(10, precision);
  return Math.round(v * factor) / factor;
}

function px(v) {
  if (v === undefined || v === null) return null;
  const r = round(v);
  return r === 0 ? "0" : `${r}px`;
}

function rgbaStr(c, nodeOpacity) {
  if (!c) return null;
  const a = (c.a !== undefined ? c.a : 1) * (nodeOpacity !== undefined ? nodeOpacity : 1);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  if (a >= 1) return `rgb(${r}, ${g}, ${b})`;
  return `rgba(${r}, ${g}, ${b}, ${round(a)})`;
}

function buildPaddingShorthand(t, r, b, l) {
  t = t || 0;
  r = r || 0;
  b = b || 0;
  l = l || 0;
  if (t === 0 && r === 0 && b === 0 && l === 0) return null;
  if (t === b && l === r) {
    if (t === l) return px(t);
    return `${px(t)} ${px(r)}`;
  }
  if (l === r) return `${px(t)} ${px(r)} ${px(b)}`;
  return `${px(t)} ${px(r)} ${px(b)} ${px(l)}`;
}

function hasTextChild(node) {
  if (!Array.isArray(node.children)) return false;
  return node.children.some((child) => child.type === "TEXT" || hasTextChild(child));
}

function getTextContent(node) {
  if (node.type === "TEXT") return node.characters || "";
  if (!Array.isArray(node.children)) return "";
  return node.children.map(getTextContent).filter(Boolean).join(" ");
}

function gradientToCss(fill) {
  if (!fill.gradientHandlePositions || !fill.gradientStops) return null;
  const stops = fill.gradientStops
    .map((s) => `${rgbaStr(s.color)} ${round(s.position * 100)}%`)
    .join(", ");
  const handles = fill.gradientHandlePositions;
  if (handles.length >= 2) {
    const dx = handles[1].x - handles[0].x;
    const dy = handles[1].y - handles[0].y;
    const angle = round((Math.atan2(dy, dx) * 180) / Math.PI + 90);
    return `linear-gradient(${angle}deg, ${stops})`;
  }
  return `linear-gradient(180deg, ${stops})`;
}

const warnings = [];
let stats = { total: 0, withAutoLayout: 0, withText: 0, warnings: 0 };

function translateNode(node, depth, parentLayoutMode) {
  stats.total++;
  const indent = "  ".repeat(depth);
  const cssIndent = "  ".repeat(depth + 1);
  const bbox = node.absoluteBoundingBox || {};
  const w = round(bbox.width);
  const h = round(bbox.height);
  const lines = [];
  const css = [];

  lines.push(`${indent}[${node.type}] ${node.id} "${node.name}" (${w || "?"}x${h || "?"})`);

  if (node.layoutMode === "VERTICAL") {
    css.push("display: flex");
    css.push("flex-direction: column");
    stats.withAutoLayout++;
  } else if (node.layoutMode === "HORIZONTAL") {
    css.push("display: flex");
    css.push("flex-direction: row");
    stats.withAutoLayout++;
  }

  if (node.primaryAxisAlignItems && JUSTIFY_MAP[node.primaryAxisAlignItems]) {
    const val = JUSTIFY_MAP[node.primaryAxisAlignItems];
    if (val !== "flex-start") css.push(`justify-content: ${val}`);
  }

  if (node.counterAxisAlignItems && ALIGN_MAP[node.counterAxisAlignItems]) {
    const val = ALIGN_MAP[node.counterAxisAlignItems];
    if (val !== "flex-start") css.push(`align-items: ${val}`);
  }

  const hSizing = node.layoutSizingHorizontal;
  const vSizing = node.layoutSizingVertical;

  if (hSizing === "FILL") {
    css.push("width: 100%");
  } else if (hSizing === "FIXED" && w) {
    css.push(`width: ${px(w)}`);
  }

  if (vSizing === "FILL") {
    if (parentLayoutMode === "VERTICAL") {
      css.push("flex: 1");
    } else {
      css.push("height: 100%");
    }
  } else if (vSizing === "FIXED" && h) {
    css.push(`height: ${px(h)}`);
  }

  if (node.layoutGrow === 1) css.push("flex-grow: 1");
  if (node.layoutAlign === "STRETCH") css.push("align-self: stretch");

  const padStr = buildPaddingShorthand(
    node.paddingTop,
    node.paddingRight,
    node.paddingBottom,
    node.paddingLeft
  );
  if (padStr) css.push(`padding: ${padStr}`);

  if (node.itemSpacing !== undefined && node.itemSpacing !== 0 && node.layoutMode) {
    css.push(`gap: ${px(node.itemSpacing)}`);
  }

  if (node.layoutWrap === "WRAP") css.push("flex-wrap: wrap");
  if (node.clipsContent === true) css.push("overflow: hidden");

  if (node.cornerRadius !== undefined && node.cornerRadius > 0) {
    css.push(`border-radius: ${px(node.cornerRadius)}`);
  } else if (node.rectangleCornerRadii) {
    const [tl, tr, br, bl] = node.rectangleCornerRadii;
    if (tl || tr || br || bl) css.push(`border-radius: ${px(tl)} ${px(tr)} ${px(br)} ${px(bl)}`);
  }

  if (Array.isArray(node.fills) && node.fills.length > 0) {
    const visibleFills = node.fills.filter((f) => f.visible !== false);
    for (const fill of visibleFills) {
      if (fill.type === "SOLID" && fill.color) {
        const colorStr = rgbaStr(fill.color, fill.opacity);
        if (node.type === "TEXT") css.push(`color: ${colorStr}`);
        else css.push(`background: ${colorStr}`);
      } else if (fill.type === "GRADIENT_LINEAR") {
        const grad = gradientToCss(fill);
        if (grad) css.push(`background: ${grad}`);
      }
    }
  }

  if (Array.isArray(node.strokes) && node.strokes.length > 0 && node.strokeWeight) {
    const visibleStrokes = node.strokes.filter((s) => s.visible !== false);
    for (const stroke of visibleStrokes) {
      if (stroke.type === "SOLID" && stroke.color) {
        css.push(`border: ${px(node.strokeWeight)} solid ${rgbaStr(stroke.color, stroke.opacity)}`);
      }
    }
  }

  if (node.opacity !== undefined && node.opacity < 1) css.push(`opacity: ${round(node.opacity)}`);

  if (node.type === "TEXT" && node.style) {
    stats.withText++;
    const s = node.style;
    if (s.fontFamily) css.push(`font-family: '${s.fontFamily}'`);
    if (s.fontWeight && s.fontWeight !== 400) css.push(`font-weight: ${s.fontWeight}`);
    if (s.fontSize) css.push(`font-size: ${px(s.fontSize)}`);
    if (s.lineHeightPx) css.push(`line-height: ${px(s.lineHeightPx)}`);
    if (s.letterSpacing && s.letterSpacing !== 0) css.push(`letter-spacing: ${px(s.letterSpacing)}`);
    if (s.textAlignHorizontal && TEXT_ALIGN_MAP[s.textAlignHorizontal]) {
      const ta = TEXT_ALIGN_MAP[s.textAlignHorizontal];
      if (ta !== "left") css.push(`text-align: ${ta}`);
    }
  }

  for (const rule of css) lines.push(`${cssIndent}${rule};`);

  if (hSizing === "FIXED" && w && hasTextChild(node)) {
    const text = getTextContent(node);
    const msg = `[${node.name}] FIXED width (${w}px) + text child "${text.slice(
      0,
      20
    )}" may overflow after px->rpx conversion.`;
    lines.push(`${cssIndent}WARNING: ${msg}`);
    warnings.push(msg);
    stats.warnings++;
  }

  lines.push("");

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      lines.push(...translateNode(child, depth + 1, node.layoutMode));
    }
  }

  return lines;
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

function extractJson(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return JSON.parse(trimmed);
  const markerIndex = raw.indexOf("--- Node raw JSON ---");
  if (markerIndex !== -1) {
    const lineEnd = raw.indexOf("\n", markerIndex);
    const rest = raw.slice(lineEnd + 1);
    const summaryStart = rest.indexOf("\n--- ");
    const jsonStr = summaryStart !== -1 ? rest.slice(0, summaryStart) : rest;
    return JSON.parse(jsonStr.trim());
  }

  const firstBrace = raw.indexOf("{");
  if (firstBrace !== -1) {
    let depth = 0;
    for (let i = firstBrace; i < raw.length; i++) {
      if (raw[i] === "{") depth++;
      else if (raw[i] === "}") {
        depth--;
        if (depth === 0) return JSON.parse(raw.slice(firstBrace, i + 1));
      }
    }
  }
  throw new Error("Could not parse JSON input.");
}

function processNode(jsonData, targetNodeId) {
  let root = jsonData.document ? jsonData.document : jsonData;
  if (targetNodeId) {
    const found = findNodeById(root, targetNodeId);
    if (!found) throw new Error(`Node not found: ${targetNodeId}`);
    root = found;
  }

  console.log("=== Figma -> CSS Translator ===");
  console.log("Implicit rule: set global box-sizing: border-box in your app.");
  console.log("");
  console.log(translateNode(root, 0, null).join("\n"));
  console.log("---");
  console.log(
    `Stats: total ${stats.total} | auto-layout ${stats.withAutoLayout} | text ${stats.withText} | warnings ${stats.warnings}`
  );
  if (warnings.length > 0) {
    console.log("\nWarnings:");
    warnings.forEach((w, idx) => console.log(`${idx + 1}. ${w}`));
  }
}

function main() {
  const filePath = process.argv[2];
  const targetNodeId = process.argv[3];

  if (!filePath || filePath === "-") {
    const chunks = [];
    process.stdin.setEncoding("utf-8");
    process.stdin.on("data", (chunk) => chunks.push(chunk));
    process.stdin.on("end", () => {
      const data = extractJson(chunks.join(""));
      processNode(data, targetNodeId);
    });
    return;
  }

  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    console.error(`File not found: ${abs}`);
    process.exit(1);
  }
  const data = extractJson(fs.readFileSync(abs, "utf-8"));
  processNode(data, targetNodeId);
}

main();
