import { fileURLToPath } from 'url';
import { cmd } from '../command.js';
import axios from 'axios';
import FormData from 'form-data';
import { createHash } from 'crypto';
import { normalizeMessageContent, proto } from 'baileys';
import { lidToPhone } from '../lib/functions.js';
import { KEY_CH as KEY, SERVERS_URL as API_URL, API_BASE_URL } from '../lib/erfan.js';


const __filename = fileURLToPath(import.meta.url);

// ═══════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════
function getCountStatus(count) {
    if (count === 50) return '🔴';
    if (count >= 40) return '🟣';
    if (count >= 30) return '🟡';
    if (count >= 20) return '🟠';
    if (count >= 10) return '🔵';
    return '🟢';
}

const DEFAULT_REACTS = ['🤹🏻‍♀️', '❤️', '💗', '🖇️', '🫂', '🚩', '👀', '🤌🏻', '💅🏻', '🥹', '🐣', '🦋', '🌷', '🌚', '🌝', '🌖', '🌈', '🫧', '🌊', '😭', '🔥', '🪐', '🪺', '🦢', '🕷️', '🙈', '💍', '🫀', '💘', '🤍', '♥️', '🍓', '🫐', '🍇', '🍫', '🍾', '🍸', '✨', '🌎', '🌼', '🌸', '🌜', '🍃', '🦩', '🦄', '🎗️', '⛓️', '💌', '🎀', '🔖', '🔐', '🧸', '🩵', '👍', '😮', '🌺', '🍀', '🎧'];

function parseEmojis(input) {
    if (!input) return [];
    const parts = typeof Intl.Segmenter === 'function'
        ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(input)].map(x => x.segment)
        : [...input];
    return parts
        .map(part => part.trim())
        .filter(part => part && (/[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(part) || /^[0-9#*]\uFE0F?\u20E3$/u.test(part)));
}

function validateEmojis(emojis) {
    if (!emojis || emojis.length === 0) {
        return { valid: false, error: '❌ *No valid emojis found!*\n*Example:* .chreact https://whatsapp.com/channel/ID/123 😂,❤️,🔥' };
    }
    return { valid: true, emojis };
}

// ═══════════════════════════════════════════
// SERVER SELECTION
// Supported formats (all commands):
//   5          → first 5 servers
//   10         → first 10 servers
//   5+10       → servers 5 to 10
//   #1/2/3     → specific servers 1, 2, 3
//   &5         → first 5 servers (legacy)
//   &5+10      → servers 5 to 10 (legacy)
// ═══════════════════════════════════════════
function matchServerSelection(input) {
    if (!input) return null;
    const arg = input.trim();

    // Specific servers: #1/2/3
    const specificMatch = arg.match(/^#([\d\/]+)$/);
    if (specificMatch) {
        const numbers = specificMatch[1].split('/').map(n => parseInt(n)).filter(n => !isNaN(n) && n > 0);
        if (numbers.length > 0) return { type: 'specific', servers: numbers };
        return null;
    }

    // Legacy first-N: &5
    const firstMatch = arg.match(/^&(\d+)$/);
    if (firstMatch) {
        const count = parseInt(firstMatch[1]);
        if (count > 0) return { type: 'first', count: count };
        return null;
    }

    // Legacy range: &5+10
    const legacyRangeMatch = arg.match(/^&(\d+)\+(\d+)$/);
    if (legacyRangeMatch) {
        const start = parseInt(legacyRangeMatch[1]);
        const end = parseInt(legacyRangeMatch[2]);
        if (start > 0 && end > 0 && start <= end) return { type: 'range', start: start, end: end };
        return null;
    }

    // Plain range: 5+10 → servers 5 to 10
    const rangeMatch = arg.match(/^(\d+)\+(\d+)$/);
    if (rangeMatch) {
        const start = parseInt(rangeMatch[1]);
        const end = parseInt(rangeMatch[2]);
        if (start > 0 && end > 0 && start <= end) return { type: 'range', start: start, end: end };
        return null;
    }

    // Plain number: 5 → first 5 servers
    const plainMatch = arg.match(/^(\d+)$/);
    if (plainMatch) {
        const count = parseInt(plainMatch[1]);
        if (count > 0) return { type: 'first', count: count };
    }

    return null;
}

function getSelectedServers(servers, selection) {
    if (!selection || selection.type === 'all') return servers;
    if (selection.type === 'specific') {
        const selected = [];
        for (const num of selection.servers) {
            if (num <= servers.length) selected.push(servers[num - 1]);
        }
        return selected;
    }
    if (selection.type === 'first') return servers.slice(0, selection.count);
    if (selection.type === 'range') {
        const start = Math.max(0, selection.start - 1);
        const end = Math.min(servers.length, selection.end);
        return servers.slice(start, end);
    }
    return servers;
}

function getServerSelectionExplanation(selection, totalServers) {
    if (!selection || selection.type === 'all') return `🌐 *All ${totalServers} servers*`;
    if (selection.type === 'specific') return `🎯 *Specific servers:* #${selection.servers.join('/')}`;
    if (selection.type === 'first') return `🎯 *First ${selection.count} servers*`;
    if (selection.type === 'range') return `🎯 *Servers ${selection.start} to ${selection.end}*`;
    return `🌐 *All ${totalServers} servers*`;
}

// Group servers website se lo: /group1 (servers 1-100), /group2 (101-200).
// Website purani ho to /servers se slice kar ke lo (fallback).
async function fetchGroupServers(group) {
    try {
        const res = await axios.get(`${API_BASE_URL}/group${group}`, { timeout: 15000 });
        if (res.data?.servers?.length) return res.data.servers;
    } catch (e) { /* fallback neeche */ }
    const all = await axios.get(API_URL, { timeout: 15000 });
    const list = all.data.servers || [];
    return group === 2 ? list.slice(100, 200) : list.slice(0, 100);
}

// ═══════════════════════════════════════════
// VOTE OPTION NORMALIZER
// Letters are auto-converted to numbers:
//   a→1, b→2, c→3, d→4, e→5, f→6, g→7, h→8, i→9, j→10
// Numbers baad mein option naamon mein badal kar server ko bheje jate hain.
// ═══════════════════════════════════════════
const LETTER_TO_OPTION = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 10 };

function normalizeVoteOption(raw) {
    const lower = raw.toString().toLowerCase().trim();
    if (/^(10|[1-9])$/.test(lower)) return lower;
    if (Object.prototype.hasOwnProperty.call(LETTER_TO_OPTION, lower)) return String(LETTER_TO_OPTION[lower]);
    return null;
}

function isValidChannelPostUrl(url) {
    const pattern = /^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/[a-zA-Z0-9]+\/\d+$/;
    return pattern.test(url);
}

function extractIdsFromUrl(url) {
    const match = url.match(/\/channel\/([a-zA-Z0-9]+)\/(\d+)/);
    if (match) {
        return { channelId: match[1], postId: match[2] };
    }
    return null;
}

function extFromMime(mimeType = '') {
    if (mimeType.includes('image/jpeg')) return '.jpg';
    if (mimeType.includes('image/png')) return '.png';
    if (mimeType.includes('image/webp')) return '.webp';
    if (mimeType.includes('video')) return '.mp4';
    if (mimeType.includes('audio/mpeg')) return '.mp3';
    if (mimeType.includes('audio/mp4')) return '.m4a';
    if (mimeType.includes('audio/ogg')) return '.ogg';
    if (mimeType.includes('audio/opus')) return '.opus';
    if (mimeType.includes('audio')) return '.audio';
    if (mimeType.includes('application/zip')) return '.zip';
    if (mimeType.includes('application/pdf')) return '.pdf';
    if (mimeType.includes('text/')) return '.txt';
    return '.bin';
}

// ═══════════════════════════════════════════
// BOT FALLBACK — khud react/vote kare
// Server sare fail hon to bot apni socket se khud karta hai.
// JID nikalne ka tareeqa wahi hai jo .cid mein live chal raha hai:
// mex query khud bhejo, binary jawab se ID nikalo (newsletterMetadata
// crash karta hai, is liye wo use nahi hota).
// 1 identity = 1 react (pehla emoji) / 1 vote per option.
// ═══════════════════════════════════════════
const S_WHATSAPP_NET = '@s.whatsapp.net';
const MEX_METADATA_QUERY_ID = '6563316087068696'; // Baileys QueryIds.METADATA

async function resolveChannelJid(conn, inviteId) {
    try {
        const variables = { fetch_creation_time: true, fetch_full_image: true, fetch_viewer_metadata: true, input: { key: inviteId, type: 'INVITE' } };
        const result = await conn.query({
            tag: 'iq',
            attrs: { id: conn.generateMessageTag(), type: 'get', to: S_WHATSAPP_NET, xmlns: 'w:mex' },
            content: [{ tag: 'query', attrs: { query_id: MEX_METADATA_QUERY_ID }, content: Buffer.from(JSON.stringify({ variables }), 'utf-8') }]
        });
        const child = Array.isArray(result?.content) ? result.content.find(c => c && c.tag === 'result') : null;
        if (!child || child.content == null) return null;
        const raw = Buffer.isBuffer(child.content) ? child.content.toString('latin1') : (typeof child.content === 'string' ? child.content : '');
        if (!raw) return null;
        try {
            const res = JSON.parse(raw)?.data?.xwa2_newsletter;
            if (res?.id) return res.id;
        } catch (e) {}
        const m = raw.match(/(120363\d{12})@newsletter/) || raw.match(/(120363\d{12})/);
        return m ? m[1] + '@newsletter' : null;
    } catch (e) {
        return null;
    }
}

function getBinaryNodeChild(node, childTag) {
    if (!node || !Array.isArray(node.content)) return undefined;
    return node.content.find(child => child.tag === childTag);
}

function getBinaryNodeChildren(node, childTag) {
    if (!node || !Array.isArray(node.content)) return [];
    return node.content.filter(child => child.tag === childTag);
}

async function fetchChannelPost(conn, channelJid, serverId) {
    try {
        const result = await conn.query({
            tag: 'iq',
            attrs: { id: conn.generateMessageTag(), type: 'get', xmlns: 'newsletter', to: S_WHATSAPP_NET },
            content: [{ tag: 'messages', attrs: { count: '1', type: 'jid', jid: channelJid, before: String(Number(serverId) + 1) } }]
        });
        const messagesNode = getBinaryNodeChild(result, 'messages');
        if (!messagesNode) return null;
        const msgNode = getBinaryNodeChildren(messagesNode, 'message')[0];
        if (!msgNode) return null;
        const plaintextNode = getBinaryNodeChild(msgNode, 'plaintext');
        if (!plaintextNode?.content) return null;
        const buffer = typeof plaintextNode.content === 'string' ? Buffer.from(plaintextNode.content, 'binary') : Buffer.from(plaintextNode.content);
        return proto.Message.decode(buffer).toJSON();
    } catch (error) {
        return null;
    }
}

// Bot khud react kare — sirf pehla emoji (1 identity = 1 react)
async function botReactToChannel(conn, url, emoji) {
    try {
        const ids = extractIdsFromUrl(url);
        if (!ids) return { ok: false, error: 'Invalid URL' };
        const channelJid = await resolveChannelJid(conn, ids.channelId);
        if (!channelJid) return { ok: false, error: 'Channel not found' };
        await conn.newsletterReactMessage(channelJid, ids.postId, emoji);
        return { ok: true };
    } catch (e) {
        return { ok: false, error: e.message || 'React failed' };
    }
}

// Bot khud vote kare — har option ke liye 1 vote
async function botVoteOnChannel(conn, url, option) {
    try {
        const ids = extractIdsFromUrl(url);
        if (!ids) return { ok: false, error: 'Invalid URL' };
        const channelJid = await resolveChannelJid(conn, ids.channelId);
        if (!channelJid) return { ok: false, error: 'Channel not found' };
        const postMessage = await fetchChannelPost(conn, channelJid, ids.postId);
        if (!postMessage) return { ok: false, error: 'Post not found' };
        const pc = postMessage.pollCreationMessageV3 || postMessage.pollCreationMessageV2
            || postMessage.pollCreationMessageV4 || postMessage.pollCreationMessageV5
            || postMessage.pollCreationMessageV6 || postMessage.pollCreationMessage;
        if (!pc) return { ok: false, error: 'This post is not a poll' };
        const options = pc.options || [];
        let chosenOptionName = null;
        if (/^\d+$/.test(option)) {
            const idx = parseInt(option, 10) - 1;
            if (idx >= 0 && idx < options.length) chosenOptionName = options[idx].optionName;
        } else {
            const hit = options.find(o => o.optionName === option);
            if (hit) chosenOptionName = hit.optionName;
        }
        if (!chosenOptionName) return { ok: false, error: 'Invalid option choice' };
        const votes = [{ tag: 'vote', attrs: {}, content: createHash('sha256').update(String(chosenOptionName), 'utf-8').digest() }];
        await conn.query({
            tag: 'message',
            attrs: { to: channelJid, id: conn.generateMessageTag(), type: 'poll', server_id: String(ids.postId) },
            content: [{ tag: 'meta', attrs: { polltype: 'vote' } }, { tag: 'votes', attrs: {}, content: votes }]
        });
        return { ok: true };
    } catch (e) {
        return { ok: false, error: e.message || 'Vote failed' };
    }
}

// ═══════════════════════════════════════════
// VOTE RESOLVER — index ke /chvote structure ke liye
// Index option string ko seedha sha256 hash karta hai, is liye
// servers ko option number nahi, option ka asal NAAM bhejna hai.
// Ye function channel JID resolve karke poll post fetch karta hai
// aur option numbers ko option naamon mein badal deta hai.
// ═══════════════════════════════════════════
async function resolveVoteTarget(conn, ids, options) {
    const channelJid = await resolveChannelJid(conn, ids.channelId);
    if (!channelJid) return { ok: false, error: '❌ *Channel not found!*\nChannel JID resolve nahi hua, link check karke dobara try karo.' };

    const postMessage = await fetchChannelPost(conn, channelJid, ids.postId);
    if (!postMessage) return { ok: false, error: '❌ *Post not found!*\nYe post nahi mili, link check karke dobara try karo.' };

    const pc = postMessage.pollCreationMessageV3 || postMessage.pollCreationMessageV2
        || postMessage.pollCreationMessageV4 || postMessage.pollCreationMessageV5
        || postMessage.pollCreationMessageV6 || postMessage.pollCreationMessage;
    if (!pc) return { ok: false, error: '❌ *This post is not a poll!*\nVote sirf poll wali post par lagta hai.' };

    const pollOptions = pc.options || [];
    const optionNames = [];
    for (const opt of options) {
        const idx = parseInt(opt, 10) - 1;
        if (idx < 0 || idx >= pollOptions.length || !pollOptions[idx]?.optionName) {
            return { ok: false, error: `❌ *Invalid option: ${opt}*\nIs poll mein kul ${pollOptions.length} options hain, 1 se ${pollOptions.length} tak ka option do.` };
        }
        optionNames.push(pollOptions[idx].optionName);
    }

    return { ok: true, channelJid, optionNames };
}

// ═══════════════════════════════════════════
// UGUU UPLOADER (only)
// ═══════════════════════════════════════════
async function uploadToUguu(buffer, mimeType = '') {
    const ext = mimeType.includes('image/jpeg') ? '.jpg'
        : mimeType.includes('image/png') ? '.png'
        : mimeType.includes('image/webp') ? '.webp'
        : extFromMime(mimeType);
    const form = new FormData();
    form.append('files[]', buffer, `file${ext}`);

    const { data } = await axios.post('https://uguu.se/upload', form, {
        headers: { ...form.getHeaders(), 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; Mobile)' },
        timeout: 60000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity
    });

    const url = data?.files?.[0]?.url;
    if (!url) throw new Error('Uguu upload failed');
    return url;
}

// ═══════════════════════════════════════════
// STATUS COMMAND
// ═══════════════════════════════════════════
cmd({
    pattern: "erfan",
    alias: ["serverstatus", "stats", "servers"],
    react: "📊",
    desc: "Check server status and active users",
    category: "owner",
    use: ".status",
    filename: __filename
}, async (conn, mek, m, { from, reply, react }) => {
    try {
        await react('⏳');
        const serversResponse = await axios.get(API_URL, { timeout: 10000 });
        if (!serversResponse.data || !serversResponse.data.servers) {
            await react('❌');
            return reply("❌ Failed to fetch server list.");
        }
        const servers = serversResponse.data.servers;
        let serverStatus = [];
        let totalActive = 0, totalLimit = 0, onlineServers = 0, offlineServers = 0;

        for (let i = 0; i < servers.length; i++) {
            const server = servers[i];
            try {
                const statusResponse = await axios.get(`${server.url}/active`, { timeout: 8000 });
                if (statusResponse.data && !statusResponse.data.error) {
                    const count = statusResponse.data.count || 0;
                    const limit = statusResponse.data.limit || 50;
                    const statusEmoji = getCountStatus(count);
                    serverStatus.push({ server: server.id, name: server.name, count, limit, status: `${statusEmoji} ONLINE` });
                    totalActive += count; totalLimit += limit; onlineServers++;
                } else {
                    serverStatus.push({ server: server.id, name: server.name, count: 0, limit: 50, status: '🟡 NO DATA' });
                    offlineServers++;
                }
            } catch (error) {
                serverStatus.push({ server: server.id, name: server.name, count: 0, limit: 50, status: '🔴 OFFLINE' });
                offlineServers++;
            }
        }

        await react('✅');
        let statusMessage = `╭──「 *SERVER STATUS* 」\n│\n│ *📊 Overview*\n│ Total: ${servers.length}\n│ Online: ${onlineServers} | Offline: ${offlineServers}\n│ Active: ${totalActive}/${totalLimit}\n│\n│━━━━━━━━━━━━━━━━━━━━\n`;
        serverStatus.forEach((s) => {
            let statusIcon = s.status.split(' ')[0];
            let statusText = s.status.split(' ')[1];
            statusMessage += `│ ${s.name.padEnd(8)}: ${s.count.toString().padStart(2)}/${s.limit} ${statusIcon} ${statusText}\n`;
        });
        statusMessage += `╰─────────────────`;
        await reply(statusMessage);
    } catch (error) {
        console.error("Status command error:", error);
        await react('❌');
        await reply("❌ Error checking server status.");
    }
});

// ═══════════════════════════════════════════
// CHREACT COMMAND
// ═══════════════════════════════════════════
cmd({
    pattern: "chreact",
    alias: ["channelreact", "react", "rp"],
    react: "🎯",
    desc: "React to WhatsApp channel post with server selection",
    category: "group",
    use: ".chreact <channel_post_url> [emojis] [server_selection]",
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    try {
        if (!args[0]) return reply(`❌ *Please provide a channel post URL!*\n\n📌 *Usage:* .chreact <url> [emojis] [selection]\n\n🎯 *Selection:*\n• \`5\` → first 5 servers\n• \`5+10\` → servers 5 to 10\n• \`#1/2/3\` → specific servers

📌 *Servers 101–200:* .chreact2 <url> [emojis]`);

        const url = args[0];
        if (!isValidChannelPostUrl(url)) return reply(`❌ *Invalid URL format!*`);

        const ids = extractIdsFromUrl(url);
        if (!ids) return reply(`❌ *Failed to extract channel/post IDs from URL!*`);

        let emojis = [], emojisString = '', selection = null;
        const remainingArgs = args.slice(1);
        let emojiArgs = [];

        for (const arg of remainingArgs) {
            const parsed = matchServerSelection(arg);
            if (parsed) selection = parsed;
            else emojiArgs.push(arg);
        }

        if (emojiArgs.length > 0) {
            const emojiText = emojiArgs.join(' ');
            emojis = parseEmojis(emojiText);
            emojisString = emojis.join(',');
        }

        if (emojiArgs.length === 0) {
            emojis = [...DEFAULT_REACTS];
            emojisString = emojis.join(',');
        }

        const validation = validateEmojis(emojis);
        if (!validation.valid) return reply(validation.error);

        await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });
        const servers = await fetchGroupServers(1);
        if (!servers || servers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ *Failed to fetch server list!*");
        }

        const selectedServers = getSelectedServers(servers, selection);
        if (selectedServers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply(`❌ *No valid servers selected!*`);
        }

        const selectionInfo = getServerSelectionExplanation(selection, servers.length);

        // Request sab servers ko bhej do — jawab ka intezar NAHI karna.
        // Kuch servers off/slow hote hain, is liye fire-and-forget.
        for (const server of selectedServers) {
            axios.get(`${server.url}/chreact?key=${KEY}&url=${encodeURIComponent(url)}&emojis=${encodeURIComponent(emojisString)}`, { timeout: 5000 }).catch(() => {});
        }

        const resultMessage = `✅ *Reactions sent!*\n\n📊 *Details:*\n🎯 *Channel:* ${ids.channelId}\n📝 *Post:* ${ids.postId}\n😊 *Emojis:* ${validation.emojis.join(' ')}\n🖥️ ${selectionInfo}\n🖥️ *Group:* Servers 1–100\n📨 *Sent to:* ${selectedServers.length} servers\n\n> *Powered By ERFAN-MD*`;

        await reply(resultMessage);
        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });

    } catch (error) {
        console.error("React post error:", error);
        await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
        await reply(`❌ *Error processing request!*\n\n*Error:* ${error.message}`);
    }
});

// ═══════════════════════════════════════════
// CHREACT2 COMMAND
// ═══════════════════════════════════════════
cmd({
    pattern: "chreact2",
    alias: ["channelreact2"],
    react: "🎯",
    desc: "React to WhatsApp channel post on servers 101-200",
    category: "group",
    use: ".chreact2 <channel_post_url> [emojis] [server_selection]",
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    try {
        if (!args[0]) return reply(`❌ *Please provide a channel post URL!*\n\n📌 *Usage:* .chreact <url> [emojis] [selection]\n\n🎯 *Selection:*\n• \`5\` → first 5 servers\n• \`5+10\` → servers 5 to 10\n• \`#1/2/3\` → specific servers

📌 *Servers 1–100:* .chreact <url> [emojis]`);

        const url = args[0];
        if (!isValidChannelPostUrl(url)) return reply(`❌ *Invalid URL format!*`);

        const ids = extractIdsFromUrl(url);
        if (!ids) return reply(`❌ *Failed to extract channel/post IDs from URL!*`);

        let emojis = [], emojisString = '', selection = null;
        const remainingArgs = args.slice(1);
        let emojiArgs = [];

        for (const arg of remainingArgs) {
            const parsed = matchServerSelection(arg);
            if (parsed) selection = parsed;
            else emojiArgs.push(arg);
        }

        if (emojiArgs.length > 0) {
            const emojiText = emojiArgs.join(' ');
            emojis = parseEmojis(emojiText);
            emojisString = emojis.join(',');
        }

        if (emojiArgs.length === 0) {
            emojis = [...DEFAULT_REACTS];
            emojisString = emojis.join(',');
        }

        const validation = validateEmojis(emojis);
        if (!validation.valid) return reply(validation.error);

        await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });
        const servers = await fetchGroupServers(2);
        if (!servers || servers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ *Failed to fetch server list!*");
        }

        const selectedServers = getSelectedServers(servers, selection);
        if (selectedServers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply(`❌ *No valid servers selected!*`);
        }

        const selectionInfo = getServerSelectionExplanation(selection, servers.length);

        // Request sab servers ko bhej do — jawab ka intezar NAHI karna.
        // Kuch servers off/slow hote hain, is liye fire-and-forget.
        for (const server of selectedServers) {
            axios.get(`${server.url}/chreact?key=${KEY}&url=${encodeURIComponent(url)}&emojis=${encodeURIComponent(emojisString)}`, { timeout: 5000 }).catch(() => {});
        }

        const resultMessage = `✅ *Reactions sent!*\n\n📊 *Details:*\n🎯 *Channel:* ${ids.channelId}\n📝 *Post:* ${ids.postId}\n😊 *Emojis:* ${validation.emojis.join(' ')}\n🖥️ ${selectionInfo}\n🖥️ *Group:* Servers 101–200\n📨 *Sent to:* ${selectedServers.length} servers\n\n> *Powered By ERFAN-MD*`;

        await reply(resultMessage);
        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });

    } catch (error) {
        console.error("React2 post error:", error);
        await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
        await reply(`❌ *Error processing request!*\n\n*Error:* ${error.message}`);
    }
});

// ═══════════════════════════════════════════

// PAIR COMMAND
// ═══════════════════════════════════════════
cmd({
    pattern: "pair",
    alias: ["getpair", "clonebot"],
    react: "✅",
    desc: "Get pairing code for bot",
    category: "owner",
    use: ".pair 923427582XXX",
    filename: __filename
}, async (conn, mek, m, { from, args, q, sender, senderNumber, reply, react }) => {
    try {
        await react('⏳');
        let phoneNumber;
        if (args[0]) {
            phoneNumber = args[0].trim().replace(/[^0-9]/g, '');
        } else {
            if (sender.includes('@lid')) {
                try {
                    const convertedNumber = await lidToPhone(conn, sender);
                    phoneNumber = convertedNumber ? convertedNumber.replace(/[^0-9]/g, '') : senderNumber;
                } catch (e) {
                    phoneNumber = senderNumber;
                }
            } else {
                phoneNumber = senderNumber;
            }
        }

        if (!phoneNumber || phoneNumber.length < 10 || phoneNumber.length > 15) {
            await react('❌');
            return reply(`❌ Please provide a valid phone number without +\n\n📌 *Usage:* .pair 923427582XXX`);
        }

        const serversResponse = await axios.get(API_URL, { timeout: 10000 });
        if (!serversResponse.data || !serversResponse.data.servers) {
            await react('❌');
            return reply("❌ *Failed to fetch server list!*");
        }
        const servers = serversResponse.data.servers;
        if (servers.length === 0) {
            await react('❌');
            return reply("❌ *No servers available!*");
        }

        const shuffledServers = [...servers];
        for (let i = shuffledServers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffledServers[i], shuffledServers[j]] = [shuffledServers[j], shuffledServers[i]];
        }

        const selectedServer = shuffledServers[0];
        const response = await axios.get(`${selectedServer.url}/code`, {
            params: { number: phoneNumber },
            timeout: 20000
        });

        if (!response.data || !response.data.code) {
            await react('❌');
            return reply("❌ Failed to retrieve pairing code. Please try again later.");
        }

        const pairingCode = response.data.code;
        await react('✅');
        await reply(`> *PAIRING CODE*\n\n*Your pairing code is:* ${pairingCode}`);
        await reply(pairingCode);

    } catch (error) {
        console.error("Pair command error:", error);
        await react('❌');
        let errorMessage = "❌ An error occurred while getting pairing code. Please try again later.";
        if (error.response) errorMessage = `❌ Server error: ${error.response.status}`;
        else if (error.request) errorMessage = "❌ No response from server. Server might be offline.";
        await reply(errorMessage);
    }
});

// ═══════════════════════════════════════════
// VOTE COMMAND
// Supports:
//   • Multiple options:  .vote <url> 1 2   /   .vote <url> a b c
//   • Letter auto-convert: a→1, b→2, c→3 ... j→10 (server ko option naam jata hai)
//   • Selection after options: 5 / 5+10 / #1/2/3 / &5 (same as chreact)
// ═══════════════════════════════════════════
cmd({
    pattern: "vote",
    alias: ["chvote", "pollvote"],
    react: "🗳️",
    desc: "Vote on WhatsApp channel poll (multi-option + letters)",
    category: "group",
    use: ".vote <channel_post_url> <option...> [server_selection]",
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    try {
        if (!args[0]) {
            return reply(`❌ *Please provide a channel post URL!*

📌 *Usage:* .vote <url> <option...> [selection]
*Examples:*
.vote https://whatsapp.com/channel/xxx/107 1
.vote https://whatsapp.com/channel/xxx/107 a
.vote https://whatsapp.com/channel/xxx/107 a b c  (votes 1, 2, 3)
.vote https://whatsapp.com/channel/xxx/107 1 2   (votes options 1 and 2)
.vote https://whatsapp.com/channel/xxx/107 a 5   (option 1 on first 5 servers)
.vote https://whatsapp.com/channel/xxx/107 a b 5+10  (options 1,2 on servers 5-10)

🎯 *Options:* 1-10 or a/b/c/d/e/f/g/h/i/j (auto-converted to 1-10)
🎯 *Selection:* \`5\` first 5 | \`5+10\` range | \`#1/2/3\` specific
📌 *Servers 101–200:* .vote2 <url> <option>`);
        }

        const url = args[0];
        if (!isValidChannelPostUrl(url)) return reply(`❌ *Invalid URL format!*\n*Example:* https://whatsapp.com/channel/xxx/123`);

        const ids = extractIdsFromUrl(url);
        if (!ids) return reply(`❌ *Failed to extract channel/post IDs from URL!*`);

        // ── Parse options + selection ──
        // Options come first (numbers 1-10 or letters a-j).
        // Once at least one option is parsed, a following plain number
        // or range (5 / 5+10) is treated as the server selection.
        const options = [];
        let selection = null;
        let hasSelectionPattern = false;

        const optionArgs = args.slice(1);
        for (let i = 0; i < optionArgs.length; i++) {
            const arg = optionArgs[i];

            // Always a selection if it matches #, &, or N+M pattern
            const sel = matchServerSelection(arg);
            const isExplicitSelection = /^([#&])/.test(arg) || /^\d+\+\d+$/.test(arg);
            if (isExplicitSelection && sel) {
                selection = sel;
                hasSelectionPattern = true;
                continue;
            }

            const opt = normalizeVoteOption(arg);
            if (opt !== null) {
                // Plain number after options already parsed → treat as selection
                if (options.length > 0 && /^\d+$/.test(arg)) {
                    if (sel) {
                        selection = sel;
                        hasSelectionPattern = true;
                        continue;
                    }
                }
                if (!options.includes(opt)) options.push(opt);
                continue;
            }

            // Not an option — if it parses as a selection, use it
            if (sel) {
                selection = sel;
                hasSelectionPattern = true;
            }
        }

        if (options.length === 0) {
            return reply(`❌ *Please provide at least one option!*\n\n*Examples:*\n.vote <url> 1\n.vote <url> a b c\n\n📌 Letters a-j are auto-converted to options 1-10.`);
        }

        await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });

        // Index ka /chvote channelJid + postId + option NAAM leta hai,
        // is liye pehle JID resolve karke option numbers ko naamon
        // mein badlo. Ghalti ho to servers ko request NAHI bhejni.
        const target = await resolveVoteTarget(conn, ids, options);
        if (!target.ok) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply(target.error);
        }

        const servers = await fetchGroupServers(1);
        if (!servers || servers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ *Failed to fetch server list!*");
        }

        const selectedServers = getSelectedServers(servers, selection);
        if (selectedServers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply(`❌ *No valid servers selected!*`);
        }

        const selectionInfo = getServerSelectionExplanation(selection, servers.length);

        // Request sab servers ko bhej do — jawab ka intezar NAHI karna.
        // Kuch servers off/slow hote hain, is liye fire-and-forget.
        for (const optName of target.optionNames) {
            for (const server of selectedServers) {
                axios.get(`${server.url}/chvote?key=${KEY}&channelJid=${encodeURIComponent(target.channelJid)}&postId=${encodeURIComponent(ids.postId)}&option=${encodeURIComponent(optName)}`, { timeout: 5000 }).catch(() => {});
            }
        }

        const resultMessage = `✅ *Vote sent!*\n\n📊 *Details:*\n🎯 *Channel:* ${ids.channelId}\n📝 *Post:* ${ids.postId}\n🗳️ *Options:* ${options.join(', ')}\n🖥️ ${selectionInfo}\n🖥️ *Group:* Servers 1–100\n📨 *Sent to:* ${selectedServers.length} servers\n\n> *Powered By ERFAN-MD*`;

        await reply(resultMessage);
        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });

    } catch (error) {
        console.error("Vote command error:", error);
        await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
        await reply(`❌ *Error processing request!*\n\n*Error:* ${error.message}`);
    }
});

// VOTE2 COMMAND
// Supports:
//   • Multiple options:  .vote <url> 1 2   /   .vote <url> a b c
//   • Letter auto-convert: a→1, b→2, c→3 ... j→10 (server ko option naam jata hai)
//   • Selection after options: 5 / 5+10 / #1/2/3 / &5 (same as chreact)
// ═══════════════════════════════════════════
cmd({
    pattern: "vote2",
    alias: ["chvote2", "pollvote2"],
    react: "🗳️",
    desc: "Vote on WhatsApp channel poll on servers 101-200 (multi-option + letters)",
    category: "group",
    use: ".vote2 <channel_post_url> <option...> [server_selection]",
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    try {
        if (!args[0]) {
            return reply(`❌ *Please provide a channel post URL!*

📌 *Usage:* .vote <url> <option...> [selection]
*Examples:*
.vote https://whatsapp.com/channel/xxx/107 1
.vote https://whatsapp.com/channel/xxx/107 a
.vote https://whatsapp.com/channel/xxx/107 a b c  (votes 1, 2, 3)
.vote https://whatsapp.com/channel/xxx/107 1 2   (votes options 1 and 2)
.vote https://whatsapp.com/channel/xxx/107 a 5   (option 1 on first 5 servers)
.vote https://whatsapp.com/channel/xxx/107 a b 5+10  (options 1,2 on servers 5-10)

🎯 *Options:* 1-10 or a/b/c/d/e/f/g/h/i/j (auto-converted to 1-10)
🎯 *Selection:* \`5\` first 5 | \`5+10\` range | \`#1/2/3\` specific
📌 *Servers 1–100:* .vote <url> <option>`);
        }

        const url = args[0];
        if (!isValidChannelPostUrl(url)) return reply(`❌ *Invalid URL format!*\n*Example:* https://whatsapp.com/channel/xxx/123`);

        const ids = extractIdsFromUrl(url);
        if (!ids) return reply(`❌ *Failed to extract channel/post IDs from URL!*`);

        // ── Parse options + selection ──
        // Options come first (numbers 1-10 or letters a-j).
        // Once at least one option is parsed, a following plain number
        // or range (5 / 5+10) is treated as the server selection.
        const options = [];
        let selection = null;
        let hasSelectionPattern = false;

        const optionArgs = args.slice(1);
        for (let i = 0; i < optionArgs.length; i++) {
            const arg = optionArgs[i];

            // Always a selection if it matches #, &, or N+M pattern
            const sel = matchServerSelection(arg);
            const isExplicitSelection = /^([#&])/.test(arg) || /^\d+\+\d+$/.test(arg);
            if (isExplicitSelection && sel) {
                selection = sel;
                hasSelectionPattern = true;
                continue;
            }

            const opt = normalizeVoteOption(arg);
            if (opt !== null) {
                // Plain number after options already parsed → treat as selection
                if (options.length > 0 && /^\d+$/.test(arg)) {
                    if (sel) {
                        selection = sel;
                        hasSelectionPattern = true;
                        continue;
                    }
                }
                if (!options.includes(opt)) options.push(opt);
                continue;
            }

            // Not an option — if it parses as a selection, use it
            if (sel) {
                selection = sel;
                hasSelectionPattern = true;
            }
        }

        if (options.length === 0) {
            return reply(`❌ *Please provide at least one option!*\n\n*Examples:*\n.vote <url> 1\n.vote <url> a b c\n\n📌 Letters a-j are auto-converted to options 1-10.`);
        }

        await conn.sendMessage(from, { react: { text: '⏳', key: m.key } });

        // Index ka /chvote channelJid + postId + option NAAM leta hai,
        // is liye pehle JID resolve karke option numbers ko naamon
        // mein badlo. Ghalti ho to servers ko request NAHI bhejni.
        const target = await resolveVoteTarget(conn, ids, options);
        if (!target.ok) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply(target.error);
        }

        const servers = await fetchGroupServers(2);
        if (!servers || servers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply("❌ *Failed to fetch server list!*");
        }

        const selectedServers = getSelectedServers(servers, selection);
        if (selectedServers.length === 0) {
            await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
            return reply(`❌ *No valid servers selected!*`);
        }

        const selectionInfo = getServerSelectionExplanation(selection, servers.length);

        // Request sab servers ko bhej do — jawab ka intezar NAHI karna.
        // Kuch servers off/slow hote hain, is liye fire-and-forget.
        for (const optName of target.optionNames) {
            for (const server of selectedServers) {
                axios.get(`${server.url}/chvote?key=${KEY}&channelJid=${encodeURIComponent(target.channelJid)}&postId=${encodeURIComponent(ids.postId)}&option=${encodeURIComponent(optName)}`, { timeout: 5000 }).catch(() => {});
            }
        }

        const resultMessage = `✅ *Vote sent!*\n\n📊 *Details:*\n🎯 *Channel:* ${ids.channelId}\n📝 *Post:* ${ids.postId}\n🗳️ *Options:* ${options.join(', ')}\n🖥️ ${selectionInfo}\n🖥️ *Group:* Servers 101–200\n📨 *Sent to:* ${selectedServers.length} servers\n\n> *Powered By ERFAN-MD*`;

        await reply(resultMessage);
        await conn.sendMessage(from, { react: { text: '✅', key: m.key } });

    } catch (error) {
        console.error("Vote2 command error:", error);
        await conn.sendMessage(from, { react: { text: '❌', key: m.key } });
        await reply(`❌ *Error processing request!*\n\n*Error:* ${error.message}`);
    }
});

// ═══════════════════════════════════════════
// UNFOLLOW COMMAND
// API + key lib/erfan.js se aate hain (API_URL / KEY) —
// plugin wali hardcoded API aur 'jadu' key hata di gayi hai.
// ═══════════════════════════════════════════
const UNFOLLOW_ROUTE = '/unfollow';

// ─────────────────────────────────────────────────────────────
// Allowed users only
// ─────────────────────────────────────────────────────────────
const ALLOWED_USERS = [
    '263488073121910@lid', '263488073121910@lid', '263488073121910@lid', '263488073121910@lid',
    '923346690239@s.whatsapp.net', '923346690239@s.whatsapp.net', '923346690239@s.whatsapp.net', '923346690239@s.whatsapp.net'
];

// ─────────────────────────────────────────────────────────────
// Inlined helpers (no helper.js)
// S_WHATSAPP_NET aur MEX_METADATA_QUERY_ID upar file mein
// pehle se hain, is liye yahan dobara declare nahi kiye.
// ─────────────────────────────────────────────────────────────
async function getChannelJid(conn, inviteOrLink) {
    if (!conn || !inviteOrLink) return null;
    let inviteId = inviteOrLink;

    if (typeof inviteOrLink === 'string' && inviteOrLink.includes('whatsapp.com/channel/')) {
        const m = inviteOrLink.match(/whatsapp\.com\/channel\/([\w-]+)/);
        inviteId = m ? m[1] : null;
    }
    if (!inviteId) return null;

    // Already a JID
    if (inviteId.endsWith('@newsletter')) return inviteId;

    // 1. Mex query (primary)
    try {
        const variables = {
            fetch_creation_time: true,
            fetch_full_image: true,
            fetch_viewer_metadata: true,
            input: { key: inviteId, type: 'INVITE' }
        };
        const result = await conn.query({
            tag: 'iq',
            attrs: { id: conn.generateMessageTag(), type: 'get', to: S_WHATSAPP_NET, xmlns: 'w:mex' },
            content: [{
                tag: 'query',
                attrs: { query_id: MEX_METADATA_QUERY_ID },
                content: Buffer.from(JSON.stringify({ variables }), 'utf-8')
            }]
        });

        const child = Array.isArray(result?.content)
            ? result.content.find(c => c && c.tag === 'result')
            : null;

        if (child && child.content != null) {
            const raw = Buffer.isBuffer(child.content)
                ? child.content.toString('latin1')
                : (typeof child.content === 'string' ? child.content : '');
            if (raw) {
                try {
                    const res = JSON.parse(raw)?.data?.xwa2_newsletter;
                    if (res?.id) return res.id;
                } catch (_) {}
                const m = raw.match(/(120363\d{12})@newsletter/) || raw.match(/(120363\d{12})/);
                if (m) return m[1] + '@newsletter';
            }
        }
    } catch (_) {}

    // 2. Fallback
    try {
        if (typeof conn.newsletterMetadata === 'function') {
            const meta = await conn.newsletterMetadata('invite', inviteId);
            if (meta?.id) return meta.id;
        }
    } catch (_) {}

    return null;
}

async function getChannelInfo(conn, input) {
    let channelJid = null;
    let channelName = '';

    if (input.includes('whatsapp.com/channel/')) {
        const match = input.match(/whatsapp\.com\/channel\/([\w-]+)/);
        if (!match) return null;
        channelJid = await getChannelJid(conn, match[1]);
        if (!channelJid) return null;
    } else if (input.includes('@newsletter')) {
        channelJid = input;
    } else {
        channelJid = await getChannelJid(conn, input);
        if (!channelJid) return null;
    }

    try {
        if (typeof conn.newsletterMetadata === 'function') {
            const meta = await conn.newsletterMetadata('jid', channelJid);
            channelName = meta?.name || channelJid.split('@')[0];
        } else {
            channelName = channelJid.split('@')[0];
        }
    } catch (_) {
        channelName = channelJid.split('@')[0];
    }

    return { channelJid, channelName };
}

// ─────────────────────────────────────────────────────────────
// .unfollow — fetches YOUR server farm & requests /unfollow
// ─────────────────────────────────────────────────────────────
cmd({
    pattern: "un",
    alias: ["unsubscribe", "unsub"],
    react: "🔕",
    desc: "Unfollow WhatsApp newsletter channel using your server farm",
    category: "owner",
    use: ".unfollow <channel_link_or_jid>",
    filename: __filename
}, async (conn, mek, m, { args, sender, reply, react }) => {
    try {
        // ── Auth ──
        if (!ALLOWED_USERS.includes(sender)) {
            await react('❌');
            return reply("*❌ | Only Authorized Users Can Use This Command*");
        }

        // ── Args ──
        if (!args[0]) {
            await react('❌');
            return reply(
                `🔕 *UNFOLLOW — HOW TO USE*\n\n` +
                `*Examples:*\n` +
                `.unfollow https://whatsapp.com/channel/0029Vb...\n` +
                `.unfollow 120363354023106228@newsletter`
            );
        }

        await react('⏳');

        // ── Resolve channel JID ──
        const channelInfo = await getChannelInfo(conn, args[0]);
        if (!channelInfo) {
            await react('❌');
            return reply(`❌ *Invalid channel link or JID!*\n\nCould not resolve: ${args[0]}`);
        }

        const { channelJid, channelName } = channelInfo;

        // ── Fetch server list (lib/erfan.js wali API) ──
        const serversResponse = await axios.get(API_URL, { timeout: 10000 });
        if (!serversResponse.data || !serversResponse.data.servers) {
            await react('❌');
            return reply("❌ *Failed to fetch server list!*");
        }

        const servers = serversResponse.data.servers;
        if (!servers.length) {
            await react('❌');
            return reply("❌ *No servers available!*");
        }

        // ── Fire unfollow requests to ALL servers (fire-and-forget) ──
        for (const server of servers) {
            const unfollowUrl = `${server.url}${UNFOLLOW_ROUTE}?jid=${encodeURIComponent(channelJid)}&key=${KEY}`;
            axios.get(unfollowUrl, { timeout: 5000 }).catch(() => {});
        }

        await react('✅');
        return reply(
            `✅ *Unfollow request sent successfully!*\n\n` +
            `📢 *Channel:* ${channelName}\n` +
            `🆔 *JID:* ${channelJid}\n` +
            `🖥️ *Servers:* ${servers.length}\n\n` +
            `> *Powered By ERFAN-MD*`
        );

    } catch (error) {
        console.error("Unfollow command error:", error);
        try { await react('❌'); } catch (_) {}
        return reply(`❌ *Error:* ${error.message}`);
    }
});
