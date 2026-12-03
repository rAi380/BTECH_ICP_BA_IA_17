import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, Folder, FileCode } from 'lucide-react';

function buildTree(paths) {
  const root = { name: '', children: new Map(), isFile: false };
  for (const p of paths) {
    const parts = p.split('/');
    let curr = root;
    parts.forEach((part, idx) => {
      const isFile = idx === parts.length - 1;
      if (!curr.children.has(part)) {
        curr.children.set(part, { name: part, children: new Map(), isFile, path: p });
      }
      curr = curr.children.get(part);
    });
  }
  return root;
}

function TreeNode({ node, depth = 0 }) {
  const [open, setOpen] = useState(depth < 2);
  const children = [...node.children.values()].sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  if (node.isFile) {
    return (
      <div
        className="flex items-center gap-1.5 py-0.5 font-mono text-xs text-[#E5E9F5]"
        style={{ paddingLeft: `${depth * 14}px` }}
      >
        <FileCode className="h-3.5 w-3.5 shrink-0 text-[#8A93AD]" />
        <span className="truncate">{node.name}</span>
      </div>
    );
  }

  return (
    <div>
      {node.name && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center gap-1.5 py-0.5 text-left font-mono text-xs text-[#8A93AD] hover:text-[#E5E9F5]"
          style={{ paddingLeft: `${depth * 14}px` }}
        >
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          <Folder className="h-3.5 w-3.5 text-[#6366F1]" />
          <span>{node.name}/</span>
        </button>
      )}
      {open &&
        children.map((child) => (
          <TreeNode key={child.name} node={child} depth={node.name ? depth + 1 : depth} />
        ))}
    </div>
  );
}

export default function FileTree({ files = [] }) {
  const tree = useMemo(() => buildTree(files), [files]);

  if (!files.length) {
    return <p className="font-mono text-xs text-[#8A93AD]">No files resolved yet.</p>;
  }

  return (
    <div className="max-h-80 overflow-y-auto rounded-lg border border-[#27304A] bg-[#0B1020] p-3">
      <TreeNode node={tree} />
    </div>
  );
}
