import { careerJourney, type WindowId } from "@/config/site";

export default function CareerWindow({ onOpenWindow }: { onOpenWindow: (id: WindowId) => void }) {
  return (
    <article className="terminal min-h-full p-3">
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h1 className="terminal-bright text-2xl">Career Journey</h1>
        <button
          type="button"
          onClick={() => onOpenWindow("resume")}
          className="cursor-pointer text-base underline underline-offset-2 focus-visible:outline-1 focus-visible:outline-offset-2"
        >
          View résumé
        </button>
      </header>
      <ol className="divide-y divide-green-950">
        {careerJourney.map(({ period, role, note, paragraphs }, index) => (
          <li key={role}>
            <details className="group" name="career-milestones" open={index === 0}>
              <summary className="grid cursor-pointer grid-cols-[1em_1fr] items-baseline py-1.5 hover:bg-green-950/40 focus-visible:outline-1 focus-visible:outline-current [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="terminal-dim inline-block w-fit group-open:rotate-90">▸</span>
                <span className="terminal-bright">{role}</span>
                <span className="terminal-dim col-start-2 text-base leading-tight">
                  {period}{note && ` · ${note}`}
                </span>
              </summary>
              <div className="space-y-2 pb-2 pl-[1em] text-lg leading-tight">
                {paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </article>
  );
}
