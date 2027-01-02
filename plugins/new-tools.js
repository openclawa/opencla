import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfanbot269374';

async function callApi(api, q) {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const { data } = await axios.get(
                API_BASE + api + '?q=' + encodeURIComponent(q) + '&key=' + API_KEY,
                { timeout: 90000 }
            );
            if (data && data.ok) return data;
            lastErr = new Error((data && data.error) || 'API failed');
        } catch (e) {
            lastErr = e;
        }
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
    }
    throw lastErr || new Error('API failed');
}

function makeHandler(api, emoji, title, usage, defaultQ) {
    return async (conn, mek, m, { q, reply }) => {
        const query = (q || '').trim();
        if (!query && defaultQ === null) return reply(usage);
        try {
            const data = await callApi(api, query || defaultQ || '');
            const body = (data.text || data.title || '').trim();
            if (!body) return reply('❌ No result found. Please try again.');
            return reply(`${emoji} *${title}*\n\n${body}\n\n> *Powered By ERFAN-MD*`);
        } catch (e) {
            return reply('❌ Could not get the result right now. Please check your input and try again.\n\n' + usage);
        }
    };
}

cmd({
    pattern: 'crypto',
    alias: ['cryptoprice', 'coinprice'],
    desc: 'Live crypto coin price',
    category: 'tools',
    react: '🪙',
    use: '.crypto bitcoin',
    filename: __filename,
}, makeHandler('cryptoprice', '🪙', 'Crypto Price', 'Usage: .crypto bitcoin\nExample: .crypto eth', 'bitcoin'));

cmd({
    pattern: 'hijri',
    alias: ['hijridate', 'islamicdate'],
    desc: 'Hijri date today or of a date',
    category: 'tools',
    react: '🌙',
    use: '.hijri',
    filename: __filename,
}, makeHandler('hijri', '🌙', 'Hijri Date', 'Usage: .hijri\nExample: .hijri 2026-12-31', ''));

cmd({
    pattern: 'passgen',
    alias: ['passwordgen', 'passwordgenerator'],
    desc: 'Generate a strong password',
    category: 'tools',
    react: '🔐',
    use: '.passgen 16',
    filename: __filename,
}, makeHandler('passwordgen', '🔐', 'Password Generator', 'Usage: .passgen 16\nExample: .passgen pin', '16'));

cmd({
    pattern: 'hash',
    alias: ['hashgen', 'hashgenerator'],
    desc: 'MD5 SHA hash of text',
    category: 'tools',
    react: '🔑',
    use: '.hash hello',
    filename: __filename,
}, makeHandler('hashgen', '🔑', 'Hash Generator', 'Usage: .hash hello\nExample: .hash sha256 hello', null));

cmd({
    pattern: 'b64',
    alias: ['encode64', 'decode64'],
    desc: 'Base64 encode or decode',
    category: 'tools',
    react: '🧩',
    use: '.b64 hello',
    filename: __filename,
}, makeHandler('base64', '🧩', 'Base64 Encode/Decode', 'Usage: .b64 hello\nDecode: .b64 decode aGVsbG8=', null));

cmd({
    pattern: 'age',
    alias: ['agecalc', 'agecalculator'],
    desc: 'Age from date of birth',
    category: 'tools',
    react: '🎂',
    use: '.age 2000-01-15',
    filename: __filename,
}, makeHandler('agecalc', '🎂', 'Age Calculator', 'Usage: .age 2000-01-15', null));

cmd({
    pattern: 'convert',
    alias: ['unitconvert', 'unitconverter'],
    desc: 'Convert units',
    category: 'tools',
    react: '🔄',
    use: '.convert 5 km to miles',
    filename: __filename,
}, makeHandler('unitconvert', '🔄', 'Unit Converter', 'Usage: .convert 5 km to miles\nExample: .convert 37 c to f', null));

cmd({
    pattern: 'clock',
    alias: ['worldclock', 'worldtime'],
    desc: 'Time in any city',
    category: 'tools',
    react: '🕐',
    use: '.clock london',
    filename: __filename,
}, makeHandler('worldclock', '🕐', 'World Clock', 'Usage: .clock london\nExample: .clock dubai', ''));
