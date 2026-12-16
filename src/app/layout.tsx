import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { site } from "@/config/site";
import "./globals.css";

const vt323 = localFont({
  src: "../../assets/fonts/vt323/VT323-Regular.ttf",
  weight: "400",
  variable: "--font-vt323",
});

const siteUrl = site.url;
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

const pageTitle =
  "Isyraf Afifi - Applied AI Engineer in Malaysia";
const pageDescription =
  "Isyraf Afifi is an Applied AI Engineer in Malaysia and co-founder of IIDev Studio, the software studio behind KerjaKit.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: pageTitle,
    template: `%s | ${site.shortName} Afifi`,
  },
  description: pageDescription,
  keywords: [
    "software engineer",
    "fullstack developer",
    "Malaysia",
    "Next.js",
    "React",
    "FastAPI",
    "Google Cloud",
    "AI",
    "DevOps",
    "Muhammad Isyraf Afifi",
  ],
  alternates: {
    canonical: siteUrl,
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    title: pageTitle,
    description: pageDescription,
    siteName: "Isyraf's Website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true },
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  url: siteUrl,
  email: site.email,
  jobTitle: site.role,
  worksFor: { "@type": "Organization", name: "RM Investment Bank" },
  alumniOf: [
    { "@type": "Organization", name: "Yayasan Gamuda x Google Cloud" },
    {
      "@type": "CollegeOrUniversity",
      name: "Management & Science University (MSU)",
    },
  ],
  knowsAbout: [
    "Next.js",
    "React",
    "TypeScript",
    "FastAPI",
    "Google Cloud",
    "Docker",
    "LangChain",
    "LLM evaluation",
    "Agentic AI",
    "Model Context Protocol (MCP)",
    "PostgreSQL",
    "DevOps",
  ],
  sameAs: [
    "https://github.com/yapsancode",
    "https://linkedin.com/in/muhammad-isyraf-afifi",
    "https://kerjakit.com",
    "https://iidevstudio.com",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={vt323.variable}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
