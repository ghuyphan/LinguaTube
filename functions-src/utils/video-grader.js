import catalog from '../data/video-grading-catalog.mjs';
import { labelToTier, scoreToLevelLabel } from '../data/video-info-db.js';
import { estimateTranscriptLevel } from './level-estimator.js';

const normalize = text => text.toLowerCase().replace(/[\s~～〜。、・·….,，?？！!:：;；"“”‘’'()[\]{}（）【】+＋\-－_/／|#\x60]+/g, '');
const pos = token => (token.partOfSpeech || '').toLowerCase();
const NOUN_POS = new Set(['n', 'nn', 'nns', 'nnp', 'nnps', 'nng', 'nnb', 'np', 'nr', 'ns', 'nt', 'nz', 'noun', 'propernoun', 'pronoun', 'prp', 'r']);
const VI_NOUN_POS = new Set(['n', 'nc', 'nu', 'np', 'noun', 'propernoun', 'pronoun', 'p', 'prp', 'classifier']);
const ADJ_POS = new Set(['a', 'ad', 'an', 'adj', 'adjective', 'jj', 'jjr', 'jjs', 'va']);
const ZH_MEASURES = new Set('个 位 本 张 件 条 只 辆 间 块 元 斤 次 遍 天 年 月 点 分 种 些 杯 瓶 碗 双 把 台 家 门 首 岁'.split(' '));
const ZH_TIMES = new Set('今天 明天 昨天 现在 以后 以前 时候 小时 分钟 星期 周 早上 晚上 中午 下午 上午 刚才 去年 明年 今年 三天 两天 一年 两年 三年'.split(' '));
const ZH_NUM_RE = /^[零一二两三四五六七八九十百千万亿\d]+$/;
const ASCII_WORD_RE = /^[a-z]+$/;
const JA_AMBIGUOUS_ENDINGS = new Set(['れる', 'とく', 'どく', 'だら', 'だり', 'たり', 'たら']);
const EN_PHRASAL_BLOCKERS = new Set('to in on at for with from by of and or but that which who when if because'.split(' '));
const EN_DUAL_PREPOSITIONS = new Set('on in for with to from into through after about over'.split(' '));
const EN_CLAUSE_END_FOLLOWERS = new Set('and or but so then now too again'.split(' '));
const EN_MODAL_WORDS = new Set(['can', 'will', 'could', 'would', 'should', 'must', 'may', 'might']);
const EN_AUX_BE = 1;
const EN_AUX_HAVE = 2;
const EN_AUX_PAST = 4;
const EN_AUX_TABLE = Object.assign(Object.create(null), {
    am: 1, is: 1, are: 1, "i'm": 1, "you're": 1, "we're": 1, "they're": 1, "isn't": 1, "aren't": 1,
    was: 5, were: 5, "wasn't": 5, "weren't": 5,
    have: 2, has: 2, "i've": 2, "you've": 2, "we've": 2, "they've": 2, "haven't": 2, "hasn't": 2,
    had: 6, "hadn't": 6, "i'd": 6, "you'd": 6, "he'd": 6, "she'd": 6, "we'd": 6, "they'd": 6,
    "he's": 3, "she's": 3, "it's": 3, "that's": 3, "there's": 3, "what's": 3, "who's": 3,
});
function classifyEnAux(surface, base) {
    if (EN_AUX_TABLE[surface]) return EN_AUX_TABLE[surface];
    if (base === 'be' && (surface === "'m" || surface === "'s" || surface === "'re")) return EN_AUX_BE;
    if (base === 'have') {
        if (surface === "'ve" || surface === "'s") return EN_AUX_HAVE;
        if (surface === "'d") return EN_AUX_HAVE | EN_AUX_PAST;
    }
    return 0;
}
const EN_TENSE_ADVERBS = new Set('not never always already just still really actually probably definitely currently constantly recently finally almost barely hardly nearly often ever also only'.split(' '));
const EN_NON_GERUND = new Set('something nothing everything anything morning evening thing king ring spring string wing ceiling building meeting feeling wedding clothing meaning ending beginning painting drawing warning interesting amazing boring exciting surprising confusing annoying tiring shocking fascinating charming willing during including regarding bring sing swing sting cling fling'.split(' '));
const EN_NON_PARTICIPLE = new Set('ten seven eleven men women children kitchen garden chicken often open even heaven oven linen citizen dozen oxygen hydrogen nitrogen screen green queen teen between when then pen hen den zen red bed hundred indeed need seed speed weed sled bread head dead thread ahead instead'.split(' '));
const EN_IRREGULAR_PARTICIPLES = new Set('been had done gone seen taken come become made read said bought brought caught taught fought thought sought left felt found written spoken eaten broken chosen driven fallen forgiven forgotten frozen given hidden ridden risen shaken stolen swollen woken beaten bitten blown drawn flown grown known shown thrown torn worn born borne sworn begun drunk rung run shrunk sung sunk sprung stung stunk swum swung clung dug flung hung slung spun stuck struck wrung won built burnt dealt dreamt kept knelt leant leapt learnt lent lost meant met sent slept smelt spelt spent spilt spoilt swept wept bent got gotten heard held laid led lit paid sat sold shot slid stood told understood fed bled bred fled pled shed bet cost cut hit hurt let put quit rid set shut split spread cast broadcast forecast bound ground wound proven sewn sown mown sawn shaved'.split(' '));
const EN_NON_INFINITIVE = new Set('the a an this that these those my your his her its our their i you he she it we they me him us them in on at to for with from by of into onto about and or but so if when where while because school home bed church town college university hospital prison paris london tokyo seoul hanoi monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday now here there something nothing everything anything'.split(' '));
const EN_IRREGULAR_TO_BASE = {
    woke: 'wake', woken: 'wake', waking: 'wake', wakes: 'wake',
    went: 'go', gone: 'go', going: 'go', goes: 'go',
    came: 'come', coming: 'come', comes: 'come',
    took: 'take', taken: 'take', taking: 'take', takes: 'take',
    gave: 'give', given: 'give', giving: 'give', gives: 'give',
    found: 'find', finding: 'find', finds: 'find',
    kept: 'keep', keeping: 'keep', keeps: 'keep',
    held: 'hold', holding: 'hold', holds: 'hold',
    broke: 'break', broken: 'break', breaking: 'break', breaks: 'break',
    brought: 'bring', bringing: 'bring', brings: 'bring',
    caught: 'catch', catching: 'catch', catches: 'catch',
    dealt: 'deal', dealing: 'deal', deals: 'deal',
    got: 'get', gotten: 'get', getting: 'get', gets: 'get',
    grew: 'grow', grown: 'grow', growing: 'grow', grows: 'grow',
    hung: 'hang', hanging: 'hang', hangs: 'hang',
    laid: 'lay', laying: 'lay', lays: 'lay',
    made: 'make', making: 'make', makes: 'make',
    ran: 'run', running: 'run', runs: 'run',
    drew: 'draw', drawn: 'draw', drawing: 'draw', draws: 'draw',
    did: 'do', done: 'do', doing: 'do', does: 'do',
    stood: 'stand', standing: 'stand', stands: 'stand',
    wrote: 'write', written: 'write', writing: 'write', writes: 'write',
    putting: 'put', puts: 'put', cutting: 'cut', cuts: 'cut',
    setting: 'set', sets: 'set', fitting: 'fit', fitted: 'fit', fits: 'fit',
    carried: 'carry', carrying: 'carry', carries: 'carry',
};
const VI_MODAL_VERBS = new Set(['muốn', 'cần', 'phải', 'nên', 'định', 'thích', 'biết', 'dám', 'sợ', 'ngại', 'thử', 'cho', 'bảo', 'rủ', 'mời', 'giúp', 'bắtđầu', 'tiếptục', 'ngừng', 'quyếtđịnh']);
const EN_SUBJECT_PRONOUNS = new Set(['i', 'you', 'he', 'she', 'we', 'they', 'it']);
const EN_CLOSED_PRONOUNS = new Set(['i', 'you', 'he', 'she', 'we', 'they', 'it', 'me', 'him', 'her', 'us', 'them', 'everyone', 'someone', 'anyone', 'nobody', 'everybody']);
const STOPLIST_BY_LANG = Object.fromEntries(
    Object.entries(catalog).map(([lang, entry]) => {
        for (const list of Object.values(entry.templates || {})) {
            for (const tmpl of list) {
                tmpl._allowOpenUntagged = tmpl.slots.filter(s => s.op === 'surf' || s.op === 'alt').length >= 2;
                tmpl._hasSameToken = tmpl.slots.some(s => s.op === 'sameToken');
            }
        }
        return [lang, new Set(entry.stoplist || [])];
    })
);

const noun = (token, lang = '') => {
    const p = pos(token);
    if (lang === 'vi') return VI_NOUN_POS.has(p) || p.startsWith('noun');
    return NOUN_POS.has(p) || p.startsWith('noun') || p.includes('名詞') || p.includes('명사');
};
const endingNoun = token => /^(noun|n$|nng$|nnp$)|名詞|명사/.test(pos(token));
const sentenceEnd = token => token.isPunctuation && /^[。！？.!?;]$/.test(token.surface);
const commaBreak = token => token.isPunctuation && (token.surface === ',' || token.surface === '，');
const own = (map, key) => Object.hasOwn(map, key) ? map[key] : undefined;

function posMatch(token, targetPos, lang = '', allowOpenUntagged = false) {
    const p = pos(token);
    switch (targetPos) {
        case 'noun': return p ? noun(token, lang) : allowOpenUntagged;
        case 'verb':
            if (!p) return allowOpenUntagged;
            return /^(v$|vb|vv$|vx$|infinitive$|pasttense$|gerund$|participle$)|동사/.test(p) ||
                (p.includes('verb') && !p.includes('adverb')) ||
                (p.includes('動詞') && !p.includes('助動詞'));
        case 'adj':
        case 'adjective':
            return p ? (ADJ_POS.has(p) || /adj|形容詞|형용사/.test(p)) : allowOpenUntagged;
        case 'adverb':
            return p ? (/^(rb|rbr|rbs|d)$/.test(p) || (lang === 'vi' && p === 'r') || p.includes('adv') || p.includes('副詞') || p.includes('부사')) : allowOpenUntagged;
        case 'determiner':
            return p ? (p === 'dt' || (lang === 'vi' && p === 'l') || p.includes('det')) : allowOpenUntagged;
        case 'pronoun':
            if (!p) {
                if (lang === 'en' && EN_CLOSED_PRONOUNS.has(token.surface.toLowerCase())) return true;
                return allowOpenUntagged;
            }
            return lang === 'vi' ? (p === 'p' || p === 'prp' || p.includes('pron')) : (p === 'prp' || p === 'r' || p.includes('pron'));
        case 'auxiliary':
            return p ? /^(auxiliary|aux|md)$/.test(p) : allowOpenUntagged;
        case 'particle':
            return p ? /^(particle|t|rp)$/.test(p) : allowOpenUntagged;
        case 'num': return /^(m|cd)$|num/.test(p) || ZH_NUM_RE.test(token.surface);
        case 'measure': return /^q$|measure|助数詞/.test(p) || (!p && ZH_MEASURES.has(token.surface));
        case 'time': return /^t$|time|temporal/.test(p) || (!p && (ZH_TIMES.has(token.surface) || /(年|月|天|小时|分钟)$/.test(token.surface)));
        default: return true;
    }
}

function isEnGerund(token, normSurf) {
    if (token.isPunctuation || normSurf.length < 4 || !normSurf.endsWith('ing')) return false;
    if (EN_NON_GERUND.has(normSurf)) return false;
    const p = pos(token);
    return !p || posMatch(token, 'verb', 'en') || p.includes('gerund');
}

function isEnPastParticiple(token, normSurf, passive = false) {
    if (token.isPunctuation || normSurf.length < 2) return false;
    if (passive && EN_PARTICIPIAL_ADJECTIVES.has(normSurf)) return false;
    const p = pos(token);
    if (p) {
        if (noun(token, 'en') || posMatch(token, 'adverb', 'en') || posMatch(token, 'determiner', 'en') ||
            p.includes('prep') || p.includes('conj') || p.includes('num') || p === 'cd') return false;
        if (p.includes('participle')) return true;
    }
    if (EN_IRREGULAR_PARTICIPLES.has(normSurf)) return true;
    if (EN_NON_PARTICIPLE.has(normSurf)) return false;
    if (normSurf.endsWith('ed') && normSurf.length >= 4) {
        return !p || posMatch(token, 'verb', 'en') || p.includes('past') || p.includes('adj');
    }
    if (normSurf.endsWith('en') && normSurf.length >= 4) {
        return !p || posMatch(token, 'verb', 'en') || p.includes('past');
    }
    return false;
}

const EN_PARTICIPIAL_ADJECTIVES = new Set(
    'tired bored excited worried interested scared confused surprised annoyed exhausted frustrated disappointed embarrassed relaxed pleased satisfied amazed frightened stressed depressed ashamed thrilled terrified shocked upset crowded complicated overwhelmed impressed delighted relieved amused fascinated puzzled stunned convinced concerned determined motivated inspired talented gifted skilled advanced detailed limited prepared qualified experienced educated organized dedicated devoted addicted accustomed opposed related located situated drunk gone been supposed allowed'.split(' ')
);

function isEnInfinitive(token, normSurf) {
    if (token.isPunctuation || normSurf.length < 2) return false;
    const p = pos(token);
    if (p) {
        if (p.includes('gerund')) return false;
        return posMatch(token, 'verb', 'en') || p.includes('infinitive');
    }
    return ASCII_WORD_RE.test(normSurf) && !EN_NON_INFINITIVE.has(normSurf) && !normSurf.endsWith('ing');
}

function enVerbLemmaFallback(normSurf) {
    if (own(EN_IRREGULAR_TO_BASE, normSurf)) return EN_IRREGULAR_TO_BASE[normSurf];
    if (normSurf.length > 4 && normSurf.endsWith('ing')) return normSurf.slice(0, -3);
    if (normSurf.length > 4 && normSurf.endsWith('ed')) return normSurf.slice(0, -2);
    if (normSurf.length > 3 && normSurf.endsWith('s') && !normSurf.endsWith('ss')) return normSurf.slice(0, -1);
    return null;
}

function endsWithRieulBatchim(surface) {
    if (!surface) return false;
    const code = surface.charCodeAt(surface.length - 1);
    return code >= 0xAC00 && code <= 0xD7A3 && ((code - 0xAC00) % 28) === 8;
}

function matchConcat(surfaces, tokens, target, from) {
    for (let i = from; i < surfaces.length; i++) {
        if (tokens[i].isPunctuation || !surfaces[i]) continue;
        let acc = '';
        for (let j = i; j < surfaces.length && j < i + 4; j++) {
            if (tokens[j].isPunctuation) break;
            acc += surfaces[j];
            if (acc === target) return [i, j];
            if (acc.length >= target.length) break;
        }
    }
    return null;
}

function matchesSlot(slot, token, surface, base, lang, allowOpenUntagged, surfaces, slotFirstToken) {
    if (slot.op === 'surf') return surface === slot.val || base === slot.val;
    if (slot.op === 'alt') return Array.isArray(slot.vals) && (slot.vals.includes(surface) || slot.vals.includes(base));
    if (slot.op === 'pos') return posMatch(token, slot.pos, lang, allowOpenUntagged);
    if (slot.op === 'morph') {
        if (slot.morph === 'gerund') return isEnGerund(token, surface);
        if (slot.morph === 'pastParticiple') return isEnPastParticiple(token, surface);
        if (slot.morph === 'passiveParticiple') return isEnPastParticiple(token, surface, true);
        if (slot.morph === 'infinitive') return isEnInfinitive(token, surface);
        return false;
    }
    if (slot.op === 'sameToken') {
        const refIdx = slotFirstToken?.[slot.refSlot];
        return typeof refIdx === 'number' && surface && surface === surfaces[refIdx];
    }
    return true;
}

function tenseMatches(tokens, surfaces, sequences, add) {
    const isAdv = idx => posMatch(tokens[idx], 'adverb', 'en') || EN_TENSE_ADVERBS.has(surfaces[idx]);
    const content = start => {
        while (start < tokens.length && !tokens[start].isPunctuation && isAdv(start)) start++;
        return start;
    };
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.isPunctuation) continue;
        const surface = token.surface.toLowerCase().replace(/’/g, "'");
        const kind = classifyEnAux(surface, (token.baseForm || '').toLowerCase());
        if (!kind) continue;
        let previous = i - 1;
        while (previous >= 0 && isAdv(previous)) previous--;
        if (previous >= 0 && /^(will|would|can|could|shall|should|may|might|must|to)$/.test(surfaces[previous])) continue;
        const j = content(i + 1);
        if (j >= tokens.length || tokens[j].isPunctuation) continue;
        const past = (kind & EN_AUX_PAST) !== 0;
        const k = content(j + 1);
        if ((kind & EN_AUX_HAVE) && tokens[j].surface.toLowerCase() === 'been' && k < tokens.length && isEnGerund(tokens[k], surfaces[k])) {
            add(sequences[past ? 'pastperfectcontinuous' : 'presentperfectcontinuous'], i, k, [i, j, k], 95);
        } else if ((kind & EN_AUX_HAVE) && isEnPastParticiple(tokens[j], surfaces[j])) {
            add(sequences[past ? 'pastperfectsimple' : 'presentperfect'], i, j, [i, j], 91);
        } else if ((kind & EN_AUX_BE) && isEnGerund(tokens[j], surfaces[j])) {
            add(sequences[past ? 'pastcontinuous' : 'presentcontinuous'], i, j, [i, j], 91);
        }
    }
}

function grammarLevels(tokens, lang) {
    const {
        maxSequenceTokens = 5,
        sequences, endings, auxiliaries, correlatives, templates,
        phrasalVerbs = null, guardedSequences = null
    } = catalog[lang];
    const stoplist = STOPLIST_BY_LANG[lang];
    const surfaces = tokens.map(token => normalize(token.surface));
    const bases = tokens.map(token => normalize(token.baseForm || token.surface));
    const matches = [];
    const add = (pattern, start, end, indices, priority = 85) => {
        if (pattern?.[0]) matches.push({ level: pattern[0], start, end, indices, priority });
    };
    const maxLen = lang === 'vi' ? Math.max(5, maxSequenceTokens) : 5;
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].isPunctuation || !surfaces[i]) continue;
        let surface = '', base = '';
        const indices = [];
        for (let j = i; j < Math.min(i + maxLen, tokens.length) && !tokens[j].isPunctuation; j++) {
            surface += surfaces[j];
            base += bases[j];
            indices.push(j);
            if (j === i && (stoplist.has(surface) || stoplist.has(base))) continue;
            const pattern = own(sequences, surface) ?? own(sequences, base);
            if (!pattern) continue;
            if (j === i && (((pattern[1] || (lang === 'en' && EN_MODAL_WORDS.has(surface))) && noun(tokens[i], lang)) ||
                (pattern[2] && !posMatch(tokens[i], 'verb', lang) && !(i > 0 && posMatch(tokens[i - 1], 'verb', lang))))) continue;
            const seqPrio = (lang === 'en' && j === i && EN_MODAL_WORDS.has(surface)) ? 80 : 85;
            add(pattern, i, j, [...indices], seqPrio);
        }
    }
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.isPunctuation || endingNoun(token) || posMatch(token, 'adverb', lang)) continue;
        const match = endings.find(([suffix]) => token.surface.length > suffix.length && token.surface.endsWith(suffix) &&
            !(suffix.length === 1 && token.surface.length <= 2 && !pos(token).includes('v')) &&
            !(JA_AMBIGUOUS_ENDINGS.has(suffix) && token.baseForm && token.baseForm === token.surface) &&
            !((suffix === 'とく' || suffix === 'どく') && token.surface.length < 4));
        if (match) add(match[1], i, i, [i], 88);
    }
    for (const [connective, stem, pattern] of auxiliaries) {
        for (let i = 0; i + 1 < tokens.length; i++) {
            if (tokens[i].isPunctuation || tokens[i + 1].isPunctuation) continue;
            if (connective === '수') {
                if (tokens[i].surface !== '수' || !tokens[i + 1].surface.startsWith(stem)) continue;
                if (i === 0 || tokens[i - 1].isPunctuation || !endsWithRieulBatchim(tokens[i - 1].surface)) continue;
            } else {
                if (noun(tokens[i], lang)) continue;
                if (!tokens[i].surface.endsWith(connective) || !tokens[i + 1].surface.startsWith(stem)) continue;
            }
            add(pattern, i, i + 1, [i, i + 1], 88);
        }
    }
    for (const { head, tail, pattern, priority = 88, maxSpanChars = null, forbidComma = false, requireMiddleWords = false } of correlatives) {
        let cursor = 0;
        while (cursor < tokens.length) {
            const headHit = matchConcat(surfaces, tokens, head, cursor);
            if (!headHit) break;
            const tailHit = matchConcat(surfaces, tokens, tail, headHit[1] + 1);
            if (!tailHit) break;
            const midStart = headHit[1] + 1;
            const midEnd = tailHit[0];
            let invalid = false;
            let hasContent = false;
            for (let k = midStart; k < midEnd; k++) {
                const mt = tokens[k];
                if (mt.isPunctuation) {
                    if (sentenceEnd(mt) || (forbidComma && commaBreak(mt))) { invalid = true; break; }
                } else if (mt.surface.trim()) {
                    hasContent = true;
                }
            }
            if (!invalid && requireMiddleWords && !hasContent) invalid = true;
            if (!invalid && maxSpanChars) {
                let spanChars = 0;
                for (let k = headHit[0]; k <= tailHit[1]; k++) spanChars += tokens[k].surface.length + 1;
                if (spanChars > maxSpanChars) invalid = true;
            }
            if (!invalid && lang === 'en' && head === 'so' && tail === 'that') {
                const midLen = midEnd - midStart;
                invalid = midLen === 0 || midLen > 3;
                for (let k = midStart; !invalid && k < midEnd; k++) {
                    const mt = tokens[k];
                    if (mt.isPunctuation || posMatch(mt, 'verb', 'en') || posMatch(mt, 'pronoun', 'en') || EN_SUBJECT_PRONOUNS.has(surfaces[k])) {
                        invalid = true;
                    }
                }
            }
            if (!invalid) {
                const indices = [];
                for (let k = headHit[0]; k <= headHit[1]; k++) indices.push(k);
                for (let k = tailHit[0]; k <= tailHit[1]; k++) indices.push(k);
                add(pattern, headHit[0], tailHit[1], indices, priority);
            }
            cursor = (!invalid && head === tail) ? tailHit[1] + 1 : headHit[0] + 1;
        }
    }
    if (lang === 'en') tenseMatches(tokens, surfaces, sequences, add);
    const isZh = lang === 'zh';
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].isPunctuation) continue;
        for (const tmpl of own(templates, surfaces[i]) ?? own(templates, bases[i]) ?? []) {
            const { pattern, anchorSlot, slots, priority = 88, excludePrev, excludeNext, excludePrevPos } = tmpl;
            const indices = [];
            const slotFirstToken = tmpl._hasSameToken ? new Array(slots.length).fill(null) : null;
            const allowOpenUntagged = isZh && tmpl._allowOpenUntagged;
            const accepts = (slot, j) => tokens[j] && !tokens[j].isPunctuation &&
                matchesSlot(slot, tokens[j], surfaces[j], bases[j], lang, allowOpenUntagged, surfaces, slotFirstToken);
            let matchedSurf = 0;
            let usedUntaggedOpen = false;
            let left = i - 1;
            let valid = true;
            for (let s = anchorSlot - 1; s >= 0; s--) {
                const min = slots[s].min ?? 1;
                if (!accepts(slots[s], left)) {
                    if (min === 0) continue;
                    valid = false;
                    break;
                }
                if (slotFirstToken) slotFirstToken[s] = left;
                if (slots[s].op === 'surf' || slots[s].op === 'alt') matchedSurf++;
                if (isZh && slots[s].op === 'pos' && !pos(tokens[left]) && /^(noun|verb|adj)$/.test(slots[s].pos)) usedUntaggedOpen = true;
                if (slots[s].bind !== false && (!isZh || !noun(tokens[left], lang))) indices.push(left);
                left--;
            }
            if (!valid) continue;
            if (slotFirstToken) slotFirstToken[anchorSlot] = i;
            matchedSurf++;
            if (slots[anchorSlot].bind !== false) indices.push(i);
            let right = i + 1;
            for (let s = anchorSlot + 1; s < slots.length; s++) {
                const slot = slots[s];
                let count = 0;
                const min = slot.min ?? 1;
                while (count < (slot.max ?? 1) && accepts(slot, right)) {
                    if (slotFirstToken && slotFirstToken[s] === null) slotFirstToken[s] = right;
                    if (slot.op === 'surf' || slot.op === 'alt') matchedSurf++;
                    if (isZh && slot.op === 'pos' && !pos(tokens[right])) usedUntaggedOpen = true;
                    if (slot.bind !== false && (!isZh || !noun(tokens[right], lang))) indices.push(right);
                    right++;
                    count++;
                }
                if (count < min) { valid = false; break; }
            }
            if (!valid || !indices.length || (isZh && usedUntaggedOpen && matchedSurf < 2)) continue;
            const startIdx = left + 1;
            const endIdx = right - 1;
            if (excludePrev && startIdx > 0 && !tokens[startIdx - 1].isPunctuation && excludePrev.includes(surfaces[startIdx - 1])) continue;
            if (excludeNext && endIdx + 1 < tokens.length && !tokens[endIdx + 1].isPunctuation && excludeNext.includes(surfaces[endIdx + 1])) continue;
            if (excludePrevPos && startIdx > 0 && !tokens[startIdx - 1].isPunctuation && excludePrevPos.some(p => posMatch(tokens[startIdx - 1], p, lang))) continue;
            add(pattern, startIdx, endIdx, indices, priority);
        }
    }
    if (phrasalVerbs) {
        for (let i = 0; i + 1 < tokens.length; i++) {
            if (tokens[i].isPunctuation || (pos(tokens[i]) && !posMatch(tokens[i], 'verb', lang))) continue;
            const fallback = enVerbLemmaFallback(surfaces[i]);
            const list = own(phrasalVerbs, bases[i]) ?? own(phrasalVerbs, surfaces[i]) ?? (fallback ? own(phrasalVerbs, fallback) : undefined);
            if (!list) continue;
            for (const [particle, separable, pattern, priority = 88] of list) {
                const maxJ = separable ? Math.min(tokens.length - 1, i + 4) : i + 1;
                for (let j = i + 1; j <= maxJ; j++) {
                    const cand = tokens[j];
                    if (cand.isPunctuation) break;
                    if (surfaces[j] === particle) {
                        const cp = pos(cand);
                        if (cp && (noun(cand, lang) || posMatch(cand, 'verb', lang) || cp === 'determiner' || cp === 'dt')) break;
                        if (j > i + 1 && EN_DUAL_PREPOSITIONS.has(particle) && j + 1 < tokens.length &&
                            !tokens[j + 1].isPunctuation && !EN_CLAUSE_END_FOLLOWERS.has(surfaces[j + 1])) break;
                        add(pattern, i, j, [i, j], priority);
                        break;
                    }
                    if (EN_PHRASAL_BLOCKERS.has(surfaces[j])) break;
                    if (pos(cand) && posMatch(cand, 'verb', lang) && !noun(cand, lang)) break;
                }
            }
        }
    }
    if (guardedSequences) {
        for (const rule of guardedSequences) {
            let cursor = 0;
            while (cursor < tokens.length) {
                const hit = matchConcat(surfaces, tokens, rule.key, cursor);
                if (!hit) break;
                const [start, end] = hit;
                cursor = end + 1;
                if (rule.excludePrev && start > 0 && !tokens[start - 1].isPunctuation && rule.excludePrev.includes(surfaces[start - 1])) continue;
                if (rule.excludeNext && end + 1 < tokens.length && !tokens[end + 1].isPunctuation && rule.excludeNext.includes(surfaces[end + 1])) continue;
                if (rule.prevPos) {
                    if (start === 0 || tokens[start - 1].isPunctuation || !rule.prevPos.some(p => posMatch(tokens[start - 1], p, lang))) continue;
                    if (!rule.sentenceEnd && !rule.questionEnd && rule.prevPos.includes('verb') && VI_MODAL_VERBS.has(surfaces[start - 1])) continue;
                }
                if (rule.nextPos) {
                    if (end + 1 >= tokens.length || tokens[end + 1].isPunctuation || !rule.nextPos.some(p => posMatch(tokens[end + 1], p, lang))) continue;
                    if (rule.nextPos.includes('noun') && (posMatch(tokens[start], 'verb', lang) || posMatch(tokens[start], 'adj', lang))) continue;
                }
                if (rule.questionEnd) {
                    const atQ = end === tokens.length - 1 || (tokens[end + 1].isPunctuation && (tokens[end + 1].surface === '?' || tokens[end + 1].surface === '？'));
                    if (!atQ) continue;
                } else if (rule.sentenceEnd) {
                    const atEnd = end === tokens.length - 1 || (tokens[end + 1].isPunctuation && (sentenceEnd(tokens[end + 1]) || commaBreak(tokens[end + 1])));
                    if (!atEnd) continue;
                }
                const indices = [];
                for (let k = start; k <= end; k++) indices.push(k);
                add(rule.pattern, start, end, indices, rule.priority ?? 85);
            }
        }
    }
    matches.sort((a, b) => (b.priority - a.priority) || (b.indices.length - a.indices.length) || (a.start - b.start) || ((b.end - b.start) - (a.end - a.start)));
    const used = new Set();
    return matches.filter(match => {
        if (match.indices.some(i => used.has(i))) return false;
        for (const i of match.indices) used.add(i);
        return true;
    }).map(match => match.level);
}

function vocabularyScore(cues, lang) {
    const texts = cues.map(cue => cue.text.trim());
    const chars = texts.reduce((sum, text) => sum + text.length, 0);
    if (lang === 'zh') return 1 + Math.min(5, Math.max(0, (chars / cues.length - 6) / 4));
    if (lang === 'ja') {
        const kanji = texts.reduce((sum, text) => sum + (text.match(/[\u4E00-\u9FAF]/g)?.length ?? 0), 0);
        const compounds = texts.reduce((sum, text) => sum + (text.match(/[\u4E00-\u9FAF]{2,}/g)?.length ?? 0), 0);
        return 1 + Math.min(2.5, kanji * 3.2 / (chars || 1)) + Math.min(1.5, compounds * 4.4 / (chars || 1));
    }
    const words = texts.flatMap(text => text.split(/\s+/).filter(Boolean));
    const long = words.filter(word => word.replace(/[^\w\s\u4E00-\u9FAF\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7AF]/g, '').length >= 9).length;
    return Math.min(6, 1 + long / (words.length || 1) * (lang === 'en' ? 6 : 5));
}

function grammarNumber(label, lang) {
    if (lang === 'ja') return 6 - Number(label.match(/N([1-5])/i)?.[1] ?? 3.5);
    if (lang === 'en' || lang === 'vi') return (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(label.match(/[ABC][12]/i)?.[0]?.toUpperCase()) + 1) || 2.5;
    return Number(label.match(/\d/)?.[0] ?? 2.5);
}

export function scoreVideoTranscript(cues, lang) {
    if (!cues.some(cue => cue.text.trim())) return null;
    if (!Object.hasOwn(catalog, lang)) return estimateTranscriptLevel(cues, lang);
    let units = 0, seconds = 0, grammarCount = 0, basic = 0, weighted = 0;
    const isWordDelimited = lang === 'en' || lang === 'vi';
    const breakdown = {};
    for (const cue of cues) {
        const text = cue.text.trim();
        units += isWordDelimited ? text.split(/\s+/).filter(Boolean).length : text.length;
        seconds += cue.duration > 0 ? cue.duration : 1;
        for (const label of grammarLevels(cue.tokens || [], lang)) {
            const score = grammarNumber(label, lang);
            grammarCount++;
            weighted += score;
            if (score <= 2.2) basic++;
            breakdown[label] = (breakdown[label] || 0) + 1;
        }
    }
    const speechRateCpm = Math.round(units / Math.max(0.1, seconds / 60));
    const diagnostics = { grammarCount, breakdown, speechRateCpm, speechRateUnit: isWordDelimited ? 'wpm' : 'cpm' };
    if (!grammarCount) {
        const fallback = estimateTranscriptLevel(cues, lang);
        return fallback && { ...fallback, ...diagnostics };
    }
    const pace = speechRateCpm < (isWordDelimited ? 120 : 180) ? 1 :
        speechRateCpm > (isWordDelimited ? 170 : 280) ? 4 : 2.5;
    const composite = 0.60 * weighted / grammarCount + 0.25 * vocabularyScore(cues, lang) + 0.15 * pace;
    const score = Number((grammarCount >= 4 && basic / grammarCount >= 0.65 ? Math.min(composite, 2.5) : composite).toFixed(1));
    const level = scoreToLevelLabel(score, lang);
    return { ...diagnostics, level, tier: labelToTier(level), score, confidence: 0.85, method: 'server_linguistics' };
}
