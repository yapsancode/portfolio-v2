import { careerJourney } from "@/config/site";

const PROMPT = "C:\\isyraf>";

export default function CareerWindow() {
  return (
    <article className="terminal min-h-full p-3">
      <p className="terminal-dim" aria-hidden="true">
        {PROMPT} type career.txt
      </p>
      <h1 className="terminal-bright mt-2 mb-4">Career Journey</h1>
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
