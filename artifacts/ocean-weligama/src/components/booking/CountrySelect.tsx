import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Search, X } from "lucide-react";
import { ALL_COUNTRIES, type CountryOption } from "./countriesData";

interface CountrySelectProps {
  value: string; // ISO alpha-2 code e.g. "LK", "GB"
  onChange: (country: CountryOption) => void;
  placeholder?: string;
}

function CountryFlag({ code, name }: { code: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const lower = code.toLowerCase();

  if (failed) {
    return (
      <span className="inline-flex items-center justify-center w-6 h-4 rounded-[3px] bg-[#E8F8FA] border border-[#4BBCCC]/50 text-[9px] font-black text-[#0B3D5E] shrink-0">
        {code}
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${lower}.png`}
      srcSet={`https://flagcdn.com/w80/${lower}.png 2x`}
      alt={`${name} flag`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-6 h-4 object-cover rounded-[3px] border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.08)] shrink-0"
    />
  );
}

export function CountrySelect({
  value,
  onChange,
  placeholder = "Select country",
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => ALL_COUNTRIES.find((c) => c.code === value) || null,
    [value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    return ALL_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.toLowerCase().includes(q) ||
        c.dialCode.replace(/[+-]/g, "").includes(q.replace(/[+-]/g, "")),
    );
  }, [query]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`w-full h-12 rounded-xl border bg-white px-3.5 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
          open
            ? "border-[#0B3D5E] ring-2 ring-[#4BBCCC]/35"
            : "border-slate-300 hover:border-[#1A6B8A]"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {selected ? (
            <>
              <CountryFlag code={selected.code} name={selected.name} />
              <span className="text-sm font-semibold text-slate-900 truncate">
                {selected.name}
              </span>
            </>
          ) : (
            <>
              <Globe className="w-4 h-4 text-[#1A6B8A] shrink-0" />
              <span className="text-sm font-medium text-slate-400 truncate">
                {placeholder}
              </span>
            </>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? "rotate-180 text-[#0B3D5E]" : ""
          }`}
        />
      </button>

      {/* Searchable Dropdown Popover */}
      {open && (
        <div className="absolute left-0 right-0 mt-2 z-50 rounded-2xl border-2 border-[#1A6B8A]/30 bg-white shadow-[0_20px_50px_rgba(11,61,94,0.18)] overflow-hidden">
          {/* Search Input */}
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <Search className="w-4 h-4 text-[#1A6B8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country or code (e.g. Sri Lanka, +94)..."
                className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B3D5E]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Country List */}
          <div role="listbox" className="max-h-64 overflow-y-auto divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-slate-500 font-medium">
                No countries found for "{query}"
              </div>
            ) : (
              filtered.map((country) => {
                const isSelected = country.code === value;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(country);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#E8F8FA] text-[#0B3D5E]"
                        : "hover:bg-slate-50 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CountryFlag code={country.code} name={country.name} />
                      <span
                        className={`text-xs truncate ${
                          isSelected ? "font-extrabold text-[#0B3D5E]" : "font-semibold"
                        }`}
                      >
                        {country.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                        {country.dialCode}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#0B3D5E]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
