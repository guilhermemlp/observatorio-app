import React, { useRef } from 'react';
import type { ExtraOptionDef, ScaleOptionDef } from '../domain/dimensions';
import type { DimensionMainValue, ExtraScaleOption, ScaleValue } from '../domain/types';

interface PointScaleProps {
  dimensionId: string;
  scaleOptions: ScaleOptionDef[];
  extraOptions: ExtraOptionDef[];
  value?: DimensionMainValue;
  onChange: (nextValue: DimensionMainValue | undefined) => void;
}

export const PointScale: React.FC<PointScaleProps> = ({
  dimensionId,
  scaleOptions,
  extraOptions,
  value,
  onChange,
}) => {
  const scaleButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasScaleSelection = scaleOptions.some((option) => option.value === value);

  const handleScaleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % scaleOptions.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + scaleOptions.length) % scaleOptions.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = scaleOptions.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    onChange(scaleOptions[nextIndex].value);
    scaleButtonRefs.current[nextIndex]?.focus();
  };

  const handleSelectScale = (val: ScaleValue) => {
    onChange(value === val ? undefined : val);
  };

  const handleSelectExtra = (val: ExtraScaleOption) => {
    onChange(value === val ? undefined : val);
  };

  const selectedLabel =
    scaleOptions.find((o) => o.value === value)?.label ??
    extraOptions.find((o) => o.value === value)?.label ??
    null;

  const anchorHint =
    scaleOptions.length >= 5
      ? `1: ${scaleOptions[0].shortLabel} · 3: ${scaleOptions[2].shortLabel} · 5: ${scaleOptions[4].shortLabel}`
      : null;

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label={`Escala de 5 posições para ${dimensionId}`}
        className="grid grid-cols-5 gap-2"
      >
        {scaleOptions.map((option) => {
          const isSelected = value === option.value;
          return (
            <button
              key={option.value}
              ref={(element) => {
                scaleButtonRefs.current[scaleOptions.findIndex((item) => item.value === option.value)] =
                  element;
              }}
              type="button"
              role="radio"
              tabIndex={
                isSelected || (!hasScaleSelection && option.value === scaleOptions[0]?.value)
                  ? 0
                  : -1
              }
              aria-checked={isSelected}
              aria-label={`${option.value}: ${option.label}`}
              onClick={() => handleSelectScale(option.value)}
              onKeyDown={(event) =>
                handleScaleKeyDown(event, scaleOptions.findIndex((item) => item.value === option.value))
              }
              className={`group flex flex-col items-center justify-center min-h-[48px] sm:min-h-[58px] px-1.5 py-2 rounded-xl border text-center transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:focus-visible:outline-emerald-400 cursor-pointer ${
                isSelected
                  ? 'bg-emerald-800 border-emerald-800 text-white dark:bg-emerald-500 dark:border-emerald-400 dark:text-stone-950 shadow-sm'
                  : 'bg-stone-50/80 border-stone-200 text-stone-700 hover:border-stone-300 hover:bg-stone-100/80 dark:bg-stone-900/60 dark:border-stone-700/80 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800/80'
              }`}
            >
              <span
                className={`text-base sm:text-sm font-semibold tabular-nums leading-none sm:mb-1.5 ${
                  isSelected
                    ? 'text-white dark:text-stone-950'
                    : 'text-stone-900 dark:text-stone-100'
                }`}
              >
                {option.value}
              </span>
              <span
                className={`hidden sm:block text-[11px] leading-tight line-clamp-2 ${
                  isSelected
                    ? 'text-emerald-50 dark:text-stone-900 font-medium'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                {option.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {selectedLabel ? (
        <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">
          Selecionado: {selectedLabel}
        </p>
      ) : (
        anchorHint && (
          <p className="sm:hidden text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
            {anchorHint}
          </p>
        )
      )}

      {extraOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs text-stone-500 dark:text-stone-400 mr-1">
            Fora da escala:
          </span>
          {extraOptions.map((extra) => {
            const isSelected = value === extra.value;
            return (
              <button
                key={extra.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectExtra(extra.value)}
                className={`min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-stone-900 border-stone-900 text-white dark:bg-stone-100 dark:border-stone-100 dark:text-stone-900'
                    : 'bg-transparent border-stone-200 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                }`}
              >
                {extra.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
