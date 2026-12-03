const steps = ["Basics", "Modules", "Options", "Review", "Generate"];

export default function WizardStepper({ currentStep, onStepSelect }) {
  return (
    <ol className="wizard-stepper" aria-label="Builder progress">
      {steps.map((step, index) => {
        const status =
          index === currentStep ? "current" : index < currentStep ? "complete" : "upcoming";

        return (
          <li className={`step-item step-${status}`} key={step}>
            <button
              type="button"
              className="step-button"
              onClick={() => index < currentStep && onStepSelect(index)}
              disabled={index >= currentStep}
              aria-current={index === currentStep ? "step" : undefined}
              aria-label={`${step}${index < currentStep ? ", completed; go back" : ""}`}
            >
              <span className="step-number">
                {index < currentStep ? <span aria-hidden="true">✓</span> : `0${index + 1}`}
              </span>
              <span className="step-name">{step}</span>
            </button>
            {index < steps.length - 1 && <span className="step-connector" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
