export type PodcastCategory = "money" | "business" | "mindset" | "productivity" | "health" | "culture";

export interface PodcastShow {
  name: string;
  /** Page de la chaîne YouTube du podcast. */
  youtube: string;
  /** Page du podcast sur Amazon Music, quand elle existe. */
  amazon: string | null;
}

export interface PodcastEpisode {
  /** Identifiant de la vidéo YouTube, aussi utilisé comme identifiant de l'épisode. */
  id: string;
  show: string;
  category: PodcastCategory;
  title: string;
  minutes: number;
  why: string;
  youtube: string;
}

export const CATEGORY_LABELS: Record<PodcastCategory, string> = {
  money: "Argent et investissement",
  business: "Business",
  mindset: "Mental et discipline",
  productivity: "Concentration et décisions",
  health: "Santé et sport",
  culture: "Culture et sciences",
};

// Chaque épisode est une vidéo YouTube réelle, vérifiée (titre et durée lus sur la page de la vidéo).
// Les liens Amazon Music renvoient vers la page du podcast, pas vers l'épisode.
export const SHOWS: Record<string, PodcastShow> = {
  "martingale": { name: "La Martingale", youtube: "https://www.youtube.com/@lamartingalemedia", amazon: "https://music.amazon.fr/podcasts/1673459d-28f9-43d4-8346-72562c328248/la-martingale" },
  "cmv": { name: "Change ma vie", youtube: "https://www.youtube.com/@ChangeMaVie", amazon: null },
  "science": { name: "Science Étonnante", youtube: "https://www.youtube.com/@ScienceEtonnante", amazon: null },
  "vie20": { name: "La Vie en 2.0", youtube: "https://www.youtube.com/@LaVieEn2.0", amazon: null },
  "gdiy": { name: "Génération Do It Yourself", youtube: "https://www.youtube.com/channel/UCQ1ffXBtmuSbSxmaM363-eA", amazon: "https://music.amazon.fr/podcasts/29c130f8-57f3-4645-bc5a-e1f9b4bbf131/g%C3%A9n%C3%A9ration-do-it-yourself" },
  "laigneau": { name: "Le Podcast de Pauline Laigneau (Le Gratin)", youtube: "https://www.youtube.com/@paulinelaigneau", amazon: "https://music.amazon.fr/podcasts/df8a1c51-7f98-4ea1-8fdd-411ca8c6faf8/le-podcast-de-pauline-laigneau" },
  "csa": { name: "Choses à Savoir", youtube: "https://www.youtube.com/@podcastChosesaSavoir", amazon: null },
  "underscore": { name: "Underscore_", youtube: "https://www.youtube.com/@Underscore_", amazon: null },
};

export const EPISODES: PodcastEpisode[] = [
  { id: "dDrErI-dxsw", show: "martingale", category: "money", title: "L’enveloppe fiscale que tout le monde sous-estime - Marion Dewagenaere", minutes: 34, why: "L'assurance-vie est le placement préféré des Français : comprends comment elle marche vraiment et ce qu'elle t'apporte fiscalement.", youtube: "https://www.youtube.com/watch?v=dDrErI-dxsw" },
  { id: "uBW28rzDW6s", show: "laigneau", category: "health", title: "Sommeil : ce que la science dit vraiment (et que vous ne savez pas), avec Pierre-Alexis Geoffroy", minutes: 60, why: "Un psychiatre explique ce que dit la science sur le sommeil : la base de l'énergie, de la force et de la concentration.", youtube: "https://www.youtube.com/watch?v=uBW28rzDW6s" },
  { id: "iuU54cvgdQw", show: "cmv", category: "mindset", title: "Lecture vs. scrolling : qui gagne ?", minutes: 19, why: "Reprendre la main sur ton temps d'attention face au scroll : des clés concrètes, en 19 minutes.", youtube: "https://www.youtube.com/watch?v=iuU54cvgdQw" },
  { id: "VkF6DmM9Ln8", show: "martingale", category: "business", title: "S'enrichir avec Vinted - Marine Bibas", minutes: 64, why: "Acheter des objets de luxe sur Vinted pour les revendre avec une marge : repérer les bonnes affaires, directement utile pour ton business.", youtube: "https://www.youtube.com/watch?v=VkF6DmM9Ln8" },
  { id: "HJFk7D5Vufc", show: "science", category: "culture", title: "L'IA va-t-elle tuer les maths ? — L'interview d'Hugo Duminil-Copin", minutes: 41, why: "Un médaillé Fields explique comment l'IA transforme les mathématiques : de la culture scientifique à haut niveau.", youtube: "https://www.youtube.com/watch?v=HJFk7D5Vufc" },
  { id: "RPMdtO2AYcE", show: "vie20", category: "productivity", title: "Pourquoi les habitudes prennent le contrôle", minutes: 16, why: "Pourquoi les habitudes (scroll, grignotage) prennent le contrôle le soir, et comment en construire de meilleures.", youtube: "https://www.youtube.com/watch?v=RPMdtO2AYcE" },
  { id: "iOWBWJozWmA", show: "martingale", category: "money", title: "Épargne, impôts, couple : les choix les plus importants", minutes: 67, why: "Les grands choix d'argent à faire tôt (épargne, impôts, couple), pour ne pas les subir plus tard.", youtube: "https://www.youtube.com/watch?v=iOWBWJozWmA" },
  { id: "y1FLHvI2giE", show: "laigneau", category: "health", title: "Émilie Steinbach : Comment simplifier son alimentation pour mieux protéger sa santé", minutes: 63, why: "Une neuroscientifique explique comment simplifier son alimentation pour protéger sa santé.", youtube: "https://www.youtube.com/watch?v=y1FLHvI2giE" },
  { id: "VOfwda_VaAM", show: "cmv", category: "mindset", title: "Quand tu pars en spirale sur un problème", minutes: 25, why: "Comment ne pas partir en spirale quand une mauvaise nouvelle tombe : garder la tête froide pour mieux décider.", youtube: "https://www.youtube.com/watch?v=VOfwda_VaAM" },
  { id: "WJDGibYHFKg", show: "martingale", category: "business", title: "Burger King était condamné. Ils en ont fait une machine à cash.", minutes: 38, why: "Comment une marque jugée condamnée a été rachetée et relancée : une leçon de business en 38 minutes.", youtube: "https://www.youtube.com/watch?v=WJDGibYHFKg" },
  { id: "EWgTHGFVvmI", show: "science", category: "culture", title: "De quoi seront faites les batteries du futur ? [Le PEPR Batteries]", minutes: 56, why: "Ce que seront les batteries de demain : comprendre une technologie qui change l'énergie et les objets du quotidien.", youtube: "https://www.youtube.com/watch?v=EWgTHGFVvmI" },
  { id: "Mwzgew1HXYA", show: "laigneau", category: "productivity", title: "Ne déléguez jamais ces décisions à l’IA! Olivier Sibony expert en biais cognitifs et comportementaux", minutes: 62, why: "Un expert des biais cognitifs explique quelles décisions garder pour soi et comment mieux réfléchir à l'ère de l'IA.", youtube: "https://www.youtube.com/watch?v=Mwzgew1HXYA" },
  { id: "pWlXRDN-les", show: "martingale", category: "money", title: "Et si Warren Buffet était moins fort que les indices ? - Grégory Molinaro", minutes: 57, why: "Remet en question l'idée que les pros battent le marché : utile pour investir simplement, sans s'agiter.", youtube: "https://www.youtube.com/watch?v=pWlXRDN-les" },
  { id: "GNKVlBwb7g0", show: "laigneau", category: "health", title: "Vivre longtemps en bonne santé : que faut-il vraiment mettre dans son assiette? avec Anthony Berthou", minutes: 78, why: "Un nutritionniste, ancien sportif de haut niveau, sur ce qu'il faut mettre dans l'assiette pour vivre longtemps en forme.", youtube: "https://www.youtube.com/watch?v=GNKVlBwb7g0" },
  { id: "DdHkjG6oHng", show: "cmv", category: "mindset", title: "Les 3 erreurs face à la peur", minutes: 17, why: "Ce n'est pas la peur qui bloque, c'est la façon de la gérer : 3 erreurs à éviter pour passer à l'action.", youtube: "https://www.youtube.com/watch?v=DdHkjG6oHng" },
  { id: "iOfQjtYLhrs", show: "gdiy", category: "business", title: "D'équipière chez Mcdo à sa propre chaîne de burgers - Graffi Rathamohan de PNY", minutes: 76, why: "Du poste d'équipière en fast-food à sa propre chaîne de burgers : un parcours qui montre ce que valent la constance et le terrain.", youtube: "https://www.youtube.com/watch?v=iOfQjtYLhrs" },
  { id: "_oExGZxLHtM", show: "csa", category: "culture", title: "Vous ne voyez PAS la réalité", minutes: 3, why: "Trois minutes pour comprendre que nous ne voyons pas la réalité telle qu'elle est.", youtube: "https://www.youtube.com/watch?v=_oExGZxLHtM" },
  { id: "BxkkcXvaoRw", show: "vie20", category: "productivity", title: "Peut-on entraîner son cerveau à moins grignoter ?", minutes: 8, why: "La part automatique de nos envies : comprendre pour mieux résister aux distractions et au grignotage.", youtube: "https://www.youtube.com/watch?v=BxkkcXvaoRw" },
  { id: "iM816V2QtXY", show: "martingale", category: "money", title: "Les erreurs que font 90% des gens avec leurs cryptos - Julien Vallet", minutes: 68, why: "Les erreurs courantes quand on achète des cryptos : parfait pour ton suivi d'ETH.", youtube: "https://www.youtube.com/watch?v=iM816V2QtXY" },
  { id: "tG_FvZHwSyE", show: "laigneau", category: "health", title: "\"La société de confort nous endort\" Apprendre à se dépasser avec l’athlète Stéphanie Gicquel", minutes: 74, why: "Une athlète d'ultra-endurance raconte comment se dépasser : de quoi nourrir ta motivation sportive.", youtube: "https://www.youtube.com/watch?v=tG_FvZHwSyE" },
  { id: "-AozgANcDVU", show: "cmv", category: "mindset", title: "Le piège du FOMO", minutes: 19, why: "Le piège du FOMO : arrêter de se comparer pour choisir ce qui compte vraiment.", youtube: "https://www.youtube.com/watch?v=-AozgANcDVU" },
  { id: "pnvNUEh6J_A", show: "laigneau", category: "business", title: "Vendre Jimmy Fairly 150 M€… et tout recommencer à 40 ans avec Sacha Bostoni", minutes: 69, why: "Vendre sa marque 150 M€ puis recommencer à 40 ans : les décisions d'un entrepreneur qui construit une marque en ligne.", youtube: "https://www.youtube.com/watch?v=pnvNUEh6J_A" },
  { id: "Jjy3AeRHTDI", show: "laigneau", category: "culture", title: "Ce que l’on ne comprend pas sur l’addiction, avec Pr. Laurent Karila, psychiatre addictologue", minutes: 56, why: "Un psychiatre addictologue sur ce qu'on comprend mal des addictions : écrans, habitudes, volonté.", youtube: "https://www.youtube.com/watch?v=Jjy3AeRHTDI" },
  { id: "gW8Y3EK7PMM", show: "martingale", category: "money", title: "L’épargne des Français est-elle en danger ?", minutes: 52, why: "Un tour d'horizon des risques qui pèsent sur l'épargne des Français et de ce qu'on peut faire pour la protéger.", youtube: "https://www.youtube.com/watch?v=gW8Y3EK7PMM" },
  { id: "tPMdvMNzEu4", show: "vie20", category: "health", title: "L' Entraînement Fractionné de Haute Intensité", minutes: 10, why: "Le fractionné haute intensité expliqué simplement : utile pour ta séance du jour, en 10 minutes.", youtube: "https://www.youtube.com/watch?v=tPMdvMNzEu4" },
  { id: "Fyua55WqD4o", show: "cmv", category: "mindset", title: "Si tu veux lire plus", minutes: 20, why: "Retrouver du temps pour apprendre malgré le téléphone et la fatigue : petite méthode pour s'y tenir.", youtube: "https://www.youtube.com/watch?v=Fyua55WqD4o" },
  { id: "7Jk8FFFqLW0", show: "underscore", category: "culture", title: "Cette limite physique va faire tomber Nvidia", minutes: 45, why: "Une enquête tech sur les limites physiques de l'IA et les puces qui pourraient changer la donne.", youtube: "https://www.youtube.com/watch?v=7Jk8FFFqLW0" },
  { id: "uUTl3yLWSy8", show: "martingale", category: "money", title: "Crise de la dette : ce que vous devez faire avant qu’il soit trop tard - Marc Touati", minutes: 54, why: "Un économiste explique la dette de la France et ce que ça peut changer pour ton épargne.", youtube: "https://www.youtube.com/watch?v=uUTl3yLWSy8" },
  { id: "Aycahq5yGAs", show: "vie20", category: "health", title: "Tous savoir sur les omega 3 et leur complementation", minutes: 12, why: "Oméga 3 : à quoi ils servent pour le cerveau et le cœur, et comment en avoir assez.", youtube: "https://www.youtube.com/watch?v=Aycahq5yGAs" },
  { id: "YbDg5xSZaos", show: "csa", category: "money", title: "Pourquoi les riches deviennent-ils plus riches ?", minutes: 3, why: "Deux minutes pour comprendre les intérêts composés : pourquoi commencer à investir tôt change tout.", youtube: "https://www.youtube.com/watch?v=YbDg5xSZaos" },
];
