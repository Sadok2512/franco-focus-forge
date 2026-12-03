import type { TFunction } from "i18next";
import type { ProvenState } from "./state-evidence";

/** Presentation of validated intervals, not a new evidence/reconstruction contract. */
export function statePresentation(state: ProvenState) {
  if (state.state === "IDLE")
    return {
      key: state.track === "RRC_STATE" ? "idleMode" : "idle",
      role: "idle",
      count: null,
      status: null,
    };
  const ca = state.componentCarriers !== null && state.componentCarriers > 1;
  // RRC State lane: Idle (gray) or Connected (blue) only — no LTE/NR/CC labels.
  if (state.track === "RRC_STATE") {
    return {
      key: "connected",
      role: "connected",
      count: null,
      status: null,
    };
  }
  const lte = state.technology === "LTE";
  return {
    key: ca ? (lte ? "lteCa" : "nrCa") : lte ? "lte" : "nr",
    role: ca ? (lte ? "lte-ca" : "nr-ca") : lte ? "lte" : "nr",
    count: state.componentCarriers,
    status: ca ? state.carrierStatus : null,
  };
}

/** Retain separately proven simultaneous LTE/NR without fabricating a combined CA mode. */
export function stateBandGeometry(state: ProvenState, states: ProvenState[]) {
  const simultaneous = states.some(
    (other) =>
      other !== state &&
      other.track === state.track &&
      (other.technology === "LTE") !== (state.technology === "LTE") &&
      other.startS < state.endS &&
      state.startS < other.endS,
  );
  return simultaneous
    ? { offset: state.technology === "LTE" ? -9 : 9, height: 16 }
    : { offset: 0, height: 34 };
}

/** 42 px state tracks with a 4 px gap; preserve every other track's 44 px pitch. */
export function stateLaneLayout(lanes: string[]) {
  let top = 0;
  const centers = lanes.map((lane) => {
    const state = lane === "uestate" || lane === "rrcstate";
    const center = top + (state ? 21 : 22);
    top += state ? 46 : 44;
    return center;
  });
  return { centers, height: top };
}

/** RRC State lane label: title only — the Idle badge was deleted at the user's request. */
export function rrcStateLaneLabel(title: string) {
  return `{title|${title}}`;
}

/** Lane gutter titles: both state lanes show their title with no badge. */
export function stateLaneTitle(
  lane: "uestate" | "rrcstate",
  labels: { ueState: string; rrcState: string },
): { title: string; badge: string | null } {
  return { title: lane === "uestate" ? labels.ueState : labels.rrcState, badge: null };
}

/** Widest band text that fits: full label, then the state label without the
 * carrier status, then the bare technology (LTE / NR), so a narrow band still
 * names its technology instead of relying on hue alone. `null` = nothing fits. */
export function fitStateLabel(candidates: readonly string[], width: number): string | null {
  for (const label of candidates) if (label && width > label.length * 7 + 16) return label;
  return null;
}

/** Why the UE State lane is empty, so a blank lane is never read as a state.
 * `filtered`: a technology filter is active (the API filters state events too).
 * `empty`: the source supplied no proven UE interval for this capture.
 * Proven Idle stays visually empty (owner decision 1.87.1) and is not a notice. */
export function ueStateLaneNotice(
  ueStates: readonly ProvenState[],
  technology: string,
): "filtered" | "empty" | null {
  if (ueStates.some((state) => state.track === "UE_STATE")) return null;
  return technology ? "filtered" : "empty";
}

/** One label for one proven interval (critique F6): the Signaling UE/RRC State
 * lanes, the cursor readout and the KPI Event Stream all name an interval
 * through this formatter. It reads only published fields — state, technology,
 * component-carrier count and carrier mode — and infers nothing: a carrier
 * aggregation whose mode was not published says N/A for the mode. */
export function stateIntervalLabel(state: ProvenState, t: TFunction): string {
  // Idle reads "Idle" on every track, as the RRC State lane has always drawn it.
  if (state.state === "IDLE") return t("signalingV2.idle");
  const presentation = statePresentation(state);
  const label = t(`signalingV2.${presentation.key}`, {
    count: presentation.count ?? undefined,
  });
  const ca = presentation.role === "lte-ca" || presentation.role === "nr-ca";
  if (!ca) return label;
  return `${label} · ${presentation.status ? t(`signalingV2.${presentation.status}`) : t("rfTimeline.na")}`;
}
