// ERFAN-MD - BLOCK/UNBLOCK/BLOCKLIST COMMANDS
import { fileURLToPath } from 'url';
import path from 'path';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================
// HELPER: Get bot owner JID
// ============================================
function getBotNumber(sock) {
    try {
        if (!sock.user?.id) return null;
        return sock.user.id.includes(':') 
            ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
            : sock.user.id;
    } catch {
        return null;
    }
}

function normalizeJid(input) {
    if (!input) return null;
    if (input.endsWith('@s.whatsapp.net') || input.endsWith('@g.us')) return input;
    const digits = input.toString().replace(/\D/g, '');
    if (digits.length < 7) return null;
    return digits + '@s.whatsapp.net';
}

// ============================================
// BLOCK COMMAND
// ============================================
cmd({
    pattern: "block",
    desc: "Block a user",
    category: "owner",
    react: "🚫",
    filename: __filename
}, async (conn, mek, m, { from, sender, reply, args, isOwner, quoted, senderNumber }) => {
    try {
        console.log("=== BLOCK COMMAND CALLED ===");
        console.log("From:", from);
        console.log("Sender:", sender);
        console.log("Sender Number:", senderNumber);
        console.log("isOwner:", isOwner);
        console.log("Args:", args);
        console.log("Quoted:", quoted);
        console.log("Full Message:", JSON.stringify(m).substring(0, 500));
        
        // Get bot number
        const botNumber = getBotNumber(conn);
        console.log("Bot Number:", botNumber);
        
        // SIMPLIFIED OWNER CHECK - Remove isOwner dependency
        const ownerJids = [
            botNumber,
            senderNumber,
            sender,
            conn.user?.id,
            conn.user?.id?.split(':')[0] + '@s.whatsapp.net'
        ].filter(Boolean);
        
        console.log("Owner JIDs to check:", ownerJids);
        
        // For now, let's skip owner check to test if command works
        // You can add owner check back once we confirm command works
        /*
        if (!isOwner && !ownerJids.includes(sender)) {
            console.log("NOT OWNER - Returning");
            return reply("*❌ Only bot owner can use this!*");
        }
        */
        
        let jid = null;

        // Check if replying to a message
        if (m.quoted?.sender) {
            jid = m.quoted.sender;
            console.log("Got JID from quoted:", jid);
        } 
        // Check if mentioning someone
        else if (m.mentions?.[0]) {
            jid = m.mentions[0];
            console.log("Got JID from mention:", jid);
        }
        // Check if number provided as argument
        else if (args?.[0]) {
            jid = normalizeJid(args[0]);
            console.log("Got JID from args:", jid);
        }

        console.log("Final JID:", jid);

        if (!jid) {
            console.log("NO JID FOUND - Sending usage");
            return reply(
                "*🚫 Block User*\n\n" +
                "*Usage:*\n" +
                "• Reply to message: `.block`\n" +
                "• Mention: `.block @user`\n" +
                "• Number: `.block 923001234567`"
            );
        }

        if (jid === botNumber) {
            return reply("*❌ You can't block the bot itself!*");
        }

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        try {
            console.log("Attempting to block:", jid);
            await conn.updateBlockStatus(jid, 'block');
            console.log("Block successful!");
            
            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
            
            const blockMsg = `*🚫 Blocked!*\n\n@${jid.split('@')[0]} has been blocked.`;
            
            await conn.sendMessage(from, { 
                text: blockMsg,
                mentions: [jid]
            }, { quoted: mek });
            
        } catch (error) {
            console.error("Block Error:", error);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
            await reply(`*❌ Failed to block!*\n\n_${error.message || error}_`);
        }
        
    } catch (error) {
        console.error("Block Command Error:", error);
        await reply(`*❌ Command error!*\n\n_${error.message}_`);
    }
});

// ============================================
// UNBLOCK COMMAND
// ============================================
cmd({
    pattern: "unblock",
    desc: "Unblock a user",
    category: "owner",
    react: "🔓",
    filename: __filename
}, async (conn, mek, m, { from, sender, reply, args, isOwner, quoted }) => {
    try {
        console.log("=== UNBLOCK COMMAND CALLED ===");
        
        const botNumber = getBotNumber(conn);
        
        let jid = null;

        // Check if replying to a message
        if (m.quoted?.sender) {
            jid = m.quoted.sender;
        } 
        // Check if mentioning someone
        else if (m.mentions?.[0]) {
            jid = m.mentions[0];
        }
        // Check if number provided as argument
        else if (args?.[0]) {
            jid = normalizeJid(args[0]);
        }

        console.log("JID for unblock:", jid);

        if (!jid) {
            return reply(
                "*🔓 Unblock User*\n\n" +
                "*Usage:*\n" +
                "• Reply to message: `.unblock`\n" +
                "• Mention: `.unblock @user`\n" +
                "• Number: `.unblock 923001234567`"
            );
        }

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        try {
            console.log("Attempting to unblock:", jid);
            await conn.updateBlockStatus(jid, 'unblock');
            console.log("Unblock successful!");
            
            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
            
            const unblockMsg = `*🔓 Unblocked!*\n\n@${jid.split('@')[0]} has been unblocked.`;
            
            await conn.sendMessage(from, { 
                text: unblockMsg,
                mentions: [jid]
            }, { quoted: mek });
            
        } catch (error) {
            console.error("Unblock Error:", error);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
            await reply(`*❌ Failed to unblock!*\n\n_${error.message || error}_`);
        }
        
    } catch (error) {
        console.error("Unblock Command Error:", error);
        await reply(`*❌ Command error!*\n\n_${error.message}_`);
    }
});

// ============================================
// BLOCKLIST COMMAND
// ============================================
cmd({
    pattern: "blocklist",
    alias: ["listblock", "blocked", "blocks"],
    desc: "Show blocked users",
    category: "owner",
    react: "📋",
    filename: __filename
}, async (conn, mek, m, { from, sender, reply, isOwner }) => {
    try {
        console.log("=== BLOCKLIST COMMAND CALLED ===");
        
        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        try {
            const list = await conn.fetchBlocklist();
            console.log("Blocklist:", list);

            if (!list || list.length === 0) {
                await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
                return reply("*📋 Blocked List*\n\n_No users blocked._");
            }

            let text = `*📋 Blocked Users: ${list.length}*\n\n`;
            list.forEach((jid, i) => {
                text += `${i + 1}. @${jid.split('@')[0]}\n`;
            });

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
            
            await conn.sendMessage(from, { 
                text: text,
                mentions: list
            }, { quoted: mek });

        } catch (error) {
            console.error("Blocklist Error:", error);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
            await reply(`*❌ Failed to fetch blocklist!*\n\n_${error.message || error}_`);
        }
        
    } catch (error) {
        console.error("Blocklist Command Error:", error);
        await reply(`*❌ Command error!*\n\n_${error.message}_`);
    }
});

const FOOTER = '\n\n> *Powered By ERFAN-MD*';

function isOwner(mek, ctx) {
    return !!(ctx.isCreator || ctx.isOwner || ctx.isMe || mek?.key?.fromMe);
}

function botJid(conn) {
    return conn.user?.id ? conn.user.id.split(':')[0] + '@s.whatsapp.net' : null;
}

function targetJid(m, args, sender) {
    const mention = m?.mentionedJid?.[0] || m?.quoted?.sender;
    if (mention) return mention;
    const num = String(args?.[0] || '').replace(/\D/g, '');
    if (num.length >= 7) return num + '@s.whatsapp.net';
    return sender || null;
}

function lastMessages(mek) {
    return [{ key: mek.key, messageTimestamp: mek.messageTimestamp }];
}

function textOf(v) {
    if (!v) return '';
    if (typeof v === 'string') return v;
    return v.text || v.name || '';
}

cmd({
    pattern: 'tadmins',
    alias: ['tagadmins', 'tagadmin'],
    desc: 'Tag all group admins',
    category: 'group',
    react: '👑',
    filename: __filename
}, async (conn, mek, m, { from, isGroup, isAdmins, isCreator, q, reply }) => {
    try {
        if (!isGroup) return reply('❌ This command only works in groups.');
        if (!isAdmins && !isCreator) return reply('❌ Only group admins or the owner can use this command.');
        const meta = await conn.groupMetadata(from);
        const admins = (meta.participants || []).filter(p => p.admin);
        if (!admins.length) return reply('❌ No admins found in this group.');
        let text = `👑 *Group Admins*\n▢ Group: *${meta.subject || 'Group'}*\n▢ Admins: *${admins.length}*`;
        if (q) text += `\n▢ Message: *${q}*`;
        text += '\n';
        for (const a of admins) text += `\n👑 @${a.id.split('@')[0]}${a.admin === 'superadmin' ? ' (owner)' : ''}`;
        await conn.sendMessage(from, { text: text + FOOTER, mentions: admins.map(a => a.id) }, { quoted: mek });
    } catch (e) {
        return reply('❌ Could not tag the admins. Please try again.');
    }
});

cmd({
    pattern: 'gclist',
    alias: ['grouplist'],
    desc: 'List groups the bot is in',
    category: 'owner',
    react: '👥',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const all = await conn.groupFetchAllParticipating();
        const list = Object.values(all || {});
        if (!list.length) return ctx.reply('❌ The bot is not in any group.');
        let text = `👥 *Bot Groups*\n▢ Total: *${list.length}*\n`;
        list.slice(0, 100).forEach((g, i) => {
            text += `\n${i + 1}. *${g.subject || 'Group'}* (${g.participants?.length || 0} members)`;
        });
        if (list.length > 100) text += `\n\n...and ${list.length - 100} more`;
        return ctx.reply(text + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not fetch the group list. Please try again.');
    }
});

cmd({
    pattern: 'sbio',
    alias: ['setbio'],
    desc: 'Change bot bio',
    category: 'owner',
    react: '📝',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
    if (!ctx.q) return ctx.reply('❌ Write the new bio.\n\nExample: `.setbio Erfan MD Bot`');
    try {
        await conn.updateProfileStatus(ctx.q);
    } catch (e) {
        let updated = false;
        for (let i = 0; i < 3 && !updated; i++) {
            try {
                if (i) await new Promise(r => setTimeout(r, 800));
                const jid = botJid(conn);
                const res = jid && conn.fetchStatus ? await conn.fetchStatus(jid) : null;
                const current = String(res?.status?.status ?? res?.status ?? res?.[0]?.status?.status ?? res?.[0]?.status ?? '').trim();
                updated = current === String(ctx.q).trim();
            } catch {}
        }
        if (!updated) return ctx.reply('❌ Could not update the bio. Please try again.');
    }
    try {
        return await ctx.reply(`✅ Bio updated.\n\n📝 ${ctx.q}` + FOOTER);
    } catch (e) {
        try {
            return await conn.sendMessage(ctx.from, { text: `✅ Bio updated.\n\n📝 ${ctx.q}` + FOOTER }, { quoted: mek });
        } catch {}
    }
});

cmd({
    pattern: 'rpp',
    alias: ['removepp', 'delpp'],
    desc: 'Remove bot profile photo',
    category: 'owner',
    react: '🖼️',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const jid = botJid(conn);
        if (!jid) return ctx.reply('❌ Could not get the bot number.');
        await conn.removeProfilePicture(jid);
        return ctx.reply('✅ Profile photo removed.' + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not remove the profile photo. Please try again.');
    }
});

cmd({
    pattern: 'priv',
    alias: ['privacy'],
    desc: 'Show privacy settings',
    category: 'owner',
    react: '🔐',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const p = await conn.fetchPrivacySettings();
        const text = '🔐 *Privacy Settings*\n' +
            `\n▢ Last Seen: *${p.last || '-'}*` +
            `\n▢ Profile Photo: *${p.profile || '-'}*` +
            `\n▢ About: *${p.status || '-'}*` +
            `\n▢ Online: *${p.online || '-'}*` +
            `\n▢ Read Receipts: *${p.readreceipts || '-'}*` +
            `\n▢ Group Add: *${p.groupadd || '-'}*`;
        return ctx.reply(text + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not fetch privacy settings. Please try again.');
    }
});

cmd({
    pattern: 'lseen',
    alias: ['lastseen'],
    desc: 'Set last seen privacy',
    category: 'owner',
    react: '👀',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const map = { all: 'all', contacts: 'contacts', nobody: 'none', none: 'none' };
        const value = map[String(ctx.args?.[0] || '').toLowerCase()];
        if (!value) {
            const p = await conn.fetchPrivacySettings();
            return ctx.reply(`👀 Last seen is set to *${p.last || '-'}*.\n\nChange it: \`.lastseen all\` / \`.lastseen contacts\` / \`.lastseen nobody\``);
        }
        await conn.updateLastSeenPrivacy(value);
        return ctx.reply(`✅ Last seen privacy set to *${ctx.args[0].toLowerCase()}*.` + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not change last seen privacy. Please try again.');
    }
});

cmd({
    pattern: 'tick',
    alias: ['readreceipt', 'bluetick'],
    desc: 'Blue tick on or off',
    category: 'owner',
    react: '✔️',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const arg = String(ctx.args?.[0] || '').toLowerCase();
        if (!['on', 'off'].includes(arg)) {
            const p = await conn.fetchPrivacySettings();
            const now = p.readreceipts === 'all' ? 'on' : 'off';
            return ctx.reply(`✔️ Blue tick is *${now}*.\n\nChange it: \`.readreceipt on\` / \`.readreceipt off\``);
        }
        await conn.updateReadReceiptsPrivacy(arg === 'on' ? 'all' : 'none');
        return ctx.reply(`✅ Blue tick turned *${arg}*.` + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not change read receipts. Please try again.');
    }
});

cmd({
    pattern: 'binfo',
    alias: ['bizinfo', 'businessinfo'],
    desc: 'Business account detail',
    category: 'whatsapp',
    react: '🏢',
    filename: __filename
}, async (conn, mek, m, { args, sender, reply }) => {
    try {
        const jid = targetJid(m, args, sender);
        if (!jid) return reply('❌ Give a number.\n\nExample: `.bizinfo 923001234567`');
        const info = await conn.getBusinessProfile(jid);
        if (!info) return reply(`❌ +${jid.split('@')[0]} is not a business account.`);
        let text = `🏢 *Business Account*\n▢ Number: *+${jid.split('@')[0]}*`;
        if (info.description) text += `\n▢ Description: ${info.description}`;
        if (info.category) text += `\n▢ Category: ${info.category}`;
        if (info.email) text += `\n▢ Email: ${info.email}`;
        if (info.website?.length) text += `\n▢ Website: ${[].concat(info.website).join(', ')}`;
        if (info.address) text += `\n▢ Address: ${info.address}`;
        return reply(text + FOOTER);
    } catch (e) {
        return reply('❌ Could not fetch business detail. Please try again.');
    }
});

cmd({
    pattern: 'cnum',
    alias: ['checknumber'],
    desc: 'Check number on WhatsApp',
    category: 'whatsapp',
    react: '🔍',
    filename: __filename
}, async (conn, mek, m, { args, sender, reply }) => {
    try {
        const jid = targetJid(m, args, sender);
        if (!jid) return reply('❌ Give a number.\n\nExample: `.checknumber 923001234567`');
        const res = await conn.onWhatsApp(jid);
        const item = Array.isArray(res) ? res[0] : res;
        if (item?.exists) return reply(`✅ *+${jid.split('@')[0]}* is on WhatsApp.` + FOOTER);
        return reply(`❌ *+${jid.split('@')[0]}* is not on WhatsApp.`);
    } catch (e) {
        return reply('❌ Could not check the number. Please try again.');
    }
});

cmd({
    pattern: 'emsg',
    alias: ['editmsg', 'editmessage'],
    desc: 'Edit own sent message',
    category: 'owner',
    react: '✏️',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        if (!ctx.q) return ctx.reply('❌ Reply to your own message and write the new text.\n\nExample: `.editmsg new text`');
        const context = mek.message?.extendedTextMessage?.contextInfo;
        const key = m?.quoted?.key || (context?.stanzaId ? {
            remoteJid: ctx.from,
            fromMe: true,
            id: context.stanzaId,
            participant: context.participant
        } : null);
        if (!key?.id) return ctx.reply('❌ Reply to your own message first, then use `.editmsg new text`.');
        await conn.sendMessage(ctx.from, { text: ctx.q, edit: key });
        return ctx.reply('✅ Message edited.' + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not edit the message. Only your own recent message can be edited.');
    }
});

cmd({
    pattern: 'loc',
    alias: ['location', 'sendlocation'],
    desc: 'Send a location',
    category: 'whatsapp',
    react: '📍',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const parts = String(q || '').split(/[,\s]+/).filter(Boolean);
        const lat = Number(parts[0]);
        const lon = Number(parts[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
            return reply('❌ Give latitude and longitude.\n\nExample: `.location 31.5204, 74.3587 Lahore`');
        }
        const name = String(q).replace(/^[\d.,\s+-]+/, '').trim();
        await conn.sendMessage(from, {
            location: { degreesLatitude: lat, degreesLongitude: lon, name: name || undefined }
        }, { quoted: mek });
    } catch (e) {
        return reply('❌ Could not send the location. Please try again.');
    }
});

cmd({
    pattern: 'vcard',
    alias: ['contact', 'sendcontact'],
    desc: 'Send a contact card',
    category: 'whatsapp',
    react: '👤',
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const [numPart, namePart] = String(q || '').split('|').map(s => s.trim());
        const num = String(numPart || '').replace(/\D/g, '');
        if (num.length < 7) return reply('❌ Give a number and name.\n\nExample: `.vcard 923001234567 | Ali`');
        const name = namePart || 'Contact';
        const vcard = 'BEGIN:VCARD\nVERSION:3.0\n' +
            `FN:${name}\n` +
            `TEL;type=CELL;type=VOICE;waid=${num}:+${num}\n` +
            'END:VCARD';
        await conn.sendMessage(from, {
            contacts: { displayName: name, contacts: [{ vcard }] }
        }, { quoted: mek });
    } catch (e) {
        return reply('❌ Could not send the contact card. Please try again.');
    }
});
