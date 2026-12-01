// Sample meeting: Calder & Finch Logistics is a fictional company; every name, number and quote here is invented for this demo.
export const SAMPLE_TITLE = "Weekly ops sync, Calder & Finch Logistics";
export const SAMPLE_DATE = "2026-12-01"; // a Tuesday
export const SAMPLE_ATTENDEES: Record<string, string> = {
  "Priya Nair": "priya.nair@calderfinch.example",
  "Marcus Webb": "marcus.webb@calderfinch.example",
  "Ines Duarte": "ines.duarte@calderfinch.example",
  "Tom Okafor": "tom.okafor@calderfinch.example",
  "Hannah Lindqvist": "hannah.lindqvist@calderfinch.example",
  "Dev Raman": "dev.raman@calderfinch.example",
};
export const SAMPLE_TRANSCRIPT = `[00:00:12] Priya Nair: Okay, let's get started. Three things today: the Leeds dock backlog, the Northline carrier SLA renewal, and the holiday cover rota.
[00:00:41] Marcus Webb: Leeds is still about two hundred pallets behind. The second shift started Monday and it is helping, but we are short on forklift drivers.
[00:01:20] Priya Nair: How many do we need to clear it before the peak?
[00:01:34] Marcus Webb: Two agency drivers for three weeks. I'll send the agency request to Tom by Thursday.
[00:02:05] Tom Okafor: The budget is there. Agency drivers are approved for three weeks.
[00:02:30] Priya Nair: Great, thanks Tom. Next, Northline. Ines, where are we on the SLA?
[00:02:48] Ines Duarte: Northline wants a three percent rate rise and a twelve month term. Their account manager is flexible on the term but not on the rate.
[00:03:25] Tom Okafor: Three percent is above what we budgeted. We can live with it if the penalty clauses stay as they are.
[00:03:52] Priya Nair: So we'll go with a twelve month term at three percent, provided the penalty clauses stay.
[00:04:10] Ines Duarte: Understood. I'll send the revised SLA draft back to Northline on Friday 4 December.
[00:04:31] Priya Nair: Tom, can you check the penalty clause wording with legal?
[00:04:38] Tom Okafor: Yes, I can do that, but legal won't reply before next week.
[00:05:02] Priya Nair: Fine, let's see what they say. Moving on to holiday cover. We need to publish the rota before the 14th or people will book flights.
[00:05:44] Marcus Webb: The warehouse rota is mostly done. Someone should ask the night shift who is willing to work Christmas Eve.
[00:06:15] Dev Raman: Customer success only needs two people on the 24th. I'll draft the customer holiday-hours notice and have it ready for Priya's review on Thursday.
[00:06:49] Priya Nair: We've agreed the holiday-hours notice goes out as a plain email, not the newsletter template.
[00:07:12] Hannah Lindqvist: The scanner firmware update is still blocked by the vendor. We should decide whether to freeze system changes over the peak.
[00:07:46] Priya Nair: Hannah, please send me the vendor's patch timeline.
[00:07:51] Hannah Lindqvist: Will do. I'll have it to you tomorrow.
[00:08:20] Priya Nair: Action: Marcus to post the Leeds backlog count in the ops channel every morning until the 18th.
[00:08:41] Priya Nair: One last thing. Can you cover the Monday customer call? I'm out that day.
[00:08:55] Marcus Webb: I need to get back to the dock. Anything else for me?
[00:09:03] Priya Nair: No. Thanks everyone, same time next Tuesday.`;
