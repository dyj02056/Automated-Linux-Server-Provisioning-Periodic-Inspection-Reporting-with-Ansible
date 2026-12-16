export interface Step {
  title: string;
  body: string;
}

export function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="stepper" aria-label="장애 대응 4단계">
      {steps.map((s, i) => (
        <li key={s.title} className="step" data-testid="step">
          <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true" className="step-mark">
            <circle cx="18" cy="18" r="16" fill="var(--panel)" stroke="var(--accent)" strokeWidth="2" />
            <text x="18" y="23" textAnchor="middle" className="step-n">{i + 1}</text>
          </svg>
          <div className="step-body">
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
