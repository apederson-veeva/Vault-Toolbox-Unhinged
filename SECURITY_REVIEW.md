# Security Review: Vault Toolbox - Unhinged Edition

## Summary
A comprehensive security review of the "Vault Toolbox - Unhinged Edition" repository was conducted, with a primary focus on identifying hardcoded credentials, sensitive data in version control history, and insecure credential handling.

Overall, the project follows good security practices regarding secret management. No plaintext passwords or active API keys were found in the source code or configuration files.

## Findings

### 1. Hardcoded Credentials
- **Status: Pass**
- **Details:** No hardcoded passwords, API keys, or session tokens were found in the source code.
- **Observations:**
    - The `.env` file uses placeholders (`REPLACE_WITH_YOUR_API_GATEWAY_URL`).
    - The Google Gemini integration (`GeminiService.ts`) uses `chrome.identity.getAuthToken()` for OAuth-based authentication, which is a secure approach that avoids hardcoded API keys.

### 2. Version Control History
- **Status: Pass**
- **Details:** A search of the Git history using `git log -p -G` did not reveal any previously committed and subsequently deleted secrets.
- **Observations:** Sensitive property files like `vault.properties` and `test.properties` are correctly listed in `.gitignore` and do not appear in the historical record.

### 3. Frontend Credential Handling
- **Status: Good**
- **Details:**
    - **Passwords:** Are held in React state only during the login process and are never persisted to local storage or cookies.
    - **Session IDs:** Are stored in `sessionStorage` (which expires when the tab is closed) and as `httpOnly` cookies (preventing access via client-side scripts).
    - **Environment Data:** Usernames and Vault DNS entries are stored in `chrome.storage.local` for convenience, which is acceptable as they are not highly sensitive.

### 4. Potential Risks & Recommendations

#### A. Sensitive Logging in Backend
- **File:** `backend/src/main/java/com/veeva/vault/models/IntegrationRequest.java`
- **Risk:** The `setBody` method logs the raw JSON request body at the `DEBUG` level. This body can contain plaintext passwords and session IDs.
- **Recommendation:** Ensure the production `LOG_LEVEL` is always set to `INFO` or higher. Ideally, redact sensitive fields (like `password` and `sessionId`) before logging request bodies, even at the `DEBUG` level.

#### B. Committed NPM Cache
- **Directory:** `frontend/.npmcache`
- **Risk:** The repository contains a committed `.npmcache` directory. While no secrets were explicitly found within it during this review, committing package caches is non-standard and increases the risk of accidentally leaking environment-specific data or credentials stored in cache metadata.
- **Recommendation:** Remove `frontend/.npmcache` from the repository and add it to `.gitignore`.

#### C. Broad Host Permissions
- **File:** `frontend/src/manifest.json`
- **Risk:** The extension requests broad `host_permissions` for all `veevavault.com` subdomains. While necessary for a cross-vault tool, this is a powerful permission.
- **Recommendation:** No immediate action needed as it aligns with the tool's purpose, but users should be aware of the trust placed in the extension.

## Conclusion
The project is well-maintained from a security perspective regarding credentials. Implementing the recommendations above will further harden the application against accidental data leakage.
