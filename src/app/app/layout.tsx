import { AppShell } from "@/components/app/shell";
import { AISettingsProvider } from "@/lib/ai-settings";
// The AI key provider lives here, not in the root layout: it watches saved state, which must not interrupt hydration of public pages.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AISettingsProvider><AppShell>{children}</AppShell></AISettingsProvider>;
}
