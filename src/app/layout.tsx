import type { Metadata } from "next";
import { Familjen_Grotesk, Figtree, Martian_Mono } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

const display = Familjen_Grotesk({ variable: "--f-display", subsets: ["latin"] });
const body = Figtree({ variable: "--f-body", subsets: ["latin"] });
const code = Martian_Mono({ variable: "--f-code", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MeetingActions AI: every action item tied to the line that said it",
  description:
    "Paste a meeting transcript. Get decisions and action items with owners and due dates, each linked to the exact transcript line. Ambiguous owners and dates are flagged, follow-up emails wait for your approval, and nothing is ever sent. Portfolio demo by Akshay Kumar.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${code.variable} h-full antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body className="flex min-h-full flex-col"><AISettingsProvider>{children}</AISettingsProvider></body>
    </html>
  );
}
