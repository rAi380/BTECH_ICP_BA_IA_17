import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GitBranch, Layers, Terminal, Download } from 'lucide-react';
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
    <div className="space-y-16">
      <section className="grid gap-10 rounded-2xl border border-[#27304A] bg-[#151B2E] p-8 lg:grid-cols-2 lg:p-12">
        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#27304A] bg-[#0B1020] px-3 py-1 font-mono text-xs text-[#14B8A6]">
            <Terminal className="h-3.5 w-3.5" />
            Autonomous MERN Code Generator
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-[#E5E9F5] sm:text-5xl">
            Configure modules. Generate a runnable MERN store.
          </h1>
          <p className="text-base text-[#8A93AD]">
            Pick your store basics, toggle e-commerce capabilities, resolve dependencies
            automatically, and download a formatted React + Express + MongoDB codebase as a zip.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/build"
              className="inline-flex items-center gap-2 rounded-lg bg-[#14B8A6] px-5 py-2.5 text-sm font-semibold text-[#0B1020] hover:opacity-90"
            >
              <span>Launch Builder Wizard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-[#27304A] bg-[#0B1020] px-5 py-2.5 text-sm font-semibold text-[#E5E9F5] hover:border-[#6366F1]"
            >
              Sign in to Saved Builds
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-[#27304A] bg-[#0B1020] p-5 font-mono text-xs text-[#E5E9F5]">
          <div className="mb-3 flex items-center justify-between border-b border-[#27304A] pb-2 text-[#8A93AD]">
            <span>bloom-boutique.zip</span>
            <span className="text-[#14B8A6]">resolved: 5 modules</span>
          </div>
          <pre className="overflow-x-auto leading-relaxed text-[#E5E9F5]">{`bloom-boutique/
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

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <GitBranch className="h-5 w-5 text-[#6366F1]" />
          <h2 className="mt-3 font-semibold text-[#E5E9F5]">Topological Dependency Graph</h2>
          <p className="mt-1 text-sm text-[#8A93AD]">
            Selecting Payments automatically resolves Orders, Cart, Products, and Auth in exact
            dependency order.
          </p>
        </div>
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <Layers className="h-5 w-5 text-[#14B8A6]" />
          <h2 className="mt-3 font-semibold text-[#E5E9F5]">EJS Templates + Marker Merging</h2>
          <p className="mt-1 text-sm text-[#8A93AD]">
            Options like product variants, categories, and payment provider change generated models,
            routes, and UI.
          </p>
        </div>
        <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <Download className="h-5 w-5 text-[#F59E0B]" />
          <h2 className="mt-3 font-semibold text-[#E5E9F5]">Prettier + Streamed Zip</h2>
          <p className="mt-1 text-sm text-[#8A93AD]">
            Every generated project includes .env.example, seed data, README, and streams directly
            via archiver.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E9F5]">Available Store Modules</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => (
            <div key={mod.key} className="rounded-xl border border-[#27304A] bg-[#151B2E] p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#E5E9F5]">{mod.name}</span>
                <span className="rounded bg-[#0B1020] px-2 py-0.5 font-mono text-[11px] text-[#6366F1]">
                  {mod.key}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#8A93AD]">{mod.description}</p>
              {mod.dependsOn?.length > 0 && (
                <p className="mt-2 font-mono text-[11px] text-[#14B8A6]">
                  dependsOn: [{mod.dependsOn.join(', ')}]
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
