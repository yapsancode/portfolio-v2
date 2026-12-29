import type { Metadata } from "next";
import SmashGame from "@/components/games/smash/SmashGame";

export const metadata: Metadata = {
  title: "Smash the Desktop",
  description: "You have a hammer, 30 seconds and Isyraf’s desktop. Break everything before the statue throws you out.",
  alternates: { canonical: "/games/smash" },
};

export default function SmashPage() {
  return <SmashGame />;
}
