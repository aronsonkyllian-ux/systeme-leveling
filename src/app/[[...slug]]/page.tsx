import { AppShell } from "@/components/app-shell";

export function generateStaticParams() {
  return [
    { slug: [] },
    { slug: ["budget"] },
    { slug: ["projets"] },
    { slug: ["versements"] },
    { slug: ["vinted"] },
    { slug: ["reglages"] },
    { slug: ["argent"] },
    { slug: ["crypto"] },
  ];
}

export default function Page() {
  return <AppShell />;
}
