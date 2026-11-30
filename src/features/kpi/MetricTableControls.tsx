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
  Paintbrush,
  Plus,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CELL_COLORS,
  COLOR_OPERATORS,
  MAX_COLOR_RULES,
  arrangeColumns,
  canMoveColumn,
  setColumnColors,
  type ColorOperator,
  type ColorRule,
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
  onColor,
}: {
  code: string;
  label: string;
  codes: readonly string[];
  layout: MetricTableLayout;
  update: Update;
  onAutoFit: () => void;
  onColor: () => void;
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
        <DropdownMenuItem
          data-testid={`grid-column-color-${code}`}
          onSelect={() => window.setTimeout(onColor, 0)}
        >
          <Paintbrush size={14} /> {t("dataGrid.colorCells")}
          {(layout.colors[code]?.length ?? 0) > 0 && (
            <span className="ml-auto text-[10px] text-muted-foreground">
              {layout.colors[code]!.length}
            </span>
          )}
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

const parseThreshold = (text: string): number | null => {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(value) ? value : null;
};

/** Colour rules of one KPI column: every value, or the values matching a
 * condition (for example RSRP < -120 in red). Display only — applied to the
 * rows on screen, first matching rule wins, missing values are never coloured. */
export function ColumnColorDialog({
  code,
  label,
  unit,
  layout,
  update,
  onClose,
}: {
  code: string | null;
  label: string;
  unit: string;
  layout: MetricTableLayout;
  update: Update;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const rules = code ? (layout.colors[code] ?? []) : [];
  const write = (next: ColorRule[]) => {
    if (code) update((current) => setColumnColors(current, code, next));
  };
  const patch = (index: number, change: Partial<ColorRule>) =>
    write(rules.map((rule, at) => (at === index ? { ...rule, ...change } : rule)));
  return (
    <Dialog open={code !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="kpi-grid-colors max-w-lg" data-testid="grid-color-dialog">
        <DialogHeader>
          <DialogTitle>{t("dataGrid.colorTitle", { column: label })}</DialogTitle>
          <DialogDescription>{t("dataGrid.colorHint")}</DialogDescription>
        </DialogHeader>
        <ul className="kpi-grid-color-rules">
          {rules.map((rule, index) => (
            <li key={`${index}:${rules.length}`} data-testid={`grid-color-rule-${index}`}>
              <select
                value={rule.op}
                aria-label={t("dataGrid.colorCondition")}
                onChange={(event) => patch(index, { op: event.target.value as ColorOperator })}
              >
                {COLOR_OPERATORS.map((op) => (
                  <option key={op} value={op}>
                    {t(`dataGrid.colorOp.${op}`)}
                  </option>
                ))}
              </select>
              {rule.op !== "all" && (
                <input
                  type="text"
                  inputMode="decimal"
                  defaultValue={rule.value ?? ""}
                  key={`v-${rule.op}`}
                  placeholder={unit || t("dataGrid.colorValue")}
                  aria-label={t("dataGrid.colorValue")}
                  onChange={(event) => patch(index, { value: parseThreshold(event.target.value) })}
                />
              )}
              {rule.op === "between" && (
                <input
                  type="text"
                  inputMode="decimal"
                  defaultValue={rule.value2 ?? ""}
                  placeholder={unit || t("dataGrid.colorValue")}
                  aria-label={t("dataGrid.colorValue2")}
                  onChange={(event) => patch(index, { value2: parseThreshold(event.target.value) })}
                />
              )}
              <span
                className="kpi-grid-swatches"
                role="group"
                aria-label={t("dataGrid.colorColor")}
              >
                {CELL_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={color}
                    aria-pressed={rule.color === color}
                    style={{ backgroundColor: color }}
                    onClick={() => patch(index, { color })}
                  />
                ))}
              </span>
              <button
                type="button"
                className="kpi-grid-color-remove"
                aria-label={t("dataGrid.colorRemove")}
                title={t("dataGrid.colorRemove")}
                onClick={() => write(rules.filter((_, at) => at !== index))}
              >
                <X size={14} />
              </button>
            </li>
          ))}
          {rules.length === 0 && <li className="is-empty">{t("dataGrid.colorNone")}</li>}
        </ul>
        <div className="kpi-grid-color-actions">
          <button
            type="button"
            disabled={rules.length >= MAX_COLOR_RULES}
            data-testid="grid-color-add"
            onClick={() =>
              write([...rules, { op: "lt", value: null, value2: null, color: CELL_COLORS[0]! }])
            }
          >
            <Plus size={14} /> {t("dataGrid.colorAdd")}
          </button>
          <button
            type="button"
            data-testid="grid-color-all"
            onClick={() =>
              write([...rules, { op: "all", value: null, value2: null, color: CELL_COLORS[5]! }])
            }
            disabled={rules.length >= MAX_COLOR_RULES}
          >
            <Paintbrush size={14} /> {t("dataGrid.colorWhole")}
          </button>
          <button type="button" disabled={rules.length === 0} onClick={() => write([])}>
            <RotateCcw size={14} /> {t("dataGrid.colorClear")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
