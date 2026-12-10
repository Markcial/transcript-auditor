export interface ProcessingProps {
  label: string;
  /** 0..1 for a determinate bar, or null for an indeterminate one. */
  fraction: number | null;
  hint?: string;
}

export function Processing({ label, fraction, hint }: ProcessingProps) {
  const determinate = fraction !== null;
  const pct = determinate ? Math.round(fraction * 100) : undefined;
  return (
    <div className="loader">
      <div className="loader-card">
        <div className="loader-top">
          <span className="loader-label">{label}</span>
          {pct !== undefined && <span className="loader-pct">{pct}%</span>}
        </div>
        <div
          className={`bar${determinate ? "" : " bar-indeterminate"}`}
          role="progressbar"
          {...(determinate ? { "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 } : {})}
        >
          <div className="bar-fill" style={determinate ? { width: `${pct}%` } : undefined} />
        </div>
        {hint && <p className="loader-hint">{hint}</p>}
      </div>
    </div>
  );
}
