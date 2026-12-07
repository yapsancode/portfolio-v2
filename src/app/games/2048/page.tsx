import type { Metadata } from "next";
import PuzzleGame from "@/components/games/2048/PuzzleGame";

export const metadata: Metadata = {
  title: "2048",
  description: "Play 2048 on Isyraf’s desktop. Slide and merge tiles with your keyboard or a swipe.",
  alternates: { canonical: "/games/2048" },
};

export default function PuzzlePage() {
  return <PuzzleGame />;
}
