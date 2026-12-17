import { readBoundedBody, requestSignal } from '../utils/response-body.js';
import { buildSegmentsFromWords } from '../utils/transcript-utils.js';

const API = 'https://api.elevenlabs.io/v1/speech-to-text';
const TTS_API = 'https://api.elevenlabs.io/v1/text-to-speech';
export const ELEVENLABS_MAX_RESULT_BYTES = 12 * 1024 * 1024;
export const ELEVENLABS_TTS_MAX_BYTES = 4 * 1024 * 1024;
const ID = /^[A-Za-z0-9_-]{1,200}$/;

const SHARED_TTS_VOICES = [
    { slot: 'female', id: 'EXAVITQu4vr4xnSDxMaL', label: 'Female', gender: 'female' },
    { slot: 'male', id: 'nPczCjzI2devNBz1zQrb', label: 'Male', gender: 'male' },
];

// Per-language voice mapping. Clients send logical slots ('female' | 'male');
// override per language via env ELEVENLABS_VOICE_<LANG>_<SLOT> (e.g. ELEVENLABS_VOICE_JA_MALE)
// or swap any language's ElevenLabs voice ID here without an app update.
export const ELEVENLABS_TTS_VOICES = {
    ja: SHARED_TTS_VOICES,
    zh: SHARED_TTS_VOICES,
    ko: SHARED_TTS_VOICES,
    en: SHARED_TTS_VOICES,
    vi: SHARED_TTS_VOICES,
};

const ALLOWED_TTS_VOICE_IDS = new Set([
    ...Object.values(ELEVENLABS_TTS_VOICES).flatMap(voices => voices.map(v => v.id)),
    'TX3LPaxmHKxFdv7VOQHJ', // legacy male slot
]);

export function resolveElevenLabsVoiceId(voiceId, language = 'ja', env = null) {
    const langVoices = ELEVENLABS_TTS_VOICES[language] || ELEVENLABS_TTS_VOICES.ja;
    const resolveSlot = (slot) => {
        const envKey = `ELEVENLABS_VOICE_${String(language).toUpperCase()}_${slot.toUpperCase()}`;
        const override = typeof env?.[envKey] === 'string' ? env[envKey].trim() : '';
        if (override && ID.test(override)) return override;
        return langVoices.find(v => v.slot === slot)?.id || null;
    };
    if (!voiceId) return resolveSlot('female');
    if (typeof voiceId !== 'string') return null;
    const trimmed = voiceId.trim();
    if (!trimmed) return resolveSlot('female');
    const slotMatch = resolveSlot(trimmed.toLowerCase());
    if (slotMatch) return slotMatch;
    if (langVoices.some(v => resolveSlot(v.slot) === trimmed)) return trimmed;
    return ALLOWED_TTS_VOICE_IDS.has(trimmed) ? trimmed : null;
}

const CJK_CHAR_RE = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
const PUNCT_CHAR_RE = /^[\s.,!?;:'"「」『』()（）【】、。！？…—-]+$/;

export function alignmentToWordTimings(alignment) {
    if (!alignment || !Array.isArray(alignment.characters)) return [];
    const chars = alignment.characters;
    const starts = Array.isArray(alignment.character_start_times_seconds)
        ? alignment.character_start_times_seconds
        : [];
    const ends = Array.isArray(alignment.character_end_times_seconds)
        ? alignment.character_end_times_seconds
        : [];
    const count = Math.min(chars.length, starts.length, ends.length);
    const timings = [];

    let wordBuf = '';
    let wordStart = null;
    let wordEnd = null;

    const flushWord = () => {
        if (wordBuf && wordStart !== null && wordEnd !== null) {
            timings.push({
                word: wordBuf,
                start: Number(wordStart.toFixed(4)),
                end: Number(wordEnd.toFixed(4)),
            });
        }
        wordBuf = '';
        wordStart = null;
        wordEnd = null;
    };

    for (let i = 0; i < count; i++) {
        const ch = chars[i];
        const start = Number(starts[i]);
        const end = Number(ends[i]);
        if (typeof ch !== 'string' || !ch || !Number.isFinite(start) || !Number.isFinite(end)) {
            flushWord();
            continue;
        }
        if (PUNCT_CHAR_RE.test(ch)) {
            flushWord();
            continue;
        }
        if (CJK_CHAR_RE.test(ch)) {
            flushWord();
            timings.push({
                word: ch,
                start: Number(start.toFixed(4)),
                end: Number(end.toFixed(4)),
            });
            continue;
        }
        if (wordStart === null) wordStart = start;
        wordBuf += ch;
        wordEnd = end;
    }
    flushWord();
    return timings;
}

async function parseResponse(response, signal, limit) {
    return JSON.parse(new TextDecoder().decode(await readBoundedBody(response, signal, limit)));
}

export function hasElevenLabsConfig(env) {
    return Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_WEBHOOK_ID && env.ELEVENLABS_WEBHOOK_SECRET);
}

export class ElevenLabsProvider {
    constructor(apiKey, webhookId) {
        this.apiKey = apiKey;
        this.webhookId = webhookId;
    }

    async submitTranscriptionJob(youtubeUrl, { jobId }) {
        const body = new FormData();
        body.set('model_id', 'scribe_v3');
        body.set('source_url', youtubeUrl);
        body.set('timestamps_granularity', 'word');
        body.set('tag_audio_events', 'false');
        body.set('webhook', 'true');
        body.set('webhook_id', this.webhookId);
        body.set('webhook_metadata', JSON.stringify({ voca_job_id: jobId }));
        const signal = AbortSignal.timeout(24000);
        let stage = 'request';
        try {
            const response = await fetch(API, { method: 'POST', body, signal,
                headers: { 'xi-api-key': this.apiKey }, redirect: 'manual' });
            if (!response.ok) {
                await response.body?.cancel().catch(() => {});
                const error = new Error(`ElevenLabs submit failed (${response.status})`);
                error.status = response.status;
                error.ambiguous = response.status >= 500 || response.status === 408;
                throw error;
            }
            stage = 'response';
            const result = await parseResponse(response, signal, 65536);
            stage = 'missing_transcription_id';
            if (typeof result.transcription_id !== 'string' || !ID.test(result.transcription_id)) {
                throw new Error('Missing transcription ID');
            }
            return { id: result.transcription_id };
        } catch (error) {
            console.warn('[ElevenLabs] Submission failed', { jobId, stage, status: error.status, timedOut: signal.aborted });
            if (error.status) throw error;
            const uncertain = new Error('ElevenLabs submission outcome is uncertain');
            uncertain.ambiguous = true;
            throw uncertain;
        }
    }

    async checkJobStatusById(id, { deadline = Date.now() + 10000 } = {}) {
        if (!this.apiKey || !ID.test(id || '')) throw new Error('ElevenLabs result lookup unavailable');
        const signal = requestSignal(deadline, 10000);
        const response = await fetch(`${API}/transcripts/${id}`, {
            headers: { 'xi-api-key': this.apiKey }, signal, redirect: 'manual'
        });
        if (!response.ok || response.status === 202) {
            await response.body?.cancel().catch(() => {});
            if ([202, 404].includes(response.status)) return { status: 'processing' };
            throw new Error(`ElevenLabs result lookup failed (${response.status})`);
        }
        const transcription = await parseResponse(response, signal, ELEVENLABS_MAX_RESULT_BYTES);
        if (!Array.isArray(transcription.words)) throw new Error('Malformed ElevenLabs result');
        return toElevenLabsResult(transcription);
    }

    async synthesizeSpeech(text, {
        voiceId,
        language = 'ja',
        modelId = 'eleven_flash_v2_5',
        includeTimings = true,
        previousText = '',
        nextText = '',
        timeoutMs = 12000,
        env = null,
    } = {}) {
        if (!this.apiKey) {
            throw new Error('ElevenLabs API key missing');
        }
        const resolvedVoiceId = resolveElevenLabsVoiceId(voiceId, language, env);
        if (!resolvedVoiceId) {
            const err = new Error('Unsupported ElevenLabs voice');
            err.status = 400;
            throw err;
        }

        const url = `${TTS_API}/${encodeURIComponent(resolvedVoiceId)}/with-timestamps?output_format=mp3_22050_32`;
        const signal = AbortSignal.timeout(timeoutMs);
        const cleanPrev = typeof previousText === 'string' ? previousText.trim().slice(-200) : '';
        const cleanNext = typeof nextText === 'string' ? nextText.trim().slice(0, 200) : '';
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'xi-api-key': this.apiKey,
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify({
                text,
                model_id: modelId,
                language_code: language,
                voice_settings: {
                    stability: 0.55,
                    similarity_boost: 0.75,
                    style: 0.1,
                    use_speaker_boost: true,
                },
                ...(cleanPrev ? { previous_text: cleanPrev } : {}),
                ...(cleanNext ? { next_text: cleanNext } : {}),
            }),
            signal,
            redirect: 'manual',
        });

        if (!response.ok) {
            let detailStatus = '';
            let detailMessage = '';
            try {
                const raw = new TextDecoder().decode(await readBoundedBody(response, signal, 4096));
                const parsed = JSON.parse(raw);
                if (typeof parsed?.detail?.status === 'string') {
                    detailStatus = parsed.detail.status;
                }
                if (typeof parsed?.detail?.message === 'string') {
                    detailMessage = parsed.detail.message.slice(0, 200);
                }
            } catch {
                await response.body?.cancel().catch(() => {});
            }
            const suffix = [detailStatus, detailMessage].filter(Boolean).join(': ');
            const err = new Error(`ElevenLabs TTS failed (${response.status}${suffix ? ` - ${suffix}` : ''})`);
            err.status = response.status;
            if (detailStatus) err.detailStatus = detailStatus;
            throw err;
        }

        const payload = await parseResponse(response, signal, ELEVENLABS_TTS_MAX_BYTES);
        if (typeof payload?.audio_base64 !== 'string' || payload.audio_base64.length === 0) {
            throw new Error('Malformed ElevenLabs TTS response');
        }

        const wordTimings = includeTimings
            ? alignmentToWordTimings(payload.alignment || payload.normalized_alignment)
            : [];

        return {
            audioBase64: payload.audio_base64,
            wordTimings,
            voice: resolvedVoiceId,
        };
    }
}

export function toElevenLabsResult(transcription) {
    const words = [];
    let spaced = false;
    for (const word of transcription.words) {
        if (word?.type === 'spacing') {
            spaced = true;
            continue;
        }
        if (word?.type !== 'word') continue;
        words.push({ text: word.text, start: word.start, end: word.end, spaced });
        spaced = false;
    }
    const { segments, wordTimings } = buildSegmentsFromWords(words);
    return { status: 'done', segments, wordTimings, language: transcription.language_code };
}

export function elevenLabsCallbackKey(jobId) {
    return `asr-inbox/elevenlabs/${jobId}.json`;
}
