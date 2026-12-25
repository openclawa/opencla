import { fileURLToPath } from 'url';
import axios from 'axios';
import { cmd } from '../command.js';

const __filename = fileURLToPath(import.meta.url);

const API_BASE = 'https://erfan-api.onrender.com/api/';
const API_KEY = 'erfanbot269374';

async function callApi(api, q) {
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

function matchBlock(m, i) {
    let text = `*${i + 1}. ${m.team1 || ''} vs ${m.team2 || ''}*`;
    const sub = [m.match, m.format, m.series].filter(Boolean).join(' | ');
    if (sub) text += `\n${sub}`;
    if (m.score) text += `\n🏏 ${m.score}`;
    if (m.status) text += `\n${m.status}`;
    if (m.startTime && !m.score) {
        const d = new Date(m.startTime);
        if (!isNaN(d)) text += `\n🕐 ${d.toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })} PKT`;
    }
    if (m.venue) text += `\n📍 ${m.venue}${m.city ? ', ' + m.city : ''}`;
    if (m.id) text += `\n🆔 Match ID: ${m.id}`;
    return text;
}

function listHandler(api, title, emoji, emptyText) {
    return async (conn, mek, m, { reply }) => {
        try {
            const data = await callApi(api, 'live');
            const matches = Array.isArray(data.matches) ? data.matches : [];
            if (!matches.length) return reply(emptyText + '\n\n> *Powered By ERFAN-MD*');
            let text = `${emoji} *${title}*\n📊 *Matches:* ${data.count || matches.length}\n`;
            matches.slice(0, 10).forEach((mm, i) => {
                text += '\n' + matchBlock(mm, i) + '\n';
            });
            text += '\n> *Powered By ERFAN-MD*';
            return reply(text);
        } catch (e) {
            return reply('❌ Could not fetch cricket data right now. Please try again in a moment.');
        }
    };
}

async function scoreHandler(conn, mek, m, { q, reply }) {
    const query = (q || '').trim() || 'live';
    try {
        const data = await callApi('cricketscore', query);
        let text = `🏏 *${data.team1 || 'Team 1'} vs ${data.team2 || 'Team 2'}*`;
        const sub = [data.match, data.format, data.series].filter(Boolean).join(' | ');
        if (sub) text += `\n${sub}`;
        if (data.venue) text += `\n📍 ${data.venue}${data.city ? ', ' + data.city : ''}`;
        if (data.toss) text += `\n🪙 ${data.toss}`;
        const innings = Array.isArray(data.innings) ? data.innings : [];
        if (innings.length) {
            text += '\n';
            innings.forEach((inn) => {
                text += `\n🏏 *${inn.team || ''}* ${inn.runs}/${inn.wickets} (${inn.overs} ov)${inn.declared ? ' dec' : ''}${inn.followOn ? ' f/o' : ''}`;
            });
        }
        if (data.status) text += `\n\n${data.status}`;
        if (data.target) text += `\n🎯 *Target:* ${data.target}`;
        if (data.runsToWin) text += `\n🏃 *Runs to win:* ${data.runsToWin}`;
        if (data.currentRunRate) text += `\n📈 *Current RR:* ${data.currentRunRate}`;
        if (data.requiredRunRate) text += `\n📈 *Required RR:* ${data.requiredRunRate}`;
        const batsmen = Array.isArray(data.batsmen) ? data.batsmen : [];
        batsmen.forEach((b) => {
            text += `\n🏏 *${b.name}* ${b.runs} (${b.balls}) 4s:${b.fours} 6s:${b.sixes} SR:${b.strikeRate}`;
        });
        if (data.bowler) {
            const b = data.bowler;
            text += `\n⚾ *${b.name}* ${b.wickets}/${b.runs} (${b.overs} ov) Econ:${b.economy}`;
        }
        if (data.partnership) text += `\n🤝 *Partnership:* ${data.partnership.runs} (${data.partnership.balls})`;
        if (data.lastWicket) text += `\n☝️ *Last wicket:* ${data.lastWicket}`;
        if (data.recentOvers) text += `\n🔁 *Recent overs:* ${data.recentOvers}`;
        if (data.result) text += `\n🏆 *Result:* ${data.result}`;
        if (data.matchId) text += `\n🆔 Match ID: ${data.matchId}`;
        text += '\n\n> *Powered By ERFAN-MD*';
        return reply(text);
    } catch (e) {
        return reply('❌ Match not found or score unavailable. Try .cricketlive to see live matches, then .cricketscore <team name>.');
    }
}

cmd({
    pattern: 'clive',
    alias: ['cricketlive', 'livematch', 'livecricket', 'cricketmatches'],
    desc: 'Live cricket matches list',
    category: 'cricket',
    react: '🏏',
    use: '.cricketlive',
    filename: __filename,
}, listHandler('cricketlive', 'Live Cricket Matches', '🔴', '❌ No live cricket match right now. Try .cricketrecent or .cricketupcoming.'));

cmd({
    pattern: 'cscore',
    alias: ['cricketscore', 'cricket', 'score', 'livescore'],
    desc: 'Live cricket score dashboard',
    category: 'cricket',
    react: '🏏',
    use: '.cricketscore <team name>',
    filename: __filename,
}, scoreHandler);

cmd({
    pattern: 'crecent',
    alias: ['cricketrecent', 'recentmatch', 'cricketresults'],
    desc: 'Recent cricket match results',
    category: 'cricket',
    react: '🏏',
    use: '.cricketrecent',
    filename: __filename,
}, listHandler('cricketrecent', 'Recent Cricket Results', '🏆', '❌ No recent cricket results found right now.'));

cmd({
    pattern: 'cnext',
    alias: ['cricketupcoming', 'upcomingmatch', 'nextmatch'],
    desc: 'Upcoming cricket matches list',
    category: 'cricket',
    react: '🏏',
    use: '.cricketupcoming',
    filename: __filename,
}, listHandler('cricketupcoming', 'Upcoming Cricket Matches', '📅', '❌ No upcoming cricket matches found right now.'));
