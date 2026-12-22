// ERFAN-MD
import { fileURLToPath } from 'url';
import path from 'path';
import { cmd } from '../command.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const S_WHATSAPP_NET = '@s.whatsapp.net';
const MEX_METADATA_QUERY_ID = '6563316087068696'; // Baileys QueryIds.METADATA

// Invite code -> channel JID. Baileys ka newsletterMetadata() crash karta hai
// kyunke WhatsApp mex ka jawab binary bhejta hai — is liye mex query khud
// bhej ke jawab se ID nikalte hain (binary mein ID plain text mein hoti hai).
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

const ID_USAGE =
    '❌ *Invalid link.*\n\n' +
    '*Examples:*\n' +
    '`.id` — ID of this chat\n' +
    '`.id https://chat.whatsapp.com/xxxxxxxxx` — group ID from link\n' +
    '`.id https://whatsapp.com/channel/xxxxxxxxx` — channel ID from link';

cmd({
  pattern: "id",
  alias: ["newsletter", "cid", "gid", "gcid"],
  react: "📡",
  desc: "Get chat, group or channel ID (plain ID only)",
  category: "whatsapp",
  use: ".id [group link | channel link]",
  filename: __filename
}, async (conn, mek, m, {
  from,
  args,
  q,
  reply
}) => {
  try {
    const input = String(q || '').trim();

    // Bina link ke: current chat ka JID, sirf plain ID.
    if (!input) {
        const jid = from || mek?.key?.remoteJid || m?.chat;
        if (!jid) return reply("❌ Could not get the chat ID.");
        return reply(jid);
    }

    // Channel link: maujooda mex tareeqay se sirf plain newsletter ID.
    const channelMatch = input.match(/whatsapp\.com\/channel\/([\w-]+)/i);
    if (channelMatch) {
        const channelJid = await resolveChannelJid(conn, channelMatch[1]);
        if (!channelJid) return reply("❌ Channel not found or inaccessible.");
        return reply(channelJid);
    }

    // Group invite link: sirf info leni hai, group join bilkul nahi karna.
    // groupGetInviteInfo GroupMetadata deta hai, us ki id group JID hoti hai
    // (paymeg.js mein bhi groupInfo.id hi istemal hota hai).
    const groupMatch = input.match(/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]+)/i);
    if (groupMatch) {
        let groupInfo;
        try {
            groupInfo = await conn.groupGetInviteInfo(groupMatch[1]);
        } catch (e) {
            return reply("❌ Group not found. The link may be invalid or expired.");
        }
        const groupJid = groupInfo?.id;
        if (!groupJid) return reply("❌ Group not found. The link may be invalid or expired.");
        return reply(groupJid.endsWith('@g.us') ? groupJid : groupJid + '@g.us');
    }

    return reply(ID_USAGE);

  } catch (error) {
    console.error("❌ Error in .cid plugin:", error);
    reply("⚠️ An unexpected error occurred.");
  }
});

// ==================== FORWARD COMMAND ====================
// .forward jid1,jid2 — reply to a message to forward it (owner only)

const MAX_TARGETS = 20;
const JID_SUFFIXES = ['@g.us', '@s.whatsapp.net', '@newsletter', '@lid'];

const FORWARD_USAGE =
    '❌ *Usage:* Reply to a message and type:\n' +
    '`.forward jid1,jid2`\n\n' +
    '*Examples:*\n' +
    '`.forward 120363000000000000@g.us`\n' +
    '`.forward 923001234567,120363000000000000@newsletter`\n\n' +
    `You can forward to a maximum of ${MAX_TARGETS} chats at a time.`;

// Ek target ko sahi JID mein badlo, ghalat ho to null.
function normalizeTarget(raw) {
    const value = String(raw || '').trim().replace(/\s+/g, '');
    if (!value) return null;

    for (const suffix of JID_SUFFIXES) {
        if (value.endsWith(suffix)) {
            const user = value.slice(0, -suffix.length);
            // Group/newsletter/user/lid ka hissa sirf number (group mein dash bhi ho sakta hai)
            if (/^\d[\d-]*$/.test(user) && user.replace(/\D/g, '').length >= 5) {
                return value;
            }
            return null;
        }
    }

    // Sirf number diya gaya hai to user JID bana do (+ aur dash hata kar)
    if (/^\+?\d[\d-]*$/.test(value)) {
        const clean = value.replace(/\D/g, '');
        if (clean.length >= 7 && clean.length <= 15) {
            return clean + '@s.whatsapp.net';
        }
    }
    return null;
}

// Quoted message ko asal WAMessage ki surat mein lao.
// Board par m.quoted mein message/key/sender milta hai (del.js, anti-once.js wala structure).
function getQuotedWaMessage(mek, m) {
    const quoted = m?.quoted;
    if (quoted?.message) {
        return {
            key: quoted.key || {
                remoteJid: mek?.key?.remoteJid,
                fromMe: quoted.fromMe || false,
                id: quoted.id,
                participant: quoted.sender
            },
            message: quoted.message
        };
    }
    // Fallback: raw contextInfo se quotedMessage
    const context =
        mek?.message?.extendedTextMessage?.contextInfo ||
        mek?.message?.imageMessage?.contextInfo ||
        mek?.message?.videoMessage?.contextInfo ||
        mek?.message?.documentMessage?.contextInfo;
    if (context?.quotedMessage) {
        return {
            key: {
                remoteJid: mek?.key?.remoteJid,
                fromMe: false,
                id: context.stanzaId,
                participant: context.participant
            },
            message: context.quotedMessage
        };
    }
    return null;
}

// Agar { forward } wala tareeqa fail ho jaye to media download karke bhejo.
async function sendDownloadedFallback(conn, target, m, waMessage) {
    const quoted = m?.quoted;
    if (!quoted || typeof quoted.download !== 'function') {
        throw new Error('Forward failed and media download is not available.');
    }
    const buffer = await quoted.download();
    if (!buffer || !buffer.length) {
        throw new Error('Could not download the media.');
    }
    const content = waMessage.message || {};
    const contextInfo = { isForwarded: true, forwardingScore: 1 };

    if (content.imageMessage) {
        return conn.sendMessage(target, {
            image: buffer,
            caption: content.imageMessage.caption || '',
            contextInfo
        });
    }
    if (content.videoMessage) {
        return conn.sendMessage(target, {
            video: buffer,
            caption: content.videoMessage.caption || '',
            gifPlayback: !!content.videoMessage.gifPlayback,
            contextInfo
        });
    }
    if (content.audioMessage) {
        return conn.sendMessage(target, {
            audio: buffer,
            mimetype: content.audioMessage.mimetype || 'audio/mpeg',
            ptt: !!content.audioMessage.ptt,
            contextInfo
        });
    }
    if (content.documentMessage) {
        return conn.sendMessage(target, {
            document: buffer,
            mimetype: content.documentMessage.mimetype || 'application/octet-stream',
            fileName: content.documentMessage.fileName || 'file',
            caption: content.documentMessage.caption || '',
            contextInfo
        });
    }
    if (content.stickerMessage) {
        return conn.sendMessage(target, { sticker: buffer, contextInfo });
    }
    throw new Error('This message type cannot be forwarded.');
}

cmd({
    pattern: 'forward',
    desc: 'Forward a replied message to one or more chats (owner only)',
    category: 'owner',
    react: '↪️',
    use: '.forward jid1,jid2 (reply to a message)',
    filename: __filename
}, async (conn, mek, m, { q, reply, isCreator, isOwner, isMe }) => {
    try {
        // Sirf owner: arbitrary JIDs par bhejna sab ke liye khula nahi hona chahiye.
        const owner = isCreator || isOwner || isMe || mek?.key?.fromMe;
        if (!owner) {
            return reply('❌ This command is only for the bot owner.');
        }

        const waMessage = getQuotedWaMessage(mek, m);
        if (!waMessage) {
            return reply('❌ Please reply to the message you want to forward.\n\n' + FORWARD_USAGE);
        }

        if (!q || !String(q).trim()) {
            return reply(FORWARD_USAGE);
        }

        const rawTargets = String(q).split(/[,\s]+/).filter(Boolean);
        if (!rawTargets.length) {
            return reply(FORWARD_USAGE);
        }
        if (rawTargets.length > MAX_TARGETS) {
            return reply(`❌ Too many chats. You can forward to a maximum of ${MAX_TARGETS} chats at a time.`);
        }

        const targets = [];
        const invalid = [];
        for (const raw of rawTargets) {
            const jid = normalizeTarget(raw);
            if (jid) {
                if (!targets.includes(jid)) targets.push(jid);
            } else {
                invalid.push(raw);
            }
        }

        if (!targets.length) {
            return reply(
                '❌ No valid JID found' +
                (invalid.length ? `: ${invalid.join(', ')}` : '') +
                '\n\n' + FORWARD_USAGE
            );
        }

        const sent = [];
        const failed = [];
        for (const target of targets) {
            try {
                // Official Baileys tareeqa: asal WAMessage { forward } mein do,
                // forwarded label WhatsApp khud laga deta hai.
                await conn.sendMessage(target, { forward: waMessage });
                sent.push(target);
            } catch (e) {
                try {
                    await sendDownloadedFallback(conn, target, m, waMessage);
                    sent.push(target);
                } catch (e2) {
                    failed.push(`${target} (${e2.message || e.message || 'failed'})`);
                }
            }
        }

        let result = `↪️ *Forwarded to ${sent.length}/${targets.length} chat(s)*`;
        if (sent.length) result += `\n✅ ${sent.join('\n✅ ')}`;
        if (failed.length) result += `\n❌ Failed:\n${failed.join('\n')}`;
        if (invalid.length) result += `\n⚠️ Invalid JID skipped: ${invalid.join(', ')}`;
        return reply(result);
    } catch (error) {
        console.error('Forward command error:', error);
        return reply(`❌ Failed to forward: ${error.message}`);
    }
});
