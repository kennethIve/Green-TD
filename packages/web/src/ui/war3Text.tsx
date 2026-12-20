import React from "react";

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
    const rgb = match[1].slice(2); // skip alpha byte
    const text = match[2];
    // Boost very dark War3 colors slightly for legibility on dark stone HUD
    nodes.push(
      <span key={key++} style={{ color: `#${rgb}` }}>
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
