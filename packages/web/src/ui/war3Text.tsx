import React from "react";

/**
 * Ensures low-luminance Warcraft III color codes stay legible on dark stone HUD panels
 * while preserving the original hue.
 */
function brightenHexColor(hex6: string): string {
  const r = parseInt(hex6.slice(0, 2), 16);
  const g = parseInt(hex6.slice(2, 4), 16);
  const b = parseInt(hex6.slice(4, 6), 16);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum >= 120) return `#${hex6}`;
  const boost = lum < 25 ? 165 : (138 - lum) * 1.15;
  const nr = Math.min(255, Math.round(r + boost * 0.85));
  const ng = Math.min(255, Math.round(g + boost * 0.85));
  const nb = Math.min(255, Math.round(b + boost * 0.85));
  return `rgb(${nr}, ${ng}, ${nb})`;
}

/**
 * Renders Warcraft III color-coded strings (`|cAARRGGBB...|r` and `|n`).
 */
export function renderWar3Text(input: string): React.ReactNode {
  if (!input) return null;
  const normalized = input.replace(/\|n/gi, "\n");
  const nodes: React.ReactNode[] = [];
  const regex = /\|c([0-9a-fA-F]{8})([\s\S]*?)(\|r|\|R|$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(normalized.slice(lastIndex, match.index));
    }
    const rgb = match[1].slice(2);
    const text = match[2];
    nodes.push(
      <span key={key++} style={{ color: brightenHexColor(rgb) }}>
        {text}
      </span>
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }
  return nodes;
}

export function stripWar3Codes(input: string): string {
  return input
    .replace(/\|c[0-9a-fA-F]{8}/g, "")
    .replace(/\|r/gi, "")
    .replace(/\|n/gi, " ")
    .trim();
}
