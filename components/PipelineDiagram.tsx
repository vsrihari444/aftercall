const steps = [
  { name: "Intake", text: "Transcript, email, or a short audio file." },
  { name: "Transcriber", text: "Audio becomes text. Text passes through." },
  { name: "Extraction", text: "A structured job ticket, including what is missing." },
  { name: "QA coach", text: "Four scores. Every point carries a quote." },
  { name: "Verifier", text: "Code keeps a point only if the quote is in the source." },
  { name: "Drafter", text: "An email and an SMS. Neither is sent." },
  { name: "Person", text: "Copy or approve. The desk has no send button." },
];

export function PipelineDiagram() {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
      {steps.map((step, index) => (
        <li key={step.name} className="rounded-2xl border border-line bg-card p-3 shadow-desk">
          <span className="font-mono text-[11px] text-copper">{String(index + 1).padStart(2, "0")}</span>
          <p className="mt-1 font-display text-lg leading-tight text-ink">{step.name}</p>
          <p className="mt-1 text-sm leading-snug text-ink/70">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
