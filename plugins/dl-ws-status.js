// Erfan MD Commands
// .wastatus <category> — category ke hisaab se random WhatsApp
// status video (30-60 sec) search karke download kar ke bhejta hai.
// Example: .wastatus sad  /  .wastatus islam  /  .wastatus song
import { fileURLToPath } from 'url';
import path from 'path';
import axios from 'axios';
import yts from 'yt-search';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JANUX = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfan-z87baq';

const CATEGORIES = {
  islam: ['new islamic whatsapp status 2026', 'quran recitation status 2025 short', 'islamic reminder status 2026', 'naat status 2026 new', 'jumma mubarak status 2026', 'islamic quotes status 2025', 'allah hu status 2026'],
  sad: ['new sad song whatsapp status 2026', 'sad status 2026 hindi song', 'broken heart status 2025 new song', 'sad urdu poetry status 2026', 'emotional sad status 2026', 'sad shayari status 2025 new', 'alone sad status 2026'],
  song: ['new hindi song whatsapp status 2026', 'latest bollywood song status 2026', 'emraan hashmi song status 2026', 'new punjabi song status 2026', 'trending hindi song status 2025', 'new romantic song status 2026', 'arijit singh new song status 2026'],
  motivation: ['motivation whatsapp status 2026', 'new motivational status 2026', 'success motivation status 2025', 'gym motivation status 2026', 'study motivation status 2026', 'never give up status 2026', 'life motivation status 2025 new'],
  love: ['new love song whatsapp status 2026', 'romantic status 2026 hindi song', 'emraan hashmi romantic song status', 'couple love status 2026', 'new romantic whatsapp status 2025', 'love story song status 2026', 'arijit singh love song status 2026'],
  funny: ['funny whatsapp status 2026', 'new comedy status 2026', 'funny memes status 2026', 'comedy video status 2025 new', 'funny reels status 2026'],
  attitude: ['attitude whatsapp status 2026', 'new attitude status 2026 boy', 'girl attitude status 2026', 'savage attitude status 2025', 'killer attitude status 2026', 'royal attitude status 2026'],
  friendship: ['friendship whatsapp status 2026', 'dosti status 2026 new song', 'best friend status 2026', 'yaari status 2025 new', 'friends forever status 2026'],
  nature: ['nature whatsapp status 2026', 'beautiful nature status 2026 4k', 'rain status 2026 aesthetic', 'sunset status 2026', 'nature aesthetic status 2025 new'],
};

const EMOJIS = {
  islam: '🕌', sad: '😢', song: '🎵', motivation: '💪', love: '❤️',
  funny: '😂', attitude: '😎', friendship: '👬', nature: '🌿',
};

function categoryList() {
  return Object.keys(CATEGORIES)
    .map((c, i) => `${i + 1}. *${c.toUpperCase()}*`)
    .join('\n');
}

cmd({
  pattern: 'wastatus',
  alias: ['wstatus', 'whatsappstatus', 'wsstatus', 'ws'],
  desc: 'Download WhatsApp Status videos by category',
  category: 'download',
  react: '📱',
  filename: __filename,
}, async (conn, mek, m, { from, q, reply }) => {
  try {
    if (!q) {
      return reply(
        `📱 *WHATSAPP STATUS DOWNLOADER*\n━━━━━━━━━━━━━━━━━━━━━\n\n📂 *Available Categories:*\n\n${categoryList()}\n\n━━━━━━━━━━━━━━━━━━━━━\n📝 *Usage:* .wastatus <category>\n📌 *Example:* .wastatus islam\n📌 *Example:* .wastatus sad\n\n> *ERFAN-MD*`
      );
    }

    const category = q.toLowerCase().trim();
    if (!CATEGORIES[category]) {
      return reply(
        `❌ *Invalid Category!*\n\n📂 *Available Categories:*\n\n${categoryList()}\n\n📌 *Example:* .wastatus sad`
      );
    }

    await conn.sendMessage(from, { react: { text: '🔍', key: m.key } });

    const queries = CATEGORIES[category];
    const query = queries[Math.floor(Math.random() * queries.length)];
    let videos = [];
    try {
      const search = await yts(query);
      videos = search.videos || [];
    } catch (_) { /* neeche apni API se search karo */ }
    if (!videos.length) {
      // yt-search khaali de to apni API (januxyt yts) se search karo
      try {
        const { data } = await axios.get(
          JANUX + 'yts?url=' + encodeURIComponent(query) + '&key=' + API_KEY,
          { timeout: 30000 }
        );
        if (data && data.ok && data.download) {
          videos = [{
            title: data.title || query,
            url: data.download,
            thumbnail: data.thumbnail,
            timestamp: data.duration || '-',
            seconds: data.durationSeconds || 30,
            views: data.views || '-',
          }];
        }
      } catch (_) { /* dono fail */ }
    }
    if (!videos.length) {
      return reply('❌ No videos found for this category!');
    }
    const search = { videos };

    // Status ke liye chhoti video (5-60 sec) pehle, warna random
    const fresh = search.videos.filter((v) => !/\byears?\b/i.test(v.ago || '') && !/\b(201\d|202[0-4])\b/.test(v.title || ''));
    const base = fresh.length ? fresh : search.videos;
    const short = base.filter((v) => v.seconds <= 60 && v.seconds >= 5);
    const pool = short.length ? short.slice(0, 10) : base.filter((v) => !v.seconds || v.seconds <= 180).slice(0, 15);
    const video = pool[Math.floor(Math.random() * pool.length)];
    const emoji = EMOJIS[category] || '📱';

    await conn.sendMessage(from, {
      image: { url: video.thumbnail },
      caption: `${emoji} *WHATSAPP STATUS*\n━━━━━━━━━━━━━━━━━━━━━\n\n🎬 *Title:* ${video.title}\n\n⏰ *Duration:* ${video.timestamp}\n👁️ *Views:* ${video.views}\n📁 *Category:* ${category.toUpperCase()}\n\n⏳ *Downloading, please wait...*\n\n> *ERFAN-MD*`,
    }, { quoted: mek });

    await conn.sendMessage(from, { react: { text: '⬇️', key: m.key } });

    // Download apni API (januxyt ytmp4) se — ek video fail ho to
    // doosri video try karo (kul 3 videos tak)
    let data = null;
    let chosen = video;
    const tries = [video, ...pool.filter((v) => v.url !== video.url)].slice(0, 3);
    for (const cand of tries) {
      try {
        const res = await axios.get(
          JANUX + 'ytmp4?url=' + encodeURIComponent(cand.url) + '&key=' + API_KEY,
          { timeout: 60000 }
        );
        if (res.data && res.data.ok && res.data.download) {
          data = res.data;
          chosen = cand;
          break;
        }
      } catch (_) { /* agli video try karo */ }
    }
    if (!data) {
      throw new Error('Failed to fetch download link from API');
    }

    await conn.sendMessage(from, {
      video: { url: data.download },
      mimetype: 'video/mp4',
      fileName: `${category}_status_${Date.now()}.mp4`,
      caption: `${emoji} *${category.toUpperCase()} STATUS*\n━━━━━━━━━━━━━━━━━━━━━\n\n🎬 *${data.title || chosen.title}*\n⏰ *Duration:* ${chosen.timestamp}\n📁 *Category:* ${category.toUpperCase()}\n\n✅ *Download Complete!*\n\n> *ERFAN-MD*`,
    }, { quoted: mek });

    await conn.sendMessage(from, { react: { text: '✅', key: m.key } });
  } catch (e) {
    console.error('❌ Error in .wastatus command:', e);
    await reply(`⚠️ *Something went wrong!*\n\n*Error:* ${e.message}\n\n🔄 *Please try again with a different category.*\n\n> *ERFAN-MD*`);
    await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
  }
});
