
import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const MAX_IMAGES = 5;

async function fetchImages(api, q) {
    // Render free hai, soya ho to pehli call 30-50s lag sakti hai.
    // Ek retry bhi hai, kabhi kabhi pehli call fail ho jati hai.
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const { data } = await axios.get(
                API_BASE + api + '?q=' + encodeURIComponent(q),
                { timeout: 60000 }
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

function imageUrls(data) {
    const urls = [];
    const list = Array.isArray(data.results) ? data.results
        : Array.isArray(data.images) ? data.images : [];
    for (const item of list) {
        const url = typeof item === 'string' ? item : (item && (item.image || item.thumbnail));
        if (url && !urls.includes(url)) urls.push(url);
    }
    if (data.download && !urls.includes(data.download)) urls.unshift(data.download);
    return urls;
}

async function sendOneImage(conn, from, mek, url, caption) {
    try {
        await conn.sendMessage(from, { image: { url }, caption }, { quoted: mek });
        return true;
    } catch (_) {
        try {
            const file = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000 });
            await conn.sendMessage(from, { image: Buffer.from(file.data), caption }, { quoted: mek });
            return true;
        } catch (_) {
            return false;
        }
    }
}

function makeHandler(api, usage) {
    return async (conn, mek, m, { from, q, reply }) => {
        const query = (q || '').trim();
        if (!query) return reply(usage);
        try {
            const data = await fetchImages(api, query);
            const urls = imageUrls(data);
            if (!urls.length) return reply('❌ Koi image nahi mili, kuch aur likh kar try karo.');

            const total = data.count || urls.length;
            let sent = 0;
            for (const url of urls) {
                if (sent >= MAX_IMAGES) break;
                const caption = sent === 0 ? `🖼️ *${query}*\n📊 Total: ${total}\n\n> *Powered By ERFAN-MD*` : '';
                if (await sendOneImage(conn, from, mek, url, caption)) sent++;
            }
            if (!sent) return reply('❌ Images bhejna fail ho gaya, dobara try karo.');
        } catch (e) {
            console.error(api + ' error:', e.message);
            reply('❌ Images nahi milin, thodi dair baad dobara try karo.');
        }
    };
}

cmd({
    pattern: 'image',
    alias: ['img','gimage', 'googleimage'],
    desc: 'Search images',
    category: 'search',
    react: '🖼️',
    use: '.image <query>',
    filename: __filename,
}, makeHandler('gimage', '🖼️ *Usage:* .image <query>\n*Example:* .image mountain sunset'));

cmd({
    pattern: 'ttimg',
    alias: ['tiktokimage'],
    desc: 'Search TikTok images',
    category: 'search',
    react: '🖼️',
    use: '.ttimage <query>',
    filename: __filename,
}, makeHandler('ttimage', '🖼️ *Usage:* .ttimage <query>\n*Example:* .ttimage pubg'));

cmd({
    pattern: 'fbimg',
    alias: ['facebookimage'],
    desc: 'Search Facebook images',
    category: 'search',
    react: '🖼️',
    use: '.fbimage <query>',
    filename: __filename,
}, makeHandler('fbimage', '🖼️ *Usage:* .fbimage <query>\n*Example:* .fbimage pakistan'));

cmd({
    pattern: 'pinimg',
    alias: ['pinterestimage'],
    desc: 'Search Pinterest images',
    category: 'search',
    react: '🖼️',
    use: '.pinimage <query>',
    filename: __filename,
}, makeHandler('pinimage', '🖼️ *Usage:* .pinimage <query>\n*Example:* .pinimage nature wallpaper'));

cmd({
    pattern: 'ximg',
    alias: ['twitterimage'],
    desc: 'Search X/Twitter images',
    category: 'search',
    react: '🖼️',
    use: '.ximage <query>',
    filename: __filename,
}, makeHandler('ximage', '🖼️ *Usage:* .ximage <query>\n*Example:* .ximage cricket'));

cmd({
    pattern: 'igimg',
    alias: ['instagramimage'],
    desc: 'Search Instagram images',
    category: 'search',
    react: '🖼️',
    use: '.igimage <query>',
    filename: __filename,
}, makeHandler('igimage', '🖼️ *Usage:* .igimage <query>\n*Example:* .igimage food'));
