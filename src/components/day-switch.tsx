"use client";

import { Button } from "@/components/ui/button";
import { useGame } from "@/components/game-provider";
import { addDays } from "@/lib/dates";

export function DaySwitch() {
  const game = useGame();
  const yesterday = addDays(game.today, -1);
  const allowYesterday = yesterday >= game.state.player.startedOn;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant={game.viewDate === game.today ? "default" : "outline"}
        className="h-11"
        onClick={() => game.setViewDate(game.today)}
      >
        Aujourd&apos;hui
      </Button>
      {allowYesterday ? (
        <Button
          type="button"
          variant={game.viewDate === yesterday ? "default" : "outline"}
          className="h-11"
          onClick={() => game.setViewDate(yesterday)}
        >
          Hier
        </Button>
      ) : null}
    </div>
  );
}
