import {
  Lock,
  Package,
  ShoppingCart,
  ClipboardList,
  CreditCard,
  Shield,
  Star,
  Box,
} from 'lucide-react';

const ICON_MAP = {
  lock: Lock,
  package: Package,
  'shopping-cart': ShoppingCart,
  'clipboard-list': ClipboardList,
  'credit-card': CreditCard,
  shield: Shield,
  star: Star,
};

export default function ModuleCard({
  mod,
  isSelected,
  autoAddedInfo,
  onToggle,
  optionsValue = {},
  onOptionChange,
}) {
  const Icon = ICON_MAP[mod.icon] || Box;
  const isEnabled = isSelected || Boolean(autoAddedInfo);
  const optionEntries = Object.entries(mod.options || {});

  // Visual distinction from Section 14: selected = indigo ring, auto-added = teal badge.
  const borderClass = isSelected
    ? 'border-[#6366F1] ring-1 ring-[#6366F1]'
    : autoAddedInfo
      ? 'border-[#14B8A6]/70 ring-1 ring-[#14B8A6]/40'
      : 'border-[#27304A] hover:border-[#3b476e]';

  return (
    <div className={`rounded-xl border bg-[#151B2E] p-4 transition ${borderClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              isSelected
                ? 'bg-[#6366F1]/20 text-[#6366F1]'
                : autoAddedInfo
                  ? 'bg-[#14B8A6]/15 text-[#14B8A6]'
                  : 'bg-[#0B1020] text-[#8A93AD]'
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-[#E5E9F5]">{mod.name}</h3>
              <span className="rounded bg-[#0B1020] px-1.5 py-0.5 font-mono text-[10px] text-[#8A93AD]">
                {mod.key}
              </span>
              {autoAddedInfo && (
                <span className="rounded-full bg-[#14B8A6]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#14B8A6]">
                  required by {autoAddedInfo.requiredBy.join(', ')}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#8A93AD]">{mod.description}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggle(mod.key)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition ${
            isSelected ? 'bg-[#6366F1]' : autoAddedInfo ? 'bg-[#14B8A6]' : 'bg-[#27304A]'
          }`}
          aria-label={`Toggle ${mod.name}`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white transition ${
              isEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {mod.dependsOn?.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#8A93AD]">Requires:</span>
          {mod.dependsOn.map((dep) => (
            <span
              key={dep}
              className="rounded border border-[#27304A] bg-[#0B1020] px-1.5 py-0.5 font-mono text-[10px] text-[#8A93AD]"
            >
              {dep}
            </span>
          ))}
        </div>
      )}

      {isEnabled && optionEntries.length > 0 && onOptionChange && (
        <div className="mt-3 space-y-2 border-t border-[#27304A] pt-3">
          {optionEntries.map(([optKey, def]) => {
            const currentVal = optionsValue[optKey] ?? def.default;
            return (
              <div key={optKey} className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#8A93AD]">{def.label || optKey}</span>
                {def.type === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(currentVal)}
                    onChange={(e) => onOptionChange(mod.key, optKey, e.target.checked)}
                    className="h-4 w-4 accent-[#6366F1]"
                  />
                ) : (
                  <select
                    value={currentVal}
                    onChange={(e) => onOptionChange(mod.key, optKey, e.target.value)}
                    className="rounded border border-[#27304A] bg-[#0B1020] px-2 py-1 font-mono text-xs text-[#E5E9F5]"
                  >
                    {(def.values || []).map((val) => (
                      <option key={val} value={val}>
                        {val}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
