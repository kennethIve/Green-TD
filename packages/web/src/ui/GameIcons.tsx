import React from "react";
import type { TowerArchetype } from "@green-td/engine";

export function localizeAttackType(t: string): string {
  switch (t.toLowerCase()) {
    case "pierce":
      return "穿刺";
    case "magic":
      return "魔法";
    case "siege":
      return "攻城";
    case "chaos":
      return "混乱";
    case "hero":
      return "英雄";
    case "spells":
      return "法术";
    case "normal":
    default:
      return "普通";
  }
}

export function localizeArmorType(t: string): string {
  switch (t.toLowerCase()) {
    case "unarmored":
    case "none":
      return "无甲";
    case "light":
    case "small":
      return "轻甲";
    case "medium":
      return "中甲";
    case "heavy":
    case "large":
      return "重甲";
    case "fortified":
    case "fort":
      return "城甲";
    case "hero":
      return "英雄";
    default:
      return t;
  }
}

export type ActionIconName =
  | "build"
  | "blink"
  | "lumber"
  | "wave"
  | "focus"
  | "upgrade"
  | "sell"
  | "cancel"
  | "back"
  | "wish";

export type ResourceIconName = "gold" | "lumber" | "food";

export type HudIconName =
  | "speed"
  | "pause"
  | "play"
  | "soundOn"
  | "soundOff"
  | "help"
  | "lobby"
  | "boss"
  | "air"
  | "kills"
  | "towers"
  | "sword"
  | "shield";

interface IconProps {
  size?: number;
  className?: string;
}

export const ArchetypeIcon: React.FC<IconProps & { archetype: TowerArchetype }> = ({
  archetype,
  size = 22,
  className,
}) => {
  switch (archetype) {
    case "archer":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-ar" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path d="M5 19c2-7 7-12 14-14" stroke="url(#gi-ar)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M5 19l12-12M19 5l-5 1 4 4 1-5z" stroke="#fef3c7" strokeWidth="1.6" fill="#f59e0b" strokeLinejoin="round" />
          <path d="M6 16c3 1 5 3 6 6" stroke="#c89d46" strokeWidth="1.3" fill="none" opacity="0.85" />
        </svg>
      );
    case "frost":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-fr" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" stroke="url(#gi-fr)" strokeWidth="2" strokeLinecap="round" />
          <polygon points="12,7 16,12 12,17 8,12" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" />
        </svg>
      );
    case "lightning":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-lt" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="55%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          <polygon points="13.5,2 4,13 11,13 9.5,22 20,10.5 13,10.5" fill="url(#gi-lt)" stroke="#e0f2fe" strokeWidth="0.9" strokeLinejoin="round" />
        </svg>
      );
    case "flame":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-fl" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="60%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          <path d="M12 2c1 4 6 5.8 6 11a6 6 0 1 1-12 0c0-2.8 1.5-4.8 3-6.4-.2 1.8.8 3 1.7 3.2C10.5 6.8 11 4.2 12 2z" fill="url(#gi-fl)" stroke="#fed7aa" strokeWidth="0.8" />
          <path d="M12 11c.8 1.8 2.6 2.8 2.6 5a2.6 2.6 0 0 1-5.2 0c0-2 1.3-3.2 2.6-5z" fill="#fef08a" />
        </svg>
      );
    case "cannon":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-cn" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>
          <circle cx="10.5" cy="14" r="6.5" fill="url(#gi-cn)" stroke="#f2cf78" strokeWidth="1.2" />
          <path d="M14.5 9.5l3-3 1.8 1.8-3 3" fill="#b45309" stroke="#fde68a" strokeWidth="0.9" />
          <path d="M18.5 5.2l1.6-2M20.2 6.8l2.1-.3M16.5 4.2l-.3-2" stroke="#facc15" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="8.5" cy="11.8" r="1.4" fill="#f8fafc" opacity="0.5" />
        </svg>
      );
    case "aura":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="#2dd4bf" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#fde68a" strokeWidth="1.3" />
          <polygon points="12,3.5 14.2,9.8 20.5,12 14.2,14.2 12,20.5 9.8,14.2 3.5,12 9.8,9.8" fill="#5eead4" stroke="#ecfeff" strokeWidth="0.7" />
        </svg>
      );
    case "hero":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-hr" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path d="M3.5 17L5.5 7l4.2 4.5L12 5l2.3 6.5L18.5 7l2 10H3.5z" fill="url(#gi-hr)" stroke="#fef9c3" strokeWidth="1" strokeLinejoin="round" />
          <rect x="4" y="17.5" width="16" height="2.6" rx="1" fill="#d97706" stroke="#fde68a" strokeWidth="0.8" />
          <circle cx="12" cy="13.8" r="1.4" fill="#34d399" />
        </svg>
      );
    case "wish":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <radialGradient id="gi-ws" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#d1fae5" />
              <stop offset="55%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#064e3b" />
            </radialGradient>
          </defs>
          <circle cx="12" cy="12" r="7.5" fill="url(#gi-ws)" stroke="#f2cf78" strokeWidth="1.5" />
          <path d="M7.5 14c1.5-5 7.5-7 9-4-1.5 1-3 2-3.5 4-.5 2 1.2 2.5 2.5 2-2.2 2-6.5 1.5-8-2z" fill="#fef08a" opacity="0.9" />
          <circle cx="9.8" cy="8.8" r="1.2" fill="#ffffff" opacity="0.7" />
        </svg>
      );
    case "melee":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-ml" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#f87171" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
          </defs>
          <path d="M5 19L18.5 5.5 20 4l-1.5 1.5L15 5l-9 9M5 19l-2-2M7 17l-2 2" stroke="url(#gi-ml)" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M19 19L5.5 5.5 4 4l1.5 1.5L9 5l9 9M19 19l2-2" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
          <circle cx="12" cy="12" r="2.2" fill="#facc15" stroke="#7f1d1d" strokeWidth="0.9" />
        </svg>
      );
    case "magic":
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-mg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#cffafe" />
              <stop offset="55%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
          </defs>
          <polygon points="12,2.5 18.5,11 12,21.5 5.5,11" fill="url(#gi-mg)" stroke="#ccfbf1" strokeWidth="1" />
          <polygon points="12,5.5 15.5,11 12,17.5 8.5,11" fill="#99f6e4" opacity="0.55" />
        </svg>
      );
  }
};

export const ActionIcon: React.FC<IconProps & { name: ActionIconName }> = ({
  name,
  size = 22,
  className,
}) => {
  switch (name) {
    case "build":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="5" width="12" height="5.5" rx="1" fill="#d4a446" stroke="#fef3c7" strokeWidth="1" transform="rotate(-38 10 8)" />
          <path d="M11 10l8.5 8.5-2 2L9 12z" fill="#7c4a1f" stroke="#c89d46" strokeWidth="0.9" />
        </svg>
      );
    case "blink":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="#38bdf8" strokeWidth="1.4" opacity="0.8" />
          <polygon points="12,2 14.5,9.5 22,12 14.5,14.5 12,22 9.5,14.5 2,12 9.5,9.5" fill="#7dd3fc" stroke="#f0f9ff" strokeWidth="0.8" />
        </svg>
      );
    case "lumber":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,2 18.5,11 15,11 20,17.5 4,17.5 9,11 5.5,11" fill="#22c55e" stroke="#bbf7d0" strokeWidth="0.9" strokeLinejoin="round" />
          <rect x="10.2" y="17.5" width="3.6" height="4.5" fill="#7c4a1f" />
        </svg>
      );
    case "wave":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 17c4 0 6-6 12-9l3.5-2v12L16 16c-6-3-8 1-12 1z" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M19.5 8.5c1.5 1.8 1.5 5.2 0 7" stroke="#fef08a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "focus":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" fill="none" stroke="#4ade80" strokeWidth="1.7" />
          <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="#86efac" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="#facc15" />
        </svg>
      );
    case "upgrade":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3l7.5 8h-4.5v9h-6v-9H4.5L12 3z" fill="#facc15" stroke="#fef9c3" strokeWidth="1" strokeLinejoin="round" />
          <path d="M7.5 19.5h9" stroke="#d97706" strokeWidth="1.6" />
        </svg>
      );
    case "sell":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#eab308" stroke="#fef08a" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="6" fill="none" stroke="#92400e" strokeWidth="1.2" />
          <text x="12" y="15.5" textAnchor="middle" fill="#451a03" fontSize="10" fontWeight="900" fontFamily="serif">G</text>
        </svg>
      );
    case "cancel":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="#f87171" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case "back":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M9 5L4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="#f2cf78" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "wish":
      return <ArchetypeIcon archetype="wish" size={size} className={className} />;
  }
};

export const ResourceIcon: React.FC<IconProps & { name: ResourceIconName }> = ({
  name,
  size = 15,
  className,
}) => {
  if (name === "gold") {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="ri-g" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="55%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#854d0e" />
          </radialGradient>
        </defs>
        <circle cx="8" cy="8" r="6.8" fill="url(#ri-g)" stroke="#fde68a" strokeWidth="0.9" />
        <polygon points="8,4 10.5,8 8,12 5.5,8" fill="#fef08a" opacity="0.65" />
      </svg>
    );
  }
  if (name === "lumber") {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
        <polygon points="8,1.5 13,7.5 10.2,7.5 14,12 2,12 5.8,7.5 3,7.5" fill="#22c55e" stroke="#86efac" strokeWidth="0.7" />
        <rect x="6.7" y="12" width="2.6" height="3" fill="#8b5a2b" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
      <circle cx="8" cy="5.2" r="2.7" fill="#dbeafe" stroke="#60a5fa" strokeWidth="0.7" />
      <path d="M3 14c0-2.9 2.2-4.8 5-4.8s5 1.9 5 4.8H3z" fill="#93c5fd" stroke="#dbeafe" strokeWidth="0.7" />
    </svg>
  );
};

export const HudIcon: React.FC<IconProps & { name: HudIconName }> = ({
  name,
  size = 14,
  className,
}) => {
  switch (name) {
    case "speed":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M2 3l6 5-6 5V3zm6 0l6 5-6 5V3z" fill="currentColor" />
        </svg>
      );
    case "pause":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <rect x="3" y="2.5" width="3.6" height="11" rx="0.8" fill="currentColor" />
          <rect x="9.4" y="2.5" width="3.6" height="11" rx="0.8" fill="currentColor" />
        </svg>
      );
    case "play":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M4 2.5l9.5 5.5L4 13.5V2.5z" fill="currentColor" />
        </svg>
      );
    case "soundOn":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M2 6h3l4-3.5v11L5 10H2V6z" fill="currentColor" />
          <path d="M11.2 5.2a4 4 0 0 1 0 5.6M13 3.2a6.6 6.6 0 0 1 0 9.6" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "soundOff":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M2 6h3l4-3.5v11L5 10H2V6z" fill="currentColor" opacity="0.6" />
          <path d="M11 6l3.5 4M14.5 6L11 10" stroke="#f87171" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "help":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <text x="8" y="11.3" textAnchor="middle" fill="currentColor" fontSize="9.5" fontWeight="800">?</text>
        </svg>
      );
    case "lobby":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M2 7.5L8 2.5l6 5v6H9.8V9.8H6.2v3.7H2v-6z" fill="currentColor" />
        </svg>
      );
    case "boss":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M8 1.5C4.5 1.5 2.5 4 2.5 7c0 2 1 3.3 2 4v2.2h7V11c1-.7 2-2 2-4 0-3-2-5.5-5.5-5.5z" fill="#fca5a5" stroke="#991b1b" strokeWidth="0.9" />
          <circle cx="6" cy="7" r="1.2" fill="#450a0a" />
          <circle cx="10" cy="7" r="1.2" fill="#450a0a" />
        </svg>
      );
    case "air":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M1.5 9c3.5-4.5 6.5-4.5 6.5-1 0-3.5 3-3.5 6.5 1-3 .2-4.8 1.5-6.5 4-1.7-2.5-3.5-3.8-6.5-4z" fill="#7dd3fc" stroke="#0369a1" strokeWidth="0.7" />
        </svg>
      );
    case "kills":
    case "sword":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M3 13l8.5-8.5 1.5-1.5-1.5 1.5-2-2M3 13l-1 1M4.8 11.2L3 9.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "shield":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M8 1.8l5.5 2v4.3c0 3.3-2.3 5.4-5.5 6.4-3.2-1-5.5-3.1-5.5-6.4V3.8L8 1.8z" fill="currentColor" opacity="0.88" />
        </svg>
      );
    case "towers":
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" className={className} aria-hidden="true">
          <path d="M4 14V5h2V3h1.3v2h1.4V3H10v2h2v9H4z" fill="currentColor" />
        </svg>
      );
  }
};
