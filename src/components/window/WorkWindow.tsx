"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { MOBILE_QUERY } from "@/components/desktop/mobile";
import PixelIcon from "@/components/desktop/PixelIcon";
import { projects, workCategories, type Project } from "@/config/site";
import type { WindowContentProps } from "./windowRegistry";

const WORK_PATH = "C:\\isyraf\\work";
const folders = workCategories.map((name) => ({
  name,
  items: projects.filter((project) => project.category === name),
}));

function projectCount(count: number) {
  return `${count} ${count === 1 ? "project" : "projects"}`;
}

function WorkItem({ autoFocus, className, onOpen, children }: {
  autoFocus: boolean;
  className: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      autoFocus={autoFocus}
      className={`group flex w-full select-none items-center border border-dotted border-transparent hover:border-win-navy focus:border-white focus:bg-win-navy focus:text-white focus:outline-none ${className}`}
      onClick={(event) => {
        // Double-click is for computers only, the same rule as the desktop icons.
        // The screen decides first: some phones don't report a tap as touch.
        const input = event.nativeEvent;
        const touch = window.matchMedia(MOBILE_QUERY).matches ||
          ("pointerType" in input && (input.pointerType === "touch" || input.pointerType === "pen"));
        if (event.detail === 0 || touch) onOpen();
      }}
      onDoubleClick={onOpen}
    >
      {children}
    </button>
  );
}

/** Small pixel prompt, used as the thumbnail for projects with no screenshot. */
function PromptGlyph() {
  return (
    <svg
      viewBox="0 0 16 10"
      className="h-full w-full bg-black"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g fill="#00ff00">
        <rect x="3" y="2" width="1" height="1" />
        <rect x="4" y="3" width="1" height="1" />
        <rect x="5" y="4" width="1" height="1" />
        <rect x="4" y="5" width="1" height="1" />
        <rect x="3" y="6" width="1" height="1" />
        <rect x="7" y="6" width="4" height="1" />
      </g>
    </svg>
  );
}

function Thumbnail({ project }: { project: Project }) {
  return (
    <span className="bevel-out block h-[70px] w-28 shrink-0 bg-win-face p-1">
      {project.image ? (
        <Image
          src={project.image.src}
          alt=""
          width={224}
          height={140}
          sizes="112px"
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <PromptGlyph />
      )}
    </span>
  );
}

/** The big picture at the top of a project: its screenshot, or a console. */
function Preview({ project }: { project: Project }) {
  if (project.image) {
    return (
      <div className="bevel-in bg-win-face p-0.5">
        {/* Fixed height, so the project's name and description stay in view
            below the picture without scrolling. */}
        <div className="relative h-48 w-full bg-[#202020] sm:h-60">
          <Image
            src={project.image.src}
            alt={project.image.alt}
            fill
            sizes="400px"
            className="object-contain"
          />
        </div>
      </div>
    );
  }

  if (!project.console) return null;

  return (
    <div className="bevel-in bg-win-face p-0.5">
      <div className="bg-black px-3 py-3 font-pixel text-lg leading-tight text-[#00ff00]">
        <p>
          {`${WORK_PATH}\\${project.category}`}&gt; {project.slug}
        </p>
        {project.console.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p aria-hidden="true">_</p>
      </div>
    </div>
  );
}

const linkButton =
  "bevel-out bg-win-face px-3 py-1.5 font-pixel text-base leading-none text-black focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-dotted focus-visible:outline-black active:translate-x-px active:translate-y-px";

export default function WorkWindow({ onOpenItem }: Pick<WindowContentProps, "onOpenItem">) {
  const [folder, setFolder] = useState<(typeof folders)[number] | null>(null);
  const [selected, setSelected] = useState<Project | null>(null);
  // Return focus to the item we just closed in its parent folder.
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  const address = [WORK_PATH, folder?.name, selected?.slug].filter(Boolean).join("\\");

  function goBack() {
    if (selected) {
      setLastOpened(selected.slug);
      setSelected(null);
    } else if (folder) {
      setLastOpened(folder.name);
      setFolder(null);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-win-face p-1">
      <div className="mb-1 flex shrink-0 items-center gap-2">
        {folder && (
          <button
            key={selected?.slug ?? "up"}
            type="button"
            autoFocus={!lastOpened}
            className="bevel-out shrink-0 bg-win-face px-3 py-1 font-pixel text-base leading-none active:translate-x-px active:translate-y-px"
            onClick={goBack}
          >
            Back
          </button>
        )}
        <span className="shrink-0 font-pixel text-base">Address</span>
        <div title={address} className="bevel-in min-w-0 flex-1 truncate bg-white px-2 py-1 font-content text-xs">
          {address}
        </div>
      </div>

      {/* Keyed so the scroll position resets when moving between views. */}
      <div
        key={address}
        className="@container win-scroll bevel-in min-h-0 flex-1 overflow-auto bg-white"
      >
        {selected ? (
          <article className="mx-auto max-w-2xl p-3">
            <Preview project={selected} />
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <h1 className="text-lg font-bold">{selected.name}</h1>
              <span className="shrink-0 font-pixel text-lg leading-none text-neutral-600">
                {selected.year}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{selected.impact}</p>
            {selected.story && (
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                {selected.story}
              </p>
            )}
            <p className="mt-3 flex flex-wrap gap-1">
              {selected.stack.map((tech) => (
                <span
                  key={tech}
                  className="bevel-well bg-win-face px-1.5 py-0.5 text-xs"
                >
                  {tech}
                </span>
              ))}
            </p>
            {(selected.liveUrl || selected.codeUrl) && (
              <p className="mt-4 flex flex-wrap gap-2">
                {selected.liveUrl && (
                  <a
                    href={selected.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkButton}
                  >
                    Live site
                  </a>
                )}
                {selected.codeUrl && (
                  <a
                    href={selected.codeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkButton}
                  >
                    Source code
                  </a>
                )}
              </p>
            )}
          </article>
        ) : folder ? (
          <div className="p-2">
            <h1 className="mb-2 px-2 pt-1 text-lg font-bold">{folder.name}</h1>
            <ul>
              {folder.items.map((project) => (
                <li key={project.slug}>
                  <WorkItem
                    autoFocus={lastOpened === project.slug}
                    className="gap-3 p-2 text-left"
                    onOpen={() => {
                      setLastOpened(null);
                      setSelected(project);
                      onOpenItem();
                    }}
                  >
                    <Thumbnail project={project} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-bold">{project.name}</span>
                        <span className="shrink-0 font-pixel text-base leading-none text-neutral-600 group-focus:text-white">
                          {project.year}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-neutral-700 group-focus:text-white">
                        {project.summary}
                      </span>
                    </span>
                  </WorkItem>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ul aria-label="Work folders" className="grid grid-cols-2 @md:grid-cols-3 gap-x-2 gap-y-4 p-4">
            {folders.map((item) => (
              <li key={item.name}>
                <WorkItem
                  autoFocus={lastOpened === item.name}
                  className="flex-col gap-1 px-1 py-2"
                  onOpen={() => {
                    setLastOpened(null);
                    setFolder(item);
                    onOpenItem();
                  }}
                >
                  <PixelIcon name="folder" size={64} />
                  <span className="font-pixel text-xl leading-none">{item.name}</span>
                  <span className="text-xs text-neutral-600 group-focus:text-white">
                    {projectCount(item.items.length)}
                  </span>
                </WorkItem>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bevel-well mt-1 shrink-0 px-2 py-0.5 font-pixel text-base leading-none">
        {selected
          ? `${selected.name} (${selected.year})`
          : folder
            ? projectCount(folder.items.length)
            : `${folders.length} folders · ${projectCount(projects.length)}`}
      </div>
    </div>
  );
}
