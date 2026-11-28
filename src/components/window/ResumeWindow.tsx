import { resume, site } from "@/config/site";

const pdfButton =
  "bevel-out bg-win-face px-3 py-1.5 font-pixel text-lg leading-none text-black focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-dotted active:translate-y-px";

const sectionHeading = "mb-2 border-b border-neutral-300 pb-1 font-bold text-win-navy";

export default function ResumeWindow() {
  return (
    <div className="min-h-full bg-white">
      <div className="flex flex-wrap gap-2 border-b border-win-shadow bg-win-face p-2">
        <a href={site.resumeUrl} target="_blank" rel="noopener noreferrer" className={pdfButton}>
          Open PDF<span className="sr-only"> in a new tab</span>
        </a>
        <a href={site.resumeUrl} download className={pdfButton}>Download PDF</a>
      </div>
      <article className="mx-auto max-w-[72ch] space-y-5 p-4 font-content text-base leading-relaxed text-neutral-900">
        <header>
          <h1 className="text-2xl leading-tight font-bold">{resume.name}</h1>
          <p className="mt-1 font-bold">{site.role}</p>
          <p>{resume.location}</p>
          <a href={`mailto:${site.email}`} className="break-words text-win-navy underline">{site.email}</a>
        </header>

        <section>
          <h2 className={sectionHeading}>Experience</h2>
          <ul className="space-y-3">
            {resume.experience.map(({ title, organisation, period, detail }) => (
              <li key={organisation}>
                <h3 className="font-bold">{title}</h3>
                <p className="text-sm text-neutral-600">{organisation} · {period}</p>
                <p className="mt-1">{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className={sectionHeading}>Selected projects</h2>
          <ul className="space-y-3">
            {resume.projects.map(({ name, detail }) => (
              <li key={name}>
                <h3 className="font-bold">{name}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className={sectionHeading}>Skills</h2>
          <dl className="space-y-1">
            {resume.skills.map(({ area, tools }) => (
              <div key={area}>
                <dt className="inline font-bold">{area}</dt>{" "}
                <dd className="inline">{tools}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className={sectionHeading}>Education</h2>
          <ul className="space-y-3">
            {resume.education.map(({ title, organisation, period }) => (
              <li key={organisation}>
                <h3 className="font-bold">{title}</h3>
                <p className="text-sm text-neutral-600">{organisation} · {period}</p>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </div>
  );
}
