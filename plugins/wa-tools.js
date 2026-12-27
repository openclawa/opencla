import { fileURLToPath } from 'url';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);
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
    pattern: 'groups',
    alias: ['mygroups', 'gclist'],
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
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        if (!ctx.q) return ctx.reply('❌ Write the new bio.\n\nExample: `.setbio Erfan MD Bot`');
        await conn.updateProfileStatus(ctx.q);
        return ctx.reply(`✅ Bio updated.\n\n📝 ${ctx.q}` + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not update the bio. Please try again.');
    }
});

cmd({
    pattern: 'sname',
    alias: ['setmyname', 'myname'],
    desc: 'Change bot name',
    category: 'owner',
    react: '✏️',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        if (!ctx.q) return ctx.reply('❌ Write the new name.\n\nExample: `.setmyname Erfan MD`');
        await conn.updateProfileName(ctx.q);
        return ctx.reply(`✅ Name updated to *${ctx.q}*.` + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not update the name. Please try again.');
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
    pattern: 'bio',
    alias: ['getbio'],
    desc: 'Get bio of a number',
    category: 'whatsapp',
    react: '📝',
    filename: __filename
}, async (conn, mek, m, { args, sender, reply }) => {
    try {
        const jid = targetJid(m, args, sender);
        if (!jid) return reply('❌ Give a number.\n\nExample: `.bio 923001234567`');
        const res = await conn.fetchStatus(jid);
        const item = Array.isArray(res) ? res[0] : res;
        const status = item?.status;
        if (!status) return reply(`❌ No bio found for +${jid.split('@')[0]}.`);
        let text = `📝 *Bio*\n▢ Number: *+${jid.split('@')[0]}*\n▢ Bio: ${status}`;
        if (item.setAt) text += `\n▢ Set: ${new Date(item.setAt).toLocaleDateString('en-PK')}`;
        return reply(text + FOOTER);
    } catch (e) {
        return reply('❌ Could not fetch the bio. Please try again.');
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
    pattern: 'cinfo',
    alias: ['chinfo', 'channelinfo'],
    desc: 'Channel name and followers',
    category: 'whatsapp',
    react: '📢',
    filename: __filename
}, async (conn, mek, m, { q, reply }) => {
    try {
        const input = String(q || '').trim();
        if (!input) return reply('❌ Give a channel link.\n\nExample: `.chinfo https://whatsapp.com/channel/xxxx`');
        const link = input.match(/whatsapp\.com\/channel\/([\w-]+)/i);
        const meta = link
            ? await conn.newsletterMetadata('invite', link[1])
            : await conn.newsletterMetadata('jid', input);
        if (!meta?.id) return reply('❌ Channel not found.');
        const name = textOf(meta.name) || textOf(meta.thread_metadata?.name);
        const desc = textOf(meta.description) || textOf(meta.thread_metadata?.description);
        const followers = meta.subscribers ?? meta.subscribers_count ?? meta.thread_metadata?.subscribers_count;
        let text = `📢 *Channel Info*\n▢ Name: *${name || 'Channel'}*\n▢ ID: ${meta.id}`;
        if (followers != null) text += `\n▢ Followers: *${followers}*`;
        if (desc) text += `\n▢ Description: ${desc}`;
        return reply(text + FOOTER);
    } catch (e) {
        return reply('❌ Could not fetch channel info. Check the link and try again.');
    }
});

cmd({
    pattern: 'arch',
    alias: ['archive'],
    desc: 'Archive or unarchive chat',
    category: 'owner',
    react: '🗄️',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const off = String(ctx.args?.[0] || '').toLowerCase() === 'off';
        await conn.chatModify({ archive: !off, lastMessages: lastMessages(mek) }, ctx.from);
        return ctx.reply(off ? '✅ Chat unarchived.' + FOOTER : '✅ Chat archived. Use `.archive off` to bring it back.' + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not archive the chat. Please try again.');
    }
});

cmd({
    pattern: 'pchat',
    alias: ['pinchat'],
    desc: 'Pin or unpin chat',
    category: 'owner',
    react: '📌',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const off = String(ctx.args?.[0] || '').toLowerCase() === 'off';
        await conn.chatModify({ pin: !off }, ctx.from);
        return ctx.reply(off ? '✅ Chat unpinned.' + FOOTER : '✅ Chat pinned. Use `.pinchat off` to unpin.' + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not pin the chat. Please try again.');
    }
});

cmd({
    pattern: 'mchat',
    alias: ['mutechat'],
    desc: 'Mute or unmute chat',
    category: 'owner',
    react: '🔇',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        const arg = String(ctx.args?.[0] || '').toLowerCase();
        if (arg === 'off') {
            await conn.chatModify({ mute: null }, ctx.from);
            return ctx.reply('✅ Chat unmuted.' + FOOTER);
        }
        const hours = Number(arg) > 0 ? Number(arg) : 8;
        await conn.chatModify({ mute: Date.now() + hours * 3600000 }, ctx.from);
        return ctx.reply(`✅ Chat muted for *${hours} hours*. Use \`.mutechat off\` to unmute.` + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not mute the chat. Please try again.');
    }
});

cmd({
    pattern: 'mread',
    alias: ['markread'],
    desc: 'Mark chat as read',
    category: 'owner',
    react: '👁️',
    filename: __filename
}, async (conn, mek, m, ctx) => {
    try {
        if (!isOwner(mek, ctx)) return ctx.reply('❌ Only the owner can use this command.');
        await conn.chatModify({ markRead: true, lastMessages: lastMessages(mek) }, ctx.from);
        return ctx.reply('✅ Chat marked as read.' + FOOTER);
    } catch (e) {
        return ctx.reply('❌ Could not mark the chat as read. Please try again.');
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
