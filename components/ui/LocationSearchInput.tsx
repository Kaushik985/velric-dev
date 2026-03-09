"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Search } from "lucide-react";
import { Country, State, City } from "country-state-city";

const VALUE_DELIM = "\u200B|\u200B"; // invisible separator so we can parse city, state, country safely

export interface LocationValue {
  country: string;
  state: string;
  city: string;
}

interface LocationOption {
  label: string;
  value: string;
}

interface LocationSearchInputProps {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  required?: boolean;
  label?: string;
  /** When true, shows red border (and keeps it on focus) for validation error state */
  error?: boolean;
}

function buildLocationList(): LocationOption[] {
  const list: LocationOption[] = [];
  const countries = Country.getAllCountries();
  const maxEntries = 150000; // cap to avoid memory/UI issues; use getCitiesOfCountry so all countries included
  for (const country of countries) {
    if (list.length >= maxEntries) break;
    const cities = City.getCitiesOfCountry(country.isoCode) as { name: string; stateCode?: string; countryCode?: string }[];
    for (const city of cities) {
      if (list.length >= maxEntries) break;
      const state = city.stateCode
        ? (State.getStateByCodeAndCountry(city.stateCode, city.countryCode || country.isoCode) as { name: string } | undefined)
        : undefined;
      const stateName = state?.name ?? "";
      const label = [city.name, stateName, country.name].filter(Boolean).join(", ");
      const value = `${city.name}${VALUE_DELIM}${stateName}${VALUE_DELIM}${country.name}`;
      list.push({ label, value });
    }
  }
  return list;
}

function parseLocationValue(value: string): LocationValue {
  const parts = value.split(VALUE_DELIM);
  return {
    city: parts[0] ?? "",
    state: parts[1] ?? "",
    country: parts[2] ?? "",
  };
}

export function LocationSearchInput({
  value,
  onChange,
  placeholder = "Search by city, state, or country (e.g. New York, Texas, USA)",
  className = "",
  inputClassName = "",
  disabled = false,
  required,
  label,
  error = false,
}: LocationSearchInputProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [locationList, setLocationList] = useState<LocationOption[]>([]);
  const [listReady, setListReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Build the location list only when the dropdown is first opened (lazy load).
  // This avoids blocking the modal when it opens with a preset value.
  useEffect(() => {
    if (!open || listReady) return;
    let cancelled = false;
    const id = setTimeout(() => {
      const list = buildLocationList();
      if (!cancelled) {
        setLocationList(list);
        setListReady(true);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [open, listReady]);

  const options = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return locationList.filter((opt) => opt.label.toLowerCase().includes(q)).slice(0, 150);
  }, [locationList, searchQuery]);

  const hasFullValue = !!(value.city && value.country);
  const displayText = hasFullValue
    ? value.state
      ? `${value.city}, ${value.state}, ${value.country}`
      : `${value.city}, ${value.country}`
    : "";

  useEffect(() => {
    setHighlightIndex(0);
  }, [searchQuery, options.length]);

  useEffect(() => {
    const onBlur = (e: FocusEvent) => {
      if (containerRef.current?.contains(e.relatedTarget as Node)) return;
      setOpen(false);
    };
    document.addEventListener("focusout", onBlur);
    return () => document.removeEventListener("focusout", onBlur);
  }, []);

  const handleSelect = (option: LocationOption) => {
    onChange(parseLocationValue(option.value));
    setSearchQuery("");
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "Enter" || e.key === "ArrowDown") {
        setOpen(true);
        e.preventDefault();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      setHighlightIndex((i) => (i + 1) % Math.max(1, options.length));
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      setHighlightIndex((i) => (i - 1 + options.length) % Math.max(1, options.length));
      e.preventDefault();
    } else if (e.key === "Enter" && options[highlightIndex]) {
      handleSelect(options[highlightIndex]);
      e.preventDefault();
    } else if (e.key === "Escape") {
      setOpen(false);
      e.preventDefault();
    }
  };

  const handleClear = () => {
    onChange({ country: "", state: "", city: "" });
    setSearchQuery("");
    setOpen(true);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-white/80 text-sm mb-2">
          {label}
          {required && " *"}
        </label>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 pointer-events-none" />
        <input
          type="text"
          value={open ? searchQuery : displayText}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setOpen(true);
            if (hasFullValue && e.target.value) {
              onChange({ country: "", state: "", city: "" });
            }
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className={`w-full pl-10 pr-20 py-3 rounded-xl bg-white/10 border text-white placeholder-white/40 focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500/20" : "border-white/20 focus:border-purple-400 focus:ring-purple-500/20"} ${inputClassName}`}
          autoComplete="off"
        />
        {displayText && !open && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-white text-sm px-2 py-1 rounded"
          >
            Clear
          </button>
        )}
      </div>
      {open && (
        <ul
          className="absolute z-50 mt-1 w-full max-h-60 overflow-auto rounded-xl bg-[#1C1C1E] border border-white/20 shadow-xl py-1"
          role="listbox"
        >
          {!listReady ? (
            <li className="px-4 py-3 text-white/50 text-sm">Loading locations…</li>
          ) : options.length === 0 ? (
            <li className="px-4 py-3 text-white/50 text-sm">
              {searchQuery.trim() ? "No matches. Try another city, state, or country." : "Type to search by city, state, or country."}
            </li>
          ) : (
            options.map((opt, i) => (
              <li
                key={`${opt.value}-${i}`}
                role="option"
                aria-selected={i === highlightIndex}
                className={`px-4 py-2.5 cursor-pointer text-white transition-colors ${
                  i === highlightIndex ? "bg-purple-500/30" : "hover:bg-white/10"
                }`}
                onMouseEnter={() => setHighlightIndex(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(opt);
                }}
              >
                {opt.label}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
