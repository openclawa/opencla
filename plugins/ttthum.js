// ERFAN MD — TikTok Template (anime banner video)
// .banner          -> khud-ba-khud Gojo aa jayega
// .banner megumi   -> jo search karo wohi aayega
// Neeche sirf "TikTok Template" likha aata hai, aur kuch nahi.
import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfan-z87baq';

async function getBanner(q) {
    // Patient fetch: jaldi aaye to foran, late aaye to wait.
    // Pehli try 90s (Render soya ho to jaagne ka time), phir 2 aur tries.
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const { data } = await axios.get(
                API_BASE + 'animebanner?q=' + encodeURIComponent(q) + '&key=' + API_KEY,
                { timeout: attempt === 1 ? 90000 : 60000 }
            );
            if (data && data.ok && data.download) return data;
            lastErr = new Error((data && data.error) || 'API failed');
        } catch (e) {
            lastErr = e;
        }
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
    }
    throw lastErr || new Error('API failed');
}

cmd({
    pattern: 'ttbanner',
    alias: ['animebanner', 'ttbanner', 'tiktokbanner', 'ttemplate'],
    desc: 'TikTok template anime video',
    category: 'download',
    react: '🎌',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        // Khali command = Gojo khud-ba-khud. Kuch likho to wohi search.
        const query = (q || '').trim() || 'gojo';
        const data = await getBanner(query);

        // Seedha video, neeche sirf "TikTok Template" — aur kuch nahi.
        try {
            await conn.sendMessage(from, {
                video: { url: data.download },
                mimetype: 'video/mp4',
                caption: 'TikTok Template',
            }, { quoted: mek });
        } catch (_) {
            // URL se fail ho to buffer se bhej do
            const file = await axios.get(data.download, {
                responseType: 'arraybuffer',
                timeout: 90000,
            });
            await conn.sendMessage(from, {
                video: Buffer.from(file.data),
                mimetype: 'video/mp4',
                caption: 'TikTok Template',
            }, { quoted: mek });
        }
    } catch (e) {
        console.error('banner error:', e.message);
        reply('❌ Video nahi mili, dobara try karo.');
    }
});
