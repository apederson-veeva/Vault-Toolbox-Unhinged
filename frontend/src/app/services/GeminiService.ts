/**
 * GeminiService.ts
 *
 * Service for Google Gemini API integration via Chrome Identity OAuth.
 * Uses chrome.identity.getAuthToken() to obtain a Google OAuth token
 * from the user's Chrome profile, then calls the Gemini API.
 */

const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Obtains a Google OAuth access token using chrome.identity.
 * Uses the user's signed-in Chrome profile — no API key needed.
 * @returns OAuth access token string
 */
export async function getGoogleAuthToken(): Promise<string> {
    return new Promise((resolve, reject) => {
        // Use message passing to call chrome.identity from the background script
        // This is more reliable than calling it directly from the UI context.
        chrome.runtime.sendMessage({ action: 'getAuthToken' }, (response) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message || 'Failed to communicate with background script'));
                return;
            }
            if (response?.error) {
                reject(new Error(response.error));
                return;
            }
            if (!response?.token) {
                reject(new Error('No auth token returned from background script.'));
                return;
            }
            resolve(response.token);
        });
    });
}

/**
 * Removes a cached auth token (useful for retry on 401).
 * @param token The token to remove from cache
 */
export async function removeCachedAuthToken(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action: 'removeCachedAuthToken', token }, (response) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
            }
            resolve();
        });
    });
}

export interface AuditRecord {
    id: string;
    timestamp: string;
    user_name: string;
    action: string;
    item: string;
    field_name: string;
    old_value: string;
    new_value: string;
    action_type: string;
    audit_source: 'System' | 'Document' | 'Object';
}

/**
 * Generates a summary of audit trail records using Google Gemini.
 * @param auditRecords Array of audit records to summarize
 * @returns AI-generated summary string
 */
export async function generateAuditSummary(auditRecords: AuditRecord[]): Promise<string> {
    let token = await getGoogleAuthToken();

    const formattedRecords = auditRecords
        .map(
            (r) =>
                `[${r.audit_source}] ${r.timestamp} | ${r.action_type} | ${r.action} | ${r.item || ''}${r.field_name ? ` (${r.field_name})` : ''}${r.old_value ? ` [was: ${r.old_value}]` : ''}${r.new_value ? ` [now: ${r.new_value}]` : ''}`,
        )
        .join('\n');

    const prompt = `You are a Veeva Vault administrator reviewing an audit trail export. The following audit log entries were performed by a single user across System, Document, and Object audit trails.

Summarize these entries into a concise, professional work summary organized by category (e.g., Configuration Changes, Document Actions, Workflow Actions, User Management, Login Activity, etc.). For each category, provide a brief bullet-point list of what was done. Include the date/time range covered and total number of actions. Keep the tone professional but friendly — this is meant to help someone recall what they worked on.

Audit Data (${auditRecords.length} entries):
${formattedRecords}`;

    const requestBody = {
        contents: [
            {
                parts: [{ text: prompt }],
            },
        ],
        generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 4096,
        },
    };

    const url = `${GEMINI_API_BASE}/models/${GEMINI_MODEL}:generateContent`;

    let response = await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
    });

    // If 401, clear cached token and retry once
    if (response.status === 401) {
        await removeCachedAuthToken(token);
        token = await getGoogleAuthToken();
        response = await fetch(url, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
        throw new Error('Gemini returned an empty response. The audit data may be too large or the model could not generate a summary.');
    }

    return text;
}
