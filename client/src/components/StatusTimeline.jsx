import { STATUS_STEPS } from "../utils.js";

// Shows Received → Being Prepared → Delivered.
// Steps before the current one are "done", the current one is "current", the rest "pending".
export default function StatusTimeline({ status }) {
  const currentIndex = STATUS_STEPS.indexOf(status);

  return (
    <ol className="timeline">
      {STATUS_STEPS.map((step, i) => {
        const state = i < currentIndex ? "done" : i === currentIndex ? "current" : "pending";
        return (
          <li key={step} className={`step ${state}`}>
            <span className="dot">{i < currentIndex || (state === "current" && step === "Delivered") ? "✓" : i + 1}</span>
            <span className="step-label">{step}</span>
          </li>
        );
      })}
    </ol>
  );
}
