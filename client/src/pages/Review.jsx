import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, CheckCircle2, Copy, ArrowLeft } from 'lucide-react';
import { api, triggerZipDownload, extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useBuilderStore } from '../store/useBuilderStore';
import FileTree from '../components/FileTree';

export default function Review() {
  const { user } = useAuth();
  const { blueprint, preview, refreshPreview } = useBuilderStore();
  const [stage, setStage] = useState('idle'); // idle | resolving | rendering | zipping | ready
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    refreshPreview();
  }, []);

  const setupCommands = `unzip ${blueprint.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip
cd ${blueprint.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
npm install && npm run install:all
cp .env.example .env
npm run seed && npm run dev`;

  const handleGenerate = async () => {
    setError('');
    if (!user) {
      setError('Please sign in first to generate and download your project zip.');
      return;
    }

    try {
      setStage('resolving');
      await new Promise((r) => setTimeout(r, 150));
      setStage('rendering');
      const payload = blueprint.buildId
        ? { buildId: blueprint.buildId }
        : {
            name: blueprint.name,
            store: {
              currency: blueprint.store.currency,
              theme: blueprint.store.theme,
              ...(blueprint.store.logoUrl?.trim() ? { logoUrl: blueprint.store.logoUrl.trim() } : {}),
            },
            modules: blueprint.modules,
            options: blueprint.options,
          };

      setStage('zipping');
      const res = await api.post('/generate', payload, { responseType: 'blob' });
      const slug = blueprint.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      triggerZipDownload(res.data, `${slug || 'store'}.zip`);
      setStage('ready');
    } catch (err) {
      setStage('idle');
      setError(await extractApiError(err, 'Generation failed'));
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(setupCommands);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/build"
            className="inline-flex items-center gap-1 text-xs text-[#8A93AD] hover:text-[#E5E9F5]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Wizard</span>
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-[#E5E9F5]">
            Review & Generate — {blueprint.name}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={stage !== 'idle' && stage !== 'ready'}
          className="inline-flex items-center gap-2 rounded-lg bg-[#14B8A6] px-6 py-3 text-sm font-semibold text-[#0B1020] hover:opacity-90 disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>
            {stage === 'resolving'
              ? 'Resolving graph...'
              : stage === 'rendering'
                ? 'Rendering templates...'
                : stage === 'zipping'
                  ? 'Streaming zip...'
                  : 'Generate & Download Zip'}
          </span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 text-sm text-[#F59E0B]">
          {error}{' '}
          {!user && (
            <Link to="/login" className="ml-2 underline">
              Sign in now
            </Link>
          )}
        </div>
      )}

      {stage === 'ready' && (
        <div className="flex items-center gap-2 rounded-xl border border-[#14B8A6]/50 bg-[#14B8A6]/10 p-4 text-sm text-[#14B8A6]">
          <CheckCircle2 className="h-5 w-5" />
          <span>Your MERN project zip has been generated and downloaded!</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-[#27304A] bg-[#151B2E] p-5">
          <h2 className="font-semibold text-[#E5E9F5]">
            File Tree Preview ({preview.fileTree?.length || 0} files)
          </h2>
          <FileTree files={preview.fileTree || []} />
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5 space-y-3">
            <h2 className="font-semibold text-[#E5E9F5]">Dependency Resolution Map</h2>
            <div className="flex flex-wrap gap-1.5">
              {(preview.resolved || []).map((key) => (
                <span
                  key={key}
                  className="rounded border border-[#6366F1]/40 bg-[#6366F1]/10 px-2.5 py-1 font-mono text-xs text-[#E5E9F5]"
                >
                  {key}
                </span>
              ))}
            </div>
            {(preview.autoAdded || []).length > 0 && (
              <div className="space-y-1 pt-2 text-xs text-[#8A93AD]">
                {preview.autoAdded.map((a) => (
                  <p key={a.module}>
                    <span className="font-mono text-[#14B8A6]">{a.module}</span> auto-added
                    (required by {a.requiredBy.join(', ')})
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5 space-y-3">
            <h2 className="font-semibold text-[#E5E9F5]">.env.example Keys</h2>
            <div className="space-y-2 font-mono text-xs">
              {(preview.envKeys || []).map((k) => (
                <div
                  key={k.key}
                  className="flex items-start justify-between gap-2 rounded bg-[#0B1020] p-2.5"
                >
                  <div>
                    <span className="text-[#14B8A6]">{k.key}</span>
                    <p className="text-[11px] text-[#8A93AD]">{k.comment}</p>
                  </div>
                  <span className="text-[10px] text-[#F59E0B]">
                    {k.required ? 'REQUIRED' : 'OPTIONAL'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-[#E5E9F5]">Quick Run Commands</h2>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded border border-[#27304A] bg-[#0B1020] px-2.5 py-1 font-mono text-[11px] text-[#8A93AD] hover:text-[#E5E9F5]"
              >
                <Copy className="h-3 w-3" />
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-[#0B1020] p-3 font-mono text-xs text-[#E5E9F5]">
              {setupCommands}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
