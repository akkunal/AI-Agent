export type OrbState = "idle" | "thinking" | "searching" | "reading" | "tool" | "writing" | "done" | "error";

export const STATE_LABEL: Record<OrbState, string> = {
  idle: "Ready",
  thinking: "Thinking",
  searching: "Searching the web",
  reading: "Searching your documents",
  tool: "Calculating",
  writing: "Preparing your answer",
  done: "Completed",
  error: "Something went wrong"
};

// The intelligence core: a point of light inside three incomplete orbits.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeWidth="2.6" aria-hidden="true">
      <circle cx="24" cy="24" r="8" stroke="var(--blue)" strokeDasharray="36 15" />
      <circle cx="24" cy="24" r="14" stroke="var(--nebula)" strokeDasharray="56 32" transform="rotate(120 24 24)" />
      <circle cx="24" cy="24" r="20" stroke="var(--aurora)" strokeDasharray="64 62" transform="rotate(235 24 24)" />
      <circle cx="24" cy="24" r="3.6" fill="var(--text)" />
    </svg>
  );
}

export function Orb({ state, size = 120 }: { state: OrbState; size?: number }) {
  return (
    <div className="orb" data-state={state} style={{ width: size, height: size }} role="img" aria-label={STATE_LABEL[state]}>
      <span className="orb-glow" />
      <span className="orb-core" />
      <span className="orb-ring orb-ring-a" />
      <span className="orb-ring orb-ring-b" />
      <span className="orb-ring orb-ring-c" />
      <span className="orb-particles"><i /><i /><i /></span>
    </div>
  );
}
