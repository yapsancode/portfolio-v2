import type { Metadata } from "next";
import Desktop from "@/components/desktop/Desktop";

export const metadata: Metadata = {
  title: "Play Olympus",
  manifest: "/olympus.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Olympus",
    statusBarStyle: "black-translucent",
  },
  description: "How long can you survive on Isyraf's desktop? Shatter statues, pick upgrades and come back for a fresh daily challenge.",
  alternates: { canonical: "/games/olympus" },
  openGraph: {
    title: "Play Olympus",
    description: "Destroy the desktop. Defy the gods. Play endless survival or today's challenge.",
    url: "/games/olympus",
  },
};

export default function OlympusPage() {
  return <Desktop launch="olympus" />;
}
