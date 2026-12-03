const highlights = [
  {
    number: "01",
    title: "Shape your storefront",
    detail: "Set the direction, audience, and goals for your next commerce project.",
  },
  {
    number: "02",
    title: "Choose what you need",
    detail: "Collect the modules and preferences that make the build your own.",
  },
  {
    number: "03",
    title: "Review before you build",
    detail: "See your project brief before it is handed to the generation service.",
  },
];

export default function Home({ onStart }) {
  return (
    <main>
      <section className="hero section-wrap">
        <div className="hero-copy">
          <span className="hero-label">
            <span className="pulse-dot" /> YOUR STORE, BETTER BUILT
          </span>
          <h1>
            From big idea
            <br />
            to <span className="text-accent">storefront.</span>
          </h1>
          <p className="hero-description">
            Plan a commerce experience that fits your business. A clear, guided
            workflow from your first brief to a build-ready project.
          </p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={onStart}>
              Open the builder <span aria-hidden="true">→</span>
            </button>
            <span className="hero-note">Five focused steps. Your decisions, in one place.</span>
          </div>
          <div className="hero-proof">
            <span className="proof-icon" aria-hidden="true">✳</span>
            <span>Thoughtful setup for your next commerce project</span>
          </div>
        </div>
        <div className="hero-visual" aria-label="Preview of a storefront project brief">
          <div className="visual-glow" />
          <div className="preview-window">
            <div className="preview-topbar">
              <span className="window-dots"><i /><i /><i /></span>
              <span>PROJECT OVERVIEW</span>
              <span className="preview-live"><i /> IN PROGRESS</span>
            </div>
            <div className="preview-content">
              <div className="preview-kicker">YOUR NEXT BIG THING</div>
              <div className="preview-title">A store that feels<br />like <em>you.</em></div>
              <div className="preview-rule" />
              <div className="preview-data">
                <div><span>PROJECT</span><strong>New storefront</strong></div>
                <div><span>WORKFLOW</span><strong>5 clear steps</strong></div>
              </div>
              <div className="preview-progress">
                <span>PROJECT SETUP</span><strong>01 <small>/ 05</small></strong>
                <div className="progress-track"><i /></div>
              </div>
            </div>
            <div className="preview-footer"><span>BUILT AROUND YOUR BUSINESS</span><span>✳</span></div>
          </div>
          <div className="floating-tag"><span className="tag-check">✓</span><span>Start with a clear brief</span></div>
          <div className="visual-index">01 — 05</div>
        </div>
      </section>

      <section className="how-section section-wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow">A BETTER WAY TO BEGIN</span>
            <h2>Make the first decisions count.</h2>
          </div>
          <p>A considered starting point for the store you have in mind.</p>
        </div>
        <div className="highlight-grid">
          {highlights.map((item) => (
            <article className="highlight-card" key={item.number}>
              <span className="highlight-number">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="site-footer section-wrap">
        <span>foundry<span className="footer-period">.</span></span>
        <span>Plan with purpose. Build when you’re ready.</span>
      </footer>
    </main>
  );
}
