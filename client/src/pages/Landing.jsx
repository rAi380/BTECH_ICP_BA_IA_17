import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, GitBranch, Layers, Terminal } from 'lucide-react';
import { api } from '../api/client';

export default function Landing() {
  const [modules, setModules] = useState([]);

  useEffect(() => {
    api
      .get('/modules')
      .then((res) => setModules(res.data.data || []))
      .catch(() => {});
  }, []);

  return (
    <main className="landing-page">
      <nav className="landing-nav" aria-label="Landing navigation">
        <Link className="brand" to="/">
          <span className="brand-badge"><GitBranch size={18} /></span>
          <span>ForgeCart Builder</span>
        </Link>
        <div className="landing-nav-actions">
          <Link className="btn btn-ghost" to="/login">Sign in</Link>
          <Link className="btn btn-primary" to="/register">Create account</Link>
        </div>
      </nav>

      <section className="landing-hero">
        <div>
          <span className="hero-badge">
            <Terminal size={14} />
            Autonomous MERN Code Generator
          </span>
          <h1>
            Configure modules. Generate a runnable MERN store.
          </h1>
          <p className="landing-lead">
            Pick your store basics, toggle e-commerce capabilities, resolve dependencies
            automatically, and download a formatted React + Express + MongoDB codebase as a zip.
          </p>
          <div className="landing-actions">
            <Link
              to="/builder"
              className="btn btn-primary btn-lg"
            >
              <span>Launch Builder Wizard</span>
              <ArrowRight size={17} />
            </Link>
            <Link
              to="/login"
              className="btn btn-secondary btn-lg"
            >
              Sign in to Saved Builds
            </Link>
          </div>
        </div>

        <div className="landing-code-card">
          <div className="landing-code-head">
            <span>bloom-boutique.zip</span>
            <span>resolved: 7 modules</span>
          </div>
          <pre>{`bloom-boutique/
├─ client/
│  └─ src/pages/ (Home, ProductDetail, Cart, Checkout, Orders)
├─ server/
│  └─ src/
│     ├─ models/ (User, Product, Category, Cart, Order)
│     ├─ routes/ (auth, products, cart, orders, payments)
│     └─ scripts/seed.js
├─ .env.example   # MONGO_URI, JWT_SECRET, RAZORPAY_KEY_ID
├─ README.md      # npm run install:all -> seed -> dev
└─ package.json`}</pre>
        </div>
      </section>

      <section className="landing-feature-grid">
        <article className="card landing-feature">
          <GitBranch size={22} />
          <h2>Topological Dependency Graph</h2>
          <p>
            Selecting Payments automatically resolves Orders, Cart, Products, and Auth in exact
            dependency order.
          </p>
        </article>
        <article className="card landing-feature">
          <Layers size={22} />
          <h2>EJS Templates + Marker Merging</h2>
          <p>
            Options like product variants, categories, and payment provider change generated models,
            routes, and UI.
          </p>
        </article>
        <article className="card landing-feature">
          <Download size={22} />
          <h2>Prettier + Streamed Zip</h2>
          <p>
            Every generated project includes .env.example, seed data, README, and streams directly
            via archiver.
          </p>
        </article>
      </section>

      <section className="landing-modules">
        <h2>Available Store Modules</h2>
        <div className="landing-module-grid">
          {modules.map((mod) => (
            <article key={mod.key} className="card landing-module">
              <div>
                <strong>{mod.name}</strong>
                <code>{mod.key}</code>
              </div>
              <p>{mod.description}</p>
              {mod.dependsOn?.length > 0 && (
                <code className="landing-dependency">
                  dependsOn: [{mod.dependsOn.join(', ')}]
                </code>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
