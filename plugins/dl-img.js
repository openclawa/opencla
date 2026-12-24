// ERFAN MD — Image search commands
// .image <query>      -> Google/Image search
// .ttimage <query>    -> TikTok images
// .fbimage <query>    -> Facebook images (sirf search)
// .pinimage <query>   -> Pinterest images
// .ximage <query>     -> X/Twitter images
// .igimage <query>    -> Instagram images
// .ocr .couplepp .logomaker .iphonechat .removebg .remini
import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfan-z87baq';
const MAX_IMAGES = 5;

async function fetchImages(api, q) {
    // Render free hai, soya ho to pehli call 30-50s lag sakti hai.
    // Ek retry bhi hai, kabhi kabhi pehli call fail ho jati hai.
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const { data } = await axios.get(
                API_BASE + api + '?q=' + encodeURIComponent(q) + '&key=' + API_KEY,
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
            if (!urls.length) return reply('❌ No images found. Please try a different search.');

            const total = data.count || urls.length;
            let sent = 0;
            for (const url of urls) {
                if (sent >= MAX_IMAGES) break;
                const caption = sent === 0 ? `🖼️ *${query}*\n📊 Total: ${total}\n\n> *Powered By ERFAN-MD*` : '';
                if (await sendOneImage(conn, from, mek, url, caption)) sent++;
            }
            if (!sent) return reply('❌ Failed to send images. Please try again.');
        } catch (e) {
            console.error(api + ' error:', e.message);
            reply('❌ No images found. Please try again later.');
        }
    };
}

cmd({
    pattern: 'image',
    alias: ['gimage', 'googleimage'],
    desc: 'Search images',
    category: 'search',
    react: '🖼️',
    use: '.image <query>',
    filename: __filename,
}, makeHandler('gimage', '🖼️ *Usage:* .image <query>\n*Example:* .image mountain sunset'));

cmd({
    pattern: 'ttimage',
    alias: ['tiktokimage'],
    desc: 'Search TikTok images',
    category: 'search',
    react: '🖼️',
    use: '.ttimage <query>',
    filename: __filename,
}, makeHandler('ttimage', '🖼️ *Usage:* .ttimage <query>\n*Example:* .ttimage pubg'));

cmd({
    pattern: 'fbimage',
    alias: ['facebookimage'],
    desc: 'Search Facebook images',
    category: 'search',
    react: '🖼️',
    use: '.fbimage <query>',
    filename: __filename,
}, makeHandler('fbimage', '🖼️ *Usage:* .fbimage <query>\n*Example:* .fbimage pakistan'));

cmd({
    pattern: 'pinimage',
    alias: ['pinterestimage'],
    desc: 'Search Pinterest images',
    category: 'search',
    react: '🖼️',
    use: '.pinimage <query>',
    filename: __filename,
}, makeHandler('pinimage', '🖼️ *Usage:* .pinimage <query>\n*Example:* .pinimage nature wallpaper'));

cmd({
    pattern: 'ximage',
    alias: ['twitterimage'],
    desc: 'Search X/Twitter images',
    category: 'search',
    react: '🖼️',
    use: '.ximage <query>',
    filename: __filename,
}, makeHandler('ximage', '🖼️ *Usage:* .ximage <query>\n*Example:* .ximage cricket'));

cmd({
    pattern: 'igimage',
    alias: ['instagramimage'],
    desc: 'Search Instagram images',
    category: 'search',
    react: '🖼️',
    use: '.igimage <query>',
    filename: __filename,
}, makeHandler('igimage', '🖼️ *Usage:* .igimage <query>\n*Example:* .igimage food'));

// ============================================================
//  Tools image commands (same file)
//  .ocr .couplepp .logomaker (+ logo styles) .iphonechat
//  .removebg .remini
//  Patterns and aliases are the same as the plugin repo.
//  All replies are in English.
// ============================================================


async function callApi(api, param, value) {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const { data } = await axios.get(API_BASE + api + '?' + param + '=' + encodeURIComponent(value) + '&key=' + API_KEY, { timeout: 90000 });
            if (data && data.ok) return data;
            lastErr = new Error((data && data.error) || 'API failed');
        } catch (e) { lastErr = e; }
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
    }
    throw lastErr || new Error('API failed');
}

// Photo wali commands: pehle photo ki URL banti hai, phir
// wohi URL hamari API ko jati hai. Photo hamari API ko bhejte
// hain, API khud us ki URL bana kar aage HD / Remove BG /
// OCR karti hai. URL diya ho to seedha wohi URL jata hai.
async function getPhoto(m, q) {
    if (q && /^https?:\/\//i.test(q.trim())) return { url: q.trim() };
    const target = (m && m.quoted) ? m.quoted : m;
    const mime = (target && (target.msg || target).mimetype) || '';
    if (!/image/.test(mime) || !target.download) return null;
    const buffer = await target.download();
    if (!buffer) return null;
    return { buffer, mime };
}

async function callPhotoApi(api, photo) {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            let data;
            if (photo.url) {
                const param = api === 'ocr' ? 'q' : 'url';
                ({ data } = await axios.get(API_BASE + api + '?' + param + '=' + encodeURIComponent(photo.url) + '&key=' + API_KEY, { timeout: 90000 }));
            } else {
                ({ data } = await axios.post(API_BASE + api + '?key=' + API_KEY, {
                    image: photo.buffer.toString('base64'),
                    mimetype: photo.mime || 'image/jpeg',
                }, { timeout: 90000, maxBodyLength: Infinity, maxContentLength: Infinity }));
            }
            if (data && data.ok) return data;
            lastErr = new Error((data && data.error) || 'API failed');
        } catch (e) { lastErr = e; }
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
    }
    throw lastErr || new Error('API failed');
}

async function sendDownloadImage(conn, from, mek, download, caption) {
    if (download && download.startsWith('data:')) {
        const base64 = download.split(',')[1] || '';
        await conn.sendMessage(from, { image: Buffer.from(base64, 'base64'), caption }, { quoted: mek });
        return;
    }
    if (await sendOneImage(conn, from, mek, download, caption)) return;
    throw new Error('send failed');
}

// ---- OCR: photo text only, no download URL ----
cmd({
    pattern: 'ocr',
    alias: ['readtext', 'scantext'],
    desc: 'Read text from an image',
    category: 'tools',
    react: '🔎',
    use: '.ocr (reply to an image)',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const photo = await getPhoto(m, q);
        if (!photo) return reply('📸 *Please reply to an image!*\n\n> *Usage:* Reply to an image with .ocr');
        const data = await callPhotoApi('ocr', photo);
        const text = (data.text || data.title || '').trim();
        if (!text) return reply('❌ No text found in this image.');
        return reply(text);
    } catch (e) {
        console.error('ocr error:', e.message);
        return reply('❌ Failed to read text. Please try again later.');
    }
});

// ---- Couple PP ----
cmd({
    pattern: 'couplepp',
    alias: ['couple', 'cpp', 'ppcp', 'couplepic'],
    desc: 'Get a male and female couple profile picture',
    category: 'image',
    react: '💑',
    use: '.couplepp',
    filename: __filename,
}, async (conn, mek, m, { from, reply }) => {
    try {
        const data = await callApi('couplepp', 'q', 'random');
        if (data.male) await sendDownloadImage(conn, from, mek, data.male, '👨 *Male Couple Profile Picture*');
        if (data.female) await sendDownloadImage(conn, from, mek, data.female, '👩 *Female Couple Profile Picture*');
        if (!data.male && !data.female) return reply('❌ No couple pictures found. Please try again later.');
    } catch (e) {
        console.error('couplepp error:', e.message);
        return reply('❌ Failed to fetch couple pictures. Please try again later.');
    }
});

// ---- Logo Maker + logo styles (patterns/aliases from plugin repo) ----
const LOGO_STYLES = [
    ['advglow', ['advancedglow', 'glow1'], 'glitch', 'Advanced glow text effect', '✨', 'Advanced Glow'],
    ['amongus', ['amongustext', 'among'], 'cartoon-graffiti', 'Among Us style text', '🎮', 'Among Us'],
    ['bplogo', ['blackpinklogo', 'bp'], 'blackpink', 'Blackpink logo style', '🖤', 'Blackpink Logo'],
    ['bpstyle', ['blackpinkstyle', 'bpstyle1'], 'blackpink', 'Blackpink text style', '💗', 'Blackpink Style'],
    ['cartoonstyle', ['cartoontxt'], 'cartoon-graffiti', 'Cartoon text style', '🎨', 'Cartoon'],
    ['deletetxt', ['deletingtext', 'deltext'], 'glitch', 'Deleting text effect', '💫', 'Deleting Text'],
    ['clouds', ['effectclouds', 'cloudtxt'], 'foggy-glass', 'Clouds text effect', '☁️', 'Clouds Effect'],
    ['flag3d', ['flag3dtext', '3dflag'], 'typography', 'Flag 3D text effect', '🚩', 'Flag 3D'],
    ['freecreate', ['freecreate1', 'fc'], 'write-graffiti', 'Free create text effect', '🎯', 'Free Create'],
    ['galaxy', ['galaxystyle', 'galaxytxt'], 'wolf-galaxy', 'Galaxy text style', '🌌', 'Galaxy'],
    ['galaxywp', ['galaxywallpaper', 'gwp'], 'wolf-galaxy', 'Galaxy wallpaper text', '🌠', 'Galaxy Wallpaper'],
    ['glitch', ['glitchtext', 'glitchtxt'], 'glitch', 'Glitch text effect', '⚡', 'Glitch'],
    ['glow', ['glowingtext', 'glowtxt'], 'glitch', 'Glowing text effect', '🌟', 'Glowing Text'],
    ['gradient', ['gradienttext', 'gradtxt'], 'typography', 'Gradient text effect', '🌈', 'Gradient Text'],
    ['lightfx', ['lighteffects', 'lighteffect'], 'glitch', 'Light effects text', '💡', 'Light Effects'],
    ['logomaker', ['logomk', 'mklogo'], 'blackpink', 'Logo maker text', '🔱', 'Logo Maker'],
    ['luxurygold', ['gold', 'goldtxt'], 'typography', 'Luxury gold text', '👑', 'Luxury Gold'],
    ['neon', ['makingneon', 'neontxt'], 'glitch', 'Neon text effect', '💚', 'Neon'],
    ['papercut', ['papercutstyle', 'pcut'], 'painting', 'Paper cut text style', '✂️', 'Paper Cut'],
    ['pixelglitch', ['pixel', 'pglitch'], 'pixel-glitch', 'Pixel glitch text effect', '👾', 'Pixel Glitch'],
    ['royal', ['royaltext', 'royaltxt'], 'typography', 'Royal text style', '🤴', 'Royal Text'],
    ['sand', ['sandsummer', 'sandtxt'], 'pavement', 'Sand summer text effect', '🏖️', 'Sand Summer'],
    ['typography', ['typographytext', 'typo'], 'typography', 'Typography text effect', '📝', 'Typography'],
    ['beach', ['summerbeach', 'beachtxt'], 'painting', 'Summer beach text effect', '🌊', 'Summer Beach'],
    ['underwater', ['underwatertext', 'uwtxt'], 'wetglass', 'Underwater text effect', '🐠', 'Underwater'],
    ['watercolor', ['watercolortext', 'wctxt'], 'painting', 'Watercolor text effect', '🎨', 'Watercolor'],
    ['write', ['writetext', 'writetxt'], 'write-graffiti', 'Write text effect', '✍️', 'Write Text'],
];

for (const [pattern, alias, style, desc, react, styleName] of LOGO_STYLES) {
    cmd({
        pattern,
        alias,
        desc,
        category: ' ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ 𝙇𝙊𝙂𝙊 𝙉𝘼𝙈𝙀 ',
        react,
        use: '.' + pattern + ' <text>',
        filename: __filename,
    }, async (conn, mek, m, { from, q, reply }) => {
        const text = (q || '').trim();
        if (!text) return reply('*' + react + ' ' + styleName + '*\n\n*Usage:* .' + pattern + ' <text>\n*Example:* .' + pattern + ' ERFAN-MD');
        try {
            const data = await callApi('logo', 'q', style + '|' + text);
            await sendDownloadImage(conn, from, mek, data.download, '*✅ Generated!*\n📝 *Text:* ' + text + '\n🎨 *Style:* ' + styleName);
        } catch (e) {
            console.error(pattern + ' error:', e.message);
            return reply('❌ Failed to make logo. Please try again later.');
        }
    });
}

// ---- iPhone Chat: .iphonechat Hello|9:41 (or Hello|9:41|9:45) ----
cmd({
    pattern: 'iphonechat',
    alias: ['fakechat', 'iphonefake', 'fakess', 'iphonescreenshot'],
    desc: 'Generate fake iPhone chat screenshot',
    category: 'maker',
    react: '📱',
    use: '.iphonechat <text>|<time>',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    const input = (q || '').trim();
    if (!input) return reply('📱 *Usage:* .iphonechat <text>|<time>\n*Example:* .iphonechat Hello|9:41');
    try {
        const parts = input.split('|').map((s) => s.trim());
        const value = parts.length >= 2 ? parts[0] + ' | ' + parts[1] : parts[0];
        const data = await callApi('iphonechat', 'q', value);
        await sendDownloadImage(conn, from, mek, data.download, '📱 *iPhone Chat*\n\n> *Powered By ERFAN-MD*');
    } catch (e) {
        console.error('iphonechat error:', e.message);
        return reply('❌ Failed to generate screenshot. Please try again later.');
    }
});

// ---- Remove BG (patterns/aliases from plugin repo) ----
for (const [pattern, alias] of [
    ['removebg', ['nobg1', 'rmbg1', 'rbg']],
    ['removebg2', ['nobg2', 'rmbg2', 'rb2']],
    ['removebg3', ['nobg3', 'rmbg3', 'rb3']],
]) {
    cmd({
        pattern,
        alias,
        desc: 'Remove background from image',
        category: 'tools',
        react: '🎨',
        use: '.' + pattern + ' (reply to an image)',
        filename: __filename,
    }, async (conn, mek, m, { from, q, reply }) => {
        try {
            const photo = await getPhoto(m, q);
            if (!photo) return reply('📸 *Please reply to an image!*\n\n> *Usage:* Reply to an image with .' + pattern);
            const data = await callPhotoApi('removebg', photo);
            await sendDownloadImage(conn, from, mek, data.download, '🎨 *Background Removed*\n\n> *Powered By ERFAN-MD*');
        } catch (e) {
            console.error(pattern + ' error:', e.message);
            return reply('❌ Failed to remove background. Please try again later.');
        }
    });
}

// ---- HD Image / Remini ----
cmd({
    pattern: 'remini',
    alias: ['hd', 'enhance', 'remini1', 'hd1', 'enhancer'],
    desc: 'Enhance photo to HD quality (Remini v1)',
    category: 'tools',
    react: '✨',
    use: '.remini (reply to an image)',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const photo = await getPhoto(m, q);
        if (!photo) return reply('📸 *Please reply to an image!*\n\n> *Usage:* Reply to an image with .remini');
        const data = await callPhotoApi('hdimage', photo);
        await sendDownloadImage(conn, from, mek, data.download, '*✅ Photo Enhanced to HD Quality!*\n> *🚀 Powered by ERFAN-MD*');
    } catch (e) {
        console.error('remini error:', e.message);
        return reply('❌ Failed to enhance image. Please try again later.');
    }
});

// ---- Cecan: random girl picture by country ----
for (const country of ['japan', 'indonesia', 'korea', 'china', 'thailand', 'vietnam']) {
    cmd({
        pattern: country,
        alias: ['cecan' + country],
        desc: 'Random ' + country + ' girl picture',
        category: 'image',
        react: '📸',
        use: '.' + country,
        filename: __filename,
    }, async (conn, mek, m, { from, reply }) => {
        try {
            const data = await callApi('cecan', 'q', country);
            await sendDownloadImage(conn, from, mek, data.download, '📸 *' + country.charAt(0).toUpperCase() + country.slice(1) + '*\n\n> *Powered By ERFAN-MD*');
        } catch (e) {
            console.error(country + ' error:', e.message);
            return reply('❌ Failed to fetch image. Please try again later.');
        }
    });
}

cmd({
    pattern: 'cecan',
    alias: ['cewek'],
    desc: 'Random girl picture by country',
    category: 'image',
    react: '📸',
    use: '.cecan <country>',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    const country = (q || 'japan').trim().toLowerCase();
    try {
        const data = await callApi('cecan', 'q', country);
        await sendDownloadImage(conn, from, mek, data.download, '📸 *' + (data.country || country) + '*\n\n> *Powered By ERFAN-MD*');
    } catch (e) {
        console.error('cecan error:', e.message);
        return reply('❌ Failed to fetch image. Please try again later.');
    }
});

// ---- Dessert: random dessert picture ----
cmd({
    pattern: 'dessert',
    alias: ['pies', 'pie'],
    desc: 'Random dessert image',
    category: 'image',
    react: '🍰',
    use: '.dessert',
    filename: __filename,
}, async (conn, mek, m, { from, reply }) => {
    try {
        const data = await callApi('dessert', 'q', 'random');
        await sendDownloadImage(conn, from, mek, data.download, '🍰 *' + (data.title || 'Dessert') + '*\n\n> *Powered By ERFAN-MD*');
    } catch (e) {
        console.error('dessert error:', e.message);
        return reply('❌ Failed to fetch image. Please try again later.');
    }
});

// ---- Sora Image: AI image from prompt ----
cmd({
    pattern: 'sora',
    alias: ['soraimage', 'soraimg'],
    desc: 'Generate AI image with Sora',
    category: 'image',
    react: '🎨',
    use: '.sora <prompt>',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    const prompt = (q || '').trim();
    if (!prompt) return reply('🎨 *Usage:* .sora <prompt>\n*Example:* .sora a cat playing football');
    try {
        const data = await callApi('sora', 'q', prompt);
        await sendDownloadImage(conn, from, mek, data.download, '🎨 *' + prompt + '*\n\n> *Powered By ERFAN-MD*');
    } catch (e) {
        console.error('sora error:', e.message);
        return reply('❌ Failed to generate image. Please try again later.');
    }
});
