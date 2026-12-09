export interface DOMElementContext {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  enabled: boolean;
}

export interface VisionElementContext {
  label: string;
  score: number;
  box: {
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
  };
}

export interface FusedElement {
  id: string;
  label: string;
  type: string;

  domConfidence: number;
  visionConfidence: number;
  combinedConfidence: number;

  visionSupported: boolean;

  x: number;
  y: number;
  width: number;
  height: number;

  visible: boolean;
  enabled: boolean;
}


/**
 * Calculate Intersection over Union (IoU)
 * between a DOM rectangle and a vision bounding box.
 */
function calculateIoU(
  dom: DOMElementContext,
  vision: VisionElementContext
): number {

  const domLeft = dom.x;
  const domTop = dom.y;
  const domRight = dom.x + dom.width;
  const domBottom = dom.y + dom.height;

  const visionLeft = vision.box.xmin;
  const visionTop = vision.box.ymin;
  const visionRight = vision.box.xmax;
  const visionBottom = vision.box.ymax;

  const intersectionLeft =
    Math.max(domLeft, visionLeft);

  const intersectionTop =
    Math.max(domTop, visionTop);

  const intersectionRight =
    Math.min(domRight, visionRight);

  const intersectionBottom =
    Math.min(domBottom, visionBottom);

  const intersectionWidth =
    Math.max(
      0,
      intersectionRight - intersectionLeft
    );

  const intersectionHeight =
    Math.max(
      0,
      intersectionBottom - intersectionTop
    );

  const intersectionArea =
    intersectionWidth * intersectionHeight;

  const domArea =
    Math.max(0, dom.width * dom.height);

  const visionWidth =
    Math.max(
      0,
      visionRight - visionLeft
    );

  const visionHeight =
    Math.max(
      0,
      visionBottom - visionTop
    );

  const visionArea =
    visionWidth * visionHeight;

  const unionArea =
    domArea +
    visionArea -
    intersectionArea;

  if (unionArea <= 0) {
    return 0;
  }

  return intersectionArea / unionArea;
}


/**
 * Calculate the center of a DOM element.
 */
function getDOMCenter(
  element: DOMElementContext
): { x: number; y: number } {

  return {
    x: element.x + element.width / 2,
    y: element.y + element.height / 2
  };
}


/**
 * Calculate the center of a vision bounding box.
 */
function getVisionCenter(
  vision: VisionElementContext
): { x: number; y: number } {

  return {
    x:
      (vision.box.xmin + vision.box.xmax) / 2,

    y:
      (vision.box.ymin + vision.box.ymax) / 2
  };
}


/**
 * Calculate normalized center distance.
 *
 * Smaller distance = better visual alignment.
 */
function calculateCenterSimilarity(
  dom: DOMElementContext,
  vision: VisionElementContext
): number {

  const domCenter =
    getDOMCenter(dom);

  const visionCenter =
    getVisionCenter(vision);

  const dx =
    domCenter.x - visionCenter.x;

  const dy =
    domCenter.y - visionCenter.y;

  const distance =
    Math.sqrt(dx * dx + dy * dy);

  const diagonal =
    Math.sqrt(
      dom.width * dom.width +
      dom.height * dom.height
    );

  if (diagonal <= 0) {
    return 0;
  }

  const normalizedDistance =
    distance / diagonal;

  return Math.max(
    0,
    1 - normalizedDistance
  );
}


/**
 * Determine whether a vision detection
 * is likely to correspond to a DOM element.
 */
function matchDOMWithVision(
  dom: DOMElementContext,
  vision: VisionElementContext
): number {

  const iou =
    calculateIoU(dom, vision);

  const centerSimilarity =
    calculateCenterSimilarity(
      dom,
      vision
    );

  /*
   * IoU is the strongest signal.
   * Center similarity helps when the
   * bounding boxes are not identical.
   */
  const spatialScore =
    (iou * 0.7) +
    (centerSimilarity * 0.3);

  return Math.max(
    0,
    Math.min(1, spatialScore)
  );
}


/**
 * Determine whether the vision label
 * is compatible with the DOM element.
 */
function semanticCompatibility(
  dom: DOMElementContext,
  vision: VisionElementContext
): number {

  const domType =
    dom.type.toLowerCase();

  const visionLabel =
    vision.label.toLowerCase();

  /*
   * Generic UI mapping.
   *
   * Our current vision model is a
   * general object detector, so not every
   * webpage element will have a matching
   * vision label.
   */

  if (
    domType.includes("button") &&
    visionLabel.includes("button")
  ) {
    return 1;
  }

  if (
    domType.includes("input") &&
    (
      visionLabel.includes("keyboard") ||
      visionLabel.includes("laptop") ||
      visionLabel.includes("cell phone")
    )
  ) {
    return 0.5;
  }

  /*
   * If vision detects an unrelated
   * object, do not claim a semantic match.
   */
  if (
    visionLabel === "person" ||
    visionLabel === "dog" ||
    visionLabel === "cat" ||
    visionLabel === "car" ||
    visionLabel === "cell phone"
  ) {
    return 0.2;
  }

  return 0.3;
}


/**
 * Fuse DOM and vision contexts.
 *
 * DOM remains the primary source of truth
 * for browser-interactable elements.
 *
 * Vision provides additional evidence.
 */
export function fuseContexts(
  domElements: DOMElementContext[],
  visionElements: VisionElementContext[]
): FusedElement[] {

  const fused: FusedElement[] = [];

  for (const dom of domElements) {

    /*
     * Hidden elements should not be selected
     * as useful visual targets.
     */
    if (!dom.visible) {
      fused.push({
        id: dom.id,
        label: dom.label,
        type: dom.type,

        domConfidence: 1,
        visionConfidence: 0,
        combinedConfidence: 0,

        visionSupported: false,

        x: dom.x,
        y: dom.y,
        width: dom.width,
        height: dom.height,

        visible: dom.visible,
        enabled: dom.enabled
      });

      continue;
    }

    let bestVisionScore = 0;
    let bestVisionConfidence = 0;
    let visionSupported = false;

    for (const vision of visionElements) {

      const spatialScore =
        matchDOMWithVision(
          dom,
          vision
        );

      const semanticScore =
        semanticCompatibility(
          dom,
          vision
        );

      const visionScore =
        (
          spatialScore * 0.7
        ) +
        (
          semanticScore * 0.3
        );

      if (
        visionScore > bestVisionScore
      ) {

        bestVisionScore =
          visionScore;

        bestVisionConfidence =
          vision.score;

        visionSupported =
          visionScore >= 0.35;
      }
    }

    /*
     * DOM is trusted because it directly
     * describes browser-interactable state.
     */
    const domConfidence =
      dom.visible && dom.enabled
        ? 1
        : 0.5;

    /*
     * Vision contributes supporting evidence.
     *
     * We deliberately do not let the current
     * general object detector override DOM.
     */
    const combinedConfidence =
      (
        domConfidence * 0.85
      ) +
      (
        bestVisionConfidence *
        bestVisionScore *
        0.15
      );

    fused.push({
      id: dom.id,
      label: dom.label,
      type: dom.type,

      domConfidence,
      visionConfidence:
        bestVisionConfidence,

      combinedConfidence:
        Math.min(
          1,
          combinedConfidence
        ),

      visionSupported,

      x: dom.x,
      y: dom.y,
      width: dom.width,
      height: dom.height,

      visible: dom.visible,
      enabled: dom.enabled
    });
  }

  return fused;
}