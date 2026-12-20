import React from "react";
import { HudIcon } from "./GameIcons";

export interface WaveBannerData {
  id: number;
  kind: "wave" | "boss" | "perfect";
  title: string;
  subtitle: string;
}

interface WaveBannerProps {
  banner: WaveBannerData | null;
}

export const WaveBanner: React.FC<WaveBannerProps> = ({ banner }) => {
  if (!banner) return null;

  return (
    <div key={banner.id} className={`wave-banner kind-${banner.kind}`} role="status" aria-live="polite">
      <div className="wave-banner-ornament left" />
      <div className="wave-banner-inner">
        <div className="wave-banner-title">
          {banner.kind === "boss" && <HudIcon name="boss" size={18} />}
          <span>{banner.title}</span>
          {banner.kind === "boss" && <HudIcon name="boss" size={18} />}
        </div>
        <div className="wave-banner-sub">{banner.subtitle}</div>
      </div>
      <div className="wave-banner-ornament right" />
    </div>
  );
};
