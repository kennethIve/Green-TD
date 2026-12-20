import React from "react";
import type { TowerArchetype } from "@green-td/engine";
import { ArchetypeIcon, HudIcon } from "./GameIcons";

export type PortraitKind = "builder" | "tower" | "creep" | "boss";

interface UnitPortraitProps {
  kind: PortraitKind;
  archetype?: TowerArchetype;
  color: string;
  tier?: number;
  isFlying?: boolean;
  label?: string;
}

const ROMAN_TIERS = ["", "I", "II", "III", "IV"];

export const UnitPortrait: React.FC<UnitPortraitProps> = ({
  kind,
  archetype,
  color,
  tier = 0,
  isFlying = false,
  label,
}) => {
  const safeId = `up-${kind}-${archetype ?? "x"}-${color.replace(/[^a-zA-Z0-9]/g, "")}`;
  const clampedTier = Math.max(0, Math.min(4, tier));

  return (
    <div className={`portrait-frame kind-${kind}`}>
      <svg viewBox="0 0 80 80" className="portrait-art" aria-hidden="true">
        <defs>
          <radialGradient id={`${safeId}-bg`} cx="50%" cy="32%" r="68%">
            <stop offset="0%" stopColor={color} stopOpacity="0.62" />
            <stop offset="60%" stopColor="#1c232d" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#0a0d12" stopOpacity="1" />
          </radialGradient>
          <linearGradient id={`${safeId}-rim`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f8e19d" />
            <stop offset="50%" stopColor="#b8892e" />
            <stop offset="100%" stopColor="#5e4110" />
          </linearGradient>
        </defs>

        {/* Recessed medallion background */}
        <rect x="2" y="2" width="76" height="76" rx="4" fill={`url(#${safeId}-bg)`} stroke={`url(#${safeId}-rim)`} strokeWidth="2.5" />
        <rect x="6" y="6" width="68" height="68" rx="2" fill="none" stroke="rgba(255,232,168,0.22)" strokeWidth="1" />

        {/* Subtle arcane sun-rays behind silhouette */}
        {kind === "boss" && (
          <g stroke="#ef4444" strokeWidth="1.4" opacity="0.45">
            <line x1="40" y1="8" x2="40" y2="72" />
            <line x1="8" y1="40" x2="72" y2="40" />
            <line x1="17" y1="17" x2="63" y2="63" />
            <line x1="63" y1="17" x2="17" y2="63" />
          </g>
        )}

        {/* Hex crest centerpiece */}
        <polygon
          points="40,11 65,25.5 65,54.5 40,69 15,54.5 15,25.5"
          fill="rgba(10,14,19,0.55)"
          stroke={kind === "boss" ? "#f87171" : "#d4a446"}
          strokeWidth="1.8"
        />

        {kind === "builder" && (
          <g>
            {/* Hooded Guardian silhouette */}
            <path d="M26 60c0-13 5-20 14-20s14 7 14 20H26z" fill={color} stroke="#f2cf78" strokeWidth="1.2" />
            <circle cx="40" cy="34" r="9.5" fill="#18202b" stroke="#f2cf78" strokeWidth="1.4" />
            <path d="M29 36c2-11 7-15 11-17 4 2 9 6 11 17-3-3-7-4-11-4s-8 1-11 4z" fill={color} opacity="0.9" />
            <circle cx="36.5" cy="34" r="1.7" fill="#67e8f9" />
            <circle cx="43.5" cy="34" r="1.7" fill="#67e8f9" />
            <ellipse cx="40" cy="21" rx="11" ry="3" fill="none" stroke="#fde047" strokeWidth="1.6" />
          </g>
        )}

        {kind === "creep" && (
          <g>
            {isFlying ? (
              <path d="M16 40c9-13 18-13 24-4 6-9 15-9 24 4-9 1-16 5-24 14-8-9-15-13-24-14z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.4" />
            ) : (
              <>
                <path d="M26 59c0-11 6-16 14-16s14 5 14 16H26z" fill={color} stroke="#d6d0be" strokeWidth="1.2" />
                <circle cx="40" cy="34" r="9" fill="#d6c7b2" stroke="#57534e" strokeWidth="1.2" />
                <path d="M32 30l-3-7 7 4M48 30l3-7-7 4" fill="#fef3c7" stroke="#44403c" strokeWidth="1" />
                <circle cx="37" cy="34" r="1.5" fill="#1c1917" />
                <circle cx="43" cy="34" r="1.5" fill="#1c1917" />
              </>
            )}
          </g>
        )}

        {kind === "boss" && (
          <g>
            <circle cx="40" cy="40" r="18" fill="#7f1d1d" stroke="#facc15" strokeWidth="1.6" opacity="0.85" />
            <path d="M26 57c1-12 6-16 14-16s13 4 14 16H26z" fill="#450a0a" stroke="#f87171" strokeWidth="1.2" />
            <path d="M30 33c0-7 4.5-11 10-11s10 4 10 11v7H30v-7z" fill="#fca5a5" stroke="#7f1d1d" strokeWidth="1.2" />
            <path d="M28 28l-6-10 10 5M52 28l6-10-10 5" fill="#fde68a" stroke="#92400e" strokeWidth="1" />
            <circle cx="36" cy="33" r="2" fill="#450a0a" />
            <circle cx="44" cy="33" r="2" fill="#450a0a" />
          </g>
        )}

        {/* Corner filigree */}
        <path d="M6 16V6h10M74 16V6H64M6 64v10h10M74 64v10H64" fill="none" stroke="#f2cf78" strokeWidth="1.4" opacity="0.7" />
      </svg>

      {kind === "tower" && archetype && (
        <div className="portrait-icon-overlay">
          <ArchetypeIcon archetype={archetype} size={36} />
        </div>
      )}

      {kind === "boss" && (
        <span className="portrait-badge boss">
          <HudIcon name="boss" size={11} />
          BOSS
        </span>
      )}

      {label && kind !== "boss" && <span className="portrait-badge">{label}</span>}

      {kind === "tower" && clampedTier > 0 && (
        <div className="portrait-tier-pips" title={`Tier ${ROMAN_TIERS[clampedTier]}`}>
          {Array.from({ length: clampedTier }).map((_, i) => (
            <span key={i} className={`tier-pip t${clampedTier}`} />
          ))}
        </div>
      )}
    </div>
  );
};
