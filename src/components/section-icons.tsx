import {
  BookOpen,
  Brain,
  Coins,
  Dumbbell,
  Droplets,
  Headphones,
  LineChart,
  MessageCircle,
  Package,
  PiggyBank,
  Radar,
  Receipt,
  Rocket,
  ScrollText,
  Smartphone,
  Sparkles,
  Store,
  SunMedium,
  Target,
  Timer,
  Wallet,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { ID, type Quest } from "@/lib/types";

const BY_QUEST: Record<string, ReactNode> = {
  [ID.pompes]: <Dumbbell />,
  [ID.abdos]: <Zap />,
  [ID.jambes]: <Dumbbell />,
  [ID.etirements]: <Timer />,
  [ID.shaker]: <Droplets />,
  [ID.lever]: <SunMedium />,
  [ID.eau]: <Droplets />,
  [ID.telephone]: <Smartphone />,
  [ID.exos]: <Dumbbell />,
  [ID.lectureRoutine]: <BookOpen />,
  [ID.minutes]: <BookOpen />,
  [ID.podcast]: <Headphones />,
  [ID.depenses]: <Receipt />,
  [ID.publier]: <Rocket />,
  [ID.remonter]: <Sparkles />,
  [ID.messages]: <MessageCircle />,
  [ID.colis]: <Package />,
  [ID.gains]: <Coins />,
};

const BY_MODULE: Record<string, ReactNode> = {
  sport: <Dumbbell />,
  routine: <SunMedium />,
  lecture: <BookOpen />,
  podcast: <Headphones />,
  argent: <Wallet />,
  vinted: <Store />,
  principale: <Target />,
  custom: <Sparkles />,
};

export function iconForQuest(quest: Pick<Quest, "id" | "module">): ReactNode {
  return BY_QUEST[quest.id] ?? BY_MODULE[quest.module] ?? <Sparkles />;
}

const BY_KICKER: { pattern: RegExp; icon: ReactNode }[] = [
  { pattern: /radar|verdict|veto/i, icon: <Radar /> },
  { pattern: /podcast|écout/i, icon: <Headphones /> },
  { pattern: /crypto|eth|investi|journal/i, icon: <Coins /> },
  { pattern: /vinted|business|boutique/i, icon: <Store /> },
  { pattern: /entraînement|sport|séance|récupération|blocs/i, icon: <Dumbbell /> },
  { pattern: /routine|matin/i, icon: <SunMedium /> },
  { pattern: /épargne|objectif/i, icon: <PiggyBank /> },
  { pattern: /rapport|catégorie|évitable|attendre/i, icon: <LineChart /> },
  { pattern: /argent|revenu|dépenses|charges|plafonds|salaire/i, icon: <Wallet /> },
  { pattern: /principale|année/i, icon: <Target /> },
  { pattern: /lecture|livre/i, icon: <BookOpen /> },
  { pattern: /quête|quotidien|tableau/i, icon: <ScrollText /> },
  { pattern: /progression/i, icon: <Brain /> },
];

export function iconForKicker(kicker?: string): ReactNode {
  if (!kicker) return null;
  return BY_KICKER.find((item) => item.pattern.test(kicker))?.icon ?? <Sparkles />;
}

export function QuestIcon({ quest, className }: { quest: Pick<Quest, "id" | "module">; className?: string }) {
  return (
    <span className={cn("sys-icon sys-icon-sm", className)} aria-hidden="true">
      {iconForQuest(quest)}
    </span>
  );
}
