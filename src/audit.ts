export interface PrivacyAudit {
  timestamp: string;
  piiTypes: string[];
  originalPIISent: number;
  safeFieldsSent: number;
  serverSuccess: boolean;
  status: "PROTECTED" | "FAILED";
}


/**
 * Store a privacy audit record locally.
 *
 * IMPORTANT:
 * Only sanitized metadata is stored.
 * Original PII values are never stored.
 */
export function saveAudit(
  audit: PrivacyAudit
): void {

  const existing =
    localStorage.getItem(
      "prism_privacy_audit"
    );


  let audits: PrivacyAudit[] = [];


  if (existing) {

    try {

      audits =
        JSON.parse(existing);

    } catch {

      audits = [];

    }
  }


  audits.push(audit);


  /*
   * Keep only the latest 20 audit records.
   */
  if (audits.length > 20) {

    audits =
      audits.slice(-20);
  }


  localStorage.setItem(
    "prism_privacy_audit",
    JSON.stringify(audits)
  );
}


/**
 * Retrieve privacy audit records.
 */
export function getAudits():
  PrivacyAudit[] {

  const stored =
    localStorage.getItem(
      "prism_privacy_audit"
    );


  if (!stored) {

    return [];
  }


  try {

    return JSON.parse(
      stored
    );

  } catch {

    return [];

  }
}