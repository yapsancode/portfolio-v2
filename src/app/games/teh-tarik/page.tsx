import type { Metadata } from "next";
import TehTarikGame from "@/components/games/teh-tarik/TehTarikGame";

export const metadata: Metadata = {
  title: "Teh Tarik",
  description: "Pull teh tarik for a marble statue on Isyraf’s desktop. Hold to pull, and let go before it spills.",
  alternates: { canonical: "/games/teh-tarik" },
};

export default function TehTarikPage() {
  return <TehTarikGame />;
}
