import type { ReportConfirmation, Willingness } from "./types";

export function isRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

function text(value: unknown, limit = 12000): value is string {
  return typeof value === "string" && value.length <= limit;
}

function notBlank(value: unknown) {
  return text(value) && value.trim().length > 0;
}

function validDate(value: unknown) {
  return text(value, 64) && Number.isFinite(Date.parse(value));
}

function answersValid(input: unknown) {
  if (!isRecord(input) || Object.keys(input).length > 128) return false;
  return Object.entries(input).every(([id, value]) =>
    text(id, 100) && id.trim() && !Object.hasOwn(Object.prototype, id) && text(value)
    && (id !== "__analysisDepth" || ["quick", "standard", "deep"].includes(value)));
}

export function validStateInput(body: Record<string, unknown>) {
  switch (body.action) {
    case "save_answers":
    case "analyze_evidence":
    case "analyze_layers_primary":
    case "analyze_layers_secondary":
    case "analyze_structure":
    case "analyze":
      return answersValid(body.answers);
    case "prepare_refine_diagnosis":
    case "refine_diagnosis":
      return answersValid(body.followUpAnswers);
    case "prepare_life_routes":
    case "expand_life_routes_primary":
    case "expand_life_routes_secondary":
    case "confirm_diagnosis": {
      const c = body.confirmation;
      return isRecord(c) && ["accurate","partial","inaccurate"].includes(String(c.verdict))
        && text(c.verdict) && text(c.correctedDilemma) && text(c.notes ?? "") && validDate(c.confirmedAt);
    }
    case "prepare_willingness":
    case "personalize_task":
    case "save_willingness": {
      const w = body.willingness;
      return isRecord(w) && text(w.thirtyDayOutcome)
        && [w.trialIdentity, w.selectedPath, w.selectedPossibilityId].every(notBlank)
        && (w.trialStartedAt === undefined || validDate(w.trialStartedAt))
        && [w.acceptedCosts, w.boundaries].every((items) => Array.isArray(items)
          && items.length <= 30 && items.every(notBlank));
    }
    case "prepare_weekly_review":
    case "recalibrate_weekly_review":
    case "save_weekly_review": {
      const r = body.review;
      return isRecord(r) && text(r.id, 100) && notBlank(r.id) && validDate(r.createdAt)
        && text(r.result) && text(r.nextStrategy) && text(r.blocker ?? "") && text(r.valueCreated ?? "")
        && [r.identityFit, r.desireToContinue].every((n) => n === undefined || (typeof n === "number" && n >= 0 && n <= 10));
    }
    default: return text(body.action, 80);
  }
}

// Exclude UI timestamps: retrying identical choices must reuse earlier model calls.
export function routeInputKey(generatedAt: string, confirmation: ReportConfirmation) {
  const { verdict, correctedDilemma, notes } = confirmation;
  return JSON.stringify({ generatedAt, verdict, correctedDilemma:correctedDilemma.trim(), notes:notes?.trim() ?? "" });
}

export function planningInputKey(generatedAt: string, w: Willingness) {
  return JSON.stringify([generatedAt, w.selectedPossibilityId, w.selectedPath, w.goalScene, w.trialIdentity,
    w.valueHypothesis, w.thirtyDayOutcome, w.weeklyHours, [...w.acceptedCosts].sort(), [...w.boundaries].sort()]);
}
