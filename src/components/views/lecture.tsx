"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DaySwitch } from "@/components/day-switch";
import { useGame } from "@/components/game-provider";
import { Meter, SystemPanel } from "@/components/system-panel";
import { booksFinishedInYear, completionOn } from "@/lib/game";
import { nowStamp, uid } from "@/lib/dates";
import { ID, type Book } from "@/lib/types";

export function LectureView() {
  const game = useGame();
  const quest = game.state.quests.find((item) => item.id === ID.minutes && !item.deletedAt);
  const logged = quest ? completionOn(game.state, quest.id, game.viewDate)?.value ?? 0 : 0;
  const [minutes, setMinutes] = useState(String(logged || quest?.target || 20));
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const year = Number(game.today.slice(0, 4));
  const finishedYear = booksFinishedInYear(game.state, year);
  const goal = game.state.settings.yearlyBookGoal;
  const books = game.state.books.filter((book) => !book.deletedAt);

  function saveMinutes() {
    const value = Math.max(0, Math.round(Number(minutes.replace(",", ".")) || 0));
    game.logMinutes(value);
  }

  function addBook(status: Book["status"]) {
    const clean = title.trim();
    if (!clean) return;
    game.saveBook({
      id: uid(),
      title: clean,
      author: author.trim(),
      status,
      finishedOn: status === "termine" ? game.viewDate : null,
      updatedAt: nowStamp(),
      deletedAt: null,
    });
    setTitle("");
    setAuthor("");
  }

  function setStatus(book: Book, status: Book["status"]) {
    game.saveBook({
      ...book,
      status,
      finishedOn: status === "termine" ? book.finishedOn ?? game.today : book.finishedOn,
      updatedAt: nowStamp(),
    });
  }

  return (
    <div className="grid gap-4">
      <SystemPanel kicker="lecture / apprentissage" title="Le temps qui compte">
        <DaySwitch />
        {quest ? (
          <>
            <p className="mt-3 text-sm text-sys-dim">
              Objectif du jour : {quest.target ?? 20} minutes. À partir de 10 minutes, la case de la routine se coche.
            </p>
            <div className="mt-3">
              <Meter value={logged} max={quest.target || 20} label="Minutes de lecture" />
              <p className="mt-1 text-xs text-sys-dim">{logged} min enregistrées pour cette journée.</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Input className="w-28" inputMode="numeric" value={minutes} onChange={(event) => setMinutes(event.target.value)} aria-label="Minutes" />
              <span className="text-sm text-sys-dim">minutes</span>
              <Button className="h-11" onClick={saveMinutes}>Enregistrer</Button>
              {quest.progressive ? (
                <Button variant="secondary" className="h-11" onClick={() => game.raiseTarget(quest.id)}>
                  Relever l&apos;objectif
                </Button>
              ) : null}
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-sys-dim">La quête de lecture a été retirée. Tu peux la restaurer dans les réglages.</p>
        )}
      </SystemPanel>
      <SystemPanel kicker="bibliothèque" title={`${finishedYear} / ${goal} livres en ${year}`}>
        <Meter value={finishedYear} max={goal} label="Livres de l'année" />
        <p className="mt-2 text-sm text-sys-dim">
          Le compteur repart en janvier. La quête principale, elle, court jusqu&apos;au 31 décembre 2027.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Titre du livre" aria-label="Titre du livre" />
          <Input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Auteur" aria-label="Auteur" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button className="h-11" onClick={() => addBook("en_cours")}>En cours</Button>
          <Button variant="outline" className="h-11" onClick={() => addBook("a_lire")}>À lire</Button>
          <Button variant="secondary" className="h-11" onClick={() => addBook("termine")}>Déjà terminé</Button>
        </div>
        <div className="mt-4">
          {books.length === 0 ? <p className="text-sm text-sys-dim">Aucun livre pour l&apos;instant.</p> : null}
          {books
            .slice()
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map((book) => (
              <div key={book.id} className="sys-row">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{book.title}</p>
                  <p className="text-xs text-sys-dim">
                    {book.author || "Auteur non précisé"} · {book.status === "termine" ? `Terminé${book.finishedOn ? ` le ${book.finishedOn}` : ""}` : book.status === "en_cours" ? "En cours" : "À lire"}
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  {book.status !== "termine" ? (
                    <Button className="h-10" onClick={() => setStatus(book, "termine")}>Terminer</Button>
                  ) : (
                    <Button variant="outline" className="h-10" onClick={() => setStatus(book, "en_cours")}>Rouvrir</Button>
                  )}
                  <Button variant="ghost" className="h-10" onClick={() => game.deleteBook(book.id)}>Retirer</Button>
                </div>
              </div>
            ))}
        </div>
        <label className="mt-4 grid max-w-xs gap-1.5">
          <span className="sys-kicker">Objectif de l&apos;année</span>
          <Input
            inputMode="numeric"
            defaultValue={goal}
            key={goal}
            onBlur={(event) => game.setYearlyBookGoal(Number(event.target.value) || goal)}
          />
        </label>
      </SystemPanel>
    </div>
  );
}
