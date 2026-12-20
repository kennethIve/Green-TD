import React from "react";
import type { GameMessage } from "@green-td/engine";
import { renderWar3Text } from "./war3Text";

interface CombatLogProps {
  messages: GameMessage[];
}

export const CombatLog: React.FC<CombatLogProps> = ({ messages }) => {
  const recent = messages.slice(-7);
  return (
    <div className="combat-log" id="combat-log">
      {recent.map((m) => (
        <div key={m.id} className={`combat-log-line ${m.kind}`}>
          {renderWar3Text(m.text)}
        </div>
      ))}
    </div>
  );
};
