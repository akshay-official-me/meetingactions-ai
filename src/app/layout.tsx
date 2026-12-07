import type { Metadata } from "next";
import { Azeret_Mono, Funnel_Display, Funnel_Sans, Petrona } from "next/font/google";
import { ThemeKeeper, themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

// next/font fetches these free fonts at build time and self-hosts them: no CDN request at runtime.
const display = Funnel_Display({ variable: "--f-display", subsets: ["latin"] });
const body = Funnel_Sans({ variable: "--f-body", subsets: ["latin"] });
/** The voice of the record: transcript lines, quotes and follow-up letters. */
const record = Petrona({ variable: "--f-record", subsets: ["latin"], style: ["normal", "italic"] });
const code = Azeret_Mono({ variable: "--f-code", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingActions AI: every action item tied to the line that said it",
  description:
    "Paste a meeting transcript. Get decisions and action items with owners and due dates, each linked to the exact transcript line. Ambiguous owners and dates are flagged, follow-up emails wait for your approval, and nothing is ever sent. Portfolio demo by Akshay Kumar.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${record.variable} ${code.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Keep this in <body>: a hand-written <head> here can make React hydrate <body> from inside <head> on some loads. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <ThemeKeeper />
        {children}
      </body>
    </html>
  );
}
