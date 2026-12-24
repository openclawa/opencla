// ERFAN MD — Anime picture commands (ERFAN-API Anime category)
// 51 commands in one file:
// .waifu .neko .kitsune .husbando .animegirl .animeboy .catgirl
// .foxgirl .kawaii .otaku .cosplay .schoolgirl .maid .uniform
// .fantasy .warrior .samurai .ninja .magical .demon .angel
// .vampire .elf .princess .prince .chibi .idol .gamer .cyberpunk
// .aesthetic .vintage .sport .winter .summer .spring .autumn
// .moonlight .starlight .sunset .rainy .cloudy .ocean .mountain
// .forest .cherry .dragon .phoenix .spirit .mystic .ba .anime
// Note: .manga is NOT here — it already lives in the search
// commands file (dl-search.js), so it is not duplicated.
// Install: put this file in plugins/, remove the old animepic.js,
// anime2.js and animesearch.js, then restart the bot. Keeping the
// old files will shadow these commands.
// All replies are in English. No Security Key is used.
import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfan-z87baq';

async function callApi(api, q) {
    // Render free tier sleeps when idle; first call can take 30-50s.
    const { data } = await axios.get(
        API_BASE + api + '?q=' + encodeURIComponent(q) + '&key=' + API_KEY,
        { timeout: 90000 }
    );
    if (!data || !data.ok || !data.download) {
        throw new Error((data && data.error) || 'API failed');
    }
    return data;
}

function isImageBuffer(buf) {
    if (!buf || buf.length < 12) return false;
    // JPEG
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
    // PNG
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
    // GIF
    if (buf.toString('ascii', 0, 4) === 'GIF8') return true;
    // WEBP
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return true;
    return false;
}

async function downloadImage(url) {
    const { data } = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxContentLength: 25 * 1024 * 1024,
        headers: { 'User-Agent': 'WhatsAppBot/1.0' },
    });
    const buf = Buffer.from(data);
    if (!isImageBuffer(buf)) throw new Error('Downloaded file is not an image');
    return buf;
}

async function sendAnimeImage(conn, mek, from, api, q, react, label) {
    // Two tries in total: if the API call or the image download
    // fails once, one fresh image is fetched and tried again.
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const data = await callApi(api, q);
            const buffer = await downloadImage(data.download);
            const title = label || ('Anime ' + (data.title || 'Image'));
            let caption = `${react} *${title}*`;
            if (data.author) caption += `\n🎨 *Artist:* ${data.author}`;
            caption += '\n\n> *Powered By ERFAN-MD*';
            try {
                await conn.sendMessage(from, { image: buffer, caption }, { quoted: mek });
            } catch (_) {
                // Buffer send failed — fall back to sending by URL.
                await conn.sendMessage(from, { image: { url: data.download }, caption }, { quoted: mek });
            }
            return true;
        } catch (e) {
            lastErr = e;
            if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
        }
    }
    console.error(api + ' error:', lastErr && lastErr.message);
    return false;
}

function makeHandler(api, react, label) {
    return async (conn, mek, m, { from, reply }) => {
        const chat = from || mek.chat;
        const ok = await sendAnimeImage(conn, mek, chat, api, 'random', react, label);
        if (!ok) return reply('❌ Failed to get the image. Please try again later.');
    };
}


cmd({
    pattern: 'waifu',
    desc: 'Get random anime waifu image',
    category: 'anime',
    react: '💖',
    use: '.waifu',
    filename: __filename,
}, makeHandler('waifu', '💖', 'Anime Waifu'));

cmd({
    pattern: 'neko',
    desc: 'Get random anime neko image',
    category: 'anime',
    react: '🐱',
    use: '.neko',
    filename: __filename,
}, makeHandler('neko', '🐱', 'Anime Neko'));

cmd({
    pattern: 'kitsune',
    desc: 'Get random anime kitsune image',
    category: 'anime',
    react: '🦊',
    use: '.kitsune',
    filename: __filename,
}, makeHandler('kitsune', '🦊', 'Anime Kitsune'));

cmd({
    pattern: 'husbando',
    desc: 'Get random anime husbando image',
    category: 'anime',
    react: '💙',
    use: '.husbando',
    filename: __filename,
}, makeHandler('husbando', '💙', 'Anime Husbando'));

cmd({
    pattern: 'animegirl',
    desc: 'Get random anime girl image',
    category: 'anime',
    react: '👧',
    use: '.animegirl',
    filename: __filename,
}, makeHandler('animegirl', '👧', 'Anime Girl'));

cmd({
    pattern: 'animeboy',
    desc: 'Get random anime boy image',
    category: 'anime',
    react: '👦',
    use: '.animeboy',
    filename: __filename,
}, makeHandler('animeboy', '👦', 'Anime Boy'));

cmd({
    pattern: 'catgirl',
    desc: 'Get random catgirl anime image',
    category: 'anime',
    react: '😺',
    use: '.catgirl',
    filename: __filename,
}, makeHandler('catgirl', '😺', 'Catgirl Anime'));

cmd({
    pattern: 'foxgirl',
    desc: 'Get random foxgirl anime image',
    category: 'anime',
    react: '🦊',
    use: '.foxgirl',
    filename: __filename,
}, makeHandler('foxgirl', '🦊', 'Foxgirl Anime'));

cmd({
    pattern: 'kawaii',
    desc: 'Get random kawaii anime image',
    category: 'anime',
    react: '🌸',
    use: '.kawaii',
    filename: __filename,
}, makeHandler('kawaii', '🌸', 'Kawaii Anime'));

cmd({
    pattern: 'otaku',
    desc: 'Get random otaku anime image',
    category: 'anime',
    react: '🎌',
    use: '.otaku',
    filename: __filename,
}, makeHandler('otaku', '🎌', 'Otaku Anime'));

cmd({
    pattern: 'cosplay',
    desc: 'Get random anime cosplay image',
    category: 'anime',
    react: '🎭',
    use: '.cosplay',
    filename: __filename,
}, makeHandler('cosplay', '🎭', 'Anime Cosplay'));

cmd({
    pattern: 'schoolgirl',
    desc: 'Get random anime schoolgirl image',
    category: 'anime',
    react: '🎒',
    use: '.schoolgirl',
    filename: __filename,
}, makeHandler('schoolgirl', '🎒', 'Anime Schoolgirl'));

cmd({
    pattern: 'maid',
    desc: 'Get random anime maid image',
    category: 'anime',
    react: '🧹',
    use: '.maid',
    filename: __filename,
}, makeHandler('maid', '🧹', 'Anime Maid'));

cmd({
    pattern: 'uniform',
    desc: 'Get random anime uniform image',
    category: 'anime',
    react: '👔',
    use: '.uniform',
    filename: __filename,
}, makeHandler('uniform', '👔', 'Anime Uniform'));

cmd({
    pattern: 'fantasy',
    desc: 'Get random fantasy anime image',
    category: 'anime',
    react: '✨',
    use: '.fantasy',
    filename: __filename,
}, makeHandler('fantasy', '✨', 'Fantasy Anime'));

cmd({
    pattern: 'warrior',
    desc: 'Get random anime warrior image',
    category: 'anime',
    react: '⚔️',
    use: '.warrior',
    filename: __filename,
}, makeHandler('warrior', '⚔️', 'Anime Warrior'));

cmd({
    pattern: 'samurai',
    desc: 'Get random anime samurai image',
    category: 'anime',
    react: '🗡️',
    use: '.samurai',
    filename: __filename,
}, makeHandler('samurai', '🗡️', 'Anime Samurai'));

cmd({
    pattern: 'ninja',
    desc: 'Get random anime ninja image',
    category: 'anime',
    react: '🥷',
    use: '.ninja',
    filename: __filename,
}, makeHandler('ninja', '🥷', 'Anime Ninja'));

cmd({
    pattern: 'magical',
    desc: 'Get random magical anime image',
    category: 'anime',
    react: '🪄',
    use: '.magical',
    filename: __filename,
}, makeHandler('magical', '🪄', 'Magical Anime'));

cmd({
    pattern: 'demon',
    desc: 'Get random demon anime image',
    category: 'anime',
    react: '😈',
    use: '.demon',
    filename: __filename,
}, makeHandler('demon', '😈', 'Demon Anime'));

cmd({
    pattern: 'angel',
    desc: 'Get random angel anime image',
    category: 'anime',
    react: '👼',
    use: '.angel',
    filename: __filename,
}, makeHandler('angel', '👼', 'Angel Anime'));

cmd({
    pattern: 'vampire',
    desc: 'Get random vampire anime image',
    category: 'anime',
    react: '🧛',
    use: '.vampire',
    filename: __filename,
}, makeHandler('vampire', '🧛', 'Vampire Anime'));

cmd({
    pattern: 'elf',
    desc: 'Get random elf anime image',
    category: 'anime',
    react: '🧝',
    use: '.elf',
    filename: __filename,
}, makeHandler('elf', '🧝', 'Elf Anime'));

cmd({
    pattern: 'princess',
    desc: 'Get random princess anime image',
    category: 'anime',
    react: '👸',
    use: '.princess',
    filename: __filename,
}, makeHandler('princess', '👸', 'Princess Anime'));

cmd({
    pattern: 'prince',
    desc: 'Get random prince anime image',
    category: 'anime',
    react: '🤴',
    use: '.prince',
    filename: __filename,
}, makeHandler('prince', '🤴', 'Prince Anime'));

cmd({
    pattern: 'chibi',
    desc: 'Get random chibi anime image',
    category: 'anime',
    react: '🍼',
    use: '.chibi',
    filename: __filename,
}, makeHandler('chibi', '🍼', 'Chibi Anime'));

cmd({
    pattern: 'idol',
    desc: 'Get random idol anime image',
    category: 'anime',
    react: '🎤',
    use: '.idol',
    filename: __filename,
}, makeHandler('idol', '🎤', 'Idol Anime'));

cmd({
    pattern: 'gamer',
    desc: 'Get random gamer anime image',
    category: 'anime',
    react: '🎮',
    use: '.gamer',
    filename: __filename,
}, makeHandler('gamer', '🎮', 'Gamer Anime'));

cmd({
    pattern: 'cyberpunk',
    desc: 'Get random cyberpunk anime image',
    category: 'anime',
    react: '🤖',
    use: '.cyberpunk',
    filename: __filename,
}, makeHandler('cyberpunk', '🤖', 'Cyberpunk Anime'));

cmd({
    pattern: 'aesthetic',
    desc: 'Get random aesthetic anime image',
    category: 'anime',
    react: '🌺',
    use: '.aesthetic',
    filename: __filename,
}, makeHandler('aesthetic', '🌺', 'Aesthetic Anime'));

cmd({
    pattern: 'vintage',
    desc: 'Get random vintage anime image',
    category: 'anime',
    react: '📼',
    use: '.vintage',
    filename: __filename,
}, makeHandler('vintage', '📼', 'Vintage Anime'));

cmd({
    pattern: 'sport',
    desc: 'Get random sport anime image',
    category: 'anime',
    react: '⚽',
    use: '.sport',
    filename: __filename,
}, makeHandler('sport', '⚽', 'Sport Anime'));

cmd({
    pattern: 'winter',
    desc: 'Get random winter anime image',
    category: 'anime',
    react: '❄️',
    use: '.winter',
    filename: __filename,
}, makeHandler('winter', '❄️', 'Winter Anime'));

cmd({
    pattern: 'summer',
    desc: 'Get random summer anime image',
    category: 'anime',
    react: '☀️',
    use: '.summer',
    filename: __filename,
}, makeHandler('summer', '☀️', 'Summer Anime'));

cmd({
    pattern: 'spring',
    desc: 'Get random spring anime image',
    category: 'anime',
    react: '🌸',
    use: '.spring',
    filename: __filename,
}, makeHandler('spring', '🌸', 'Spring Anime'));

cmd({
    pattern: 'autumn',
    desc: 'Get random autumn anime image',
    category: 'anime',
    react: '🍂',
    use: '.autumn',
    filename: __filename,
}, makeHandler('autumn', '🍂', 'Autumn Anime'));

cmd({
    pattern: 'moonlight',
    desc: 'Get random moonlight anime image',
    category: 'anime',
    react: '🌙',
    use: '.moonlight',
    filename: __filename,
}, makeHandler('moonlight', '🌙', 'Moonlight Anime'));

cmd({
    pattern: 'starlight',
    desc: 'Get random starlight anime image',
    category: 'anime',
    react: '⭐',
    use: '.starlight',
    filename: __filename,
}, makeHandler('starlight', '⭐', 'Starlight Anime'));

cmd({
    pattern: 'sunset',
    desc: 'Get random sunset anime image',
    category: 'anime',
    react: '🌅',
    use: '.sunset',
    filename: __filename,
}, makeHandler('sunset', '🌅', 'Sunset Anime'));

cmd({
    pattern: 'rainy',
    desc: 'Get random rainy anime image',
    category: 'anime',
    react: '🌧️',
    use: '.rainy',
    filename: __filename,
}, makeHandler('rainy', '🌧️', 'Rainy Anime'));

cmd({
    pattern: 'cloudy',
    desc: 'Get random cloudy anime image',
    category: 'anime',
    react: '☁️',
    use: '.cloudy',
    filename: __filename,
}, makeHandler('cloudy', '☁️', 'Cloudy Anime'));

cmd({
    pattern: 'ocean',
    desc: 'Get random ocean anime image',
    category: 'anime',
    react: '🌊',
    use: '.ocean',
    filename: __filename,
}, makeHandler('ocean', '🌊', 'Ocean Anime'));

cmd({
    pattern: 'mountain',
    desc: 'Get random mountain anime image',
    category: 'anime',
    react: '⛰️',
    use: '.mountain',
    filename: __filename,
}, makeHandler('mountain', '⛰️', 'Mountain Anime'));

cmd({
    pattern: 'forest',
    desc: 'Get random forest anime image',
    category: 'anime',
    react: '🌲',
    use: '.forest',
    filename: __filename,
}, makeHandler('forest', '🌲', 'Forest Anime'));

cmd({
    pattern: 'cherry',
    desc: 'Get random cherry blossom anime image',
    category: 'anime',
    react: '🌸',
    use: '.cherry',
    filename: __filename,
}, makeHandler('cherry', '🌸', 'Cherry Blossom Anime'));

cmd({
    pattern: 'dragon',
    desc: 'Get random dragon anime image',
    category: 'anime',
    react: '🐉',
    use: '.dragon',
    filename: __filename,
}, makeHandler('dragon', '🐉', 'Dragon Anime'));

cmd({
    pattern: 'phoenix',
    desc: 'Get random phoenix anime image',
    category: 'anime',
    react: '🔥',
    use: '.phoenix',
    filename: __filename,
}, makeHandler('phoenix', '🔥', 'Phoenix Anime'));

cmd({
    pattern: 'spirit',
    desc: 'Get random spirit anime image',
    category: 'anime',
    react: '👻',
    use: '.spirit',
    filename: __filename,
}, makeHandler('spirit', '👻', 'Spirit Anime'));

cmd({
    pattern: 'mystic',
    desc: 'Get random mystic anime image',
    category: 'anime',
    react: '🔮',
    use: '.mystic',
    filename: __filename,
}, makeHandler('mystic', '🔮', 'Mystic Anime'));

cmd({
    pattern: 'ba',
    alias: ['baimg'],
    desc: 'Get random BA images',
    category: 'anime',
    react: '🎭',
    use: '.ba',
    filename: __filename,
}, makeHandler('ba', '🎭', 'BA Anime'));

cmd({
    pattern: 'anime',
    alias: ['animepic', 'animeimg'],
    desc: 'Get random anime images',
    category: 'anime',
    react: '🎌',
    use: '.anime <type>',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    const type = (q || '').trim().toLowerCase().split(/\s+/)[0];
    if (!type) {
        return reply(
            '🎌 *Usage:* .anime <type>\n' +
            '*Examples:* .anime waifu, .anime neko, .anime maid, .anime cosplay, .anime dragon\n\n' +
            'Available types include waifu, neko, kitsune, husbando, animegirl, catgirl, kawaii, cosplay, maid, princess, chibi, dragon and many more. You can also use each type directly, for example .maid'
        );
    }
    const chat = from || mek.chat;
    // Label comes from the API title, so an unknown type that
    // falls back to waifu is captioned as waifu, not as typed.
    const ok = await sendAnimeImage(conn, mek, chat, 'anime', type, '🎌', null);
    if (!ok) return reply('❌ Failed to get the image. Please try again later.');
});
