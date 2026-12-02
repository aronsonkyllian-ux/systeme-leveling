"use client";

import { Button } from "@/components/ui/button";
import { useGame } from "@/components/game-provider";
import { useGo } from "@/components/go-context";
import { formatMonth } from "@/lib/dates";
import { RANK_TITLES } from "@/lib/game";

export function SystemPopups() {
  const game = useGame();
  const go = useGo();
  const modal = game.modals[0];

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex flex-col items-center gap-2 px-3 md:left-60">
        {game.toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            className="sys-panel sys-modal pointer-events-auto w-full max-w-md text-left"
            onClick={() => game.dismissToast(toast.id)}
          >
            <p className="sys-kicker">[ {toast.kicker} ]</p>
            <p className="mt-1 font-semibold">{toast.title}</p>
            <p className="text-sm text-sys-dim">{toast.detail}</p>
          </button>
        ))}
      </div>

      {game.levelUp ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-[#02040acc] px-4">
          <div className="sys-panel sys-panel-gold sys-modal w-full max-w-md text-center">
            <span className="sys-corner tl" />
            <span className="sys-corner tr" />
            <span className="sys-corner bl" />
            <span className="sys-corner br" />
            <p className="sys-kicker">[ notification du système ]</p>
            <h2 className="mt-4 text-4xl font-bold tracking-[0.16em] text-sys-gold sm:text-5xl">LEVEL UP !</h2>
            <p className="sys-rank mt-5 text-7xl text-white">{game.levelUp.to}</p>
            <p className="sys-kicker mt-2">Niveau</p>
            <p className="mt-4 text-sm text-sys-dim">
              {game.levelUp.from} → {game.levelUp.to}
            </p>
            {game.levelUp.fromRank !== game.levelUp.toRank ? (
              <p className="mt-3 text-lg">
                Promotion : rang {game.levelUp.fromRank} → rang {game.levelUp.toRank}
                <span className="mt-1 block text-sm text-sys-dim">{RANK_TITLES[game.levelUp.toRank]}</span>
              </p>
            ) : (
              <p className="mt-3 text-sm text-sys-dim">Le Système reconnaît ta progression.</p>
            )}
            <Button className="mt-6 h-11 w-full" onClick={game.dismissLevelUp}>
              Continuer
            </Button>
          </div>
        </div>
      ) : null}

      {modal ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-[#02040acc] px-4">
          <div className={`sys-panel sys-modal w-full max-w-md ${modal.type === "penalty" ? "sys-panel-danger" : ""}`}>
            <span className="sys-corner tl" />
            <span className="sys-corner tr" />
            <span className="sys-corner bl" />
            <span className="sys-corner br" />
            {modal.type === "daily" ? (
              <>
                <p className="sys-kicker">[ quête quotidienne ]</p>
                <h2 className="sys-title mt-2 text-2xl">Les quêtes du jour sont prêtes.</h2>
                <p className="mt-3 text-sm leading-6 text-sys-dim">
                  Sport, routine du matin, lecture, argent, Vinted. Les quêtes obligatoires ferment la journée et
                  nourrissent ta série. Accomplis-les avant minuit.
                </p>
                <Button className="mt-5 h-11 w-full" onClick={() => game.dismissModal(modal.id)}>
                  Accepter
                </Button>
              </>
            ) : null}
            {modal.type === "penalty" ? (
              <>
                <p className="sys-kicker text-sys-danger">[ zone de pénalité ]</p>
                <h2 className="sys-title mt-2 text-2xl">Les quêtes d&apos;hier sont restées ouvertes.</h2>
                <p className="mt-3 text-sm leading-6 text-sys-dim">
                  Ce n&apos;est pas une sentence. Le Système te laisse la journée. Si tu as simplement oublié de
                  cocher, valide hier. Sinon, reprends aujourd&apos;hui : une série se reconstruit.
                </p>
                <div className="mt-5 grid gap-2">
                  <Button
                    className="h-11"
                    onClick={() => {
                      game.dismissModal(modal.id, "yesterday");
                      go("/quetes");
                    }}
                  >
                    Valider hier
                  </Button>
                  <Button variant="outline" className="h-11" onClick={() => game.dismissModal(modal.id)}>
                    Reprendre aujourd&apos;hui
                  </Button>
                </div>
              </>
            ) : null}
            {modal.type === "report" ? (
              <>
                <p className="sys-kicker">[ rapport mensuel ]</p>
                <h2 className="sys-title mt-2 text-2xl">Le bilan de {formatMonth(modal.month)} est prêt.</h2>
                <p className="mt-3 text-sm leading-6 text-sys-dim">
                  Totaux, dépenses évitables, plafonds dépassés et un rythme pour le mois qui commence.
                </p>
                <div className="mt-5 grid gap-2">
                  <Button
                    className="h-11"
                    onClick={() => {
                      game.dismissModal(modal.id, "report");
                      go("/rapport");
                    }}
                  >
                    Ouvrir le rapport
                  </Button>
                  <Button variant="outline" className="h-11" onClick={() => game.dismissModal(modal.id)}>
                    Plus tard
                  </Button>
                </div>
              </>
            ) : null}
            {modal.type === "main" ? (
              <>
                <p className="sys-kicker">[ quête principale terminée ]</p>
                <h2 className="sys-title mt-2 text-2xl">{modal.title}</h2>
                <p className="mt-3 text-sm text-sys-dim">+{modal.xp} XP. Le Système grave cette victoire.</p>
                <Button className="mt-5 h-11 w-full" onClick={() => game.dismissModal(modal.id)}>
                  Recevoir
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
