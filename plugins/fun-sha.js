// ERFAN-MD
import { fileURLToPath } from 'url';
import path from 'path';
import axios from 'axios';
import { cmd } from '../command.js';
import { gifToVideo } from '../lib/fetchgif.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// ERFAN-MD

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfanbot269374';

async function getReactionVideo() {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const { data } = await axios.get(API_BASE + 'animegif?q=hug&key=' + API_KEY, { timeout: 90000 });
            const gifUrl = data && (data.download || data.thumbnail);
            if (!gifUrl) throw new Error('GIF not found');
            const res = await axios.get(gifUrl, {
                responseType: 'arraybuffer',
                timeout: 60000,
                headers: { 'User-Agent': 'ErfanMD/1.0 (https://erfanmd.com)' }
            });
            return await gifToVideo(Buffer.from(res.data));
        } catch (e) {
            lastErr = e;
        }
    }
    throw lastErr || new Error('GIF not found');
}

// ═══════════════════════════════════════════════════════════
// MARIGE
// ═══════════════════════════════════════════════════════════
cmd({
    pattern: "marige",
    alias: ["shadi", "marriage", "wedding"],
    desc: "Randomly pairs two users for marriage with a wedding GIF",
    react: "💍",
    category: "fun",
    filename: __filename
}, async (conn, mek, store, { isGroup, reply, sender }) => {
    try {
        if (!isGroup) return reply("❌ This command can only be used in groups!");

        // Get group metadata properly
        const groupMetadata = await conn.groupMetadata(mek.chat);
        const participants = groupMetadata.participants.map(user => user.id);

        // Filter out the sender and bot number
        const botNumber = conn.user.id.split(':')[0] + '@s.whatsapp.net';
        const eligibleParticipants = participants.filter(id => id !== sender && id !== botNumber);

        if (eligibleParticipants.length < 1) {
            return reply("❌ Not enough participants to perform a marriage!");
        }

        // Select random partner
        const randomIndex = Math.floor(Math.random() * eligibleParticipants.length);
        const randomPair = eligibleParticipants[randomIndex];

        const videoBuffer = await getReactionVideo();

        const message = `💍 *Shadi Mubarak!* 💒\n\n👰 @${sender.split("@")[0]} + 🤵 @${randomPair.split("@")[0]}\n\nMay you both live happily ever after! 💖`;

        await conn.sendMessage(
            mek.chat,
            {
                video: videoBuffer,
                caption: message,
                gifPlayback: true,
                mentions: [sender, randomPair]
            },
            { quoted: mek }
        );
    } catch (error) {
        console.error("❌ Error in .marige command:", error);
        reply("❌ *Error in .marige command:*\n" + error.message);
    }
});
