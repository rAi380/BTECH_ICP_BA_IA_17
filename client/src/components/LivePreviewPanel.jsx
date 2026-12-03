import { KeyRound, FolderTree, Sparkles } from 'lucide-react';
import FileTree from './FileTree';

export default function LivePreviewPanel({ preview, loading, error }) {
  return (
    <aside className="space-y-4 rounded-xl border border-[#27304A] bg-[#151B2E] p-4">
      <div className="flex items-center justify-between border-b border-[#27304A] pb-3">
        <div className="flex items-center gap-2">
          <FolderTree className="h-4 w-4 text-[#14B8A6]" />
          <h2 className="text-sm font-semibold text-[#E5E9F5]">Live Structure Preview</h2>
        </div>
        <span className="font-mono text-xs text-[#8A93AD]">
          {loading ? 'Resolving...' : `${preview.fileTree?.length || 0} files`}
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2.5 text-xs text-[#F59E0B]">
          {error}
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#8A93AD]">
          <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" />
          <span>Resolved Order</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(preview.resolved || []).map((key) => (
            <span
              key={key}
              className="rounded-md border border-[#27304A] bg-[#0B1020] px-2 py-0.5 font-mono text-[11px] text-[#14B8A6]"
            >
              {key}
            </span>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-[#8A93AD]">Generated Project Tree</p>
        <FileTree files={preview.fileTree || []} />
      </div>

      <div>
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#8A93AD]">
          <KeyRound className="h-3.5 w-3.5 text-[#F59E0B]" />
          <span>.env.example Keys ({preview.envKeys?.length || 0})</span>
        </div>
        <div className="space-y-1.5 rounded-lg border border-[#27304A] bg-[#0B1020] p-3 font-mono text-xs">
          {(preview.envKeys || []).map((env) => (
            <div key={env.key} className="flex items-center justify-between gap-2">
              <span className="text-[#E5E9F5]">{env.key}</span>
              <span className="text-[10px] text-[#8A93AD]">
                {env.required ? 'required' : 'optional'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
