import { useState } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  EyeOff,
  MoreVertical,
  Pin,
  PinOff,
  RotateCcw,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  arrangeColumns,
  canMoveColumn,
  defaultTableLayout,
  moveColumn,
  pinColumn,
  setColumnHidden,
  setColumnRemoved,
  setColumnWidth,
  type MetricTableLayout,
  type TableNaming,
  type TablePrecision,
} from "./metric-table-layout";

type Update = (change: (layout: MetricTableLayout) => MetricTableLayout) => void;

/** The ⋮ menu of one KPI column. Every action changes this table's layout only. */
export function ColumnHeaderMenu({
  code,
  label,
  codes,
  layout,
  update,
  onAutoFit,
}: {
  code: string;
  label: string;
  codes: readonly string[];
  layout: MetricTableLayout;
  update: Update;
  onAutoFit: () => void;
}) {
  const { t } = useTranslation();
  const sorted = layout.sort?.code === code ? layout.sort.direction : null;
  const pin = layout.pinned[code] ?? null;
  const can = (move: "left" | "right" | "first" | "last") =>
    canMoveColumn(codes, layout, code, move);
  const move = (direction: "left" | "right" | "first" | "last") =>
    update((current) => moveColumn(codes, current, code, direction));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="kpi-grid-colmenu"
          aria-label={t("dataGrid.columnMenu", { column: label })}
          title={t("dataGrid.columnMenu", { column: label })}
          data-testid={`grid-column-menu-${code}`}
          draggable={false}
          onClick={(event) => event.stopPropagation()}
        >
          <MoreVertical size={14} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem
          disabled={sorted === "asc"}
          onSelect={() => update((c) => ({ ...c, sort: { code, direction: "asc" } }))}
        >
          <ArrowUp size={14} /> {t("dataGrid.sortAsc")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={sorted === "desc"}
          onSelect={() => update((c) => ({ ...c, sort: { code, direction: "desc" } }))}
        >
          <ArrowDown size={14} /> {t("dataGrid.sortDesc")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!sorted} onSelect={() => update((c) => ({ ...c, sort: null }))}>
          <X size={14} /> {t("dataGrid.sortClear")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!can("left")} onSelect={() => move("left")}>
          <ChevronLeft size={14} /> {t("dataGrid.moveLeft")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!can("right")} onSelect={() => move("right")}>
          <ChevronRight size={14} /> {t("dataGrid.moveRight")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!can("first")} onSelect={() => move("first")}>
          <ChevronsLeft size={14} /> {t("dataGrid.moveFirst")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!can("last")} onSelect={() => move("last")}>
          <ChevronsRight size={14} /> {t("dataGrid.moveLast")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={pin === "left"}
          onSelect={() => update((c) => pinColumn(c, code, "left"))}
        >
          <Pin size={14} /> {t("dataGrid.pinLeft")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={pin === "right"}
          onSelect={() => update((c) => pinColumn(c, code, "right"))}
        >
          <Pin size={14} /> {t("dataGrid.pinRight")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!pin} onSelect={() => update((c) => pinColumn(c, code, null))}>
          <PinOff size={14} /> {t("dataGrid.unpin")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => window.setTimeout(onAutoFit, 0)}>
          <ArrowLeftRight size={14} /> {t("dataGrid.autoFit")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={layout.widths[code] === undefined}
          onSelect={() => update((c) => setColumnWidth(c, code, null))}
        >
          <RotateCcw size={14} /> {t("dataGrid.resetWidth")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => update((c) => setColumnHidden(c, code, true))}>
          <EyeOff size={14} /> {t("dataGrid.hide")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="kpi-grid-danger"
          onSelect={() => update((c) => setColumnRemoved(c, code, true))}
        >
          <Trash2 size={14} /> {t("dataGrid.remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Columns button: every KPI column of the table in its real order, with
 * visibility, order, pin and removal, plus the reset actions. */
export function ColumnManager({
  codes,
  labelOf,
  layout,
  update,
}: {
  codes: readonly string[];
  labelOf: (code: string) => string;
  layout: MetricTableLayout;
  update: Update;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const arranged = arrangeColumns(codes, layout);
  const listed = [...arranged.visible, ...arranged.hidden, ...arranged.removed].filter((code) =>
    labelOf(code).toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="kpi-grid-tool"
          title={t("dataGrid.columns")}
          data-testid="grid-columns-trigger"
        >
          <Columns3 size={14} aria-hidden="true" />
          <span>{t("dataGrid.columns")}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="kpi-grid-manager w-80 p-2"
        data-testid="grid-column-manager"
      >
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("dataGrid.searchColumn")}
          aria-label={t("dataGrid.searchColumn")}
          className="kpi-grid-manager-search"
        />
        <ul className="kpi-grid-manager-list">
          {listed.map((code) => {
            const removed = arranged.removed.includes(code);
            const hidden = arranged.hidden.includes(code);
            const pin = layout.pinned[code] ?? null;
            const label = labelOf(code);
            return (
              <li key={code} className={removed ? "is-removed" : ""}>
                <label title={label}>
                  <input
                    type="checkbox"
                    checked={!hidden && !removed}
                    onChange={(event) =>
                      update((c) =>
                        removed
                          ? setColumnRemoved(c, code, false)
                          : setColumnHidden(c, code, !event.target.checked),
                      )
                    }
                  />
                  <span>{label}</span>
                </label>
                <button
                  type="button"
                  aria-label={t("dataGrid.moveLeft")}
                  title={t("dataGrid.moveLeft")}
                  disabled={removed || hidden || !canMoveColumn(codes, layout, code, "left")}
                  onClick={() => update((c) => moveColumn(codes, c, code, "left"))}
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  type="button"
                  aria-label={t("dataGrid.moveRight")}
                  title={t("dataGrid.moveRight")}
                  disabled={removed || hidden || !canMoveColumn(codes, layout, code, "right")}
                  onClick={() => update((c) => moveColumn(codes, c, code, "right"))}
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  type="button"
                  aria-label={t(
                    pin === "left"
                      ? "dataGrid.pinRight"
                      : pin === "right"
                        ? "dataGrid.unpin"
                        : "dataGrid.pinLeft",
                  )}
                  title={t(
                    pin === "left"
                      ? "dataGrid.pinnedLeft"
                      : pin === "right"
                        ? "dataGrid.pinnedRight"
                        : "dataGrid.pinLeft",
                  )}
                  aria-pressed={pin !== null}
                  disabled={removed}
                  onClick={() =>
                    update((c) =>
                      pinColumn(c, code, pin === null ? "left" : pin === "left" ? "right" : null),
                    )
                  }
                >
                  {pin ? <Pin size={12} /> : <PinOff size={12} />}
                  {pin ? <small>{pin === "left" ? "L" : "R"}</small> : null}
                </button>
                <button
                  type="button"
                  className="kpi-grid-danger"
                  aria-label={t(removed ? "dataGrid.restore" : "dataGrid.remove")}
                  title={t(removed ? "dataGrid.restore" : "dataGrid.remove")}
                  onClick={() => update((c) => setColumnRemoved(c, code, !removed))}
                >
                  {removed ? <RotateCcw size={12} /> : <Trash2 size={12} />}
                </button>
              </li>
            );
          })}
          {listed.length === 0 && <li className="is-empty">{t("dataGrid.noColumn")}</li>}
        </ul>
        <div className="kpi-grid-manager-actions">
          <button type="button" onClick={() => update((c) => ({ ...c, hidden: [], removed: [] }))}>
            {t("dataGrid.showAll")}
          </button>
          <button
            type="button"
            onClick={() =>
              update((c) => ({ ...c, hidden: codes.filter((x) => !c.removed.includes(x)) }))
            }
          >
            {t("dataGrid.hideAll")}
          </button>
          <button type="button" onClick={() => update((c) => ({ ...c, order: [], pinned: {} }))}>
            {t("dataGrid.resetOrder")}
          </button>
          <button type="button" onClick={() => update((c) => ({ ...c, widths: {} }))}>
            {t("dataGrid.resetWidths")}
          </button>
          <button type="button" onClick={() => update(() => defaultTableLayout())}>
            {t("dataGrid.restoreDefault")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Settings button: how columns are named, how numbers are written, and
 * whether the Time column stays fixed on the left. */
export function TableSettings({ layout, update }: { layout: MetricTableLayout; update: Update }) {
  const { t } = useTranslation();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="kpi-grid-tool is-icon"
          aria-label={t("dataGrid.settings")}
          title={t("dataGrid.settings")}
          data-testid="grid-settings-trigger"
        >
          <Settings2 size={14} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="kpi-grid-settings w-64 p-3">
        <label>
          <span>{t("dataGrid.naming")}</span>
          <select
            value={layout.naming}
            data-testid="grid-naming"
            onChange={(event) =>
              update((c) => ({ ...c, naming: event.target.value as TableNaming }))
            }
          >
            <option value="display">{t("dataGrid.namingDisplay")}</option>
            <option value="technical">{t("dataGrid.namingTechnical")}</option>
          </select>
        </label>
        <label>
          <span>{t("dataGrid.precision")}</span>
          <select
            value={String(layout.precision)}
            data-testid="grid-precision"
            onChange={(event) =>
              update((c) => ({
                ...c,
                precision:
                  event.target.value === "original"
                    ? "original"
                    : (Number(event.target.value) as TablePrecision),
              }))
            }
          >
            <option value="original">{t("dataGrid.precisionOriginal")}</option>
            <option value="0">0</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </label>
        <label className="is-check">
          <input
            type="checkbox"
            checked={layout.timePinned}
            onChange={(event) => update((c) => ({ ...c, timePinned: event.target.checked }))}
          />
          <span>{t("dataGrid.pinTime")}</span>
        </label>
      </PopoverContent>
    </Popover>
  );
}
