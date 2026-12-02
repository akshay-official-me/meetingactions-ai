"use client";
import { useState } from "react";
import { ResetDialog, RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { LongText } from "@/components/app/long-text";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { Button, Card, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { saveSettings } from "@/lib/actions";
import { allowed, type Settings } from "@/lib/db";
import { download } from "@/lib/download";

export default function SettingsPage() {
  const { s } = useWorkspace();
  const act = useAct();
  const admin = allowed(s, "admin");
  const [form, setForm] = useState(s.settings);
  const [seen, setSeen] = useState(JSON.stringify(s.settings));
  const [resetting, setResetting] = useState(false);
  if (seen !== JSON.stringify(s.settings)) { setSeen(JSON.stringify(s.settings)); setForm(s.settings); }
  // Saved on leaving each box, so typed text is not lost by moving to another page.
  const save = (next: Settings) => { if (admin && next.desk.trim() && JSON.stringify(next) !== JSON.stringify(s.settings)) act((x) => saveSettings(x, next), "Settings saved", true); };
  return (
    <>
      <PageHeader title="Settings" />
      <RoleNote need="admin" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl">Workspace</h2>
          <form noValidate className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); act((x) => saveSettings(x, form), "Settings saved", true); }}>
            <Field label="Workspace name"><input disabled={!admin} value={form.desk} maxLength={80} onChange={(e) => setForm({ ...form, desk: e.target.value })} onBlur={() => save(form)} className={fieldCls} /></Field>
            <Field label="Email sign-off" hint="Changing this changes every generated draft, so existing approvals are withdrawn."><LongText printId="print-signoff" disabled={!admin} rows={3} limit={200} value={form.signoff} onValue={(signoff) => setForm((x) => ({ ...x, signoff }))} onBlur={() => save(form)} className={fieldCls} /></Field>
            <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" disabled={!admin} checked={form.includeDecisions} onChange={(e) => { const next = { ...form, includeDecisions: e.target.checked }; setForm(next); save(next); }} />Include decisions in follow-up emails</label>
            <Button type="submit" disabled={!admin}>Save settings</Button>
          </form>
        </Card>
        <div className="space-y-4">
          <AIModePanel />
          <Card><h2 className="text-xl">Appearance</h2><div className="mt-2 flex items-center gap-3"><ThemeToggle /><span className="text-sm text-muted-foreground">Switch between light and dark</span></div></Card>
          <Card><h2 className="text-xl">Your data</h2><p className="mt-1 text-sm text-muted-foreground">Everything stays in this browser.</p>
            <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={() => download("meetingactions-backup.json", JSON.stringify(s, null, 2), "application/json")}>Download backup</Button><Button variant="danger" disabled={!admin} onClick={() => setResetting(true)}>Reset demo data</Button></div></Card>
        </div>
      </div>
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
    </>
  );
}
