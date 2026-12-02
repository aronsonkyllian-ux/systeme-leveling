import { AppShell } from "@/components/app-shell";

export function generateStaticParams() {
  return [
    { slug: [] },
    { slug: ["quetes"] },
    { slug: ["sport"] },
    { slug: ["routine"] },
    { slug: ["lecture"] },
    { slug: ["argent"] },
    { slug: ["rapport"] },
    { slug: ["vinted"] },
    { slug: ["principale"] },
    { slug: ["reglages"] },
  ];
}

export default function Page() {
  return <AppShell />;
}
