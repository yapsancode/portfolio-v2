import { careerJourney, site } from "@/config/site";

const PROMPT = "C:\\isyraf>";

export default function CareerWindow() {
  return (
    <article className="terminal min-h-full p-3">
      <p className="terminal-dim" aria-hidden="true">
        {PROMPT} type career.txt
      </p>
      <h1 className="terminal-bright mt-2">Career Journey</h1>
      <a
        href={site.resumeUrl}
        className="terminal-bright mt-1 mb-4 inline-block underline underline-offset-2 focus-visible:outline-1 focus-visible:outline-offset-2"
      >
        View résumé
      </a>
      <ol className="space-y-4">
        {careerJourney.map(({ period, role, paragraphs }) => (
          <li key={role}>
            <p className="terminal-dim">{period}</p>
            <h2 className="terminal-bright">{role}</h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-1">{paragraph}</p>
            ))}
          </li>
        ))}
      </ol>
      <p className="terminal-dim mt-4" aria-hidden="true">
        {PROMPT} <span className="terminal-cursor" />
      </p>
    </article>
  );
}
