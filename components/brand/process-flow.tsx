interface ProcessStep {
  title: string;
  description: string;
}

interface ProcessFlowProps {
  caption?: string;
  steps: ProcessStep[];
}

/** A short numbered sequence, set like the three steps on menuwright.com. */
export function ProcessFlow({ caption, steps }: ProcessFlowProps) {
  return (
    <figure className="mw-steps not-prose">
      <ol data-count={steps.length}>
        {steps.map((step, index) => (
          <li key={step.title}>
            <span aria-hidden="true" className="mw-step-number">
              {String(index + 1).padStart(2, '0')}.
            </span>
            <p className="mw-step-title">{step.title}</p>
            <p className="mw-step-text">{step.description}</p>
          </li>
        ))}
      </ol>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}
