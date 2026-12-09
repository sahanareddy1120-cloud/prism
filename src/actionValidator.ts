import { FusedElement } from "./fusion";


// ======================================
// ACTION TYPES
// ======================================

export type ActionType =
  | "CLICK"
  | "FOCUS"
  | "SELECT"
  | "SCROLL";


// ======================================
// STRUCTURED ACTION
// ======================================

export interface ProposedAction {
  action: ActionType;
  target: string;
  confidence: number;
}


// ======================================
// VALIDATION RESULT
// ======================================

export interface ValidationResult {
  allowed: boolean;
  reason: string;
  action?: ProposedAction;
  target?: FusedElement;
}


// ======================================
// SECURITY SETTINGS
// ======================================

/*
 * Minimum confidence required before
 * an action is allowed to execute.
 *
 * This is a development safety threshold,
 * NOT an accuracy measurement.
 */
const MIN_ACTION_CONFIDENCE = 0.80;


// ======================================
// ALLOWED ACTIONS
// ======================================

const ALLOWED_ACTIONS: ActionType[] = [
  "CLICK",
  "FOCUS",
  "SELECT",
  "SCROLL"
];


// ======================================
// VALIDATE ACTION
// ======================================

export function validateAction(
  action: ProposedAction,
  fusedElements: FusedElement[]
): ValidationResult {

  // --------------------------------------
  // 1. Validate action object
  // --------------------------------------

  if (!action) {

    return {
      allowed: false,
      reason: "No action was provided."
    };

  }


  // --------------------------------------
  // 2. Validate action type
  // --------------------------------------

  if (!ALLOWED_ACTIONS.includes(action.action)) {

    return {
      allowed: false,
      reason:
        `Action "${action.action}" is not allowed.`
    };

  }


  // --------------------------------------
  // 3. Validate target
  // --------------------------------------

  if (
    typeof action.target !== "string" ||
    action.target.trim() === ""
  ) {

    return {
      allowed: false,
      reason: "Action target is missing."
    };

  }


  // --------------------------------------
  // 4. Validate confidence
  // --------------------------------------

  if (
    typeof action.confidence !== "number" ||
    !Number.isFinite(action.confidence)
  ) {

    return {
      allowed: false,
      reason: "Invalid action confidence."
    };

  }


  if (
    action.confidence < 0 ||
    action.confidence > 1
  ) {

    return {
      allowed: false,
      reason:
        "Action confidence must be between 0 and 1."
    };

  }


  if (
    action.confidence <
    MIN_ACTION_CONFIDENCE
  ) {

    return {
      allowed: false,
      reason:
        `Action confidence ${(action.confidence * 100).toFixed(1)}% ` +
        `is below the ${(MIN_ACTION_CONFIDENCE * 100).toFixed(0)}% safety threshold.`
    };

  }


  // --------------------------------------
  // 5. Find target in fused context
  // --------------------------------------

  const target =
    fusedElements.find(
      element =>
        element.id === action.target
    );


  if (!target) {

    return {
      allowed: false,
      reason:
        `Target "${action.target}" was not found in the current page context.`
    };

  }


  // --------------------------------------
  // 6. Target visibility
  // --------------------------------------

  if (!target.visible) {

    return {
      allowed: false,
      reason:
        `Target "${target.id}" is not visible.`,
      target
    };

  }


  // --------------------------------------
  // 7. Target enabled state
  // --------------------------------------

  if (!target.enabled) {

    return {
      allowed: false,
      reason:
        `Target "${target.id}" is disabled.`,
      target
    };

  }


  // --------------------------------------
  // 8. Validate fused confidence
  // --------------------------------------

  if (
    target.combinedConfidence <
    MIN_ACTION_CONFIDENCE
  ) {

    return {
      allowed: false,
      reason:
        `Target confidence ${(target.combinedConfidence * 100).toFixed(1)}% ` +
        `is below the ${(MIN_ACTION_CONFIDENCE * 100).toFixed(0)}% safety threshold.`,
      target
    };

  }


  // --------------------------------------
  // 9. Action-specific validation
  // --------------------------------------

  if (
    action.action === "CLICK" &&
    !target.type.toLowerCase().includes("button") &&
    !target.type.toLowerCase().includes("link")
  ) {

    return {
      allowed: false,
      reason:
        `CLICK is not allowed for target type "${target.type}".`,
      target
    };

  }


  if (
    action.action === "FOCUS" &&
    !target.type.toLowerCase().includes("input") &&
    !target.type.toLowerCase().includes("textarea")
  ) {

    return {
      allowed: false,
      reason:
        `FOCUS is not allowed for target type "${target.type}".`,
      target
    };

  }


  // --------------------------------------
  // 10. Everything passed
  // --------------------------------------

  return {
    allowed: true,
    reason:
      `Action "${action.action}" validated successfully.`,
    action,
    target
  };
}