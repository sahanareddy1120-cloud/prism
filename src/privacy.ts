// ==========================================
// PRISM PRIVACY GUARDIAN
// ==========================================

export interface PIIResult {
  type:
    | "PERSON"
    | "EMAIL"
    | "PHONE"
    | "PASSWORD"
    | "ADDRESS"
    | "CREDIT_CARD"
    | "DATE_OF_BIRTH"
    | "ID_NUMBER"
    | "OTP";

  value: string;

  start: number;
  end: number;
}


// ==========================================
// HELPERS
// ==========================================

function addResult(
  results: PIIResult[],
  type: PIIResult["type"],
  value: string
): void {

  const cleanValue =
    value.trim();

  if (!cleanValue) {
    return;
  }

  /*
   * Avoid duplicate detections.
   */
  const alreadyExists =
    results.some(
      result =>
        result.type === type &&
        result.value === cleanValue
    );

  if (alreadyExists) {
    return;
  }

  results.push({
    type,
    value: cleanValue,
    start: -1,
    end: -1
  });
}


// ==========================================
// DETECT INPUT FIELD TYPE
// ==========================================

function detectInputField(
  input: HTMLInputElement
): PIIResult["type"] | null {

  const type =
    input.type.toLowerCase();

  const name =
    (
      input.name ||
      ""
    ).toLowerCase();

  const id =
    (
      input.id ||
      ""
    ).toLowerCase();

  const placeholder =
    (
      input.placeholder ||
      ""
    ).toLowerCase();

  const autocomplete =
    (
      input.autocomplete ||
      ""
    ).toLowerCase();

  const combined =
    `${name} ${id} ${placeholder} ${autocomplete}`;


  // --------------------------------------
  // PASSWORD
  // --------------------------------------

  if (
    type === "password" ||
    combined.includes("password") ||
    combined.includes("passwd")
  ) {

    return "PASSWORD";
  }


  // --------------------------------------
  // EMAIL
  // --------------------------------------

  if (
    type === "email" ||
    combined.includes("email") ||
    combined.includes("e-mail")
  ) {

    return "EMAIL";
  }


  // --------------------------------------
  // PHONE
  // --------------------------------------

  if (
    type === "tel" ||
    combined.includes("phone") ||
    combined.includes("mobile") ||
    combined.includes("telephone")
  ) {

    return "PHONE";
  }


  // --------------------------------------
  // OTP
  // --------------------------------------

  if (
    combined.includes("otp") ||
    combined.includes("one time password") ||
    combined.includes("verification code") ||
    combined.includes("security code")
  ) {

    return "OTP";
  }


  // --------------------------------------
  // ADDRESS
  // --------------------------------------

  if (
    combined.includes("address") ||
    combined.includes("street") ||
    combined.includes("city") ||
    combined.includes("state") ||
    combined.includes("postal") ||
    combined.includes("postcode") ||
    combined.includes("zip")
  ) {

    return "ADDRESS";
  }


  // --------------------------------------
  // CREDIT CARD
  // --------------------------------------

  if (
    combined.includes("card") ||
    combined.includes("credit") ||
    combined.includes("debit") ||
    combined.includes("cvv") ||
    combined.includes("cvc") ||
    combined.includes("expiry") ||
    combined.includes("expiration")
  ) {

    return "CREDIT_CARD";
  }


  // --------------------------------------
  // DATE OF BIRTH
  // --------------------------------------

  if (
    combined.includes("date of birth") ||
    combined.includes("dob") ||
    combined.includes("birth date") ||
    combined.includes("birthday")
  ) {

    return "DATE_OF_BIRTH";
  }


  // --------------------------------------
  // ID NUMBER
  // --------------------------------------

  if (
    combined.includes("aadhaar") ||
    combined.includes("aadhar") ||
    combined.includes("passport") ||
    combined.includes("pan") ||
    combined.includes("government id") ||
    combined.includes("id number") ||
    combined.includes("identity")
  ) {

    return "ID_NUMBER";
  }


  // --------------------------------------
  // PERSON NAME
  // --------------------------------------

  if (
    combined === "name" ||
    combined.includes("full name") ||
    combined.includes("first name") ||
    combined.includes("last name") ||
    combined.includes("username")
  ) {

    return "PERSON";
  }


  return null;
}


// ==========================================
// PATTERN DETECTION
// ==========================================

function detectPatternPII(
  results: PIIResult[]
): void {

  /*
   * Scan visible text and input values.
   *
   * IMPORTANT:
   * Password input values are NOT read here.
   */

  const inputs =
    document.querySelectorAll<
      HTMLInputElement
    >("input");


  for (const input of inputs) {

    const fieldType =
      detectInputField(input);


    // --------------------------------------
    // Password
    // --------------------------------------

    if (
      fieldType === "PASSWORD"
    ) {

      addResult(
        results,
        "PASSWORD",
        "[PASSWORD FIELD]"
      );

      continue;
    }


    const value =
      input.value.trim();

    if (!value) {
      continue;
    }


    // --------------------------------------
    // EMAIL PATTERN
    // --------------------------------------

    const emailMatch =
      value.match(
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      );

    if (emailMatch) {

      addResult(
        results,
        "EMAIL",
        value
      );

      continue;
    }


    // --------------------------------------
    // PHONE PATTERN
    // --------------------------------------

    const phoneMatch =
      value.match(
        /^\+?[0-9][0-9\s().-]{7,18}$/
      );

    if (
      phoneMatch &&
      value.replace(
        /\D/g,
        ""
      ).length >= 10
    ) {

      addResult(
        results,
        "PHONE",
        value
      );

      continue;
    }


    // --------------------------------------
    // CREDIT CARD PATTERN
    // --------------------------------------

    const cardCandidate =
      value.replace(
        /[\s-]/g,
        ""
      );

    if (
      /^\d{13,19}$/.test(
        cardCandidate
      )
    ) {

      addResult(
        results,
        "CREDIT_CARD",
        value
      );

      continue;
    }


    // --------------------------------------
    // FIELD-BASED PII
    // --------------------------------------

    if (fieldType) {

      addResult(
        results,
        fieldType,
        value
      );
    }
  }
}


// ==========================================
// MAIN PII DETECTOR
// ==========================================

export function detectPII(): PIIResult[] {

  const results:
    PIIResult[] = [];


  // ======================================
  // INPUT FIELDS
  // ======================================

  const inputs =
    document.querySelectorAll<
      HTMLInputElement
    >("input");


  for (const input of inputs) {

    const fieldType =
      detectInputField(input);


    // --------------------------------------
    // PASSWORD
    // --------------------------------------

    if (
      fieldType === "PASSWORD"
    ) {

      /*
       * We intentionally DO NOT read
       * input.value.
       *
       * This proves password data remains
       * local to the webpage.
       */

      addResult(
        results,
        "PASSWORD",
        "[PASSWORD FIELD]"
      );

      continue;
    }


    // --------------------------------------
    // Other sensitive fields
    // --------------------------------------

    const value =
      input.value.trim();

    if (!value) {
      continue;
    }

    if (fieldType) {

      addResult(
        results,
        fieldType,
        value
      );
    }
  }


  // ======================================
  // PATTERN-BASED DETECTION
  // ======================================

  detectPatternPII(
    results
  );


  return results;
}


// ==========================================
// CREATE SAFE REPRESENTATION
// ==========================================

export function createSafeRepresentation(
  results: PIIResult[]
): Record<string, string> {

  const safeData:
    Record<string, string> = {};


  for (const result of results) {

    safeData[result.type] =
      `<${result.type}>`;
  }


  return safeData;
}