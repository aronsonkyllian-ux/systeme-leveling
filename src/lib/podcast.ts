import { clearQuestDone, completionId, setQuestDone } from "@/lib/game";
import { EPISODES, SHOWS, type PodcastEpisode, type PodcastShow } from "@/lib/podcasts";
import { ID, type AppState, type PodcastLogEntry } from "@/lib/types";

export type CurrentPodcast =
  | { kind: "episode"; episode: PodcastEpisode; show: PodcastShow; replay: boolean }
  | { kind: "latest"; id: string; show: PodcastShow; showId: string };

function alive(state: AppState): PodcastLogEntry[] {
  return (state.podcastLog ?? []).filter((entry) => !entry.deletedAt);
}

export function listenedIds(state: AppState): Set<string> {
  return new Set(alive(state).filter((entry) => entry.status === "listened").map((entry) => entry.id));
}

export function skippedIds(state: AppState): Set<string> {
  return new Set(alive(state).filter((entry) => entry.status === "skipped").map((entry) => entry.id));
}

export function listenedCount(state: AppState): number {
  return alive(state).filter((entry) => entry.status === "listened").length;
}

/**
 * L'épisode à écouter maintenant : le premier de la liste qui n'a été ni écouté ni passé.
 * Quand tout a été vu, on repropose les épisodes passés (jamais un épisode déjà écouté),
 * puis le dernier épisode d'une émission, en alternant les émissions.
 */
export function currentPodcast(state: AppState): CurrentPodcast {
  const heard = listenedIds(state);
  const skipped = skippedIds(state);
  const fresh = EPISODES.find((episode) => !heard.has(episode.id) && !skipped.has(episode.id));
  if (fresh) return { kind: "episode", episode: fresh, show: SHOWS[fresh.show], replay: false };
  const again = EPISODES.find((episode) => !heard.has(episode.id));
  if (again) return { kind: "episode", episode: again, show: SHOWS[again.show], replay: true };
  const ids = Object.keys(SHOWS);
  const latestCount = alive(state).filter((entry) => entry.id.startsWith("show:")).length;
  const showId = ids[latestCount % ids.length];
  return { kind: "latest", id: `show:${showId}:${latestCount}`, show: SHOWS[showId], showId };
}

export function recentListened(state: AppState, limit = 5): { entry: PodcastLogEntry; title: string; show: string }[] {
  return alive(state)
    .filter((entry) => entry.status === "listened")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit)
    .map((entry) => {
      const episode = EPISODES.find((item) => item.id === entry.id);
      if (episode) return { entry, title: episode.title, show: SHOWS[episode.show].name };
      const showId = entry.id.split(":")[1];
      return { entry, title: "Dernier épisode", show: SHOWS[showId]?.name ?? "Podcast" };
    });
}

function upsert(list: PodcastLogEntry[], entry: PodcastLogEntry): PodcastLogEntry[] {
  return list.some((item) => item.id === entry.id)
    ? list.map((item) => (item.id === entry.id ? entry : item))
    : [...list, entry];
}

/** Valide « J'ai écouté » : l'épisode est noté, la quête du jour est faite. */
export function listenPodcast(state: AppState, id: string, date: string, now: string): AppState {
  const entry: PodcastLogEntry = { id, status: "listened", date, updatedAt: now, deletedAt: null };
  const next = { ...state, podcastLog: upsert(state.podcastLog ?? [], entry) };
  return setQuestDone(next, ID.podcast, date, null, now);
}

/** Passe un épisode : pas d'XP, il ne sera plus proposé avant la fin de la liste. */
export function skipPodcast(state: AppState, id: string, date: string, now: string): AppState {
  const entry: PodcastLogEntry = { id, status: "skipped", date, updatedAt: now, deletedAt: null };
  return { ...state, podcastLog: upsert(state.podcastLog ?? [], entry) };
}

/** Annule le dernier épisode écouté ce jour-là. La quête se rouvre s'il n'en reste aucun. */
export function undoPodcast(state: AppState, date: string, now: string): AppState {
  const last = alive(state)
    .filter((entry) => entry.status === "listened" && entry.date === date)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (!last) return state;
  const podcastLog = (state.podcastLog ?? []).map((entry) =>
    entry.id === last.id ? { ...entry, deletedAt: now, updatedAt: now } : entry,
  );
  const next = { ...state, podcastLog };
  const remaining = alive(next).some((entry) => entry.status === "listened" && entry.date === date);
  return remaining ? next : clearQuestDone(next, ID.podcast, date, now);
}

export function isPodcastDoneOn(state: AppState, date: string): boolean {
  return state.completions.some((item) => item.id === completionId(ID.podcast, date) && !item.deletedAt);
}
