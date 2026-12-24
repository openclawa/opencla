
import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfan-z87baq';
const MAX_RESULTS = 10;

async function callApi(api, q) {
    // Render free tier sleeps when idle; first call can take 30-50s.
    // One retry, because a single call sometimes drops.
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

function resultLines(data) {
    const list = Array.isArray(data.results) ? data.results : [];
    const items = list.length ? list : [{
        title: data.title, author: data.author,
        thumbnail: data.thumbnail, url: data.download,
        duration: data.duration,
    }];
    return items.filter((it) => it && (it.title || it.url)).slice(0, MAX_RESULTS);
}

function formatDuration(d) {
    if (d === null || d === undefined || d === '') return '';
    if (typeof d === 'string') return d;
    const s = Math.round(Number(d));
    if (!isFinite(s) || s <= 0) return '';
    const m = Math.floor(s / 60);
    return m + ':' + String(s % 60).padStart(2, '0');
}

function makeSearchHandler(api, label, emoji, usage) {
    return async (conn, mek, m, { from, q, reply }) => {
        const query = (q || '').trim();
        if (!query) return reply(usage);
        try {
            const data = await callApi(api, query);
            const items = resultLines(data);
            if (!items.length) return reply('❌ No results found. Please try a different search.');

            let text = `${emoji} *${label} Search*\n🔍 *Query:* ${query}\n📊 *Results:* ${data.count || items.length}\n`;
            items.forEach((it, i) => {
                text += `\n*${i + 1}.* ${it.title || 'Untitled'}`;
                if (it.author) text += `\n👤 ${it.author}`;
                const dur = formatDuration(it.duration);
                if (dur) text += `\n⏱️ ${dur}`;
                if (it.stars !== undefined && it.stars !== null) text += `\n⭐ ${it.stars}`;
                if (it.url) text += `\n🔗 ${it.url}`;
                text += '\n';
            });
            text += '\n> *Powered By ERFAN-MD*';

            const thumb = items.find((it) => it.thumbnail)?.thumbnail;
            if (thumb) {
                try {
                    await conn.sendMessage(from, { image: { url: thumb }, caption: text }, { quoted: mek });
                    return;
                } catch (_) { /* fall through to text */ }
            }
            await reply(text);
        } catch (e) {
            console.error(api + ' error:', e.message);
            reply('❌ Search failed. Please try again later.');
        }
    };
}

cmd({
    pattern: 'github',
    alias: ['ghsearch', 'githubsearch'],
    desc: 'Search GitHub repositories and users',
    category: 'search',
    react: '🐙',
    use: '.github <query>',
    filename: __filename,
}, makeSearchHandler('githubsearch', 'GitHub', '🐙',
    '🐙 *Usage:* .github <query>\n*Example:* .github whatsapp bot'));

cmd({
    pattern: 'wiki',
    alias: ['wikipedia', 'wikisearch'],
    desc: 'Search Wikipedia articles',
    category: 'search',
    react: '📚',
    use: '.wiki <query>',
    filename: __filename,
}, makeSearchHandler('wikipediasearch', 'Wikipedia', '📚',
    '📚 *Usage:* .wiki <query>\n*Example:* .wiki Pakistan'));

cmd({
    pattern: 'npm',
    alias: ['npmsearch', 'npmpkg'],
    desc: 'Search npm packages',
    category: 'search',
    react: '📦',
    use: '.npm <query>',
    filename: __filename,
}, makeSearchHandler('npmsearch', 'npm', '📦',
    '📦 *Usage:* .npm <query>\n*Example:* .npm baileys'));

cmd({
    pattern: 'deezer',
    alias: ['deezersearch', 'dzsearch'],
    desc: 'Search Deezer songs',
    category: 'search',
    react: '🎵',
    use: '.deezer <query>',
    filename: __filename,
}, makeSearchHandler('deezersearch', 'Deezer', '🎵',
    '🎵 *Usage:* .deezer <query>\n*Example:* .deezer atif aslam'));

cmd({
    pattern: 'itunes',
    alias: ['itunessearch', 'applemusic'],
    desc: 'Search iTunes / Apple Music songs',
    category: 'search',
    react: '🍎',
    use: '.itunes <query>',
    filename: __filename,
}, makeSearchHandler('itunessearch', 'iTunes', '🍎',
    '🍎 *Usage:* .itunes <query>\n*Example:* .itunes lofi'));

cmd({
    pattern: 'dmsearch',
    alias: ['dailymotion', 'dailymotionsearch'],
    desc: 'Search Dailymotion videos',
    category: 'search',
    react: '🎬',
    use: '.dmsearch <query>',
    filename: __filename,
}, makeSearchHandler('dailymotionsearch', 'Dailymotion', '🎬',
    '🎬 *Usage:* .dmsearch <query>\n*Example:* .dmsearch cricket'));

cmd({
    pattern: 'scsearch',
    alias: ['soundcloudsearch', 'scfind'],
    desc: 'Search SoundCloud tracks',
    category: 'search',
    react: '🎧',
    use: '.scsearch <query>',
    filename: __filename,
}, makeSearchHandler('soundcloudsearch', 'SoundCloud', '🎧',
    '🎧 *Usage:* .scsearch <query>\n*Example:* .scsearch lofi'));

cmd({
    pattern: 'igsearch',
    alias: ['instagramsearch', 'igfind'],
    desc: 'Search Instagram reels',
    category: 'search',
    react: '📸',
    use: '.igsearch <query>',
    filename: __filename,
}, makeSearchHandler('instagramsearch', 'Instagram', '📸',
    '📸 *Usage:* .igsearch <query>\n*Example:* .igsearch food'));

cmd({
    pattern: 'ttfind',
    alias: ['tiktoksearch', 'ttvideos'],
    desc: 'Search TikTok videos',
    category: 'search',
    react: '🎵',
    use: '.ttfind <query>',
    filename: __filename,
}, makeSearchHandler('tiktoksearch', 'TikTok', '🎵',
    '🎵 *Usage:* .ttfind <query>\n*Example:* .ttfind pubg'));

cmd({
    pattern: 'pinstalk',
    alias: ['pinprofile', 'pintereststalk'],
    desc: 'Pinterest profile info',
    category: 'search',
    react: '📌',
    use: '.pinstalk <username>',
    filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
    const query = (q || '').trim().replace(/^@/, '');
    if (!query) return reply('📌 *Usage:* .pinstalk <username>\n*Example:* .pinstalk food');
    try {
        const data = await callApi('pinstalk', query);
        const s = data.stats || {};
        let text = `📌 *Pinterest Profile*\n\n👤 *Name:* ${data.title || '-'}\n🔖 *Username:* @${data.username || query}`;
        if (data.bio) text += `\n📝 *Bio:* ${data.bio}`;
        text += `\n👥 *Followers:* ${s.followers ?? '-'}\n➡️ *Following:* ${s.following ?? '-'}\n📌 *Pins:* ${s.pins ?? '-'}\n📂 *Boards:* ${s.boards ?? '-'}`;
        if (data.profile) text += `\n🔗 ${data.profile}`;
        text += '\n\n> *Powered By ERFAN-MD*';
        if (data.thumbnail) {
            try {
                await conn.sendMessage(from, { image: { url: data.thumbnail }, caption: text }, { quoted: mek });
                return;
            } catch (_) { /* fall through to text */ }
        }
        await reply(text);
    } catch (e) {
        console.error('pinstalk error:', e.message);
        reply('❌ Profile not found. Please check the username and try again.');
    }
});

// ---- Added 21 Dec 2026: decoded-plugin search names ----
// .appstore .playstore .ytmusic .ytalbum .recipe .manga .anilist .google
// Not added: .amazon .fbsearch .spotify .spotifyweb .spotifyplaylist
// .cookpad (no working free source / upstream blocks server),
// .xvsearch (adult, excluded), .soundcloud (already .scsearch).

cmd({
    pattern: 'appstore',
    alias: ['appstoresearch', 'iosapp'],
    desc: 'Search Apple App Store apps',
    category: 'search',
    react: '🍎',
    use: '.appstore <query>',
    filename: __filename,
}, makeSearchHandler('appstore', 'App Store', '🍎',
    '🍎 *Usage:* .appstore <query>\n*Example:* .appstore whatsapp'));

cmd({
    pattern: 'playstore',
    alias: ['playstoresearch', 'androidapp'],
    desc: 'Search Google Play apps',
    category: 'search',
    react: '▶️',
    use: '.playstore <query>',
    filename: __filename,
}, makeSearchHandler('playstore', 'Play Store', '▶️',
    '▶️ *Usage:* .playstore <query>\n*Example:* .playstore capcut'));

cmd({
    pattern: 'ytmusic',
    alias: ['ytmsearch', 'musicsearch'],
    desc: 'Search YouTube Music songs',
    category: 'search',
    react: '🎶',
    use: '.ytmusic <query>',
    filename: __filename,
}, makeSearchHandler('ytmusic', 'YouTube Music', '🎶',
    '🎶 *Usage:* .ytmusic <query>\n*Example:* .ytmusic atif aslam'));

cmd({
    pattern: 'ytalbum',
    alias: ['ytmusicalbum', 'albumsearch'],
    desc: 'Search YouTube Music albums',
    category: 'search',
    react: '💿',
    use: '.ytalbum <query>',
    filename: __filename,
}, makeSearchHandler('ytalbum', 'YT Music Albums', '💿',
    '💿 *Usage:* .ytalbum <query>\n*Example:* .ytalbum atif aslam'));

cmd({
    pattern: 'recipe',
    alias: ['recipesearch', 'foodrecipe'],
    desc: 'Search recipes by name',
    category: 'search',
    react: '🍳',
    use: '.recipe <query>',
    filename: __filename,
}, makeSearchHandler('recipe', 'Recipe', '🍳',
    '🍳 *Usage:* .recipe <query>\n*Example:* .recipe chicken'));

cmd({
    pattern: 'manga',
    alias: ['mangasearch'],
    desc: 'Search manga titles',
    category: 'search',
    react: '📖',
    use: '.manga <query>',
    filename: __filename,
}, makeSearchHandler('manga', 'Manga', '📖',
    '📖 *Usage:* .manga <query>\n*Example:* .manga naruto'));

cmd({
    pattern: 'anilist',
    alias: ['animesearch', 'animefind'],
    desc: 'Search anime titles',
    category: 'search',
    react: '🌸',
    use: '.anilist <query>',
    filename: __filename,
}, makeSearchHandler('anilist', 'Anime', '🌸',
    '🌸 *Usage:* .anilist <query>\n*Example:* .anilist naruto'));

cmd({
    pattern: 'google',
    alias: ['googlesearch', 'websearch'],
    desc: 'Search the web',
    category: 'search',
    react: '🔎',
    use: '.google <query>',
    filename: __filename,
}, makeSearchHandler('googlesearch', 'Web', '🔎',
    '🔎 *Usage:* .google <query>\n*Example:* .google whatsapp bot'));
