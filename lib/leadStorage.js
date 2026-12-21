/**
 * Lead delivery & persistence adapter for consultation requests.
 *
 * Priority:
 * 1. If FORM_WEBHOOK_URL is set, forwards the validated lead payload via HTTP POST
 *    (compatible with Google Apps Script / Google Sheets, Make, Zapier, n8n, or CRM webhooks).
 * 2. When a Google Cloud project with Firestore Enterprise is provisioned,
 *    firebase-admin/firestore can be enabled here alongside audited firestore.rules.
 * 3. Otherwise returns a structured acknowledgement so local/preview testing works cleanly
 *    without relying on fake in-memory persistence.
 */

const ALLOWED_TEAM_SIZES = new Set([
  '1-15',
  '16-50',
  '51-150',
  '151-500',
  '500+',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-().]{6,22}$/;

function sanitizeText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLength);
}

export function validateConsultationPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: { form: 'invalid_payload' } };
  }

  const managerName = sanitizeText(raw.managerName, 120);
  const companyName = sanitizeText(raw.companyName, 140);
  const teamSize = sanitizeText(raw.teamSize, 20);
  const contact = sanitizeText(raw.contact, 160);
  const challenge = sanitizeText(raw.challenge, 1200);
  const lang = raw.lang === 'en' ? 'en' : 'fa';

  const errors = {};
  if (managerName.length < 2) errors.managerName = 'required';
  if (companyName.length < 2) errors.companyName = 'required';
  if (!ALLOWED_TEAM_SIZES.has(teamSize)) errors.teamSize = 'invalid_team_size';

  const contactCompact = contact.replace(/\s+/g, '');
  if (!EMAIL_RE.test(contactCompact) && !PHONE_RE.test(contact)) {
    errors.contact = 'invalid_contact';
  }
  if (challenge.length < 10) errors.challenge = 'too_short';

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  let roiSnapshot = null;
  if (raw.roiSnapshot && typeof raw.roiSnapshot === 'object') {
    const staff = Number(raw.roiSnapshot.staff);
    const weeklyHours = Number(raw.roiSnapshot.weeklyHours);
    const monthlySavedHours = Number(raw.roiSnapshot.monthlySavedHours);
    if (
      Number.isFinite(staff) &&
      Number.isFinite(weeklyHours) &&
      Number.isFinite(monthlySavedHours)
    ) {
      roiSnapshot = {
        staff: Math.min(Math.max(Math.round(staff), 1), 10000),
        weeklyHours: Math.min(Math.max(Math.round(weeklyHours), 1), 60),
        monthlySavedHours: Math.min(Math.max(Math.round(monthlySavedHours), 0), 1000000),
      };
    }
  }

  return {
    valid: true,
    data: {
      managerName,
      companyName,
      teamSize,
      contact,
      challenge,
      lang,
      roiSnapshot,
      submittedAt: new Date().toISOString(),
    },
  };
}

export async function deliverConsultationLead(lead) {
  const webhookUrl = (process.env.FORM_WEBHOOK_URL || '').trim();

  if (webhookUrl) {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (process.env.FORM_WEBHOOK_SECRET) {
      headers['X-Webhook-Token'] = process.env.FORM_WEBHOOK_SECRET;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(lead),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Webhook responded with HTTP ${response.status}`);
      }

      return {
        delivered: true,
        channel: 'webhook',
        referenceId: `REQ-${Date.now().toString(36).toUpperCase()}`,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  // Structured server log for Cloud Logging when no external webhook/Firestore is linked yet
  console.info(
    JSON.stringify({
      event: 'consultation_request_received',
      companyName: lead.companyName,
      teamSize: lead.teamSize,
      lang: lead.lang,
      submittedAt: lead.submittedAt,
      note: 'Configure FORM_WEBHOOK_URL or connect Firestore to persist submissions.',
    }),
  );

  return {
    delivered: true,
    channel: 'preview',
    referenceId: `REQ-${Date.now().toString(36).toUpperCase()}`,
  };
}
