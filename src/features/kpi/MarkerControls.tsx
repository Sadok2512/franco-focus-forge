// Shared marker UI: colour palette, a small context menu placed at the pointer,
// and the "Markers" menu of a graph header. Presentation only.
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Flag, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MARKER_COLORS, type TimeMarker } from "./markers";

export function MarkerPalette({
  value,
  onPick,
  label,
}: {
  value: string | null;
  onPick: (color: string) => void;
  label: string;
}) {
  const { t } = useTranslation();
  return (
    <span className="kpi-marker-palette" role="group" aria-label={label}>
      {MARKER_COLORS.map((color) => (
        <button
          key={color.id}
          type="button"
          title={t(`markers.colors.${color.id}`)}
          aria-label={t(`markers.colors.${color.id}`)}
          aria-pressed={value?.toLowerCase() === color.hex.toLowerCase()}
          data-testid={`marker-color-${color.id}`}
          style={{ backgroundColor: color.hex }}
          onClick={(event) => {
            event.stopPropagation();
            onPick(color.hex);
          }}
        />
      ))}
    </span>
  );
}

/** Compact menu opened at the pointer (right-click). Closes on outside press,
 * Escape, scroll or resize. Rendered in a portal so no panel clips it. */
export function MarkerContextMenu({
  x,
  y,
  onClose,
  children,
  testId,
}: {
  x: number;
  y: number;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const press = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node | null)) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    window.addEventListener("wheel", onClose, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("wheel", onClose);
    };
  }, [onClose]);
  if (typeof document === "undefined") return null;
  const left = Math.max(4, Math.min(x, window.innerWidth - 236));
  const top = Math.max(4, Math.min(y, window.innerHeight - 190));
  return createPortal(
    <div
      ref={ref}
      className="kpi-marker-menu"
      role="menu"
      data-testid={testId}
      style={{ left, top }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  );
}

export function MarkerMenuItem({
  onSelect,
  disabled,
  danger,
  children,
  testId,
}: {
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={danger ? "is-danger" : undefined}
      disabled={disabled}
      data-testid={testId}
      onClick={onSelect}
    >
      {children}
    </button>
  );
}

/** "Markers" button of a graph header. */
export function GraphMarkersMenu({
  markers,
  nextColor,
  selectedId,
  formatTime,
  onNextColor,
  onSelect,
  onDelete,
  onClear,
}: {
  markers: readonly TimeMarker[];
  nextColor: string;
  selectedId: string | null;
  formatTime: (t: number) => string;
  onNextColor: (color: string) => void;
  onSelect: (id: string | null) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="kpi-markers-trigger"
          data-testid="graph-markers-trigger"
          title={t("markers.title")}
        >
          <Flag size={13} aria-hidden="true" />
          <span>{t("markers.title")}</span>
          {markers.length > 0 && <b>{markers.length}</b>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="kpi-markers-menu w-64">
        <DropdownMenuLabel className="flex items-center justify-between text-[11px] font-normal text-muted-foreground">
          <span>{t("markers.add")}</span>
          <kbd>{t("markers.doubleClick")}</kbd>
        </DropdownMenuLabel>
        <div className="kpi-markers-row">
          <span>{t("markers.color")}</span>
          <MarkerPalette value={nextColor} onPick={onNextColor} label={t("markers.color")} />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!selectedId}
          data-testid="graph-markers-delete"
          onSelect={() => selectedId && onDelete(selectedId)}
        >
          <Trash2 size={14} /> {t("markers.deleteSelected")}
          <kbd className="ml-auto">{t("markers.deleteKey")}</kbd>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={markers.length === 0}
          data-testid="graph-markers-clear"
          onSelect={onClear}
        >
          <X size={14} /> {t("markers.clearAll")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">
          {t("markers.list", { count: markers.length })}
        </DropdownMenuLabel>
        <div className="kpi-markers-list">
          {markers.map((marker) => (
            <div
              key={marker.id}
              className={marker.id === selectedId ? "is-selected" : undefined}
              data-testid={`graph-marker-item-${marker.id}`}
            >
              <button type="button" onClick={() => onSelect(marker.id)}>
                <i style={{ backgroundColor: marker.color }} aria-hidden="true" />
                <strong>{marker.id}</strong>
                <span>{formatTime(marker.t)}</span>
              </button>
              <button
                type="button"
                aria-label={t("markers.deleteOne", { id: marker.id })}
                title={t("markers.deleteOne", { id: marker.id })}
                onClick={() => onDelete(marker.id)}
              >
                <X size={12} />
              </button>
            </div>
          ))}
          {markers.length === 0 && <p>{t("markers.none")}</p>}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
