import { useState, useRef, useEffect, useMemo, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Search, X } from "lucide-react";

export interface SmoothDropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  icon?: ReactNode;
  searchText?: string;
}

interface SmoothDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: SmoothDropdownOption[];
  placeholder?: string;
  leadingIcon?: ReactNode;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  compact?: boolean;
  menuPlacement?: "bottom" | "top";
  ariaLabel?: string;
}

export function SmoothDropdown({
  value,
  onChange,
  options,
  placeholder = "Select option",
  leadingIcon,
  disabled = false,
  searchable = false,
  searchPlaceholder = "Search...",
  compact = false,
  menuPlacement = "bottom",
  ariaLabel,
}: SmoothDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.sublabel || ""} ${opt.badge || ""} ${opt.searchText || ""} ${opt.value}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query, searchable]);

  useEffect(() => {
    if (open && searchable) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 25);
      return () => clearTimeout(t);
    }
    if (!open) {
      setQuery("");
    }
    return undefined;
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className={`relative ${compact ? "inline-block" : "w-full"}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border bg-white dark:bg-slate-900 text-left transition-all duration-200 ${
          compact ? "h-8 px-2.5 min-w-[74px]" : "h-10 px-3"
        } ${
          disabled
            ? "opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60"
            : open
              ? "border-[#0B3D5E] ring-2 ring-[#0B3D5E]/15 shadow-sm cursor-pointer"
              : "border-slate-200/95 dark:border-slate-700 hover:border-[#1A6B8A]/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/60 shadow-2xs cursor-pointer"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOption?.icon ? (
            <span className="shrink-0 flex items-center">{selectedOption.icon}</span>
          ) : leadingIcon ? (
            <span className="shrink-0 flex items-center text-slate-400">{leadingIcon}</span>
          ) : null}
          <span
            className={`truncate font-bold ${
              compact ? "text-xs" : "text-[13px]"
            } ${
              selectedOption
                ? "text-[#0B3D5E] dark:text-white"
                : "text-slate-400 font-medium"
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180 text-[#0B3D5E] dark:text-white" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={{
              opacity: 0,
              y: menuPlacement === "top" ? 6 : -6,
              scale: 0.98,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: menuPlacement === "top" ? 6 : -6,
              scale: 0.98,
            }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute z-50 ${
              compact ? "right-0 min-w-[100px]" : "left-0 right-0 min-w-[220px]"
            } ${
              menuPlacement === "top" ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+8px)]"
            } rounded-2xl bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/90 shadow-[0_18px_45px_rgba(11,61,94,0.16)] overflow-hidden`}
          >
            {searchable && (
              <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full h-8 pl-8 pr-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0B3D5E]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5 scroll-smooth">
              {filteredOptions.length === 0 ? (
                <div className="py-5 px-3 text-center text-xs font-medium text-slate-400">
                  No matching options
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? "bg-[#0B3D5E]/8 dark:bg-[#0B3D5E]/40 text-[#0B3D5E] dark:text-white"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {opt.icon && (
                          <span className="shrink-0 flex items-center">{opt.icon}</span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{opt.label}</div>
                          {opt.sublabel && (
                            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {opt.sublabel}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                              isSelected
                                ? "bg-[#0B3D5E] text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-[#0B3D5E] dark:text-[#4BBCCC] shrink-0 stroke-[2.5]" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
