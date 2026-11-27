import React from 'react';
import { SUMMARY_COLUMNS, type SummaryColumnKey } from '../../config/constants';

interface SummarySelectionBoxProps {
  selected: Record<SummaryColumnKey, boolean>;
  onChange: (next: Record<SummaryColumnKey, boolean>) => void;
}

export const SummarySelectionBox: React.FC<SummarySelectionBoxProps> = ({
  selected,
  onChange,
}) => {
  const toggle = (key: SummaryColumnKey) => {
    onChange({ ...selected, [key]: !selected[key] });
  };

  return (
    <fieldset className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5">
      <legend className="px-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
        Ringkasan Tampil & Print
      </legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {SUMMARY_COLUMNS.map((col) => (
          <label
            key={col.key}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-700"
          >
            <input
              type="checkbox"
              checked={Boolean(selected[col.key])}
              onChange={() => toggle(col.key)}
              className="h-4 w-4 rounded border-neutral-300 text-neutral-900"
            />
            <span>{col.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};