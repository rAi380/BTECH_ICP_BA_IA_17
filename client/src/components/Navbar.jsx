export default function Navbar({ onHome, onBuild, activePage }) {
  return (
    <header className="site-header">
      <div className="nav-inner">
        <button className="brand" type="button" onClick={onHome} aria-label="Foundry home">
          <span className="brand-mark" aria-hidden="true">
            F
          </span>
          <span>foundry</span>
        </button>
        <nav className="nav-links" aria-label="Main navigation">
          <button
            className={activePage === "home" ? "nav-link active" : "nav-link"}
            type="button"
            onClick={onHome}
          >
            Home
          </button>
          <button
            className={activePage === "builder" ? "nav-link active" : "nav-link"}
            type="button"
            onClick={onBuild}
          >
            Builder
          </button>
        </nav>
        <button className="button button-small button-outline nav-cta" type="button" onClick={onBuild}>
          Start building <span aria-hidden="true">↗</span>
        </button>
      </div>
    </header>
  );
}
