import {
  runLocalVisionTest,
  VisionDetection
} from "../vision";

import {
  fuseContexts,
  DOMElementContext,
  VisionElementContext
} from "../fusion";

import {
  validateAction,
  ProposedAction
} from "../actionValidator";

import {
  routeTask,
  RouterResult
} from "../router";


// ===============================
// ELEMENT REFERENCES
// ===============================

const scanButton =
  document.getElementById(
    "scanButton"
  ) as HTMLButtonElement;

const privacyButton =
  document.getElementById(
    "privacyButton"
  ) as HTMLButtonElement;

const visionButton =
  document.getElementById(
    "visionButton"
  ) as HTMLButtonElement;

const fusionButton =
  document.getElementById(
    "fusionButton"
  ) as HTMLButtonElement;

const routerButton =
  document.getElementById(
    "routerButton"
  ) as HTMLButtonElement;

const validatorButton =
  document.getElementById(
    "validatorButton"
  ) as HTMLButtonElement;

const status =
  document.getElementById(
    "status"
  ) as HTMLParagraphElement;

const elements =
  document.getElementById(
    "elements"
  ) as HTMLDivElement;


// ===============================
// STATUS
// ===============================

function setStatus(
  message: string
): void {
  status.textContent = message;
}


// ===============================
// DOM SCAN
// ===============================

scanButton.addEventListener(
  "click",
  async () => {

    setStatus(
      "🔍 Scanning page..."
    );

    try {

      const [tab] =
        await chrome.tabs.query({
          active: true,
          currentWindow: true
        });

      if (!tab.id) {
        throw new Error(
          "No active tab found."
        );
      }

      const response =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "GET_DOM"
          }
        );

      elements.innerHTML = "";

      if (
        !response ||
        !response.elements
      ) {

        setStatus(
          "No DOM elements found."
        );

        return;
      }

      for (
        const element of
        response.elements
      ) {

        const div =
          document.createElement(
            "div"
          );

        div.textContent =
          `${element.id} | ` +
          `${element.type} | ` +
          `${element.label}`;

        elements.appendChild(div);
      }

      setStatus(
        `✅ Found ${response.elements.length} DOM elements`
      );

    } catch (error) {

      console.error(
        "DOM scan error:",
        error
      );

      setStatus(
        "❌ DOM scan failed. Reload the page and try again."
      );
    }
  }
);


// ===============================
// PRIVACY SCAN
// ===============================

privacyButton.addEventListener(
  "click",
  async () => {

    setStatus(
      "🔒 Scanning for sensitive data..."
    );

    try {

      const [tab] =
        await chrome.tabs.query({
          active: true,
          currentWindow: true
        });

      if (!tab.id) {
        throw new Error(
          "No active tab found."
        );
      }

      const response =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "SCAN_PRIVACY"
          }
        );

      if (!response) {

        setStatus(
          "No privacy information received."
        );

        return;
      }

      const piiResults =
        response.pii || [];

      if (
        piiResults.length === 0
      ) {

        elements.innerHTML = "";

        setStatus(
          "🟢 No sensitive information detected."
        );

        return;
      }

      elements.innerHTML = "";

      for (
        const result of piiResults
      ) {

        const div =
          document.createElement(
            "div"
          );

        div.textContent =
          `🔒 ${result.type} → <REDACTED>`;

        elements.appendChild(div);
      }

      setStatus(
        `🔒 ${piiResults.length} sensitive item(s) protected`
      );

    } catch (error) {

      console.error(
        "Privacy scan error:",
        error
      );

      setStatus(
        "❌ Privacy scan failed."
      );
    }
  }
);


// ===============================
// LOCAL VISION AI
// ===============================

visionButton.addEventListener(
  "click",
  async () => {

    setStatus(
      "🤖 Running Local Vision AI..."
    );

    visionButton.disabled = true;

    try {

      console.log(
        "📸 PRISM: Capturing actual browser tab..."
      );

      const results:
        VisionDetection[] =
        await runLocalVisionTest();

      console.log(
        "📦 Vision detections:",
        results
      );

      displayVisionResults(
        results
      );

      if (
        results.length === 0
      ) {

        setStatus(
          "🤖 Vision completed — no objects detected."
        );

      } else {

        setStatus(
          `🤖 Vision detected ${results.length} object(s)`
        );
      }

    } catch (error) {

      console.error(
        "❌ Local Vision error:",
        error
      );

      setStatus(
        "❌ Local Vision failed. Check Console."
      );

    } finally {

      visionButton.disabled = false;
    }
  }
);


// ===============================
// DISPLAY VISION RESULTS
// ===============================

function displayVisionResults(
  results: VisionDetection[]
): void {

  elements.innerHTML = "";

  if (
    results.length === 0
  ) {

    const div =
      document.createElement(
        "div"
      );

    div.textContent =
      "No objects detected.";

    elements.appendChild(div);

    return;
  }

  for (
    const result of results
  ) {

    const div =
      document.createElement(
        "div"
      );

    const confidence =
      (
        result.score * 100
      ).toFixed(1);

    div.textContent =
      `${result.label} — ${confidence}%`;

    elements.appendChild(div);
  }
}


// ===============================
// CONTEXT FUSION
// ===============================

fusionButton.addEventListener(
  "click",
  async () => {

    setStatus(
      "🔗 Collecting DOM + Vision context..."
    );

    fusionButton.disabled = true;

    try {

      const [tab] =
        await chrome.tabs.query({
          active: true,
          currentWindow: true
        });

      if (!tab.id) {

        throw new Error(
          "No active tab found."
        );
      }


      // ============================
      // STEP 1 — DOM PERCEPTION
      // ============================

      setStatus(
        "🔍 Reading DOM context..."
      );

      const domResponse =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "GET_DOM"
          }
        );

      if (
        !domResponse ||
        !domResponse.elements
      ) {

        throw new Error(
          "DOM perception returned no elements."
        );
      }


      // ============================
      // STEP 2 — LOCAL VISION
      // ============================

      setStatus(
        "🤖 Running local vision..."
      );

      const visionResults:
        VisionDetection[] =
        await runLocalVisionTest();


      // ============================
      // STEP 3 — PREPARE CONTEXT
      // ============================

      const domElements:
        DOMElementContext[] =
        domResponse.elements;

      const visionElements:
        VisionElementContext[] =
        visionResults;


      // ============================
      // STEP 4 — FUSION
      // ============================

      setStatus(
        "🔗 Fusing DOM + Vision..."
      );

      const fusedResults =
        fuseContexts(
          domElements,
          visionElements
        );


      // ============================
      // STEP 5 — DISPLAY
      // ============================

      elements.innerHTML = "";

      for (
        const result of
        fusedResults
      ) {

        const div =
          document.createElement(
            "div"
          );

        const confidence =
          (
            result.combinedConfidence *
            100
          ).toFixed(1);

        const visionStatus =
          result.visionSupported
            ? "👁️ Vision supported"
            : "DOM only";

        div.textContent =
          `${result.id} | ` +
          `${result.label} | ` +
          `${confidence}% | ` +
          `${visionStatus}`;

        elements.appendChild(div);
      }


      // ============================
      // CONSOLE INFORMATION
      // ============================

      console.log(
        "🔗 PRISM Context Fusion Results:",
        fusedResults
      );

      console.log(
        "📊 DOM elements:",
        domElements.length
      );

      console.log(
        "👁️ Vision detections:",
        visionElements.length
      );

      console.log(
        "🔗 Fused elements:",
        fusedResults.length
      );


      setStatus(
        `🔗 Fusion complete — ${fusedResults.length} elements`
      );

    } catch (error) {

      console.error(
        "❌ Context fusion error:",
        error
      );

      setStatus(
        "❌ Context fusion failed. Check Console."
      );

    } finally {

      fusionButton.disabled = false;
    }
  }
);


// ===============================
// LOCAL-FIRST ROUTER
// ===============================

routerButton.addEventListener(
  "click",
  async () => {

    setStatus(
      "🧭 Running Local-First Router..."
    );

    routerButton.disabled = true;

    try {

      const [tab] =
        await chrome.tabs.query({
          active: true,
          currentWindow: true
        });

      if (!tab.id) {

        throw new Error(
          "No active tab found."
        );
      }


      // ============================
      // STEP 1 — GET DOM
      // ============================

      setStatus(
        "🔍 Reading DOM context..."
      );

      const domResponse =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "GET_DOM"
          }
        );

      if (
        !domResponse ||
        !domResponse.elements
      ) {

        throw new Error(
          "DOM perception failed."
        );
      }


      // ============================
      // STEP 2 — LOCAL VISION
      // ============================

      setStatus(
        "🤖 Running local vision..."
      );

      const visionResults:
        VisionDetection[] =
        await runLocalVisionTest();


      // ============================
      // STEP 3 — FUSION
      // ============================

      setStatus(
        "🔗 Fusing DOM + Vision..."
      );

      const fusedResults =
        fuseContexts(
          domResponse.elements as DOMElementContext[],
          visionResults as VisionElementContext[]
        );


      // ============================
      // STEP 4 — PRIVACY SCAN
      // ============================

      setStatus(
        "🔒 Checking privacy state..."
      );

      const privacyResponse =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "SCAN_PRIVACY"
          }
        );

      const piiCount =
        privacyResponse?.count ?? 0;


      // ============================
      // STEP 5 — DEMO TASK
      // ============================

      /*
       * This is temporary.
       * Later we will replace this
       * with the actual user task.
       */

      const task =
        "Click Continue";


      // ============================
      // STEP 6 — ROUTING
      // ============================

      setStatus(
        "🧭 Making local-first decision..."
      );

      const routingResult:
        RouterResult =
        routeTask({
          task,
          fusedElements:
            fusedResults,
          piiCount
        });


      console.log(
        "🧭 PRISM ROUTER RESULT:",
        routingResult
      );


      // ============================
      // STEP 7 — DISPLAY RESULT
      // ============================

      elements.innerHTML = "";


      // Task
      const taskDiv =
        document.createElement(
          "div"
        );

      taskDiv.textContent =
        `🎯 Task: ${task}`;

      elements.appendChild(
        taskDiv
      );


      // Decision
      const decisionDiv =
        document.createElement(
          "div"
        );

      decisionDiv.textContent =
        `🧭 Decision: ${routingResult.decision}`;

      elements.appendChild(
        decisionDiv
      );


      // Reason
      const reasonDiv =
        document.createElement(
          "div"
        );

      reasonDiv.textContent =
        `💡 ${routingResult.reason}`;

      elements.appendChild(
        reasonDiv
      );


      // Target
      if (
        routingResult.target
      ) {

        const targetDiv =
          document.createElement(
            "div"
          );

        targetDiv.textContent =
          `🎯 Target: ` +
          `${routingResult.target.id} — ` +
          `${routingResult.target.label}`;

        elements.appendChild(
          targetDiv
        );
      }


      // Privacy
      const privacyDiv =
        document.createElement(
          "div"
        );

      privacyDiv.textContent =
        `🔒 PII detected: ${piiCount} | ` +
        `Raw values sent: 0`;

      elements.appendChild(
        privacyDiv
      );


      // Safe context information
      const safeDiv =
        document.createElement(
          "div"
        );

      safeDiv.textContent =
        `🛡️ Safe context: ` +
        `${routingResult.safeContext.elements.length} elements | ` +
        `Raw PII included: No`;

      elements.appendChild(
        safeDiv
      );


      setStatus(
        `🧭 Router: ${routingResult.decision}`
      );

    } catch (error) {

      console.error(
        "❌ Router failed:",
        error
      );

      elements.innerHTML = "";

      const errorDiv =
        document.createElement(
          "div"
        );

      errorDiv.textContent =
        "❌ Router failed. Check Console.";

      elements.appendChild(
        errorDiv
      );

      setStatus(
        "❌ Router failed."
      );

    } finally {

      routerButton.disabled = false;
    }
  }
);


// ===============================
// ACTION VALIDATOR + EXECUTION
// ===============================

validatorButton.addEventListener(
  "click",
  async () => {

    setStatus(
      "🛡️ Validating proposed action..."
    );

    validatorButton.disabled = true;

    try {

      const [tab] =
        await chrome.tabs.query({
          active: true,
          currentWindow: true
        });

      if (!tab.id) {

        throw new Error(
          "No active tab found."
        );
      }


      // ============================
      // STEP 1 — GET DOM
      // ============================

      setStatus(
        "🔍 Reading current DOM..."
      );

      const domResponse =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "GET_DOM"
          }
        );

      if (
        !domResponse ||
        !domResponse.elements
      ) {

        throw new Error(
          "No DOM elements available."
        );
      }


      // ============================
      // STEP 2 — LOCAL VISION
      // ============================

      setStatus(
        "🤖 Running local vision..."
      );

      const visionResults:
        VisionDetection[] =
        await runLocalVisionTest();


      // ============================
      // STEP 3 — FUSION
      // ============================

      setStatus(
        "🔗 Fusing DOM + Vision..."
      );

      const fusedResults =
        fuseContexts(
          domResponse.elements as DOMElementContext[],
          visionResults as VisionElementContext[]
        );

      console.log(
        "🔗 Fused context:",
        fusedResults
      );


      // ============================
      // STEP 4 — FIND CLICKABLE TARGET
      // ============================

      const target =
        fusedResults.find(
          element =>
            element.visible &&
            element.enabled &&
            (
              element.type
                .toLowerCase()
                .includes("button") ||
              element.type
                .toLowerCase()
                .includes("link")
            )
        );


      if (!target) {

        elements.innerHTML = "";

        const div =
          document.createElement(
            "div"
          );

        div.textContent =
          "🚫 No safe clickable target found.";

        elements.appendChild(div);

        setStatus(
          "🚫 Action blocked — no safe target."
        );

        return;
      }


      // ============================
      // STEP 5 — CREATE ACTION
      // ============================

      const proposedAction:
        ProposedAction = {

        action: "CLICK",

        target:
          target.id,

        confidence:
          target.combinedConfidence
      };


      console.log(
        "🤖 Proposed Action:",
        proposedAction
      );


      // ============================
      // STEP 6 — VALIDATE
      // ============================

      setStatus(
        "🛡️ Checking action safety..."
      );

      const validation =
        validateAction(
          proposedAction,
          fusedResults
        );


      console.log(
        "🛡️ Validation Result:",
        validation
      );


      // ============================
      // STEP 7 — BLOCK IF INVALID
      // ============================

      if (
        !validation.allowed
      ) {

        elements.innerHTML = "";

        const div =
          document.createElement(
            "div"
          );

        div.textContent =
          `🚫 ACTION BLOCKED | ` +
          `${validation.reason}`;

        elements.appendChild(div);

        setStatus(
          "🚫 Action blocked by security validator."
        );

        console.warn(
          "🚫 ACTION BLOCKED:",
          validation.reason
        );

        return;
      }


      // ============================
      // STEP 8 — VALIDATION PASSED
      // ============================

      elements.innerHTML = "";

      const validationDiv =
        document.createElement(
          "div"
        );

      validationDiv.textContent =
        `✅ ACTION VALIDATED | ` +
        `${proposedAction.action} | ` +
        `${proposedAction.target} | ` +
        `${(
          proposedAction.confidence *
          100
        ).toFixed(1)}%`;

      elements.appendChild(
        validationDiv
      );

      console.log(
        "✅ ACTION VALIDATED:",
        validation.reason
      );


      // ============================
      // STEP 9 — EXECUTE ACTION
      // ============================

      setStatus(
        "🖱️ Executing validated action..."
      );

      const executionResponse =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "CLICK_ELEMENT",
            elementId:
              proposedAction.target
          }
        );


      console.log(
        "🖱️ Execution response:",
        executionResponse
      );


      if (
        !executionResponse ||
        !executionResponse.success
      ) {

        throw new Error(
          executionResponse?.message ||
          "Browser action execution failed."
        );
      }


      // ============================
      // STEP 10 — VERIFY RESULT
      // ============================

      setStatus(
        "🔎 Verifying result..."
      );

      console.log(
        "🔎 PRISM: Checking whether the action succeeded..."
      );

      const verificationResponse =
        await chrome.tabs.sendMessage(
          tab.id,
          {
            type: "VERIFY_RESULT"
          }
        );


      console.log(
        "🔎 Verification response:",
        verificationResponse
      );


      // ============================
      // STEP 11 — DISPLAY VERIFICATION
      // ============================

      const verificationDiv =
        document.createElement(
          "div"
        );


      if (
        verificationResponse &&
        verificationResponse.success &&
        verificationResponse.verified
      ) {

        verificationDiv.textContent =
          "✅ RESULT VERIFIED";

        elements.appendChild(
          verificationDiv
        );

        setStatus(
          "🎯 Action completed and result verified."
        );

        console.log(
          "🎯 PRISM: ACTION SUCCESSFULLY VERIFIED"
        );

      } else {

        verificationDiv.textContent =
          "⚠️ ACTION EXECUTED — RESULT NOT VERIFIED";

        elements.appendChild(
          verificationDiv
        );

        setStatus(
          "⚠️ Action executed, but result could not be verified."
        );

        console.warn(
          "⚠️ PRISM: Action executed but verification failed."
        );
      }

    } catch (error) {

      console.error(
        "❌ Action validation failed:",
        error
      );

      elements.innerHTML = "";

      const errorDiv =
        document.createElement(
          "div"
        );

      errorDiv.textContent =
        "❌ Action validation failed. Check Console.";

      elements.appendChild(
        errorDiv
      );

      setStatus(
        "❌ Action validation failed."
      );

    } finally {

      validatorButton.disabled = false;
    }
  }
);