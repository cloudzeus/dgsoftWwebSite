"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ChevronDownIcon, SearchIcon, XIcon } from "lucide-react";

type Option = { value: string; label: string; chipLabel?: string };

const VIRTUAL_THRESHOLD = 100; // when options > this, cap rendered list to first N matches

export function MultiSelectFilter({
  label,
  options,
  value,
  onChange,
  placeholder = "— Επιλέξτε —",
  className,
  searchPlaceholder = "Αναζήτηση…",
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  className?: string;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const selectedSet = React.useMemo(() => new Set(value), [value]);

  // Greek-friendly case-insensitive normalisation (strip diacritics).
  const norm = React.useCallback(
    (s: string) => s.toLocaleLowerCase("el-GR").normalize("NFD").replace(/[̀-ͯ]/g, ""),
    []
  );

  const filtered = React.useMemo(() => {
    if (!query.trim()) return options;
    const q = norm(query);
    return options.filter(
      (o) => norm(o.label).includes(q) || norm(o.value).includes(q)
    );
  }, [options, query, norm]);

  const visible = React.useMemo(
    () => (filtered.length > VIRTUAL_THRESHOLD ? filtered.slice(0, VIRTUAL_THRESHOLD) : filtered),
    [filtered]
  );

  const toggle = (v: string) => {
    const next = new Set(selectedSet);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange(Array.from(next));
  };

  const selectAllVisible = () => {
    const next = new Set(selectedSet);
    for (const o of visible) next.add(o.value);
    onChange(Array.from(next));
  };

  const clearAll = () => onChange([]);

  // Lookup selected labels for chip rendering (chipLabel preferred, falls back to label)
  const labelByValue = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const o of options) m.set(o.value, o.chipLabel ?? o.label);
    return m;
  }, [options]);

  const triggerText =
    value.length === 0
      ? placeholder
      : value.length === 1
      ? labelByValue.get(value[0]) ?? value[0]
      : `${value.length} επιλεγμένα`;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground">{label}</span>
        {value.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="text-[length:var(--text-2xs)] text-red-500 hover:text-red-700 flex items-center gap-0.5"
          >
            <XIcon className="w-2.5 h-2.5" /> Καθαρισμός
          </button>
        )}
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "w-full justify-between text-left font-normal h-9 text-sm border-input bg-white hover:bg-muted",
              value.length > 0 ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <span className="truncate flex-1">{triggerText}</span>
            <ChevronDownIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0 ml-2" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0" align="start">
          {/* Search */}
          <div className="p-2 border-b border-border sticky top-0 bg-white">
            <div className="relative">
              <SearchIcon className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 pl-8 pr-7 text-xs border-input focus-visible:ring-primary"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                >
                  <XIcon className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Bulk actions */}
          <div className="px-2 py-1.5 flex items-center justify-between border-b border-border bg-[#FAFAFA]">
            <span className="text-[length:var(--text-2xs)] text-muted-foreground">
              {filtered.length === options.length
                ? `${options.length} επιλογές`
                : `${filtered.length} από ${options.length}`}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={selectAllVisible}
                disabled={visible.length === 0}
                className="text-[length:var(--text-2xs)] font-semibold text-primary hover:underline disabled:opacity-40"
              >
                Επιλογή όλων
              </button>
              {value.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-[length:var(--text-2xs)] font-semibold text-muted-foreground hover:underline"
                >
                  Καθαρισμός
                </button>
              )}
            </div>
          </div>

          {/* Option list */}
          <div className="max-h-[280px] overflow-y-auto p-1">
            {visible.length === 0 ? (
              <p className="text-[length:var(--text-2xs)] text-muted-foreground py-3 text-center">
                {options.length === 0 ? "Καμία διαθέσιμη επιλογή" : "Δεν βρέθηκαν αποτελέσματα"}
              </p>
            ) : (
              <>
                {visible.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 rounded px-2 py-1.5 cursor-pointer hover:bg-muted text-xs"
                  >
                    <Checkbox
                      checked={selectedSet.has(opt.value)}
                      onCheckedChange={() => toggle(opt.value)}
                    />
                    <span className="truncate flex-1 text-foreground">{opt.label}</span>
                  </label>
                ))}
                {filtered.length > VIRTUAL_THRESHOLD && (
                  <p className="text-[length:var(--text-2xs)] text-muted-foreground text-center py-2 border-t border-border mt-1">
                    Εμφανίζονται τα πρώτα {VIRTUAL_THRESHOLD} από {filtered.length}. Πληκτρολογήστε για να φιλτράρετε.
                  </p>
                )}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Selected chips (up to 4, then +N) */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {value.slice(0, 4).map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-primary/10 border border-primary/30 rounded text-[length:var(--text-2xs)] text-primary max-w-[180px]"
            >
              <span className="truncate">{labelByValue.get(v) ?? v}</span>
              <button
                type="button"
                onClick={() => toggle(v)}
                className="hover:text-red-600 shrink-0"
                aria-label="Αφαίρεση"
              >
                <XIcon className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
          {value.length > 4 && (
            <span className="inline-flex items-center px-1.5 py-0.5 bg-muted border border-border rounded text-[length:var(--text-2xs)] text-muted-foreground">
              +{value.length - 4}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
