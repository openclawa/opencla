// Erfan MD Commands
import { fileURLToPath } from 'url';
import path from 'path';
import http from 'http';
import https from 'https';
import axios from 'axios';
import { cmd } from '../command.js';
import config from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JANUX = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfan-z87baq';

// januxyt kabhi kabhi timeout karta hai — 2 dafa try karo
async function jget(type, q) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { data } = await axios.get(JANUX + type + '?url=' + encodeURIComponent(q) + '&key=' + API_KEY, { timeout: 30000 });
      if (data && data.ok) return data;
      lastErr = new Error((data && data.error) || 'API failed');
    } catch (e) {
      lastErr = e;
    }
    if (attempt === 1) await new Promise((r) => setTimeout(r, 2000));
  }
  throw lastErr || new Error('API failed');
}

function kindOfUrl(u) {
  const clean = String(u || '').split('?')[0].toLowerCase();
  if (/\.(mp4|mov|webm|mkv)$/.test(clean)) return 'video';
  if (/\.(mp3|m4a|wav|ogg|opus)$/.test(clean)) return 'audio';
  if (/\.(jpe?g|png|webp|gif|bmp)$/.test(clean)) return 'image';
  return 'document';
}

// Video kabhi document mein nahi jayegi: pehle API ka type (hint), phir URL extension,
// phir HEAD se content-type, aakhir mein fallback. 'document' sirf tab jab file waqai file ho.
async function sendUrl(conn, from, mek, url, caption, fileName, hint, fallback) {
  let kind = hint && ['video', 'image', 'audio'].includes(hint) ? hint : kindOfUrl(url);
  if (kind === 'document') {
    try {
      const h = await axios.head(url, { timeout: 10000 });
      const ct = String(h.headers['content-type'] || '');
      if (ct.startsWith('video/')) kind = 'video';
      else if (ct.startsWith('image/')) kind = 'image';
      else if (ct.startsWith('audio/')) kind = 'audio';
      else kind = fallback || 'video';
    } catch (_) {
      kind = fallback || 'video';
    }
  }
  if (kind === 'video') {
    await conn.sendMessage(from, { video: { url }, mimetype: 'video/mp4', caption: caption || '' }, { quoted: mek });
  } else if (kind === 'audio') {
    await conn.sendMessage(from, { audio: { url }, mimetype: 'audio/mpeg', fileName: fileName || 'audio.mp3' }, { quoted: mek });
  } else if (kind === 'image') {
    await conn.sendMessage(from, { image: { url }, caption: caption || '' }, { quoted: mek });
  } else {
    await conn.sendMessage(from, { document: { url }, fileName: fileName || 'file', mimetype: 'application/octet-stream', caption: caption || '' }, { quoted: mek });
  }
}

// ---------- mediafire ----------
cmd({
  pattern: 'mediafire',
  alias: ['mf', 'mfire', 'mfdown'],
  desc: 'Download and send files from MediaFire',
  category: 'downloader',
  react: '📦',
  filename: __filename,
}, async (conn, mek, m, { from, args, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a MediaFire file link.\nExample: `.mediafire <url>`');

    const data = await jget('mediafire', q);
    if (!data || !data.download) {
      await react('❌');
      return reply('Failed to retrieve the MediaFire file. Please check the link or try again later.');
    }

    const files = Array.isArray(data.files) ? data.files : [];
    // Folder link: list dikhao, file link bhejne ko kaho
    if (files.length > 1) {
      const list = files.map((f, i) => `${i + 1}. ${f.filename} (${f.size || ''})`).join('\n');
      await reply(`📁 *MediaFire Folder (${files.length} files)*\n\n${list}\n\nKisi file ko download karne ke liye us ka file link bhejo:\n\`.mediafire <file link>\``);
      await react('✅');
      return;
    }

    const name = data.title || (files[0] && files[0].filename) || 'mediafire-file';
    await reply(
      `📥 *Downloading File from MediaFire...*\n\n` +
      `*📄 Name:* ${name}\n\n` +
      `> ERFAN-MD`
    );

    const expectedSize = files[0] && files[0].size ? parseMegaSize(files[0].size) : null;
    let fileBuf = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await axios.get(data.download, { responseType: 'arraybuffer', timeout: 120000 });
        const b = Buffer.from(response.data);
        // Adhoora download na bhejo: size match hona chahiye (agar size pata ho)
        if (response.status === 200 && b.length > 0 && (!expectedSize || b.length >= expectedSize * 0.9)) {
          fileBuf = b;
          break;
        }
      } catch (_) { /* dobara try karo */ }
    }
    if (!fileBuf) {
      await react('❌');
      return reply('Failed to download the MediaFire file. Please try again later.');
    }

    await conn.sendMessage(from, {
      document: fileBuf,
      mimetype: 'application/octet-stream',
      fileName: name,
    }, { quoted: mek });

    await react('✅');
  } catch (e) {
    console.error('Error in MediaFire command:', e);
    await react('❌');
    reply('An error occurred while downloading or sending the MediaFire file.');
  }
});

// ---------- mega ----------
function parseMegaSize(str) {
  if (!str) return null;
  const m = String(str).trim().match(/^([\d.]+)\s*(KB|MB|GB|B)?$/i);
  if (!m) return null;
  const mult = { B: 1, KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024 };
  return parseFloat(m[1]) * (mult[(m[2] || 'B').toUpperCase()] || 1);
}

cmd({
  pattern: 'mega',
  alias: ['mg'],
  react: '🕒',
  desc: 'Download files from MEGA',
  category: 'download',
  use: '.mega <mega-url>',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
  try {
    if (!q) {
      return reply(`*❀ Please send a MEGA link to download the file.*`);
    }

    await reply('🕒 Downloading from MEGA...');

    const data = await jget('mega', q);
    if (!data || !data.download) {
      return reply('⚠️ MEGA file nahi mila. Link check karke dobara try karo.');
    }

    const maxSize = 300 * 1024 * 1024;
    const bytes = parseMegaSize(data.size);
    if (bytes && bytes >= maxSize) {
      return reply(`ꕥ The file is too heavy (Maximum weight: 300MB).`);
    }

    const cap = `*乂 MEGA - DOWNLOADER! 乂*\n\n≡ Name : ${data.title}\n≡ Size : ${data.size}\n≡ URL: ${q}`;
    await reply(cap);

    const mirrors = Array.isArray(data.mirrors) && data.mirrors.length ? data.mirrors : [data.download];
    let buf = null;
    for (const mirror of mirrors.slice(0, 3)) {
      try {
        const res = await axios.get(mirror, { responseType: 'arraybuffer', timeout: 120000 });
        const b = Buffer.from(res.data);
        if (res.status === 200 && b.length > 0) { buf = b; break; }
      } catch (_) { /* agli mirror try karo */ }
    }
    if (!buf) return reply('⚠️ MEGA file download nahi ho saka. Dobara try karo.');

    const fileExtension = path.extname(data.title || '').toLowerCase();
    const mimeTypes = {
      '.mp4': 'video/mp4',
      '.pdf': 'application/pdf',
      '.zip': 'application/zip',
      '.rar': 'application/x-rar-compressed',
      '.7z': 'application/x-7z-compressed',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
    };

    const mimetype = mimeTypes[fileExtension] || 'application/octet-stream';

    if (mimetype.startsWith('video/')) {
      await conn.sendMessage(from, {
        video: buf,
        caption: data.title,
        fileName: data.title,
        mimetype,
      }, { quoted: m });
    } else if (mimetype.startsWith('image/')) {
      await conn.sendMessage(from, {
        image: buf,
        caption: data.title,
        fileName: data.title,
        mimetype,
      }, { quoted: m });
    } else {
      await conn.sendMessage(from, {
        document: buf,
        fileName: data.title,
        mimetype,
      }, { quoted: m });
    }
  } catch (e) {
    console.error('MEGA Download Error:', e);
    reply(`⚠️ A problem has occurred.\n\n${e.message}`);
  }
});

// ---------- gitclone ----------
// NOTE: januxyt down ho to bhi chalega — repo link se owner/repo nikal kar
// seedha codeload se ZIP download karta hai (API ki zaroorat nahi).
// PATTERN 'gitdl' hai (alias: gitclone, ghclone, repoclone) — kyunke bot mein
// pehle se ek purani github/gitclone command hai jo ".gitclone"/".github" ko
// rok leti hai aur "Failed to fetch GitHub information" deti hai. Is liye
// ye command .gitdl se chalao — ye naam kisi purani command se nahi takrata.
// File replace karne ke baad bot ko RESTART zaroor karo, warna nayi command
// load nahi hogi.
cmd({
  pattern: 'gitdl',
  alias: ['gitclone', 'ghclone', 'repoclone'],
  desc: 'Download GitHub repo as ZIP',
  category: 'download',
  react: '🐙',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a GitHub repo link.\nExample: `.gitdl <url>`');

    // Repo link se owner/repo nikalo — poora URL ho ya sirf owner/repo
    const clean = String(q).trim();
    let match = clean.match(/github\.com\/([^/\s?#]+)\/([^/\s?#]+)/i);
    if (!match) match = clean.match(/^([^/\s?#]+)\/([^/\s?#]+)$/);
    if (!match) {
      await react('❌');
      return reply('Please provide a valid GitHub repo link.\nExample: `.gitdl https://github.com/owner/repo`');
    }
    const owner = match[1];
    const repoName = match[2].replace(/\.git$/i, '');
    const repo = `${owner}/${repoName}`;
    const safeName = repoName.replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'repo';

    // Pehle API (januxyt) se info lo; na mile to link se hi kaam chalao
    let author = owner;
    let zipUrls = [];
    try {
      const data = await jget('gitclone', q);
      if (data && data.download) {
        author = data.author || owner;
        zipUrls.push(data.download);
      }
    } catch (_) { /* API down hai — seedha codeload try karo */ }
    zipUrls.push(`https://codeload.github.com/${owner}/${repoName}/zip/refs/heads/main`);
    zipUrls.push(`https://codeload.github.com/${owner}/${repoName}/zip/refs/heads/master`);

    await reply(
      `🐙 *GitHub Repo*\n\n` +
      `📦 *Repo:* ${repo}\n` +
      `👤 *Author:* ${author}\n\n` +
      `📥 *Downloading ZIP...*\n\n` +
      `> ERFAN-MD`
    );

    let buf = null;
    for (const u of zipUrls) {
      try {
        const res = await axios.get(u, { responseType: 'arraybuffer', timeout: 120000 });
        const b = Buffer.from(res.data);
        if (res.status === 200 && b.length > 0) { buf = b; break; }
      } catch (_) { /* agli URL try karo */ }
    }
    if (!buf) {
      await react('❌');
      return reply('Failed to download the repo ZIP. Please try again later.');
    }

    await conn.sendMessage(from, {
      document: buf,
      mimetype: 'application/zip',
      fileName: `${safeName}.zip`,
    }, { quoted: mek });

    await react('✅');
  } catch (e) {
    console.error('Error in GitClone command:', e);
    await react('❌');
    reply('An error occurred while downloading the GitHub repo.');
  }
});

// ---------- pinterestdl ----------
cmd({
  pattern: 'pinterestdl',
  alias: ['pinterest', 'pin'],
  desc: 'Download Pinterest video/photo',
  category: 'download',
  react: '📌',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a Pinterest link.\nExample: `.pinterestdl <url>`');
    const data = await jget('pinterestdl', q);
    // Photo pin: download = image URL, quality = 'image'. Video pin: download = mp4, quality = 'video'.
    const mediaUrl = data && (data.download || data.thumbnail);
    if (!mediaUrl) {
      await react('❌');
      return reply('Failed to fetch Pinterest media. Please check the link or try again later.');
    }
    const caption = `📌 *Pinterest*\n\n📝 *Title:* ${data.title || '-'}\n👤 *Author:* ${data.author || '-'}\n\n> ERFAN-MD`;
    // Video: download karke DOCUMENT mein bhejo. Photo: image ke tor par bhejo.
    if (data.quality === 'video') {
      const res = await axios.get(mediaUrl, { responseType: 'arraybuffer', timeout: 120000 });
      const buf = Buffer.from(res.data);
      if (res.status !== 200 || buf.length === 0) {
        await react('❌');
        return reply('Failed to download the Pinterest video. Please try again later.');
      }
      const safeName = String(data.title || 'pinterest').replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'pinterest';
      await conn.sendMessage(from, {
        document: buf,
        mimetype: 'video/mp4',
        fileName: `${safeName}.mp4`,
        caption,
      }, { quoted: mek });
    } else {
      await sendUrl(conn, from, mek, mediaUrl, caption, (data.title || 'pinterest'), 'image', 'image');
    }
    await react('✅');
  } catch (e) {
    console.error('Error in Pinterest command:', e);
    await react('❌');
    reply('An error occurred while downloading the Pinterest media.');
  }
});

// ---------- twitter ----------
cmd({
  pattern: 'twitter',
  alias: ['tw', 'xdl'],
  desc: 'Download Twitter / X video',
  category: 'download',
  react: '🐦',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a Twitter / X link.\nExample: `.twitter <url>`');
    const data = await jget('twitter', q);
    if (!data || !data.download) {
      await react('❌');
      return reply('Failed to fetch Twitter media. Please check the link or try again later.');
    }
    const caption = `🐦 *Twitter / X*\n\n📝 *Title:* ${(data.title || '-').slice(0, 200)}\n👤 *Author:* ${data.author || '-'}\n\n> ERFAN-MD`;
    // Video: download karke DOCUMENT mein bhejo (jaise Pinterest). Photo: image ke tor par.
    const isVideo = data.quality === 'video' || kindOfUrl(data.download) === 'video';
    if (isVideo) {
      const res = await axios.get(data.download, { responseType: 'arraybuffer', timeout: 120000 });
      const buf = Buffer.from(res.data);
      if (res.status !== 200 || buf.length === 0) {
        await react('❌');
        return reply('Failed to download the Twitter video. Please try again later.');
      }
      const safeName = String(data.title || 'twitter').replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'twitter';
      await conn.sendMessage(from, {
        document: buf,
        mimetype: 'video/mp4',
        fileName: `${safeName}.mp4`,
        caption,
      }, { quoted: mek });
    } else {
      await sendUrl(conn, from, mek, data.download, caption, 'twitter', 'image', 'image');
    }
    // Agar aur images hain to wo bhi bhejo
    const extra = (Array.isArray(data.media) ? data.media : [])
      .filter((x) => x && x.url && x.url !== data.download && x.type === 'image')
      .slice(0, 3);
    for (const img of extra) {
      await conn.sendMessage(from, { image: { url: img.url } }, { quoted: mek });
    }
    await react('✅');
  } catch (e) {
    console.error('Error in Twitter command:', e);
    await react('❌');
    reply('An error occurred while downloading the Twitter media.');
  }
});

// ---------- threads ----------
cmd({
  pattern: 'threads',
  alias: ['thread'],
  desc: 'Download Threads media',
  category: 'download',
  react: '🧵',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a Threads link.\nExample: `.threads <url>`');
    const data = await jget('threads', q);
    if (!data || (!data.download && !(Array.isArray(data.media) && data.media.length))) {
      await react('❌');
      return reply('Failed to fetch Threads media. Please check the link or try again later.');
    }
    const media = (Array.isArray(data.media) && data.media.length ? data.media : [{ type: 'image', url: data.download }])
      .filter((x) => x && x.url)
      .slice(0, 5);
    for (const item of media) {
      const hint = item.type === 'video' ? 'video' : item.type === 'image' ? 'image' : undefined;
      await sendUrl(conn, from, mek, item.url, '', 'threads', hint, 'image');
    }
    await reply(`🧵 *Threads*\n\n📝 *Title:* ${(data.title || '-').slice(0, 200)}\n👤 *Author:* ${data.author || '-'}\n\n> ERFAN-MD`);
    await react('✅');
  } catch (e) {
    console.error('Error in Threads command:', e);
    await react('❌');
    reply('An error occurred while downloading the Threads media.');
  }
});

// ---------- soundcloud ----------
cmd({
  pattern: 'soundcloud',
  alias: ['sc', 'scdl'],
  desc: 'Download SoundCloud audio',
  category: 'download',
  react: '🎧',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a SoundCloud link.\nExample: `.soundcloud <url>`');
    const data = await jget('soundcloud', q);
    if (!data || !data.download) {
      await react('❌');
      return reply('Failed to fetch SoundCloud audio. Please check the link or try again later.');
    }
    await reply(`🎧 *SoundCloud*\n\n📝 *Title:* ${data.title || '-'}\n👤 *Author:* ${data.author || '-'}\n⏱️ *Duration:* ${data.duration ? data.duration + 's' : '-'}\n\n> ERFAN-MD`);
    await sendUrl(conn, from, mek, data.download, '', (data.title || 'soundcloud') + '.mp3', 'audio', 'audio');
    await react('✅');
  } catch (e) {
    console.error('Error in SoundCloud command:', e);
    await react('❌');
    reply('An error occurred while downloading the SoundCloud audio.');
  }
});

// ---------- spotifyalbum ----------
cmd({
  pattern: 'spotifyalbum',
  alias: ['spalbum', 'spotyalbum'],
  desc: 'Spotify album info & tracks',
  category: 'download',
  react: '🎵',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a Spotify album link.\nExample: `.spotifyalbum <url>`');
    const data = await jget('spotifyalbum', q);
    if (!data) {
      await react('❌');
      return reply('Failed to fetch Spotify album info. Please check the link or try again later.');
    }
    const tracks = Array.isArray(data.tracks) ? data.tracks : [];
    const list = tracks.map((t) => `${t.track_number}. ${t.title} - ${t.artist} (${t.duration || ''})`).join('\n');
    await reply(`🎵 *Spotify Album*\n\n📝 *Album:* ${data.title || '-'}\n🎧 *Tracks:* ${tracks.length}\n\n${list}\n\n🔗 ${data.download || ''}\n\n> ERFAN-MD`);
    await react('✅');
  } catch (e) {
    console.error('Error in Spotify Album command:', e);
    await react('❌');
    reply('An error occurred while fetching the Spotify album info.');
  }
});

// ---------- spotifyinfo ----------
cmd({
  pattern: 'spotifyinfo',
  alias: ['spotify', 'sptrack'],
  desc: 'Spotify track info',
  category: 'download',
  react: '🎵',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a Spotify track link.\nExample: `.spotifyinfo <url>`');
    const data = await jget('spotifyinfo', q);
    if (!data) {
      await react('❌');
      return reply('Failed to fetch Spotify track info. Please check the link or try again later.');
    }
    await reply(`🎵 *Spotify Track*\n\n📝 *Title:* ${data.title || '-'}\n👤 *Artist:* ${data.author || '-'}\n⏱️ *Duration:* ${data.duration || '-'}\n\n🔗 ${data.download || ''}\n\n> ERFAN-MD`);
    await react('✅');
  } catch (e) {
    console.error('Error in Spotify Track command:', e);
    await react('❌');
    reply('An error occurred while fetching the Spotify track info.');
  }
});

// ---------- webtoon ----------
cmd({
  pattern: 'webtoon',
  alias: ['wt', 'webtoondl'],
  desc: 'Webtoon info & episodes',
  category: 'download',
  react: '📖',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react }) => {
  try {
    if (!q) return reply('Please provide a Webtoon link.\nExample: `.webtoon <url>`');
    const data = await jget('webtoon', q);
    if (!data) {
      await react('❌');
      return reply('Failed to fetch Webtoon info. Please check the link or try again later.');
    }
    const episodes = Array.isArray(data.episodes) ? data.episodes : [];
    const list = episodes.slice(0, 10).map((e) => `• ${e.chapter}. ${e.name} — ${e.url || ''}`).join('\n');
    await reply(`📖 *Webtoon*\n\n📝 *Title:* ${data.title || '-'}\n👤 *Author:* ${data.author || '-'}\n📚 *Episodes:* ${episodes.length}\n\n${list}${episodes.length > 10 ? '\n...' : ''}\n\n> ERFAN-MD`);
    await react('✅');
  } catch (e) {
    console.error('Error in Webtoon command:', e);
    await react('❌');
    reply('An error occurred while fetching the Webtoon info.');
  }
});

// ---------- tiktok ----------
const TIKTOK_APIS = [
  {
    name: 'TikWM',
    url: (ttUrl) => `https://tikwm.com/api/?url=${encodeURIComponent(ttUrl)}&hd=1`,
    checkResponse: (data) => data?.code === 0 && data?.data,
    getData: (data) => data.data,
    searchUrl: (query) => `https://tikwm.com/api/feed/search?keywords=${encodeURIComponent(query)}&count=1`,
  },
];

function formatNumber(num = 0) {
  return num.toLocaleString();
}

function formatDuration(sec = 0) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

async function resolveTikTokUrl(q) {
  if (/^https?:\/\//i.test(q)) return q;
  // Search: pehle apni API (januxyt tiktoksearch) — pehli video ka URL lo
  try {
    const data = await jget('tiktoksearch', q);
    const first = data && Array.isArray(data.results) ? data.results[0] : null;
    const found = (first && first.url) || data.download;
    if (found) return found;
  } catch (_) { /* fallback: TikWM search */ }
  const { data } = await axios.get(TIKTOK_APIS[0].searchUrl(q), { timeout: 20000 });
  if (!data || data.code !== 0 || !data.data?.videos?.length) {
    throw new Error('Video nahi mila search se.');
  }
  const v = data.data.videos[0];
  return `https://www.tiktok.com/@${v.author.unique_id}/video/${v.video_id}`;
}

async function fetchTikWM(url) {
  const { data } = await axios.get(TIKTOK_APIS[0].url(url), { timeout: 20000 });
  if (!TIKTOK_APIS[0].checkResponse(data)) {
    throw new Error('TikTok API se valid response nahi mila.');
  }
  return TIKTOK_APIS[0].getData(data);
}

cmd({
  pattern: 'tiktok',
  alias: ['tt', 'ttdl', 'ttsearch'],
  desc: 'Download TikTok video',
  category: 'download',
  react: '🎵',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, userConfig }) => {
  try {
    if (!q) return await reply(`❌ Link ya search query kahan hai?\n\n*Example:*\n.tt https://vt.tiktok.com/xxxx\n.tt erine jkt48 edit`);

    await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });
    const BOT_NAME = userConfig?.BOT_NAME || config.BOT_NAME || 'ERFAN-MD';

    // URL ho to seedha, search ho to pehle search se URL nikalo —
    // phir dono surat mein apni API se download, na chale to TikWM
    const targetUrl = await resolveTikTokUrl(q);
    {
      try {
        const { data } = await axios.get(JANUX + 'tiktok?q=' + encodeURIComponent(targetUrl) + '&key=' + API_KEY, { timeout: 30000 });
        if (data && data.ok && data.download) {
          const caption = `┌˚₊ ๑│ ᴛ ɪ ᴋ ᴛ ᴏ ᴋ  ᴅ ʟ │๑˚₊ 🎵\n┇ \n│ 📝 *Judul:* ${data.title || '-'}\n│ 👤 *Author:* ${data.author || '-'}\n┇ \n└˚₊ ๑ ────────────── ๑˚₊\n> © ${BOT_NAME}`;
          await sendUrl(conn, from, mek, data.download, caption, 'tiktok', 'video', 'video');
          await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
          return;
        }
      } catch (_) { /* fallback: TikWM */ }
    }

    const res = await fetchTikWM(targetUrl);

    const title = res.title || '-';
    const uploader = res.author?.nickname || res.author?.unique_id || '-';
    const duration = formatDuration(res.duration);
    const views = formatNumber(res.play_count || res.play || res.views || 0);

    const caption = `┌˚₊ ๑│ ᴛ ɪ ᴋ ᴛ ᴏ ᴋ  ᴅ ʟ │๑˚₊ 🎵
┇ 
│ 📝 *Judul:* ${title}
│ 👤 *Author:* ${uploader}
│ ⏱️ *Durasi:* ${duration}
│ 👁️ *Views:* ${views}
┇ 
└˚₊ ๑ ────────────── ๑˚₊
> © ${BOT_NAME}`;

    if (Array.isArray(res.images) && res.images.length > 0) {
      const total = res.images.length;
      let index = 1;
      for (const img of res.images) {
        await conn.sendMessage(
          from,
          {
            image: { url: img },
            caption: `┌˚₊ ๑│ ᴛ ɪ ᴋ ᴛ ᴏ ᴋ  s ʟ ɪ ᴅ ᴇ │๑˚₊ 📸\n┇\n│ 🖼️ *Slide:* ${index} / ${total}\n┇\n└˚₊ ๑ ────────────── ๑˚₊\n> © ${BOT_NAME}`,
          },
          { quoted: mek },
        );
        index++;
      }
      await conn.sendMessage(from, { text: caption }, { quoted: mek });
      await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
      return;
    }

    if (res.play) {
      await conn.sendMessage(from, {
        video: { url: res.play },
        mimetype: 'video/mp4',
        caption,
      }, { quoted: mek });
      await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
    } else {
      throw new Error('Video URL nahi mila.');
    }
  } catch (e) {
    console.error('❌ Error in .tiktok:', e);
    await reply(`┌˚₊ ๑│ s ʏ s ᴛ ᴇ ᴍ  ᴇ ʀ ʀ ᴏ ʀ │๑˚₊ ❌\n┇ Gagal memproses video TikTok:\n┇ ${e.message || e}\n└˚₊ ๑ ────────────── ๑˚₊\n> © ERFAN-MD`);
    await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
  }
});

// ---------- ttaudio (TikTok audio) ----------
cmd({
  pattern: 'ttaudio',
  alias: ['tiktokaudio', 'ttmusic', 'ttaud'],
  desc: 'Download TikTok audio',
  category: 'download',
  react: '🎵',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, userConfig }) => {
  try {
    if (!q) return await reply(`❌ Link ya search query kahan hai?\n\n*Example:*\n.ttaudio https://vt.tiktok.com/xxxx\n.ttaudio erine jkt48 edit`);

    await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });
    const BOT_NAME = userConfig?.BOT_NAME || config.BOT_NAME || 'ERFAN-MD';

    // URL ho to seedha, search ho to pehle search se URL nikalo —
    // phir apni API se audio, na chale to TikWM
    const targetUrl = await resolveTikTokUrl(q);
    {
      try {
        const { data } = await axios.get(JANUX + 'tiktok?q=' + encodeURIComponent(targetUrl) + '&key=' + API_KEY, { timeout: 30000 });
        const audioUrl = data && (data.music || data.audio || (data.data && (data.data.music || data.data.audio)));
        const audioLink = typeof audioUrl === 'string' ? audioUrl : (audioUrl && (audioUrl.play_url || audioUrl.url));
        if (data && data.ok && audioLink) {
          await reply(`🎵 *TikTok Audio*\n\n📝 *Title:* ${data.title || '-'}\n👤 *Author:* ${data.author || '-'}\n\n> © ${BOT_NAME}`);
          await conn.sendMessage(from, {
            audio: { url: audioLink },
            mimetype: 'audio/mpeg',
            fileName: `${data.title || 'tiktok'}.mp3`,
          }, { quoted: mek });
          await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
          return;
        }
      } catch (_) { /* fallback: TikWM */ }
    }

    const res = await fetchTikWM(targetUrl);
    const music = res.music || {};
    const audioUrl = music.play_url || music.playUrl || music.url;
    if (!audioUrl) throw new Error('Is video ka audio nahi mila.');

    const title = res.title || music.title || '-';
    const uploader = res.author?.nickname || res.author?.unique_id || '-';

    await reply(`🎵 *TikTok Audio*\n\n📝 *Title:* ${title}\n👤 *Author:* ${uploader}\n\n> © ${BOT_NAME}`);

    await conn.sendMessage(from, {
      audio: { url: audioUrl },
      mimetype: 'audio/mpeg',
      fileName: `${title}.mp3`,
    }, { quoted: mek });

    await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
  } catch (e) {
    console.error('❌ Error in .ttaudio:', e);
    await reply(`❌ Audio nahi mila: ${e.message || e}`);
    await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
  }
});

// ---------- instagram ----------
// URL do to seedha download (thumbnail ke saath).
// Search likho to januxyt instagramsearch se pehli reel utha kar
// seedha video bhejo — thumbnail NAHI bhejna.
cmd({
  pattern: 'instagram',
  alias: ['ig', 'igdl', 'insta'],
  desc: 'Download Instagram reel/post or search',
  category: 'download',
  react: '📸',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, react, userConfig }) => {
  try {
    if (!q) return reply('❌ Link ya search query kahan hai?\n\n*Example:*\n.ig https://www.instagram.com/reel/xxxx\n.ig pubg mobile');
    const BOT_NAME = userConfig?.BOT_NAME || config.BOT_NAME || 'ERFAN-MD';
    const isUrl = /^https?:\/\//i.test(q);

    let igUrl = q;
    let searchTitle = null;
    if (!isUrl) {
      const search = await jget('instagramsearch', q);
      const first = search && Array.isArray(search.results) ? search.results[0] : null;
      igUrl = (first && first.url) || search.download;
      searchTitle = first && first.title;
      if (!igUrl) {
        await react('❌');
        return reply('❌ Search se koi reel nahi mili. Doosra keyword try karo.');
      }
    }

    const data = await jget('instagram', igUrl);
    if (!data || !data.download) {
      await react('❌');
      return reply('❌ Instagram video nahi mila. Link check karke dobara try karo.');
    }

    const cleanTitle = String(searchTitle || data.title || '-').replace(/https?:\/\/\S+/g, '').trim() || '-';
    const caption = `📸 *Instagram*\n\n📝 *Title:* ${cleanTitle.slice(0, 200)}\n\n> © ${BOT_NAME}`;
    // URL par thumbnail bhejo, search par seedha video (thumbnail nahi)
    if (isUrl && data.thumbnail) {
      await conn.sendMessage(from, { image: { url: data.thumbnail }, caption }, { quoted: mek });
      await sendUrl(conn, from, mek, data.download, '', 'instagram', 'video', 'video');
    } else {
      await sendUrl(conn, from, mek, data.download, caption, 'instagram', 'video', 'video');
    }
    await react('✅');
  } catch (e) {
    console.error('❌ Error in .instagram:', e);
    await react('❌');
    reply('❌ Instagram video download nahi ho saka. Dobara try karo.');
  }
});

// ---------- fb ----------
const httpAgent = new http.Agent({ keepAlive: true });
const httpsAgent = new https.Agent({ keepAlive: true });

const UA = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36';

const TIMEOUT = 20000;

const api = axios.create({
  timeout: TIMEOUT,
  httpAgent,
  httpsAgent,
});

cmd({
  pattern: 'fb',
  alias: ['facebook'],
  desc: 'Download Facebook videos (HD only)',
  category: 'download',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply, userConfig }) => {
  try {
    if (!q) return reply('📌 Please provide a Facebook video link.');
    if (!q.includes('facebook.com')) return reply('❌ Invalid Facebook link.');

    await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });

    const apiUrl = `https://api-aswin-sparky.koyeb.app/api/downloader/fbdl?url=${encodeURIComponent(q)}`;
    const { data } = await api.get(apiUrl);

    if (!data.status || !data.data || !data.data.high) {
      return reply('❌ Failed to fetch Facebook video. Try another link.');
    }

    const { title, thumbnail, high } = data.data;

    const caption = `🎬 *Facebook Video Downloader*\n\n📖 *Title:* ${title}\n\n🔰 *${userConfig?.CAPTION || 'Powered by ERFAN'}*`;

    await conn.sendMessage(from, {
      video: { url: high },
      caption,
      contextInfo: { mentionedJid: [m.sender] },
    }, { quoted: mek });

    await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
  } catch (e) {
    console.error('Facebook HD Downloader Error:', e);
    reply(`❌ Error occurred: ${e.message}`);
    await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
  }
});

// ---------- ringtone ----------
cmd({
  pattern: 'ringtone',
  alias: ['ringtones', 'ring'],
  desc: 'Get a random ringtone from the API.',
  react: '🎵',
  category: 'fun',
  filename: __filename,
},
async (conn, mek, m, { from, reply, args }) => {
  try {
    const query = args.join(' ');
    if (!query) {
      return reply('Please provide a search query! Example: .ringtone Suna');
    }

    const { data } = await axios.get(`https://www.dark-yasiya-api.site/download/ringtone?text=${encodeURIComponent(query)}`);

    if (!data.status || !data.result || data.result.length === 0) {
      return reply('No ringtones found for your query. Please try a different keyword.');
    }

    const randomRingtone = data.result[Math.floor(Math.random() * data.result.length)];

    await conn.sendMessage(
      from,
      {
        audio: { url: randomRingtone.dl_link },
        mimetype: 'audio/mpeg',
        fileName: `${randomRingtone.title}.mp3`,
      },
      { quoted: m },
    );
  } catch (error) {
    console.error('Error in ringtone command:', error);
    reply('Sorry, something went wrong while fetching the ringtone. Please try again later.');
  }
});
