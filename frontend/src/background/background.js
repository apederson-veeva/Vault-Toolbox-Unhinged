let originatingUrl = '';

chrome.action.onClicked.addListener((tab) => {
    if (tab) {
        originatingUrl = tab.url;
    }

    chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});

function getOriginatingUrl() {
    return originatingUrl;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getOriginatingUrl') {
        sendResponse({ originatingUrl: getOriginatingUrl() });
    } else if (request.action === 'getAuthToken') {
        try {
            if (!chrome.identity) {
                sendResponse({ error: 'chrome.identity API is not available. Ensure "identity" permission is in manifest.json.' });
                return false;
            }
            chrome.identity.getAuthToken({ interactive: true }, (result) => {
                if (chrome.runtime.lastError) {
                    sendResponse({ error: chrome.runtime.lastError.message });
                } else if (!result || !result.token) {
                    sendResponse({ error: 'No auth token returned. Ensure a "client_id" is configured in manifest.json for OAuth.' });
                } else {
                    sendResponse({ token: result.token });
                }
            });
            return true; // Keep message channel open for async response
        } catch (err) {
            sendResponse({ error: `Exception in background script: ${err.message}` });
            return false;
        }
    } else if (request.action === 'removeCachedAuthToken') {
        try {
            if (!chrome.identity) {
                sendResponse({ success: false, error: 'chrome.identity not available' });
                return false;
            }
            chrome.identity.removeCachedAuthToken({ token: request.token }, () => {
                sendResponse({ success: true });
            });
            return true;
        } catch (err) {
            sendResponse({ success: false, error: err.message });
            return false;
        }
    }
});
