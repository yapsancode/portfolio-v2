import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sharedScore } from "@/lib/games/olympus/server";
import { challengePath, challengeText, scoreSummary, shareDate, shareImagePath, sharePath } from "@/lib/games/olympus/sharing";
import { site } from "@/config/site";
import ShareActions from "@/components/games/olympus/ShareActions";

export const dynamic = "force-dynamic";
const getScore = cache(sharedScore);
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const score = await getScore((await params).id);
  if (!score) return { title: "Score unavailable", robots: { index: false, follow: false } };
  const origin = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : site.url;
  const title = score.mode ? `${score.name} scored ${score.score.toLocaleString("en")} · Olympus`
    : `${score.name} collected ${score.score.toLocaleString("en")} marble · Olympus`;
  const description = challengeText(score);
  const url = new URL(sharePath(score.id), origin).href;
  const image = { url: new URL(shareImagePath(score.id), origin).href, width: 1200, height: 630, alt: description };
  return {
    title: { absolute: title }, description, alternates: { canonical: url }, robots: { index: false, follow: true },
    openGraph: { title, description, type: "website", url, siteName: "Olympus", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function ScorePage({ params }: Props) {
  const score = await getScore((await params).id);
  if (!score) notFound();
  const target = challengePath(score);
  const mode = !score.mode ? "CLASSIC" : score.mode === "daily" && score.day
    ? `DAILY · ${shareDate(score.day).toUpperCase()} UTC` : "ENDLESS";
  return (
    <main className="olympus-challenge-page">
      <div className="olympus-challenge-wrap">
        <nav aria-label="Olympus"><Link href="/games/olympus">← OLYMPUS</Link><span>{mode}</span></nav>
        <header className="olympus-challenge-heading">
          <p>THE HALL OF OLYMPUS</p>
          <h1>{target ? <>Think you can beat <span>{score.name}</span>?</> : <><span>{score.name}</span>’s flight</>}</h1>
          <p>{scoreSummary(score)}</p>
        </header>
        <section className="olympus-challenge-frame" aria-label="Shared score card">
          <div className="olympus-transmission-bar"><span>OLYMPUS / SCORE CARD</span><span aria-hidden="true">■ ■ ■</span></div>
          <ShareActions score={score} archived={!target} />
        </section>
        <div className="olympus-challenge-play">
          <Link className="olympus-button olympus-button-primary" href={target ?? "/games/olympus"}>
            {target ? `Beat ${score.score.toLocaleString("en")}` : "Play Olympus"} →
          </Link>
          <p>{target ? "Your target will follow you into the game." : score.mode === "daily"
            ? "This daily challenge has ended. Try today’s challenge in Olympus."
            : "This score is archived. Fly as long as you can in Endless."}</p>
        </div>
      </div>
    </main>
  );
}
