import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Filter, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type HeaderFilterOption = { value: string; label: string; count?: number };

/**
 * 1.162.10 — filter funnel in a column header (Excel-like). It never filters on
 * its own: it edits the page's existing, proven filters (layer, direction,
 * technology, message names), so the header and the Filters panel stay in sync.
 * `selected` empty = no restriction. `single` = at most one value (backend
 * filters that take one value).
 */
export function HeaderColumnFilter({
  column,
  label,
  options,
  selected,
  onChange,
  single = false,
  loading = false,
}: {
  column: string;
  label: string;
  options: readonly HeaderFilterOption[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  single?: boolean;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const active = selected.length > 0;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const isOn = (value: string) => !active || selected.includes(value);
  const toggle = (value: string) => {
    if (single) {
      onChange(selected.length === 1 && selected[0] === value ? [] : [value]);
      return;
    }
    const base = active ? selected : options.map((o) => o.value);
    const next = base.includes(value) ? base.filter((v) => v !== value) : [...base, value];
    // Everything on = no restriction; nothing on is refused (would empty the list).
    if (next.length === 0) return;
    onChange(next.length === options.length ? [] : next);
  };
  return (
    <Popover onOpenChange={(open) => !open && setQuery("")}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`sig-head-filter${active ? " is-active" : ""}`}
          aria-label={t("sigTable.headerFilter", { col: label })}
          title={t("sigTable.headerFilter", { col: label })}
          data-testid={`sig-head-filter-${column}`}
          onClick={(event) => event.stopPropagation()}
        >
          <Filter size={11} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="sig-head-filter-pop"
        data-testid={`sig-head-filter-pop-${column}`}
      >
        <header>
          <strong>{label}</strong>
          <button
            type="button"
            disabled={!active}
            onClick={() => onChange([])}
            data-testid={`sig-head-filter-clear-${column}`}
          >
            {t("sigTable.headerFilterAll")}
          </button>
        </header>
        {options.length > 8 && (
          <label className="sig-head-filter-search">
            <Search size={12} aria-hidden="true" />
            <input
              value={query}
              placeholder={t("sigTable.headerFilterSearch")}
              aria-label={t("sigTable.headerFilterSearch")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
        {loading ? (
          <p role="status">{t("sigFilters.loading")}</p>
        ) : (
          <ul>
            {shown.map((o) => (
              <li key={o.value}>
                <label>
                  <input
                    type={single ? "radio" : "checkbox"}
                    name={single ? `sig-head-${column}` : undefined}
                    checked={single ? selected[0] === o.value : isOn(o.value)}
                    onChange={() => toggle(o.value)}
                  />
                  <span>{o.label}</span>
                  {o.count !== undefined && <em>{o.count.toLocaleString()}</em>}
                </label>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
