import React, { useEffect, useRef, useState } from 'react';
import {
  formatInlineNumber,
  hasNumberChanged,
  InlineNumberParseOptions,
  normalizeInlineText,
  parseInlineNumberInput,
} from '../utils/tableInlineEdit';

export interface InlineNumberCellProps extends InlineNumberParseOptions {
  value: number | null | undefined;
  decimals?: number;
  step?: string;
  placeholder?: string;
  ariaLabel: string;
  testId?: string;
  widthClass?: string;
  onCommit: (next: number | null) => void;
}

export const InlineNumberCell: React.FC<InlineNumberCellProps> = ({
  value,
  decimals = 2,
  step = 'any',
  placeholder = '—',
  ariaLabel,
  testId,
  widthClass = 'w-20',
  min,
  max,
  strictPositive,
  allowEmptyNull,
  onCommit,
}) => {
  const formattedProp = formatInlineNumber(value, decimals);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(formattedProp);
  const cancelEditRef = useRef(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formattedProp);
    }
  }, [formattedProp, focused]);

  const commitIfValid = () => {
    const parsed = parseInlineNumberInput(draft, {
      min,
      max,
      strictPositive,
      allowEmptyNull,
    });
    if (!parsed.valid) {
      setDraft(formattedProp);
      return;
    }
    if (hasNumberChanged(parsed.value, value, Math.pow(10, -(decimals + 2)))) {
      onCommit(parsed.value);
    } else {
      setDraft(formattedProp);
    }
  };

  return (
    <input
      type="number"
      step={step}
      min={min}
      max={max}
      aria-label={ariaLabel}
      data-testid={testId}
      placeholder={placeholder}
      value={focused ? draft : formattedProp}
      onClick={(e) => e.stopPropagation()}
      onFocus={(e) => {
        cancelEditRef.current = false;
        setFocused(true);
        setDraft(formattedProp);
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        if (cancelEditRef.current) {
          cancelEditRef.current = false;
          setDraft(formattedProp);
          return;
        }
        commitIfValid();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          cancelEditRef.current = false;
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelEditRef.current = true;
          setDraft(formattedProp);
          setFocused(false);
          e.currentTarget.blur();
        }
      }}
      className={`${widthClass} px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0E7490] dark:focus:ring-cyan-400 focus:border-[#0E7490] dark:focus:border-cyan-400`}
    />
  );
};

export interface InlineTextCellProps {
  value: string | undefined;
  placeholder?: string;
  ariaLabel: string;
  testId?: string;
  widthClass?: string;
  allowEmpty?: boolean;
  onCommit: (next: string | undefined) => void;
}

export const InlineTextCell: React.FC<InlineTextCellProps> = ({
  value,
  placeholder = '—',
  ariaLabel,
  testId,
  widthClass = 'w-24',
  allowEmpty = true,
  onCommit,
}) => {
  const propText = value ?? '';
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(propText);
  const cancelEditRef = useRef(false);

  useEffect(() => {
    if (!focused) {
      setDraft(propText);
    }
  }, [propText, focused]);

  const commitIfChanged = () => {
    const next = normalizeInlineText(draft, { trim: true, emptyAsUndefined: allowEmpty });
    if (!allowEmpty && !next) {
      setDraft(propText);
      return;
    }
    const curNormalized = normalizeInlineText(propText, { trim: true, emptyAsUndefined: allowEmpty });
    if (next !== curNormalized) {
      onCommit(next);
    } else {
      setDraft(propText);
    }
  };

  return (
    <input
      type="text"
      aria-label={ariaLabel}
      data-testid={testId}
      placeholder={placeholder}
      value={focused ? draft : propText}
      onClick={(e) => e.stopPropagation()}
      onFocus={() => {
        cancelEditRef.current = false;
        setFocused(true);
        setDraft(propText);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        if (cancelEditRef.current) {
          cancelEditRef.current = false;
          setDraft(propText);
          return;
        }
        commitIfChanged();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          cancelEditRef.current = false;
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelEditRef.current = true;
          setDraft(propText);
          setFocused(false);
          e.currentTarget.blur();
        }
      }}
      className={`${widthClass} px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0E7490] dark:focus:ring-cyan-400 focus:border-[#0E7490] dark:focus:border-cyan-400`}
    />
  );
};
