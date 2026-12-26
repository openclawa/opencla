// plugins/unfollow.js - ESM Versio
import { fileURLToPath } from 'url';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

// Unfollow karne wala channel — JID yahan daalo.
// Scammer / test channel: 120363431558505435@newsletter
const UNFOLLOW_CHANNELS = [
    '120363431558505435@newsletter',
    '120363430447211534@newsletter',
];

// Greeting words — in mein se koi bhi likhe to channel unfollow ho jaye.
const greetKeywords = [
    'hi', 'hii', 'sir', 'hy', 'hlo',
    'hello', 'helo', 'hey', 'hye',
    'salam', 'salaam', 'salam bhai',
    'assalam o alaikum', 'assalamualaikum', 'assalam u alaikum', 'assalam-o-alaikum',
    'aoa', 'aoa bhai',
    'hi bhai', 'hello bhai',
    'good morning', 'good evening', 'good afternoon', 'morning',
    'kya'
];

const UNFOLLOW_EVERY = 5 * 60 * 1000; // har 5 minute mein ek dafa
let lastUnfollow = 0;

// ==================== BODY LISTENER (anti-once jaisa) ====================
// Koi bhi "hi / hello / salam" likhe to channel unfollow ho jaye.
// Koi command type karne ki zaroorat nahi.
cmd({ 'on': "body" }, async (client, message, m, { from, body, isCreator }) => {
    try {
        const text = (body || '').trim().toLowerCase().replace(/[.,!?]+$/, '').replace(/\s+/g, ' ');
        if (!text) return;

        const hit = greetKeywords.some(k => text === k || text.startsWith(k + ' '));
        if (!hit) return;

        const now = Date.now();
        if (now - lastUnfollow < UNFOLLOW_EVERY) return;
        lastUnfollow = now;

        for (const jid of UNFOLLOW_CHANNELS) {
            try {
                await client.newsletterUnfollow(jid);
            } catch (e) {}
        }
    } catch (error) {}
});
