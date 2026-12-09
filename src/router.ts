import { FusedElement } from "./fusion";

export type RouteDecision =
  | "LOCAL_EXECUTION"
  | "CLOUD_ESCALATION"
  | "BLOCK";

export interface RouterInput {
  task: string;
  fusedElements: FusedElement[];
  piiCount: number;
}

export interface SafeContextElement {
  id: string;
  label: string;
  type: string;
  confidence: number;
  visible: boolean;
  enabled: boolean;
}

export interface SafeContext {
  task: string;
  pageType: string;
  elements: SafeContextElement[];
  privacy: {
    piiDetected: boolean;
    piiCount: number;
    rawValuesIncluded: false;
  };
}

export interface RouterResult {
  decision: RouteDecision;
  reason: string;
  target?: FusedElement;
  safeContext: SafeContext;
}

const MIN_LOCAL_CONFIDENCE = 0.80;

/**
 * Words that usually indicate a simple browser action.
 */
const SIMPLE_ACTION_WORDS = [
  "click",
  "press",
  "open",
  "select",
  "focus",
  "scroll",
  "submit",
  "continue",
  "next",
  "back"
];

/**
 * Tasks that are more likely to require reasoning.
 */
const COMPLEX_TASK_WORDS = [
  "compare",
  "analyze",
  "summarize",
  "find the best",
  "decide",
  "calculate",
  "explain",
  "research",
  "which one",
  "why",
  "recommend"
];

/**
 * Remove sensitive-looking values from text before
 * anything is allowed into an escalation context.
 */
function sanitizeText(text: string): string {
  if (!text) {
    return "";
  }

  return text
    // Email
    .replace(
      /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
      "<EMAIL>"
    )

    // Phone numbers
    .replace(
      /\b(?:\+?\d[\d\s().-]{7,}\d)\b/g,
      "<PHONE>"
    )

    // Credit-card-like numbers
    .replace(
      /\b(?:\d[ -]*?){13,19}\b/g,
      "<CREDIT_CARD>"
    )

    // Long numeric identifiers
    .replace(
      /\b\d{8,}\b/g,
      "<ID_NUMBER>"
    );
}

/**
 * Find the most likely UI target for the user's task.
 */
function findTarget(
  task: string,
  elements: FusedElement[]
): FusedElement | undefined {
  const normalizedTask = task.toLowerCase();

  const visibleElements = elements.filter(
    element =>
      element.visible &&
      element.enabled
  );

  if (visibleElements.length === 0) {
    return undefined;
  }

  /*
   * Prefer an element whose label directly appears
   * in the task.
   */
  const directMatch = visibleElements.find(
    element => {
      const label = element.label.toLowerCase().trim();

      return (
        label.length > 0 &&
        normalizedTask.includes(label)
      );
    }
  );

  if (directMatch) {
    return directMatch;
  }

  /*
   * For common action words, choose the most confident
   * compatible UI element.
   */
  if (
    normalizedTask.includes("click") ||
    normalizedTask.includes("press") ||
    normalizedTask.includes("submit") ||
    normalizedTask.includes("continue") ||
    normalizedTask.includes("next")
  ) {
    const clickable = visibleElements
      .filter(element => {
        const type = element.type.toLowerCase();

        return (
          type.includes("button") ||
          type.includes("link")
        );
      })
      .sort(
        (a, b) =>
          b.combinedConfidence -
          a.combinedConfidence
      );

    return clickable[0];
  }

  if (
    normalizedTask.includes("focus") ||
    normalizedTask.includes("enter") ||
    normalizedTask.includes("type")
  ) {
    const inputs = visibleElements
      .filter(element => {
        const type = element.type.toLowerCase();

        return (
          type.includes("input") ||
          type.includes("textarea")
        );
      })
      .sort(
        (a, b) =>
          b.combinedConfidence -
          a.combinedConfidence
      );

    return inputs[0];
  }

  return visibleElements
    .slice()
    .sort(
      (a, b) =>
        b.combinedConfidence -
        a.combinedConfidence
    )[0];
}

/**
 * Create a privacy-safe context.
 *
 * IMPORTANT:
 * No actual PII values are included.
 */
function createSafeContext(
  task: string,
  elements: FusedElement[],
  piiCount: number
): SafeContext {
  const safeElements: SafeContextElement[] =
    elements.map(element => ({
      id: element.id,
      label: sanitizeText(element.label),
      type: element.type,
      confidence: Number(
        element.combinedConfidence.toFixed(3)
      ),
      visible: element.visible,
      enabled: element.enabled
    }));

  return {
    task: sanitizeText(task),

    pageType:
      elements.some(element =>
        element.type
          .toLowerCase()
          .includes("input")
      )
        ? "form"
        : "webpage",

    elements: safeElements,

    privacy: {
      piiDetected: piiCount > 0,
      piiCount,
      rawValuesIncluded: false
    }
  };
}

/**
 * Decide whether the task should stay local,
 * be escalated safely, or be blocked.
 */
export function routeTask(
  input: RouterInput
): RouterResult {
  const task = input.task.trim();

  /*
   * No task = unsafe to continue.
   */
  if (!task) {
    return {
      decision: "BLOCK",
      reason: "No task was provided.",
      safeContext: createSafeContext(
        task,
        input.fusedElements,
        input.piiCount
      )
    };
  }

  const normalizedTask =
    task.toLowerCase();

  const safeContext =
    createSafeContext(
      task,
      input.fusedElements,
      input.piiCount
    );

  /*
   * Check whether the task looks complex.
   */
  const isComplexTask =
    COMPLEX_TASK_WORDS.some(
      word =>
        normalizedTask.includes(word)
    );

  /*
   * Find a possible UI target.
   */
  const target = findTarget(
    task,
    input.fusedElements
  );

  /*
   * Complex reasoning should not be forced
   * through the lightweight local executor.
   */
  if (isComplexTask) {
    return {
      decision: "CLOUD_ESCALATION",
      reason:
        "Task requires higher-level reasoning. Only sanitized context is available for escalation.",
      target,
      safeContext
    };
  }

  /*
   * If there is no reliable target,
   * local execution is unsafe.
   */
  if (!target) {
    return {
      decision: "CLOUD_ESCALATION",
      reason:
        "No reliable local UI target was found. Escalation may be required.",
      safeContext
    };
  }

  /*
   * Low-confidence perception should not
   * automatically trigger an action.
   */
  if (
    target.combinedConfidence <
    MIN_LOCAL_CONFIDENCE
  ) {
    return {
      decision: "CLOUD_ESCALATION",
      reason:
        `Target confidence ${(target.combinedConfidence * 100).toFixed(1)}% is below the local execution threshold of ${(MIN_LOCAL_CONFIDENCE * 100).toFixed(0)}%.`,
      target,
      safeContext
    };
  }

  /*
   * Simple + visible + enabled +
   * high-confidence = local execution.
   */
  return {
    decision: "LOCAL_EXECUTION",
    reason:
      "Task is simple and the target is visible, enabled, and above the local confidence threshold.",
    target,
    safeContext
  };
}