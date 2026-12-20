// ERFAN-MD
import { fileURLToPath } from 'url';
import config from '../config.js';
import { cmd, commands } from '../command.js';
import path from 'path';
import fs from 'fs';
import { runtime } from '../lib/functions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper function for small caps text
const toSmallCaps = (text) => {
    if (!text || typeof text !== 'string') return '';
    const smallCapsMap = {
        'a': 'ᴀ', 'b': 'ʙ', 'c': 'ᴄ', 'd': 'ᴅ', 'e': 'ᴇ', 'f': 'ғ', 'g': 'ɢ', 'h': 'ʜ', 'i': 'ɪ',
        'j': 'ᴊ', 'k': 'ᴋ', 'l': 'ʟ', 'm': 'ᴍ', 'n': 'ɴ', 'o': 'ᴏ', 'p': 'ᴘ', 'q': 'ǫ', 'r': 'ʀ',
        's': 's', 't': 'ᴛ', 'u': 'ᴜ', 'v': 'ᴠ', 'w': 'ᴡ', 'x': 'x', 'y': 'ʏ', 'z': 'ᴢ',
        'A': 'ᴀ', 'B': 'ʙ', 'C': 'ᴄ', 'D': 'ᴅ', 'E': 'ᴇ', 'F': 'ғ', 'G': 'ɢ', 'H': 'ʜ', 'I': 'ɪ',
        'J': 'ᴊ', 'K': 'ᴋ', 'L': 'ʟ', 'M': 'ᴍ', 'N': 'ɴ', 'O': 'ᴏ', 'P': 'ᴘ', 'Q': 'ǫ', 'R': 'ʀ',
        'S': 's', 'T': 'ᴛ', 'U': 'ᴜ', 'V': 'ᴠ', 'W': 'ᴡ', 'X': 'x', 'Y': 'ʏ', 'Z': 'ᴢ'
    };
    return text.split('').map(char => smallCapsMap[char] || char).join('');
};

// Format category with sidebar design from Menu 2
const formatCategory = (category, cmds) => {
    // Filter out commands with empty or undefined patterns
    const validCmds = cmds.filter(cmd => cmd.pattern && cmd.pattern.trim() !== '');

    if (validCmds.length === 0) return ''; // Skip empty categories

    let title = `\n━━━━━『 ${toSmallCaps(category.toUpperCase())} 』━━━━━\n◉\n`;
    let body = validCmds.map(cmd => {
        const commandName = cmd.pattern || '';
        return `◉ ➤ ${toSmallCaps(commandName)}`;
    }).join('\n');
    let footer = `\n◉\n┗━━━━━━━━━━━━━━`;
    return `${title}${body}${footer}`;
};

// Download the menu image ourselves (with a timeout) instead of handing
// the URL straight to Baileys. If the image host is dead / slow / blocked,
// Baileys throws "TypeError: fetch failed" and the whole menu dies.
// Here a bad image only fails this helper, and the menu falls back to text.
async function fetchImageBuffer(url) {
    // Try axios first: on some bot servers Node's built-in fetch (undici)
    // fails with "fetch failed" while axios (http/https) works fine.
    // Dynamic import so a board without axios does not crash the menu.
    try {
        const { default: axios } = await import('axios');
        const res = await axios.get(url, {
            responseType: 'arraybuffer',
            timeout: 15000,
            maxRedirects: 5,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
                'Accept': 'image/*,*/*;q=0.8'
            },
            validateStatus: (s) => s >= 200 && s < 400
        });
        const type = String(res.headers['content-type'] || '').toLowerCase();
        if (type && !type.startsWith('image/') && type !== 'application/octet-stream') {
            throw new Error(`Not an image: ${type}`);
        }
        const buffer = Buffer.from(res.data);
        if (!buffer.length) throw new Error('Empty image');
        if (buffer.length > 10 * 1024 * 1024) throw new Error('Image too large');
        return buffer;
    } catch (axiosErr) {
        if (axiosErr && axiosErr.code !== 'ERR_MODULE_NOT_FOUND' && !/Cannot find (module|package)/i.test(axiosErr.message || '')) {
            throw axiosErr;
        }
        // axios not installed on this board - fall through to fetch.
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            redirect: 'follow',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
                'Accept': 'image/*,*/*;q=0.8'
            }
        });
        if (!res.ok) throw new Error(`Image HTTP ${res.status}`);
        const type = (res.headers.get('content-type') || '').toLowerCase();
        if (type && !type.startsWith('image/') && type !== 'application/octet-stream') {
            throw new Error(`Not an image: ${type}`);
        }
        const buffer = Buffer.from(await res.arrayBuffer());
        if (!buffer.length) throw new Error('Empty image');
        if (buffer.length > 10 * 1024 * 1024) throw new Error('Image too large');
        return buffer;
    } finally {
        clearTimeout(timer);
    }
}

// Read a local menu photo (e.g. lib/ERFAN.jpg). The old menu skipped local
// paths completely, so the lib photo and a config pointing at it never ran.
function readLocalImageBuffer(candidatePath) {
    const tries = path.isAbsolute(candidatePath)
        ? [candidatePath]
        : [
            path.join(__dirname, '..', candidatePath),
            path.join(__dirname, candidatePath),
            path.join(process.cwd(), candidatePath)
        ];
    for (const filePath of [...new Set(tries)]) {
        if (!fs.existsSync(filePath)) continue;
        const buffer = fs.readFileSync(filePath);
        if (!buffer.length) throw new Error(`Empty file: ${filePath}`);
        if (buffer.length > 10 * 1024 * 1024) throw new Error(`Image too large: ${filePath}`);
        const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8;
        const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
        const isGif = buffer.toString('ascii', 0, 3) === 'GIF';
        const isWebp = buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
        if (!isJpg && !isPng && !isGif && !isWebp) {
            throw new Error(`Not a real image file (maybe a Git LFS pointer): ${filePath}`);
        }
        return buffer;
    }
    throw new Error(`File not found: ${candidatePath}`);
}

cmd({
    pattern: "menu",
    alias: ["m", "help", "allmenu","fullmenu"],
    use: '.menu',
    desc: "Show all bot commands",
    category: "main",
    react: "⚡",
    filename: __filename
},
async (conn, mek, m, { from, quoted, body, isCmd, command, args, q, isGroup, sender, senderNumber, botNumber2, botNumber, pushname, isMe, isOwner, groupMetadata, groupName, participants, groupAdmins, isBotAdmins, isAdmins, reply, userConfig }) => {
    try {
        // Show typing presence before processing (never let this break the menu)
        await conn.sendPresenceUpdate('composing', from).catch(() => {});

        // Track patterns we've already listed so the same command
        // never gets printed twice (fixes the "double double" bug)
        const seenPatterns = new Set();

        // Get all unique categories and filter out undefined/null categories
        const categories = [...new Set(Object.values(commands).map(c => c.category))].filter(cat =>
            cat && cat.trim() !== '' && cat !== 'undefined'
        );

        // Organize commands by category, filter out empty categories,
        // and dedupe by pattern so duplicated entries in `commands`
        // don't get listed more than once.
        const categorized = {};
        categories.forEach(cat => {
            const categoryCommands = Object.values(commands).filter(c => c.category === cat);
            const validCommands = categoryCommands.filter(cmd => {
                if (!cmd.pattern || cmd.pattern.trim() === '') return false;
                const key = cmd.pattern.trim().toLowerCase();
                if (seenPatterns.has(key)) return false;
                seenPatterns.add(key);
                return true;
            });
            if (validCommands.length > 0) {
                categorized[cat] = validCommands;
            }
        });

        // Unique command count (based on the same dedupe pass above)
        let totalCommands = seenPatterns.size;

        // Build menu sections - only for categories that have commands
        let menuSections = '';
        for (const [category, cmds] of Object.entries(categorized)) {
            if (cmds && cmds.length > 0) {
                const section = formatCategory(category, cmds);
                if (section !== '') {
                    menuSections += section;
                }
            }
        }

        // Get all values from userConfig with fallback to config
        const BOT_NAME = userConfig?.BOT_NAME || config.BOT_NAME || "Bot";
        const OWNER_NAME = userConfig?.OWNER_NAME || config.OWNER_NAME || "Owner";
        const PREFIX = userConfig?.PREFIX || config.PREFIX || ".";
        const MODE = userConfig?.MODE || config.MODE || "private";
        const VERSION = userConfig?.VERSION || config.VERSION || "1.0.0";
        const DESCRIPTION = userConfig?.DESCRIPTION || config.DESCRIPTION || "";

        // Menu photo chain - try ALL three sources in order, first one that
        // works wins, so one broken source can never kill the menu photo:
        //   1. .botdp wali photo   (userConfig.BOT_IMAGE)
        //   2. lib wali photo      (lib/ERFAN.jpg / ERFAN.png)
        //   3. config wali photo   (config.BOT_IMAGE / BOT_MEDIA_URL,
        //                           link ho ya local path, dono chalenge)
        const imageCandidates = [];
        const seenCandidates = new Set();
        const pushCandidate = (label, val) => {
            if (typeof val !== 'string' || !val.trim()) return;
            const value = val.trim();
            const type = /^https?:\/\//i.test(value) ? 'url' : 'file';
            if (type === 'file' && !/\.(jpe?g|png|webp|gif)$/i.test(value)) return;
            const key = type + ':' + value;
            if (seenCandidates.has(key)) return;
            seenCandidates.add(key);
            imageCandidates.push({ label, type, value });
        };

        // 1. botdp se lagi hui photo
        pushCandidate('botdp (userConfig.BOT_IMAGE)', userConfig?.BOT_IMAGE);
        pushCandidate('botdp (userConfig.BOT_MEDIA_URL)', userConfig?.BOT_MEDIA_URL);

        // 2. lib folder wali default photo
        for (const name of ['ERFAN.jpg', 'ERFAN.png', 'ERFAN.jpeg', 'Erfan.jpg', 'Erfan.png', 'erfan.jpg', 'erfan.png', 'ERFAN-MD.jpg', 'ERFAN-MD.png']) {
            pushCandidate(`lib/${name}`, `lib/${name}`);
        }

        // 3. config wali photo (link ya local path)
        pushCandidate('config.BOT_IMAGE', config.BOT_IMAGE);
        pushCandidate('config.BOT_MEDIA_URL', config.BOT_MEDIA_URL);
        pushCandidate('config.MENU_IMAGE', config.MENU_IMAGE);
        pushCandidate('config.BOT_DP', config.BOT_DP);

        // Main menu text with sidebar design from Menu 2
        let dec = `
  
━━━━━━ 🤖 ʙᴏᴛ ɪɴғᴏ ━━━━━━
◉ 🎉 ${BOT_NAME}
◉ 👑 ${toSmallCaps('Owner')}: ${OWNER_NAME}
◉ 📜 ${toSmallCaps('Commands')}: ${totalCommands}
◉ ⏱️ ${toSmallCaps('Runtime')}: ${runtime(process.uptime())}
◉ 📦 ${toSmallCaps('Prefix')}: ${PREFIX}
◉ ⚙️ ${toSmallCaps('Mode')}: ${MODE}
◉ 🏷️ ${toSmallCaps('Version')}: ${VERSION}
${menuSections}

> ${DESCRIPTION || ''}`;

        const contextInfo = {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: '120363416743041101@newsletter',
                newsletterName: BOT_NAME,
                serverMessageId: 143
            }
        };

        // Try each photo source in order. If every source fails, send the
        // menu as text instead of replying "Error: TypeError: fetch failed".
        let sent = false;
        for (const candidate of imageCandidates) {
            try {
                const imageBuffer = candidate.type === 'url'
                    ? await fetchImageBuffer(candidate.value)
                    : readLocalImageBuffer(candidate.value);
                await conn.sendMessage(from, {
                    image: imageBuffer,
                    caption: dec,
                    contextInfo
                }, { quoted: mek });
                console.log('Menu image source:', candidate.label, candidate.value);
                sent = true;
                break;
            } catch (imgErr) {
                console.log('Menu image failed, trying next:', candidate.label, candidate.value, imgErr?.message || imgErr);
            }
        }

        if (!sent) {
            await conn.sendMessage(from, {
                text: dec,
                contextInfo
            }, { quoted: mek });
        }

    } catch (e) {
        console.log(e);
        reply(`Error: ${e}`);
    }
});
