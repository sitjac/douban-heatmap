'use strict';

const COLLECT_URL_PATTERN = /^https:\/\/(movie|book|music)\.douban\.com\/people\/[^/]+\/(collect|do|wish)\?/;
const PROFILE_URL_PATTERN = /^https:\/\/((www|movie)\.)?douban\.com\/people\//;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.type !== 'FETCH_COLLECT_PAGE') return false;

    const senderUrl = sender.tab && sender.tab.url ? sender.tab.url : '';
    if (!PROFILE_URL_PATTERN.test(senderUrl)) {
        sendResponse({ ok: false, error: 'Unauthorized sender' });
        return false;
    }

    if (typeof message.url !== 'string' || !COLLECT_URL_PATTERN.test(message.url)) {
        sendResponse({ ok: false, error: 'Invalid URL' });
        return false;
    }

    fetch(message.url, { credentials: 'include' })
        .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.text();
        })
        .then((html) => sendResponse({ ok: true, html }))
        .catch((error) => sendResponse({ ok: false, error: error.message || 'Network error' }));

    return true; // Keep the message channel open for the async response
});
