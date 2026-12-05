"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

export interface CityValue {
  placeId: string;
  label: string;
}

/**
 * Birth-city autocomplete (ARIA combobox pattern) backed by /api/places.
 * Only a city picked from the list counts as a value.
 */
export function CityInput({
  value,
  onChange,
  id: idProp,
}: {
  value: CityValue | null;
  onChange: (value: CityValue | null) => void;
  id?: string;
}) {
  const t = useTranslations("birth");
  const locale = useLocale();
  const autoId = useId();
  const id = idProp ?? autoId;
  const listId = `${id}-list`;
  const [query, setQuery] = useState(value?.label ?? "");
  const [options, setOptions] = useState<CityValue[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const sessionRef = useRef<string>("");

  useEffect(() => setQuery(value?.label ?? ""), [value]);

  // Debounced search while the user types.
  useEffect(() => {
    if (!open || query.trim().length < 2 || query === value?.label) {
      setOptions([]);
      return;
    }
    sessionRef.current ||= crypto.randomUUID();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q: query, lang: locale, session: sessionRef.current });
        const res = await fetch(`/api/places?${params}`, { signal: controller.signal });
        const data = (await res.json()) as { ok: boolean; results?: CityValue[] };
        setOptions(data.results ?? []);
        setActive(-1);
      } catch {
        /* aborted or offline: keep previous options */
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, locale, value?.label]);

  function choose(option: CityValue) {
    onChange(option);
    setQuery(option.label);
    setOpen(false);
    sessionRef.current = "";
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && open && active >= 0 && options[active]) {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="field-label">
        {t("city")}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={`${id}-hint`}
          className="field-input pr-12"
          placeholder={t("cityPlaceholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (value) onChange(null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            type="button"
            className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center text-ink/60 hover:text-ink"
            aria-label={t("clear")}
            onClick={() => {
              setQuery("");
              onChange(null);
            }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </div>
      <p id={`${id}-hint`} className="field-hint">
        {t("cityHint")}
      </p>
      {open && query.trim().length >= 2 && query !== value?.label && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-2xl border border-sky bg-white py-1 shadow-lg">
          {loading && options.length === 0 && <li className="px-4 py-3 text-ink/60">{t("searching")}</li>}
          {!loading && options.length === 0 && <li className="px-4 py-3 text-ink/60">{t("noCities")}</li>}
          {options.map((o, i) => (
            <li
              key={o.placeId}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              className={`flex min-h-11 cursor-pointer items-center px-4 py-2 ${i === active ? "bg-mist" : "hover:bg-mist"}`}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
