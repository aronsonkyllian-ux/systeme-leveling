import { AppShell } from "@/components/app-shell";

export function generateStaticParams() {
  return [
    { slug: [] },
    { slug: ["budget"] },
    { slug: ["projets"] },
    { slug: ["portefeuille"] },
    { slug: ["versements"] },
    { slug: ["perso"] },
    { slug: ["reglages"] },
    { slug: ["argent"] },
    { slug: ["crypto"] },
  ];
}

export default function Page() {
  return <AppShell />;
}
