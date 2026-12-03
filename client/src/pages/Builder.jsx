import { useState } from "react";
import BuildSummary from "../components/BuildSummary.jsx";
import FileTree from "../components/FileTree.jsx";
import ModuleCard from "../components/ModuleCard.jsx";
import WizardStepper from "../components/WizardStepper.jsx";
import { useBuilder } from "../store/builderStore.js";

const stepTitles = [
  ["Start with the basics", "Give your project a name and a little context."],
  ["Choose your modules", "Add the capabilities you have in mind for this store."],
  ["Set your preferences", "Capture a few choices to guide the project."],
  ["Review your project", "Make sure the brief reflects what you want to build."],
  ["Ready when the services are", "Your project details are saved here as a local draft."],
];

export default function Builder({ onExit }) {
  const { state, dispatch } = useBuilder();
  const [moduleDraft, setModuleDraft] = useState("");
  const [basicsError, setBasicsError] = useState("");
  const [moduleError, setModuleError] = useState("");
  const { currentStep, basics, modules, options } = state;
  const [title, subtitle] = stepTitles[currentStep];

  function goNext() {
    if (currentStep === 0 && !basics.projectName.trim()) {
      setBasicsError("Add a project name to continue.");
      return;
    }
    setBasicsError("");
    dispatch({ type: "set-step", step: Math.min(currentStep + 1, stepTitles.length - 1) });
  }

  function addModule(event) {
    event.preventDefault();
    const name = moduleDraft.trim();
    if (!name) return;
    if (modules.some((module) => module.toLowerCase() === name.toLowerCase())) {
      setModuleError("That draft module is already on your list.");
      return;
    }
    dispatch({ type: "add-module", name });
    setModuleDraft("");
    setModuleError("");
  }

  function updateBasics(event) {
    const { name, value } = event.target;
    dispatch({ type: "update-basics", field: name, value });
    if (name === "projectName" && value.trim()) setBasicsError("");
  }

  return (
    <main className="builder-page">
      <div className="builder-wrap">
        <div className="builder-topline">
          <button className="back-home" type="button" onClick={onExit}>
            <span aria-hidden="true">←</span> Back to home
          </button>
          <span className="draft-indicator"><i /> LOCAL DRAFT</span>
        </div>
        <div className="builder-heading">
          <div>
            <span className="eyebrow">STOREFRONT BUILDER</span>
            <h1>Build your brief.</h1>
          </div>
          <p>Take it one step at a time. Your progress stays in this session.</p>
        </div>
        <WizardStepper
          currentStep={currentStep}
          onStepSelect={(step) => dispatch({ type: "set-step", step })}
        />
        <section className="wizard-panel" aria-live="polite">
          <div className="wizard-panel-heading">
            <div>
              <span className="step-counter">STEP 0{currentStep + 1} / 05</span>
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          </div>

          {currentStep === 0 && (
            <div className="form-grid">
              <label className="field">
                <span>Project name <b>*</b></span>
                <input
                  autoFocus
                  name="projectName"
                  value={basics.projectName}
                  onChange={updateBasics}
                  placeholder="e.g. Northstar Goods"
                  maxLength={70}
                  aria-describedby={basicsError ? "project-name-error" : undefined}
                />
                {basicsError && <small className="field-error" id="project-name-error">{basicsError}</small>}
              </label>
              <label className="field">
                <span>Store name</span>
                <input
                  name="storeName"
                  value={basics.storeName}
                  onChange={updateBasics}
                  placeholder="What customers will see"
                  maxLength={70}
                />
              </label>
              <label className="field">
                <span>Industry</span>
                <input
                  name="industry"
                  value={basics.industry}
                  onChange={updateBasics}
                  placeholder="e.g. Home goods, apparel"
                  maxLength={70}
                />
              </label>
              <label className="field field-wide">
                <span>What are you building?</span>
                <textarea
                  name="description"
                  value={basics.description}
                  onChange={updateBasics}
                  placeholder="Share a little about your products, audience, or goals..."
                  rows="4"
                  maxLength={500}
                />
                <small className="field-hint">{basics.description.length}/500</small>
              </label>
            </div>
          )}

          {currentStep === 1 && (
            <div className="module-step">
              <div className="notice-card">
                <span className="notice-mark" aria-hidden="true">i</span>
                <p>
                  The module catalogue isn’t connected yet. Add draft module names below;
                  they won’t be checked against the real catalogue or sent to a service.
                </p>
              </div>
              <form className="module-entry" onSubmit={addModule}>
                <label className="field module-input">
                  <span>Add a module to your draft</span>
                  <input
                    value={moduleDraft}
                    onChange={(event) => {
                      setModuleDraft(event.target.value);
                      setModuleError("");
                    }}
                    placeholder="Type a module name"
                    maxLength={60}
                  />
                </label>
                <button className="button button-secondary add-button" type="submit" disabled={!moduleDraft.trim()}>
                  Add module <span aria-hidden="true">+</span>
                </button>
              </form>
              {moduleError && <p className="field-error module-error" role="alert">{moduleError}</p>}
              {modules.length > 0 ? (
                <div className="module-list" aria-label="Draft modules">
                  {modules.map((module) => (
                    <ModuleCard
                      key={module}
                      name={module}
                      onRemove={() => dispatch({ type: "remove-module", name: module })}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-modules">
                  <span aria-hidden="true">＋</span>
                  <strong>No modules added</strong>
                  <p>Your draft module selections will appear here.</p>
                </div>
              )}
            </div>
          )}

          {currentStep === 2 && (
            <div className="options-grid">
              <label className="field">
                <span>Visual direction</span>
                <select
                  value={options.visualStyle}
                  onChange={(event) => dispatch({ type: "update-option", field: "visualStyle", value: event.target.value })}
                >
                  <option>Minimal</option>
                  <option>Editorial</option>
                  <option>Bold</option>
                  <option>Playful</option>
                </select>
              </label>
              <label className="field">
                <span>Preferred language</span>
                <select
                  value={options.language}
                  onChange={(event) => dispatch({ type: "update-option", field: "language", value: event.target.value })}
                >
                  <option>JavaScript</option>
                  <option>TypeScript</option>
                </select>
              </label>
              <label className="toggle-card">
                <span className="toggle-copy">
                  <strong>Sample data preference</strong>
                  <small>Record whether you’d like sample data in the project.</small>
                </span>
                <input
                  type="checkbox"
                  checked={options.includeSampleData}
                  onChange={(event) => dispatch({ type: "update-option", field: "includeSampleData", value: event.target.checked })}
                  aria-label="Request sample data"
                />
              </label>
              <p className="options-disclaimer">
                These are draft preferences only. They are not applied until the project-generation service is connected.
              </p>
            </div>
          )}

          {currentStep === 3 && (
            <div className="review-layout">
              <BuildSummary basics={basics} modules={modules} options={options} />
              <div className="preview-card">
                <div className="preview-card-heading">
                  <div><span className="eyebrow">PROJECT FILES</span><h3>File tree preview</h3></div>
                  <span className="preview-unavailable">NOT AVAILABLE</span>
                </div>
                <FileTree />
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="generate-state">
              <div className="generate-icon" aria-hidden="true">↗</div>
              <span className="eyebrow">GENERATION SERVICE NOT CONNECTED</span>
              <h3>Your brief is ready to hand off.</h3>
              <p>
                This frontend has no generation API configured. Nothing has been generated
                or downloaded. Once the backend contract is available, this step can submit
                your brief and show the actual result.
              </p>
              <div className="generate-summary">
                <span>PROJECT</span><strong>{basics.projectName || "Untitled project"}</strong>
                <span>STATUS</span><strong className="status-text">Draft · not submitted</strong>
              </div>
              <button
                className="button button-disabled"
                type="button"
                disabled
                title="Waiting for the project-generation API"
              >
                Generate project <span aria-hidden="true">↗</span>
              </button>
            </div>
          )}

          <div className="wizard-footer">
            <button
              className="button button-quiet"
              type="button"
              onClick={() => dispatch({ type: "set-step", step: Math.max(currentStep - 1, 0) })}
              disabled={currentStep === 0}
            >
              <span aria-hidden="true">←</span> Back
            </button>
            {currentStep < 4 ? (
              <button className="button button-primary" type="button" onClick={goNext}>
                {currentStep === 3 ? "Continue to generate" : "Continue"}
                <span aria-hidden="true">→</span>
              </button>
            ) : (
              <button className="button button-secondary" type="button" onClick={onExit}>
                Return to home
              </button>
            )}
          </div>
        </section>
        <p className="builder-footnote">Draft details live in this browser session and are not saved to an account.</p>
      </div>
    </main>
  );
}
