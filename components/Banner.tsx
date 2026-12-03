export function Banner({ kind, message }: { kind: string; message: string }) {
  const tone =
    kind === "config"
      ? "border-copper bg-coppersoft text-copper"
      : kind === "rate_limit" || kind === "unavailable" || kind === "timeout"
        ? "border-amber bg-ambersoft text-amber"
        : "border-copper bg-coppersoft text-copper";

  return (
    <div role="status" aria-live="polite" className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${tone}`}>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em]">{labelFor(kind)}</p>
      <p className="mt-1 text-ink">{message}</p>
    </div>
  );
}

function labelFor(kind: string): string {
  if (kind === "config") return "Configuration";
  if (kind === "rate_limit") return "Rate limit";
  if (kind === "timeout") return "Timeout";
  if (kind === "audio") return "Audio";
  if (kind === "schema") return "Structured output";
  if (kind === "input") return "Input";
  return "Could not finish";
}
