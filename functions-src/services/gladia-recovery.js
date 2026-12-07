import { captureVideoAssets } from '../data/video-assets.js';
import { ElevenLabsProvider, elevenLabsCallbackKey } from '../providers/elevenlabs.js';
import { enqueueVideoGrade, serverGradingEnabled } from './video-grading-jobs.js';
import { GladiaProvider } from '../providers/gladia.js';
import { ASR_SUBMISSION_TIMEOUT, atomicFailAndRefundAiJob, completeAiJob, activateAiJob } from '../data/transcript-db.js';
import { saveTranscriptToR2 } from '../data/transcript-r2.js';
import { cleanTranscriptSegments, extractGladiaResult, extractGladiaDetectedLanguage, normalizeLanguageCode, resolveIngestedLanguage } from '../utils/transcript-utils.js';
import { generateDerivedWebhookToken } from '../utils/svix-verifier.js';
import { addAiLanguage, saveVideoLanguages } from '../data/video-info-db.js';
import { estimateTranscriptLevel } from '../utils/level-estimator.js';
import { recoverJobRefund } from './refund-recovery.js';

/** The caller authenticates first. Do not acknowledge an event until this commits. */
export async function recordGladiaNotification(db, { jobId, providerId, outcome, errorCode, errorMessage }) {
    const job = await db.prepare('SELECT * FROM ai_transcription_jobs WHERE id=?').bind(jobId).first();
    if (!job || job.asr_provider === 'elevenlabs') throw new Error('Unknown Gladia job');
    if (job.gladia_job_id && job.gladia_job_id !== providerId) throw new Error('Provider job identity mismatch');
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(providerId)) throw new Error('Invalid provider job identity');
    await db.prepare(`INSERT INTO gladia_callback_inbox(job_id,provider_job_id,outcome,error_code,error_message)
        SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM ai_transcription_jobs WHERE id=? AND asr_provider='gladia' AND (gladia_job_id IS NULL OR gladia_job_id=?))
        ON CONFLICT(job_id,provider_job_id,outcome) DO NOTHING`)
        .bind(jobId, providerId, outcome, String(errorCode || '').slice(0, 80), String(errorMessage || '').slice(0, 300), jobId, providerId).run();
    const current = await db.prepare('SELECT gladia_job_id FROM ai_transcription_jobs WHERE id=?').bind(jobId).first();
    if (current?.gladia_job_id && current.gladia_job_id !== providerId) throw new Error('Provider job identity mismatch');
}

/** Polling and inbox recovery share this per-job lease and terminal transition. */
export async function ingestGladiaJob(env, jobId, provider = new GladiaProvider(env.GLADIA_API_KEY), deadline = Date.now() + 20000, { force = false, callbackResult = null } = {}) {
    const db = env.VOCAB_DB;
    const lease = crypto.randomUUID();
    const job = await db.prepare(`UPDATE ai_transcription_jobs SET ingestion_lease=?,ingestion_lease_until=strftime('%s','now')+60
        WHERE id=? AND (status IN ('queued','processing') OR
            (status='failed' AND asr_provider='elevenlabs' AND error_code=? AND ?))
        AND (gladia_job_id IS NOT NULL OR (? AND asr_provider='elevenlabs')) AND charge_status IN ('confirmed','legacy')
        AND (ingestion_lease_until IS NULL OR ingestion_lease_until<strftime('%s','now'))
        AND (? OR next_provider_check_at<=strftime('%s','now')) RETURNING *`)
        .bind(lease, jobId, ASR_SUBMISSION_TIMEOUT, callbackResult?.status === 'done' ? 1 : 0, callbackResult ? 1 : 0, force ? 1 : 0).first();
    if (!job) return null;
    try {
        if (Date.now() >= deadline) throw new Error('Ingestion budget exhausted');
        const assets = await captureVideoAssets(env, job.video_id);
        if (assets.blocked || assets.generation !== (job.asset_generation ?? 0)) {
            await atomicFailAndRefundAiJob(db, job.id, 'VIDEO_EMBED_BLOCKED', 'Video is unavailable', lease);
            if (Date.now() < deadline) await recoverJobRefund(env, job.id, deadline);
            return { status: 'error', errorCode: 'VIDEO_EMBED_BLOCKED', error: 'Video is unavailable' };
        }
        const isElevenLabs = job.asr_provider === 'elevenlabs';
        const resultProvider = isElevenLabs ? new ElevenLabsProvider(env.ELEVENLABS_API_KEY) : provider;
        const result = callbackResult ?? await resultProvider.checkJobStatusById(job.gladia_job_id, { deadline });
        if (!['done', 'error'].includes(result.status)) {
            await db.prepare("UPDATE ai_transcription_jobs SET next_provider_check_at=strftime('%s','now')+10 WHERE id=? AND ingestion_lease=?").bind(job.id, lease).run();
            return null;
        }
        let segments = [];
        let wordTimings;
        if (result.status === 'done') {
            const extracted = isElevenLabs
                ? { segments: result.segments || [], wordTimings: result.wordTimings }
                : extractGladiaResult(result);
            if (extracted.wordTimings?.length) {
                segments = extracted.segments;
                wordTimings = extracted.wordTimings;
            } else {
                segments = cleanTranscriptSegments(extracted.segments);
            }
        }
        if (!segments.length) {
            if (job.error_code === ASR_SUBMISSION_TIMEOUT) return { status: 'no_speech' };
            if (isElevenLabs && result.status === 'error' && env.GLADIA_API_KEY && job.status !== 'failed') {
                const switched = await db.prepare(`UPDATE ai_transcription_jobs
                    SET asr_provider='gladia',gladia_job_id=NULL,submission_state='submitting',
                        submission_started_at=strftime('%s','now'),next_provider_check_at=strftime('%s','now')+10
                    WHERE id=? AND ingestion_lease=? AND asr_provider='elevenlabs' AND status IN ('queued','processing')
                    RETURNING id`).bind(job.id, lease).first();
                if (switched?.id === job.id) {
                    try {
                        const youtubeUrl = `https://www.youtube.com/watch?v=${job.video_id}`;
                        const token = await generateDerivedWebhookToken(env.GLADIA_API_KEY, job.id, job.video_id, job.language);
                        const origin = env.PUBLIC_ORIGIN || env.APP_URL || 'https://voca.study';
                        const callbackUrl = `${origin}/api/gladia-webhook?token=${token}&jobId=${job.id}&videoId=${job.video_id}&lang=${encodeURIComponent(job.language)}`;
                        const upstream = await provider.submitTranscriptionJob(youtubeUrl, callbackUrl, {
                            jobId: job.id,
                            language: normalizeLanguageCode(job.language) || undefined,
                        });
                        await activateAiJob(db, job.id, upstream.id);
                        return { status: 'processing', fallback: 'gladia' };
                    } catch (error) {
                        if (error.ambiguous) {
                            await db.prepare("UPDATE ai_transcription_jobs SET submission_state='uncertain' WHERE id=? AND ingestion_lease=?").bind(job.id, lease).run();
                            return { status: 'processing', fallback: 'gladia' };
                        }
                    }
                }
            }
            const errorCode = result.status === 'error' ? (isElevenLabs ? 'AI_JOB_FAILED' : 'GLADIA_ERROR') : 'NO_SPEECH_DETECTED';
            await atomicFailAndRefundAiJob(db, job.id, errorCode,
                result.status === 'error' ? (result.errorMessage || 'AI transcription failed') : 'Audio contains no detectable speech', lease);
            if (Date.now() < deadline) await recoverJobRefund(env, job.id, deadline);
            return { status: 'error', errorCode, error: 'No transcription available' };
        }
        const language = resolveIngestedLanguage(
            segments,
            isElevenLabs ? result.language : extractGladiaDetectedLanguage(result, job.language),
            job.language,
        );
        const enriched = segments;
        if (Date.now() >= deadline) throw new Error('Ingestion budget exhausted');
        // Expiration/refund paths respect this lease. Recheck before publishing.
        const owns = await db.prepare(`SELECT id FROM ai_transcription_jobs WHERE id=? AND ingestion_lease=?
            AND ingestion_lease_until>strftime('%s','now')`).bind(job.id, lease).first();
        if (!owns) throw new Error('Ingestion lease expired');
        if (!(await saveTranscriptToR2(assets.bucket, job.video_id, language, enriched, 'ai',
            { jobId: job.id, createdAt: job.created_at }, null, wordTimings,
            env.TRANSCRIPT_GZIP_WRITES === 'true', env.TRANSCRIPT_COMPACT_WRITES === 'true'))) throw new Error('Transcript persistence unavailable');
        const currentAssets = await captureVideoAssets(env, job.video_id);
        if (currentAssets.blocked || currentAssets.generation !== assets.generation) {
            throw new Error('Video eligibility changed during ingestion');
        }
        const last = enriched[enriched.length - 1];
        const gradingEnabled = serverGradingEnabled(env);
        const level = gradingEnabled ? null : estimateTranscriptLevel(enriched, language);
        await saveVideoLanguages(
            db, job.video_id, [], job.verified_duration_seconds || Math.round((last.start || 0) + (last.duration || 0)),
            null, null, false, level ? { [language]: level } : null, null, [language], null, null,
            env.VIDEO_ELIGIBILITY === 'true' ? assets.generation : null,
        );
        await addAiLanguage(db, job.video_id, language, env.VIDEO_ELIGIBILITY === 'true' ? assets.generation : null);
        if (isElevenLabs) {
            const registered = await db.prepare(`SELECT 1 FROM video_languages WHERE video_id=?
                AND EXISTS (SELECT 1 FROM json_each(ai_languages) WHERE value=?)
                AND EXISTS (SELECT 1 FROM json_each(sub_languages) WHERE value=?)`).bind(job.video_id, language, language).first();
            if (!registered) throw new Error('AI transcript catalog update unavailable');
        }
        if (!(await completeAiJob(db, job.id, language, lease))) throw new Error('Completion unconfirmed');
        if (gradingEnabled) {
            await enqueueVideoGrade(env, job.video_id, language, { regrade: true }).catch(error => {
                console.warn(JSON.stringify({ event: 'video_grade_deferred', videoId: job.video_id, language, error: error.name }));
            });
        }
        return { status: 'done', language, segments: enriched, wordTimings };
    } catch (error) {
        const delay = Math.min(300, Math.max(5, error.retryAfterSeconds || 15));
        await db.prepare("UPDATE ai_transcription_jobs SET next_provider_check_at=strftime('%s','now')+? WHERE id=? AND ingestion_lease=?").bind(delay, job.id, lease).run();
        throw error;
    } finally {
        await db.prepare('UPDATE ai_transcription_jobs SET ingestion_lease=NULL,ingestion_lease_until=NULL WHERE id=? AND ingestion_lease=?').bind(job.id, lease).run();
    }
}

const MAX_CALLBACK_ATTEMPTS = 12;

export async function recoverGladiaBatch(env, limit = 25, deadline = Date.now() + 8000) {
    const db = env.VOCAB_DB;
    const { results } = await db.prepare(`SELECT * FROM gladia_callback_inbox WHERE status='pending'
        AND attempts < ? AND next_attempt<=strftime('%s','now') ORDER BY next_attempt,id LIMIT ?`).bind(MAX_CALLBACK_ATTEMPTS, Math.min(25, limit)).all();
    let confirmed = 0;
    for (const event of results || []) {
        if (Date.now() >= deadline) break;
        try {
            const job = await db.prepare('SELECT * FROM ai_transcription_jobs WHERE id=?').bind(event.job_id).first();
            if (!job) throw new Error('Notification job missing');
            const isElevenLabs = job.asr_provider === 'elevenlabs';
            if (!isElevenLabs && job.gladia_job_id && job.gladia_job_id !== event.provider_job_id) {
                throw new Error('Notification identity mismatch');
            }
            const lateScribeResult = isElevenLabs && event.outcome === 'done' && job.error_code === ASR_SUBMISSION_TIMEOUT;
            let outcome;
            if (job.status !== 'completed' && (job.status !== 'failed' || lateScribeResult)) {
                let callbackResult = null;
                if (isElevenLabs) {
                    if (event.outcome === 'error') {
                        callbackResult = { status: 'error', errorMessage: event.error_message };
                    } else {
                        const cached = await env.TRANSCRIPT_STORAGE.get(elevenLabsCallbackKey(job.id));
                        if (!cached) throw new Error('ElevenLabs callback result unavailable');
                        callbackResult = await cached.json();
                    }
                } else if (!job.gladia_job_id && job.charge_status === 'confirmed') {
                    await db.prepare("UPDATE ai_transcription_jobs SET gladia_job_id=?,submission_state='accepted' WHERE id=? AND gladia_job_id IS NULL").bind(event.provider_job_id, job.id).run();
                }
                outcome = await ingestGladiaJob(env, job.id, undefined, deadline, { force: true, callbackResult });
            }
            const terminal = await db.prepare("SELECT status FROM ai_transcription_jobs WHERE id=? AND status IN ('completed','failed')").bind(job.id).first();
            if (!terminal && outcome?.fallback !== 'gladia') throw new Error('Provider processing or job leased');
            if (lateScribeResult && terminal.status !== 'completed' && outcome?.status !== 'no_speech') {
                throw new Error('Late result publication pending');
            }
            await db.prepare("UPDATE gladia_callback_inbox SET status='confirmed' WHERE id=?").bind(event.id).run();
            if (isElevenLabs && event.outcome === 'done') {
                await env.TRANSCRIPT_STORAGE.delete(elevenLabsCallbackKey(job.id)).catch(() => {});
            }
            confirmed++;
        } catch {
            const nextAttempts = (event.attempts || 0) + 1;
            try {
                if (nextAttempts >= MAX_CALLBACK_ATTEMPTS) {
                    // Keep status='pending' (schema CHECK allows only 'pending'|'confirmed');
                    // attempts >= MAX_CALLBACK_ATTEMPTS excludes this row from future batches.
                    await db.prepare(`UPDATE gladia_callback_inbox SET attempts=?,next_attempt=strftime('%s','now')+86400 WHERE id=? AND status='pending'`)
                        .bind(nextAttempts, event.id).run();
                    console.error('[Gladia] Dead-lettered callback after max attempts', { eventId: event.id, jobId: event.job_id, attempts: nextAttempts });
                } else {
                    await db.prepare(`UPDATE gladia_callback_inbox SET attempts=attempts+1,next_attempt=strftime('%s','now')+? WHERE id=? AND status='pending'`)
                        .bind(Math.min(3600, 30 * 2 ** Math.min(event.attempts, 7)), event.id).run();
                }
            } catch (updateErr) {
                console.error('[Gladia] Failed to record callback retry state', { eventId: event.id, message: updateErr?.message });
            }
        }
    }
    return { selected: results?.length || 0, confirmed };
}

/** Resolve a lost creation response without ever issuing a replacement POST. */
export async function recoverGladiaSubmission(env, jobId, deadline = Date.now() + 5000) {
    const db = env.VOCAB_DB;
    const lease = crypto.randomUUID();
    const job = await db.prepare(`UPDATE ai_transcription_jobs SET ingestion_lease=?,ingestion_lease_until=strftime('%s','now')+60,
        next_provider_check_at=strftime('%s','now')+60
        WHERE id=? AND status IN ('queued','processing') AND asr_provider='gladia' AND gladia_job_id IS NULL AND charge_status='confirmed'
        AND submission_state IN ('submitting','uncertain') AND submission_started_at<=strftime('%s','now')-30
        AND next_provider_check_at<=strftime('%s','now')
        AND (ingestion_lease_until IS NULL OR ingestion_lease_until<strftime('%s','now')) RETURNING *`).bind(lease, jobId).first();
    if (!job) return false;
    try {
        const provider = new GladiaProvider(env.GLADIA_API_KEY);
        const found = await provider.findSubmission(job.id, { deadline });
        if (!found) return false; // Absence from a list is not proof that no charge occurred.
        await activateAiJob(db, job.id, found.id);
        const recorded = await db.prepare('SELECT gladia_job_id FROM ai_transcription_jobs WHERE id=?').bind(job.id).first();
        return recorded?.gladia_job_id === found.id;
    } finally {
        await db.prepare('UPDATE ai_transcription_jobs SET ingestion_lease=NULL,ingestion_lease_until=NULL WHERE id=? AND ingestion_lease=?').bind(job.id, lease).run();
    }
}

export async function recoverGladiaJobs(env, limit = 5, deadline = Date.now() + 5000) {
    const { results } = await env.VOCAB_DB.prepare(`SELECT id,gladia_job_id FROM ai_transcription_jobs
        WHERE status IN ('queued','processing') AND charge_status='confirmed' AND next_provider_check_at<=strftime('%s','now')
        AND (gladia_job_id IS NOT NULL OR (asr_provider='gladia' AND submission_state IN ('submitting','uncertain') AND submission_started_at<=strftime('%s','now')-30))
        ORDER BY next_provider_check_at,created_at LIMIT ?`).bind(Math.min(10, limit)).all();
    for (const job of results || []) {
        if (Date.now() >= deadline) break;
        try {
            if (job.gladia_job_id) await ingestGladiaJob(env, job.id, undefined, deadline);
            else await recoverGladiaSubmission(env, job.id, deadline);
        } catch { console.warn('[Gladia] Scheduled provider recovery deferred', { jobId: job.id }); }
    }
}
