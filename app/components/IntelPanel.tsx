import { Orb, STATE_LABEL, type OrbState } from "./Orb";
import { providerName } from "./Sidebar";

export type Activity = {
  state: OrbState;
  provider?: string;
  model?: string;
  tool?: string;
  step: number;
  maxSteps: number;
  memories: number | null;
};

export const IDLE: Activity = { state: "idle", step: 0, maxSteps: 5, memories: null };

const TOOL_NAMES: Record<string, string> = { webSearch: "Brave Search", searchDocuments: "Your documents", calculator: "Calculator" };

export default function IntelPanel({ activity, health }: { activity: Activity; health: string }) {
  const rows = [
    ["Agent status", STATE_LABEL[activity.state]],
    ["Active model", activity.provider ? `${providerName(activity.provider)} · ${activity.model}` : "—"],
    ["Last tool", activity.tool ? TOOL_NAMES[activity.tool] || activity.tool : "None"],
    ["Execution steps", `${activity.step} / ${activity.maxSteps}`],
    ["Memory retrieval", activity.memories === null ? "—" : `${activity.memories} ${activity.memories === 1 ? "memory" : "memories"}`],
    ["Provider health", health]
  ];
  return (
    <aside className="intel glass" aria-label="Agent activity">
      <Orb state={activity.state} size={132} />
      <div className="progress" aria-hidden="true"><i style={{ width: `${Math.min(activity.step / activity.maxSteps, 1) * 100}%` }} /></div>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </aside>
  );
}
