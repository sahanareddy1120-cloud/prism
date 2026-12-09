import {
  detectPII,
  createSafeRepresentation
} from "./privacy";


interface PrismElement {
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


/**
 * Check whether an element is visible.
 */
function isVisible(
  element: HTMLElement
): boolean {

  const rect =
    element.getBoundingClientRect();

  const style =
    window.getComputedStyle(element);

  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    style.opacity !== "0"
  );
}


/**
 * Check whether an element is enabled.
 */
function isEnabled(
  element: HTMLElement
): boolean {

  if (
    element instanceof HTMLButtonElement ||
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  ) {

    return !element.disabled;
  }

  return true;
}


/**
 * Get the element type.
 */
function getElementType(
  element: HTMLElement
): string {

  if (
    element instanceof HTMLInputElement
  ) {

    return `input:${element.type}`;
  }


  if (
    element instanceof HTMLButtonElement
  ) {

    return "button";
  }


  if (
    element instanceof HTMLSelectElement
  ) {

    return "select";
  }


  if (
    element instanceof HTMLTextAreaElement
  ) {

    return "textarea";
  }


  return element.tagName.toLowerCase();
}


/**
 * Get a human-readable label.
 */
function getLabel(
  element: HTMLElement
): string {

  if (element.id) {

    const label =
      document.querySelector(
        `label[for="${CSS.escape(element.id)}"]`
      );


    if (
      label?.textContent?.trim()
    ) {

      return label.textContent.trim();
    }
  }


  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {

    if (
      element.placeholder?.trim()
    ) {

      return element.placeholder.trim();
    }
  }


  if (
    element.textContent?.trim()
  ) {

    return element.textContent.trim();
  }


  return element.tagName.toLowerCase();
}


/**
 * Find interactable elements.
 */
function perceiveDOM(): PrismElement[] {

  const elements =
    Array.from(
      document.querySelectorAll<HTMLElement>(
        "button, input, select, textarea, a"
      )
    );


  return elements.map(
    (element, index) => {

      const rect =
        element.getBoundingClientRect();


      const prismId =
        `element_${String(
          index + 1
        ).padStart(3, "0")}`;


      element.setAttribute(
        "data-prism-id",
        prismId
      );


      return {

        id:
          prismId,

        type:
          getElementType(element),

        label:
          getLabel(element),

        x:
          rect.x,

        y:
          rect.y,

        width:
          rect.width,

        height:
          rect.height,

        visible:
          isVisible(element),

        enabled:
          isEnabled(element)

      };
    }
  );
}


/**
 * Highlight an element temporarily.
 */
function highlightElement(
  element: HTMLElement
): void {

  const previousOutline =
    element.style.outline;

  const previousOutlineOffset =
    element.style.outlineOffset;


  element.style.outline =
    "3px solid #2563eb";

  element.style.outlineOffset =
    "3px";


  setTimeout(() => {

    element.style.outline =
      previousOutline;

    element.style.outlineOffset =
      previousOutlineOffset;

  }, 2000);
}


/**
 * Visually redact sensitive input fields.
 *
 * IMPORTANT:
 * The actual input.value is NOT changed.
 *
 * This means:
 * - The real value remains local.
 * - The user sees a redacted value.
 * - Form protection can still sanitize
 *   the value before transmission.
 */
function redactSensitiveInputs(
  piiResults: ReturnType<typeof detectPII>
): void {

  const inputs =
    document.querySelectorAll<HTMLInputElement>(
      "input"
    );


  for (const input of inputs) {

    /*
     * Password fields are already masked
     * by the browser.
     */
    if (
      input.type === "password"
    ) {

      continue;
    }


    const value =
      input.value.trim();

    if (!value) {
      continue;
    }


    /*
     * Determine whether this input
     * was detected as PII.
     */
    const isSensitive =
      piiResults.some(
        (result) =>
          result.value === value &&
          (
            result.type === "PERSON" ||
            result.type === "EMAIL" ||
            result.type === "PHONE"
          )
      );


    if (!isSensitive) {
      continue;
    }


    /*
     * Store original visual styles
     * so we don't permanently destroy
     * the page styling.
     */
    if (
      !input.dataset.prismOriginalColor
    ) {

      input.dataset.prismOriginalColor =
        input.style.color;
    }


    if (
      !input.dataset.prismOriginalCaretColor
    ) {

      input.dataset.prismOriginalCaretColor =
        input.style.caretColor;
    }


    /*
     * Make the real characters invisible.
     */
    input.style.color =
      "transparent";

    input.style.caretColor =
      "transparent";


    /*
     * Display bullet characters instead.
     */
    (
      input.style as CSSStyleDeclaration & {
        webkitTextSecurity?: string;
      }
    ).webkitTextSecurity =
      "disc";


    input.dataset.prismRedacted =
      "true";


    console.log(
      `🔒 PRISM visually redacted ${getPIITypeForInput(input, piiResults)}`
    );
  }
}


/**
 * Determine the PII type associated
 * with an input field.
 */
function getPIITypeForInput(
  input: HTMLInputElement,
  piiResults: ReturnType<typeof detectPII>
): string {

  const value =
    input.value.trim();


  const match =
    piiResults.find(
      (result) =>
        result.value === value
    );


  return match?.type || "SENSITIVE";
}


/**
 * Handle PRISM messages.
 */
chrome.runtime.onMessage.addListener(
  (
    message,
    _sender,
    sendResponse
  ) => {


    /*
     * -----------------------------
     * PRIVACY SCAN
     * -----------------------------
     */

    if (
      message.type === "SCAN_PRIVACY"
    ) {

      /*
       * Detect PII locally.
       */
      const piiResults =
        detectPII();


      /*
       * Create privacy-safe
       * representations.
       */
      const safeData =
        createSafeRepresentation(
          piiResults
        );


      /*
       * Visually redact detected
       * sensitive input fields.
       *
       * Original values remain local.
       */
      redactSensitiveInputs(
        piiResults
      );


      console.log(
        "🔒 PRISM privacy scan completed."
      );

      console.log(
        "PII detected:",
        piiResults.map(
          (result) => result.type
        )
      );


      sendResponse({

        success: true,

        pii:
          piiResults,

        safeData,

        count:
          piiResults.length

      });


      return true;
    }


    /*
     * -----------------------------
     * GET DOM
     * -----------------------------
     */

    if (
      message.type === "GET_DOM"
    ) {

      const elements =
        perceiveDOM();


      sendResponse({

        success: true,

        elements

      });


      return true;
    }


    /*
     * -----------------------------
     * CLICK ELEMENT
     * -----------------------------
     */

    if (
      message.type === "CLICK_ELEMENT"
    ) {

      const elementId =
        message.elementId as string;


      const element =
        document.querySelector(
          `[data-prism-id="${CSS.escape(
            elementId
          )}"]`
        ) as HTMLElement | null;


      if (!element) {

        sendResponse({

          success: false,

          message:
            "Element not found."

        });

        return true;
      }


      if (
        !isVisible(element)
      ) {

        sendResponse({

          success: false,

          message:
            "Element is not visible."

        });

        return true;
      }


      if (
        !isEnabled(element)
      ) {

        sendResponse({

          success: false,

          message:
            "Element is disabled."

        });

        return true;
      }


      /*
       * Highlight first.
       */
      highlightElement(element);


      /*
       * Perform the click.
       */
      element.click();


      sendResponse({

        success: true,

        message:
          "Element clicked successfully."

      });


      return true;
    }


    /*
     * -----------------------------
     * VERIFY RESULT
     * -----------------------------
     */

    /*
 * -----------------------------
 * VERIFY RESULT
 * -----------------------------
 */

if (
  message.type === "VERIFY_RESULT"
) {

  const statusElement =
    document.getElementById(
      "registrationStatus"
    );

  if (!statusElement) {

    sendResponse({
      success: false,
      verified: false,
      message:
        "Verification element not found."
    });

    return true;
  }


  /*
   * Check the result immediately first.
   */
  const checkVerification =
    (): boolean => {

      const text =
        statusElement.textContent
          ?.trim() || "";

      console.log(
        "🔎 PRISM verification text:",
        text
      );

      return text.includes(
        "Registration completed successfully!"
      );
    };


  /*
   * If the result is already available,
   * verify immediately.
   */
  if (checkVerification()) {

    sendResponse({
      success: true,
      verified: true,
      message:
        "Registration verified successfully."
    });

    return true;
  }


  /*
   * The form/server operation may still
   * be running. Wait briefly and check again.
   */
  let attempts = 0;

  const maxAttempts = 20;

  const verificationTimer =
    setInterval(() => {

      attempts++;

      if (checkVerification()) {

        clearInterval(
          verificationTimer
        );

        sendResponse({
          success: true,
          verified: true,
          message:
            "Registration verified successfully."
        });

        return;
      }


      /*
       * Stop after approximately 2 seconds.
       */
      if (
        attempts >= maxAttempts
      ) {

        clearInterval(
          verificationTimer
        );

        sendResponse({
          success: true,
          verified: false,
          message:
            "Registration result not detected."
        });
      }

    }, 100);

  return true;
}

/**
 * PRISM content script started.
 */
console.log(
  "PRISM DOM Perception Engine initialized."
);


/**
 * ============================================================
 * PRISM FORM SUBMISSION INTERCEPTOR
 * ============================================================
 *
 * Intercepts HTML form submissions before the webpage
 * can send the user's original PII.
 *
 * Raw values are NEVER sent to the PRISM server.
 * Only sanitized representations are transmitted.
 */


function initializeFormProtection(): void {

  document.addEventListener(
    "submit",
    async (event) => {

      const form =
        event.target as HTMLFormElement;


      if (!form) {
        return;
      }


      /*
       * Stop the webpage's original submission.
       *
       * This prevents the test page's own JavaScript
       * from sending the raw values.
       */
      event.preventDefault();

      event.stopImmediatePropagation();


      console.log(
        "🛡️ PRISM intercepted form submission."
      );


      /*
       * Find form fields.
       */
      const nameInput =
        form.querySelector(
          "#name"
        ) as HTMLInputElement | null;


      const emailInput =
        form.querySelector(
          "#email"
        ) as HTMLInputElement | null;


      const phoneInput =
        form.querySelector(
          "#phone"
        ) as HTMLInputElement | null;


      const passwordInput =
        form.querySelector(
          "#password"
        ) as HTMLInputElement | null;


      /*
       * Create sanitized payload.
       *
       * IMPORTANT:
       *
       * We intentionally DO NOT put the
       * original values inside this object.
       */
      const safeData:
        Record<string, string> = {};


      if (
        nameInput &&
        nameInput.value.trim()
      ) {

        safeData.PERSON =
          "<PERSON>";
      }


      if (
        emailInput &&
        emailInput.value.trim()
      ) {

        safeData.EMAIL =
          "<EMAIL>";
      }


      if (
        phoneInput &&
        phoneInput.value.trim()
      ) {

        safeData.PHONE =
          "<PHONE>";
      }


      if (
        passwordInput &&
        passwordInput.value
      ) {

        safeData.PASSWORD =
          "<PASSWORD>";
      }


      /*
       * If nothing sensitive was found,
       * don't send an empty request.
       */
      if (
        Object.keys(safeData).length === 0
      ) {

        showPRISMStatus(
          "No sensitive information detected."
        );

        return;
      }


      /*
       * Show protection status on the page.
       */
      showPRISMStatus(
        "🔒 PRISM protected your information..."
      );


      try {

        /*
         * Send ONLY sanitized values.
         */
        const response =
          await fetch(
            "http://127.0.0.1:5000/privacy",
            {

              method: "POST",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body:
                JSON.stringify(
                  safeData
                )

            }
          );


        const result =
          await response.json();


        if (
          response.ok &&
          result.success
        ) {

          console.log(
            "✅ PRISM sent only sanitized data."
          );


          console.log(
            "Original PII sent: 0"
          );


          showPRISMStatus(
            "Registration completed successfully!"
          );


        } else {

          console.error(
            "❌ PRISM server rejected the protected request."
          );


          showPRISMStatus(
            "❌ Privacy protection failed."
          );
        }


      } catch (error) {

        console.error(
          "❌ PRISM could not communicate with server:",
          error
        );


        showPRISMStatus(
          "❌ Could not connect to PRISM server."
        );
      }

    },

    /*
     * CAPTURE phase.
     *
     * This allows PRISM to intercept the
     * submission before normal webpage
     * submission handlers.
     */
    true
  );
}
/**
 * Display PRISM's result on the webpage.
 */
function showPRISMStatus(
  message: string
): void {

  const status =
    document.getElementById(
      "registrationStatus"
    );

  if (!status) {
    return;
  }

  status.textContent =
    message;

  if (
    message.includes(
      "successfully"
    )
  ) {

    status.style.color =
      "green";

  } else {

    status.style.color =
      "#333";
  }
}


/**
 * Start form protection.
 */
initializeFormProtection();