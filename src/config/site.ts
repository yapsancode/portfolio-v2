/**
 * site.ts — ALL editable content lives here.
 *
 * Edit this file to change copy, links, projects, icons, and window
 * defaults. Components read from this config; you should never need to
 * touch component logic to update content.
 */

import type { PixelIconName } from "@/components/desktop/PixelIcon";

export type WindowId =
  | "about"
  | "work"
  | "contact"
  | "now"
  | "resume"
  | "photos"
  | "music"
  | "olympus"
  | "games";

export type DesktopIconId = WindowId;

/** Folders in My Work, in display order. */
export const workCategories = [
  "Products",
  "Client Work",
  "Concepts",
  "Tools",
  "Research",
  "Archive",
] as const;

export type Project = {
  category: (typeof workCategories)[number];
  /** Short id — the "file name" in the Work folder and its address bar. */
  slug: string;
  name: string;
  year: string;
  /** One short line shown in the Work folder list. */
  summary: string;
  /** Impact description — lead with what it achieved, not the tech. */
  impact: string;
  /** Optional second paragraph — how it started, or my part in it. */
  story?: string;
  stack: string[];
  /** Screenshot under public/work (16:10). */
  image?: { src: string; alt: string };
  /** For projects with no screen to show: a few plain facts, drawn as a console. */
  console?: string[];
  liveUrl?: string;
  codeUrl?: string;
};

export type Photo = {
  /** Casual filename shown in the Photos folder. */
  filename: string;
  /** Web-safe local copy under public/photos. */
  src: string;
  /** Factual description used by the image viewer. */
  alt: string;
  /** Optional one-line personal note shown only in the image viewer. */
  note?: string;
};

export const site = {
  /**
   * The site's main address, used for the canonical link, share tags, and
   * sitemap. Keep the "www": the hosting redirects isyraf-afifi.com to
   * www.isyraf-afifi.com, and this must match where visitors end up.
   */
  url: "https://www.isyraf-afifi.com",
  name: "Isyraf Afifi",
  shortName: "Isyraf",
  role: "Applied AI Engineer",
  tagline: "I build things.",

  email: "muhammadisyrafafifi@gmail.com",
  contactInvitation:
    "Have a project in mind? Through IIDev Studio, I build web apps, internal tools, and automations. Tell me what your team does by hand today and what you’d like to make easier.",
  resumeUrl: "/Muhammad-Isyraf-Resume.pdf",
  socials: [
    { label: "GitHub", url: "https://github.com/yapsancode" },
    { label: "LinkedIn", url: "https://linkedin.com/in/muhammad-isyraf-afifi" },
    { label: "YouTube", url: "https://www.youtube.com/@isyrafafifi" },
  ],

  about: {
    intro: "I’m Isyraf. I live in Shah Alam, and I like knowing how things work. Lately that’s meant spending more time with Linux and figuring out what happens to my code after I deploy it.",
    travel: "Some weeks I’m in Tokyo, looking for things people back home can’t get. If you open the",
    photosLabel: "Photos",
    photosDetail: "folder, you’ll also find my bike, a waterfall hike, and a late-night stop at a Japanese 7-Eleven.",
    closing: "This desktop wasn’t necessary. I built it anyway.",
  },

  /** The "System Properties" card on the General tab of the About window. */
  profile: {
    photo: {
      src: "/images/about-portrait.webp",
      alt: "Isyraf sitting in a cafe, looking at his phone with a drink in his hand.",
    },
    specs: [
      {
        label: "Registered to",
        lines: ["Isyraf Afifi", "Shah Alam, Malaysia"],
      },
      {
        label: "Occupation",
        lines: ["Applied AI Engineer", "RM Investment Bank"],
      },
    ],
  },

  /** Music playing while you read this — the track in the music player. */
  music: "Childish Gambino — L.E.S. (instrumental)",
  musicSrc: "/sounds/les-instrumental.mp3",

  /** Design credit line shown at the bottom of the About window. */
  inspiration: {
    label: "OS-on-the-web inspiration: zach.dev",
    url: "https://www.zach.dev/",
  },

  /** Copy for Olympus, the desktop asteroids game (olympus.exe). Drafts: rewrite freely. */
  olympus: {
    /** The title screen inside the olympus.exe window. */
    title: {
      presents: "Isyraf 98 presents",
      tagline: "Collect marble. Supply Earth. Survive Olympus.",
      start: "Press Enter to start",
      startTouch: "Tap to start",
      warning: "Windows may crash. Icons may not survive. Everything comes back when you quit.",
    },
    guide: {
      label: "Story & how to play",
      title: "Notes from the last pilot",
      story: "Earth needs marble. They called this a routine pickup. Ask them why they needed a second pilot.",
      steps: [
        { title: "Collect marble", text: "Shoot loose fragments. Cargo collects itself.", image: "marble", alt: "A loose marble fragment circled in red near the pointer ship." },
        { title: "Watch ANGER", text: "When the meter fills, the wallpaper wakes.", image: "anger", alt: "The green ANGER meter in the game's score panel." },
        { title: "Aim at the statue", text: "Hit its body to wear down its health.", image: "statue", alt: "A red arrow points to the statue's shoulder." },
      ],
      back: "Back",
      play: "Play Olympus",
    },
    /** Level 1 tips: [keyboard, touch], or one text for both. */
    flightSchool: {
      title: "Flight School",
      skip: "Skip",
      steps: [
        ["← → to turn, hold ↑ to fly", "Drag the stick to fly"],
        ["Hold Space to fire", "Hold FIRE to shoot"],
        "Break the desktop to fill the ANGER meter and wake the statue.",
        "Shoot the statue until its health is zero. Move when you see a warning.",
      ],
    },
    crash: "{name} has performed an illegal operation and will be shut down.",
    win: {
      title: "It is now safe to turn off your statue.",
      lines: ["The guardian crumbled. Your desktop will be restored."],
    },
    bsod: [
      "A fatal exception 0E has occurred at 0028:C0DE1998 in VXD STATUE(01).",
      "The statue won. Your mouse pointer has been terminated.",
    ],
  },

  /** Tooltip shown when a visitor clicks the shooting star. `{n}` = how many they've caught. */
  shootingStar: {
    milestones: [
      { count: 1, text: "You caught a shooting star. Make a wish." },
      { count: 3, text: "Three. You're getting good at this." },
      { count: 10, text: "Ten stars. Okay, that's enough." },
    ],
    other: "Shooting star caught. That's {n}.",
  },

  /** The desktop wallpaper sculpture (decorative, bottom-right). */
  wallpaperImage: {
    src: "/images/greek-male-sculpture.png",
    alt: "",
  },
} as const;

/** Projects keep this order within each folder. */
export const projects: Project[] = [
  {
    slug: "kerjakit",
    category: "Products",
    name: "KerjaKit",
    year: "2026",
    summary:
      "IIDev Studio’s AI web app for deciding where to apply and tailoring your résumé.",
    impact:
      "KerjaKit is an IIDev Studio product. It compares a job posting with your experience, shows where you’re a good match and where the gaps are, and helps you tailor a résumé in English or Bahasa Melayu.",
    story:
      "Started as an open-source CLI that tailored résumés — great, but it needed git, Claude Code, and LaTeX, so only technical people could use it. A Threads post hit 3,000 likes and people kept asking for a web version, so I built one.",
    stack: [
      "Next.js 16",
      "React 19",
      "Supabase",
      "Tailwind v4",
      "Typst",
      "Cloud Run",
      "DeepSeek",
      "Gemini",
      "OpenRouter",
      "CHIP (FPX)",
    ],
    image: {
      src: "/work/kerjakit.webp",
      alt: "KerjaKit's Job Radar page: a list of job matches, each with a fit score, shown with sample data.",
    },
    liveUrl: "https://kerjakit.com",
    codeUrl: "https://github.com/yapsancode/job-kit",
  },
  {
    slug: "iidev-studio",
    category: "Products",
    name: "IIDev Studio",
    year: "2026 – now",
    summary:
      "The sales system we use for enquiries and follow-ups at IIDev Studio.",
    impact:
      "I built the sales system we use at IIDev Studio. Website enquiries and prospects go into one place. A new enquiry triggers a Telegram alert, and we can use AI to draft a reply before we review and send it.",
    story:
      "I moved the sales pipeline here from Notion. The founder area is locked behind Cloudflare Access, every change made through Claude is marked \"via Claude\" in the record's timeline, and about 178 tests cover it.",
    stack: [
      "Next.js 16",
      "React 19",
      "TypeScript",
      "Tailwind v4",
      "Cloudflare Workers",
      "Cloudflare D1",
      "Cloudflare Access",
      "MCP",
      "Vitest",
    ],
    image: {
      src: "/work/iidev-studio.webp",
      alt: "IIDev Studio home page, with the headline \"They search. They find you.\" next to a search box.",
    },
    liveUrl: "https://iidevstudio.com",
  },
  {
    slug: "baymax",
    category: "Tools",
    name: "Baymax",
    year: "2026",
    summary:
      "AI guide for Google Cloud deployments. 1st place at Gamuda AI Academy.",
    impact:
      "Chrome extension that walks developers through Google Cloud deployments by highlighting the exact button to click on the live Console. Won 1st place at the Gamuda AI Academy Capstone Demo Day.",
    story:
      "Built with a six-person team. I was the top committer (183 of 438 commits), led the monorepo structure, tooling, and Git workflows, and coached my teammates on pull requests.",
    stack: [
      "React 19",
      "FastAPI",
      "LangChain",
      "Gemini API",
      "Supabase",
      "Chrome Extension (MV3)",
      "Cloud Run",
    ],
    image: {
      src: "/work/baymax.webp",
      alt: "Title slide of the Baymax presentation: Building a Chrome Extension for Real-Time Website Guidance, by Team Penta.",
    },
    codeUrl: "https://github.com/yapsancode/baymax",
  },
  {
    slug: "rahsia",
    category: "Concepts",
    name: "Rahsia",
    year: "2026",
    summary: "Private startup–investor matching with local AI. Hack-day prototype.",
    impact:
      "A prototype that checks whether a startup and investor fit before they share their full profiles. Local AI helps turn notes into structured profiles, and private set intersection compares their criteria. Both sides must agree before the shared overlap is revealed.",
    story:
      "Built for Hacktoberfest Hack Day Kuala Lumpur. The match engine works between two app copies on one laptop; testing between separate laptops and parts of the profile and receipt flow are still unfinished.",
    stack: ["Python", "Ollama", "Gemma", "OpenMined PSI"],
    console: [
      "notes -> reviewed profile",
      "private match -> mutual consent",
      "share the overlap",
      "status: hack-day prototype",
    ],
  },
  {
    slug: "klinik-mekar",
    category: "Client Work",
    name: "Klinik Mekar",
    year: "2025 – 2026",
    summary: "Clinic website with online booking. Completed client engagement.",
    impact:
      "Built a website for a 24-hour clinic with online appointment booking, articles, Google Reviews, and WhatsApp contact. Delivered for a paying client; the engagement has ended.",
    story:
      "Work began in October 2025 and included booking flows and SEO: the sitemap, structured data, and page titles. Kept here as a completed example of client work.",
    stack: ["Next.js 15", "React 19", "Tailwind v4", "Framer Motion", "Vercel"],
    image: {
      src: "/work/klinik-mekar.webp",
      alt: "Klinik Mekar home page, with Book Appointment, Find Doctors, and Emergency buttons.",
    },
  },
  {
    slug: "risk-checker",
    category: "Tools",
    name: "Hidden Risk Checker",
    year: "2026",
    summary:
      "MCP server that shows traders when their open trades are the same bet.",
    impact:
      "A read-only MCP server for Claude Desktop that shows retail forex and CFD traders when their open trades are secretly the same bet. It groups trades whose daily moves are closely linked, adjusted for long and short positions, and explains each group in plain words.",
    story:
      "Built in two days as a working demo of MCP for trading. It also checks what one bad day would do, falls back to saved sample data when offline, and ends every risk reply with a \"not financial advice\" line.",
    stack: ["Python 3.11", "MCP SDK", "httpx", "Yahoo Finance", "pytest"],
    console: [
      "4 read-only tools for Claude",
      "forex, gold, oil, indices, crypto",
      "correlation >= 0.5 over ~90 days",
      "sample-data fallback when offline",
    ],
  },
  {
    slug: "devops-coach",
    category: "Tools",
    name: "DevOps Coach",
    year: "2026",
    summary: "An open-source DevOps coach that asks for proof of what you learned.",
    impact:
      "A 12-week, self-paced DevOps program run by an AI coach, open-sourced as a GitHub template. Each morning it sets 3–4 hands-on tasks with a clear \"done when\" check. Each evening it reads your terminal output as proof and asks you to explain what you learned.",
    story:
      "It is built against passive learning: review questions from earlier days, a Friday rebuild from scratch, and honest tracking where a skipped day moves the end date. It covers Linux, networking, Docker, Kubernetes, Terraform, monitoring and CI/CD, then cloud cert prep. One skill file works in Claude Code, Codex and OpenCode.",
    stack: ["Claude Code skills", "Codex", "OpenCode", "Markdown"],
    console: [
      "/coach -> today's tasks",
      "/coach done -> proof check",
      "weeks 1-12: Linux to cloud cert",
      "spaced review + weekly rebuilds",
    ],
    codeUrl: "https://github.com/yapsancode/devops-coach",
  },
  {
    slug: "wedding-invitation",
    category: "Client Work",
    name: "Wedding Invitation",
    year: "2026",
    summary: "A 3D envelope, a stationery invitation, and a shared wall of wishes.",
    impact:
      "A custom digital wedding invitation, built under IIDev Studio. A 3D envelope opens into a stationery collage with the event details and directions. Guests can leave wishes, with a shared photo gallery scheduled to open on the wedding day.",
    story:
      "Designed for guests opening a WhatsApp link on their phones. The 3D cover loads only when needed, with an HTML fallback. Wishes sync to a Google Sheet so the family can manage them without a separate admin app.",
    stack: [
      "Astro",
      "TypeScript",
      "Three.js",
      "GSAP",
      "Vercel Functions",
      "Upstash Redis",
      "Vercel Blob",
    ],
    image: {
      src: "/work/wedding-invitation.webp",
      alt: "Wedding invitation card for Hana and Afzan, Saturday 26.12.2026, beside a green envelope and a \"Buka Jemputan\" (open the invitation) button.",
    },
    liveUrl: "https://hanaafzan.iidevstudio.com",
  },
  {
    slug: "halus",
    category: "Concepts",
    name: "Halus",
    year: "2026",
    summary: "A 3D knife showroom for an invented brand. Studio concept.",
    impact:
      "A product website for an invented kitchen knife brand. Visitors can turn the knife in 3D, preview a name etched on the blade, and prepare a WhatsApp order or bulk enquiry. A studio concept, not a client commission.",
    story:
      "The knives and product renders were made in Blender. The web pipeline compresses and validates the models, with poster images for the viewer's first frame.",
    stack: ["Vite", "JavaScript", "Blender", "model-viewer", "Three.js", "glTF Transform"],
    console: ["Blender models -> web-ready GLB", "rotate + preview engraving", "WhatsApp order / bulk enquiry", "status: studio concept"],
    liveUrl: "https://www.iidevstudio.com/concept/halus",
  },
  {
    slug: "senja-dental",
    category: "Concepts",
    name: "Senja Dental",
    year: "2026",
    summary: "A bilingual dental website built around WhatsApp booking. Concept.",
    impact:
      "A website concept for an invented Malaysian dental clinic, in English and Bahasa Melayu. Opening hours, treatment prices, and WhatsApp booking are easy to find. The clinic is fictional; this demonstrates the kind of site IIDev Studio builds.",
    story:
      "Built with plain HTML and small JavaScript enhancements, including an open-now indicator and a booking message builder.",
    stack: ["HTML", "Tailwind CSS", "JavaScript"],
    console: ["English + Bahasa Melayu", "hours, prices, booking", "WhatsApp message builder", "status: studio concept"],
    liveUrl: "https://www.iidevstudio.com/concept/senjadental",
  },
  {
    slug: "tarik-lagi",
    category: "Concepts",
    name: "Tarik Lagi",
    year: "2026",
    summary: "An animated teh tarik website with WhatsApp ordering. Concept.",
    impact:
      "A one-page website for an invented teh tarik stall. Illustrated drinks, prices, and a WhatsApp order builder turn the menu into something visitors can act on. A studio concept, not a real stall or client.",
    story:
      "The tea-pulling illustration moves as you scroll. Built with HTML, CSS, GSAP, and Lenis, without a framework or build step.",
    stack: ["HTML", "CSS", "JavaScript", "GSAP", "Lenis"],
    console: ["illustrated drinks menu", "scroll-driven tea-pulling motion", "menu -> WhatsApp order", "status: studio concept"],
    liveUrl: "https://www.iidevstudio.com/concept/tariklagi",
  },
  {
    slug: "iidev-3d-pipeline",
    category: "Tools",
    name: "IIDev 3D Pipeline",
    year: "2026",
    summary: "Turns 3D source files into web-ready models and preview renders.",
    impact:
      "A command-line pipeline for preparing 3D assets for product websites. It imports a source model, cleans it up, prepares materials, exports a GLB, renders preview images, and checks the result with a glTF validator.",
    story:
      "Built for IIDev Studio's 3D web work. Blender runs in the background; an optional FreeCAD step converts STEP files before they enter the pipeline.",
    stack: ["Python", "Blender", "Node.js", "glTF Validator", "FreeCAD"],
    console: ["source model -> clean up", "materials -> GLB", "preview renders -> validation", "status: internal studio tool"],
  },
  {
    slug: "the-sifu-path",
    category: "Products",
    name: "The Sifu Path",
    year: "2026",
    summary: "A hands-on software engineering course with quizzes and progress.",
    impact:
      "A shareable learning app with five levels and fourteen modules. Each module combines a lesson, practical tasks, a quiz, and a challenge. XP, streaks, and badges make progress visible, with an optional leaderboard for friends.",
    story:
      "Progress stays in the browser and can be exported or imported. The course works without an account; Supabase is used only for the optional leaderboard.",
    stack: ["React", "TypeScript", "Vite", "Tailwind CSS", "Supabase"],
    console: ["learn -> do -> quiz -> challenge", "5 levels / 14 modules", "local progress + backup", "optional shared leaderboard"],
  },
  {
    slug: "mirror-bot",
    category: "Client Work",
    name: "Tokyo Paradise Mirror Bot",
    year: "2026",
    summary: "Mirrors WhatsApp posts to Telegram for Tokyo Paradise. In production.",
    impact:
      "The Tokyo Paradise team posts once in WhatsApp. The bot copies each post to the matching topic in a Telegram group of about 1,800 members. It has been in production since November 2026.",
    story:
      "The bot only reads WhatsApp messages. It ignores direct messages, statuses, and groups outside the approved list before saving anything.",
    stack: [
      "Node.js 22",
      "TypeScript",
      "Baileys",
      "grammY",
      "SQLite",
      "Vitest",
    ],
    console: [
      "WhatsApp Community (listen only)",
      "-> SQLite queue, one job at a time",
      "-> Telegram topics, ~1,800 members",
      "status: in production",
    ],
  },
  {
    slug: "job-radar",
    category: "Archive",
    name: "job-radar",
    year: "2026",
    summary:
      "Found tech jobs, scored them with AI. Now part of KerjaKit.",
    impact:
      "Personal automation that found Malaysian tech jobs, scored each one against my résumé with an LLM, and sent the best ones to my Telegram three times a day. Paused since September 2026: the idea grew into Job Radar inside KerjaKit.",
    story:
      "It read five job boards and removed duplicates. Jobs with a borderline score got a second, full read of the posting before they were kept or dropped. 249 tests covered it.",
    stack: ["Python", "DeepSeek", "Telegram Bot API", "Pydantic", "pytest"],
    console: [
      "53 jobs found",
      "30 kept by location",
      "3 scored 60 or more",
      "status: paused, now in KerjaKit",
    ],
  },
  {
    slug: "ezbiz-buddy",
    category: "Archive",
    name: "EzBiz Buddy",
    year: "2026",
    summary: "AI guide for registering a business with SSM. Discontinued.",
    impact:
      "A Chrome extension side panel that helped Malaysians register a business on SSM's ezbiz portal. It answered questions from official SSM documents and highlighted the right button or field on the live portal. A working prototype, built in three days. Discontinued.",
    story:
      "Answers came from 1,036 chunks of official SSM guides and web pages, searched with Gemini embeddings and MongoDB Atlas Vector Search. It had its own sign-in, a free tier of 5 questions a day, and 17 tests.",
    stack: [
      "Chrome Extension (MV3)",
      "React 19",
      "FastAPI",
      "LangChain",
      "DeepSeek",
      "Gemini embeddings",
      "MongoDB Atlas",
    ],
    console: [
      "1,036 chunks of official SSM docs",
      "vector search -> DeepSeek answer",
      "free tier: 5 questions a day",
      "status: discontinued",
    ],
  },
  {
    slug: "esportorium",
    category: "Archive",
    name: "Esportorium",
    year: "2025 – 2026",
    summary: "Mobile Legends tournament finder for Malaysia. Discontinued.",
    impact:
      "A site where players in Malaysia found Mobile Legends esports tournaments. Organisers submitted events, and an admin approved them before they went live. Discontinued.",
    story:
      "Each organiser could only ever see their own data, and a test in CI proved it against a real PostgreSQL database. An AI step turned messy tournament details into a draft listing, with an accuracy check in CI that had to pass before a change could ship.",
    stack: [
      "Next.js 16",
      "TypeScript",
      "FastAPI",
      "PostgreSQL (Supabase)",
      "Docker",
      "Cloud Run",
      "GitHub Actions",
      "OpenTelemetry",
    ],
    console: [
      "organiser data isolated, tested in CI",
      "AI draft listings, eval gate in CI",
      "62 pytest tests",
      "status: discontinued",
    ],
    codeUrl: "https://github.com/yapsancode/esportorium",
  },
  {
    slug: "opencode-bridge",
    category: "Archive",
    name: "OpenCode Bridge",
    year: "2026",
    summary: "Ran Claude Code on open models via OpenCode Go. Not in use now.",
    impact:
      "A small API bridge so Claude Code could run open models through OpenCode Go. It translates the Anthropic message format to the OpenAI format and back, including streaming and tool calls.",
    story:
      "A FastAPI proxy translates Claude's message format to the OpenAI format and back, including streaming and tool calls, and LiteLLM routes the calls. I don't use it now, but I may come back to it.",
    stack: ["Python", "FastAPI", "LiteLLM"],
    console: [
      "Claude Code -> bridge -> OpenCode Go",
      "Anthropic <-> OpenAI format",
      "streaming + tool calls",
      "status: not in use",
    ],
    codeUrl: "https://github.com/yapsancode/claudecode-X-opencode",
  },
  {
    slug: "socialos",
    category: "Products",
    name: "SocialOS",
    year: "2026 – now",
    summary: "A social content workspace for multiple brands. In development.",
    impact:
      "Building a workspace for managing several brands' social content. The current foundation handles authenticated workspaces, brands, and brand facts. Research, drafting, approval, and publishing integrations are still ahead.",
    story:
      "The intended workflow keeps a person in charge of every public post. Built on Cloudflare Workers and D1, with a React interface. This is an early build, not a finished publishing platform.",
    stack: ["React", "TypeScript", "Vite", "Hono", "Cloudflare Workers", "Cloudflare D1", "Vitest"],
    console: ["workspaces + brands + brand facts", "research and publishing: planned", "human approval before posting", "status: in development"],
  },
  {
    slug: "radar-distill",
    category: "Research",
    name: "radar-distill",
    year: "2026 – now",
    summary: "Exploring a smaller model for job-fit scoring. Research in progress.",
    impact:
      "A research project asking whether a small specialist model can judge job requirements like the larger model used in KerjaKit's Radar. The aim is to reduce inference cost without hiding good matches.",
    story:
      "The current work documents the problem and evaluation plan. Training and measured results are still ahead. The planned dataset pairs synthetic résumés with real job ads and teacher-model labels.",
    stack: ["Python", "LLM evaluation", "Model distillation research"],
    console: ["job ad + synthetic resume", "teacher labels -> student model", "measure missed matches + cost", "status: research; training ahead"],
  },
  {
    slug: "qalam",
    category: "Research",
    name: "Qalam",
    year: "2026 – now",
    summary: "Jawi handwriting research, starting with an OCR diagnostic.",
    impact:
      "An early research project toward a Jawi handwriting dataset and tutor. The proposed tutor checks writing against a known letter or word, collecting labelled strokes that could later support handwriting recognition.",
    story:
      "The repository contains planning materials and a diagnostic notebook for comparing OCR models against human-checked Jawi text. The dataset and tutor are not built yet; reliable ground truth comes first.",
    stack: ["Python", "Jupyter", "OCR evaluation", "Google Colab"],
    console: ["Jawi samples + human transcription", "compare OCR character error rates", "dataset + tutor: planned", "status: early research"],
  },
];

export const careerJourney = [
  {
    period: "Nov 2026 – present",
    role: "Applied AI Engineer · RM Investment Bank",
    paragraphs: [
      "I’m learning how brokers work and where AI can help with their day-to-day work.",
    ],
  },
  {
    period: "Aug 2026 – present",
    role: "Co-founder · IIDev Studio",
    note: "Studio behind KerjaKit",
    paragraphs: [
      "I co-founded IIDev Studio. We build business systems, web apps, AI tools, and automations. I built our own sales system to track enquiries, send Telegram alerts, and help us draft follow-ups. We review and send each message ourselves.",
      "The studio also runs KerjaKit, a web app that helps job seekers decide where to apply and tailor their résumés in English or Bahasa Melayu. It grew out of my personal open-source résumé tool. I started the web app in July 2026 and brought it under IIDev Studio when we registered in August.",
    ],
  },
  {
    period: "May – Jul 2026",
    role: "Fullstack AI Developer Track · Gamuda AI Academy",
    paragraphs: [
      "My team built Baymax, a Chrome extension that highlights the next button to click when deploying on Google Cloud. I set up the shared codebase and helped teammates review each other’s changes. We took first place at Demo Day.",
    ],
  },
  {
    period: "Jan 2025 – Mar 2026",
    role: "Associate Consultant · E-Outsource Asia",
    paragraphs: [
      "I helped a carmaker move its customs-clearance work into a Flutter web app. Our team replaced legacy SAP screens, and I designed the APIs and database that moved part of the workflow out of spreadsheets.",
    ],
  },
  {
    period: "Feb – Aug 2024",
    role: "Emerging Tech Intern · Delaware Consulting Malaysia",
    paragraphs: [
      "I built prototype apps on SAP BTP using SAP Build. I also used OpenText Exstream to turn XML data into PDF bonus statements for an insurer.",
    ],
  },
  {
    period: "2021 – 2024",
    role: "Computer Science · MSU",
    paragraphs: [
      "I earned my bachelor’s degree in computer science at Management & Science University, specialising in software engineering.",
    ],
  },
];

/** A small, manually ordered folder of personal photos. */
export const photos: Photo[] = [
  {
    filename: "coffee_break.jpg",
    src: "/photos/coffee_break.jpg",
    alt: "Isyraf sitting by a cafe window, looking at his phone with two drinks on the table.",
    note: "Somewhere between the first drink and the second one.",
  },
  {
    filename: "work_setup.jpg",
    src: "/photos/work_setup.jpg",
    alt: "Two laptops with code open on their screens during a shared work session.",
    note: "A normal amount of tabs and terminals.",
  },
  {
    filename: "waterfall_hike.jpg",
    src: "/photos/waterfall_hike.jpg",
    alt: "Three friends standing in a rocky pool below a forest waterfall.",
    note: "The pose made sense at the time.",
  },
  {
    filename: "late_night_7e_japan.jpg",
    src: "/photos/late_night_7e_japan.jpg",
    alt: "Two people outside a brightly lit 7-Eleven in Japan at night.",
    note: "A very serious late-night 7-Eleven stop.",
  },
  {
    filename: "currently_here.jpg",
    src: "/photos/currently_here.jpg",
    alt: "A Shah Alam and Klang road sign beside traffic lights at sunset.",
    note: "Somewhere between Shah Alam and Klang.",
  },
  {
    filename: "masjid_tnb_bangsar.jpg",
    src: "/photos/masjid_tnb_bangsar.jpg",
    alt: "Worshippers seated inside Masjid TNB in Bangsar beneath an illuminated geometric ceiling.",
    note: "A quiet pause in Bangsar.",
  },
  {
    filename: "helmet_on.jpg",
    src: "/photos/helmet_on.jpg",
    alt: "Isyraf wearing a full-face motorcycle helmet beside a roadside parking area.",
    note: "Helmet on, brain off.",
  },
  {
    filename: "bike_at_night.jpg",
    src: "/photos/bike_at_night.jpg",
    alt: "A black-and-green Kawasaki motorcycle parked on a residential street at night.",
    note: "Clean bike photo, finally.",
  },
  {
    filename: "favourite_food.jpg",
    src: "/photos/favourite_food.jpg",
    alt: "Two servings of blue herb rice with grilled meat and vegetables on brown paper.",
    note: "No utensils required.",
  },
];

/* ------------------------------------------------------------------ */
/* Desktop icons (left column, top to bottom)                          */
/* ------------------------------------------------------------------ */

export const desktopIcons: {
  id: DesktopIconId;
  label: string;
  /** Which window this icon opens. */
  opens: WindowId;
  /** Key into the pixel-icon set in PixelIcon.tsx */
  icon: PixelIconName;
}[] = [
  { id: "about", label: "About Me", opens: "about", icon: "person" },
  { id: "work", label: "My Work", opens: "work", icon: "briefcase" },
  { id: "now", label: "Career Journey", opens: "now", icon: "terminal" },
  { id: "photos", label: "Photos", opens: "photos", icon: "folder" },
  { id: "contact", label: "Contact", opens: "contact", icon: "envelope" },
  { id: "games", label: "Games", opens: "games", icon: "folder" },
];

/* ------------------------------------------------------------------ */
/* Window registry defaults (title, icon, opening size/position)       */
/* ------------------------------------------------------------------ */

export const windowDefaults: Record<
  WindowId,
  {
    title: string;
    /** Small icon in the title bar and on the taskbar button. */
    icon: PixelIconName;
    width: number;
    height: number;
    x: number;
    y: number;
  }
> = {
  about: {
    title: "C:\\isyraf\\about.txt",
    icon: "person",
    // Narrow and to the left, so it opens beside the sculpture's head.
    width: 460,
    height: 370,
    x: 110,
    y: 50,
  },
  work: {
    title: "C:\\isyraf\\work",
    icon: "briefcase",
    width: 620,
    height: 540,
    x: 200,
    y: 60,
  },
  contact: {
    title: "C:\\isyraf\\contact.txt",
    icon: "envelope",
    width: 480,
    height: 420,
    x: 260,
    y: 110,
  },
  now: {
    title: "C:\\isyraf\\career.txt",
    icon: "terminal",
    width: 520,
    height: 420,
    x: 170,
    y: 80,
  },
  resume: {
    title: "C:\\isyraf\\résumé.txt",
    icon: "briefcase",
    width: 550,
    height: 500,
    x: 210,
    y: 100,
  },
  photos: {
    title: "C:\\isyraf\\photos",
    icon: "folder",
    width: 620,
    height: 460,
    x: 220,
    y: 70,
  },
  // Opened from the taskbar tray and the Start menu; it has no desktop icon.
  music: {
    title: "C:\\isyraf\\player.exe",
    icon: "cd",
    width: 340,
    height: 240,
    x: 900,
    y: 400,
  },
  games: {
    title: "C:\\isyraf\\games",
    icon: "folder",
    width: 420,
    height: 300,
    x: 240,
    y: 90,
  },
  // A Win98 warning dialog; Start runs the game over the whole desktop.
  olympus: {
    title: "C:\\isyraf\\games\\olympus.exe",
    icon: "olympus",
    width: 800,
    height: 600,
    x: 300,
    y: 140,
  },
};

export const resume = {
  name: "Muhammad Isyraf Afifi Bin Ismail",
  location: "Shah Alam, Selangor, Malaysia",
  experience: [
    {
      title: site.role,
      organisation: "RM Investment Bank",
      period: "Nov 2026 – present",
      detail: "Learning how brokers work and identifying where AI could help with day-to-day tasks.",
    },
    {
      title: "Co-founder",
      organisation: "IIDev Studio",
      period: "Aug 2026 – present",
      detail: "Build business systems, web apps, and AI tools. Built the studio’s sales system to track enquiries, alert the team on Telegram, and draft replies for review.",
    },
    {
      title: "Associate Consultant, Software Developer",
      organisation: "E-Outsource Asia (VISEO Asia)",
      period: "Jan 2025 – Mar 2026",
      detail: "Helped a carmaker replace legacy customs-clearance screens with a Flutter web app. Designed Laravel APIs and the MySQL data layer to move work out of spreadsheets.",
    },
  ],
  projects: [
    {
      name: "KerjaKit",
      detail: "Built IIDev Studio’s bilingual job-search app from a personal open-source résumé tool. Users can compare their experience with a job posting and tailor a résumé in English or Bahasa Melayu.",
    },
    {
      name: "Baymax",
      detail: "Led repository setup and tooling for a six-person team building a Chrome extension that guides developers through Google Cloud deployments. Won first place at Gamuda AI Academy’s Capstone Demo Day.",
    },
  ],
  skills: [
    { area: "Languages", tools: "TypeScript, Python, Dart, PHP, SQL" },
    { area: "Web and AI", tools: "React, Next.js, Flutter, FastAPI, Laravel, LangChain" },
    { area: "Infrastructure", tools: "Google Cloud Run, Cloudflare Workers, Docker, Terraform" },
  ],
  education: [
    { title: "Fullstack AI Developer Track", organisation: "Gamuda AI Academy", period: "May – Jul 2026" },
    { title: "Bachelor of Computer Science (Software Engineering)", organisation: "Management & Science University", period: "2021 – 2024" },
  ],
};
