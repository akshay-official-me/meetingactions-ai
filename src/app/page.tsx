import { SiteShell } from "@/components/kit/site-shell";
import { MeetingActions } from "@/components/meeting-actions";

export default function Home() {
  return (
    <SiteShell name="MeetingActions AI" tagline="Transcript in, accountable actions out" repo="https://github.com/akshay-official-me/meetingactions-ai">
      <MeetingActions />
    </SiteShell>
  );
}
