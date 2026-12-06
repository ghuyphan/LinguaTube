import { scheduleVideoGrade } from './video-grading.js';
import { serverGradingEnabled } from './video-grading-jobs.js';
import { resolveVerifiedVideoMetadata, requireVideoEligibility, videoEligibilityEnabled } from './video-metadata.service.js';
import { BACKGROUND_ENRICHMENT_BUDGET_MS, enrichPublishedTranscript } from './transcript-enrichment.js';
import { segmentsNeedEnrichment } from '../utils/tokenizer.js';
import { ingestGladiaJob, recoverGladiaSubmission } from './gladia-recovery.js';
import { ElevenLabsProvider, hasElevenLabsConfig } from '../providers/elevenlabs.js';
import { recoverJobRefund } from './refund-recovery.js';
/**
 * Service for orchestrating Transcripts (AI & Native)
 */

import {
    saveVideoLanguages,
    addVideoLanguages,
    markNoTranscript,
    deleteNoTranscript
} from '../data/video-info-db.js';

import {
    reserveAiJob,
    activateAiJob,
    getAiJobById,
    getActiveAiJob,
    scribeBudgetCycle,
    scribeBudgetAllows,
    AI_AUDIO_BUDGET_EXHAUSTED,
    expireStalledScribeJobs,
    SCRIBE_UNCONFIRMED_TIMEOUT_SECONDS,
    SCRIBE_ACCEPTED_TIMEOUT_SECONDS,
    ASR_SUBMISSION_TIMEOUT,
    atomicFailAndRefundAiJob
} from '../data/transcript-db.js';

import {
    getTranscriptFromR2,
    saveTranscriptToR2
} from '../data/transcript-r2.js';

import { cleanTranscriptSegments, normalizeLanguageCode, extractGladiaResult, extractGladiaDetectedLanguage, resolveIngestedLanguage, adjustAvailableLanguages } from '../utils/transcript-utils.js';
import { resolveSupadataApiKeys } from '../providers/supadata.js';
import { resolveVideoChannelAvatar } from '../middlewares/video-validator.js';
import { getTierDiamondConfig, transcriptionDiamondCost } from './diamond.service.js';
import { generateDerivedWebhookToken } from '../utils/svix-verifier.js';

const MAX_AI_VIDEO_DURATION_SECONDS = 45 * 60;   // 45 minutes (maximum ceiling across any tier)

export class TranscriptService {
    /**
     * @param {Object} supadataProvider 
     * @param {Object} gladiaProvider 
     * @param {Object} diamondService 
     * @param {Object} cacheManager 
     */
    constructor(supadataProvider, gladiaProvider, diamondService, cacheManager) {
        this.supadataProvider = supadataProvider;
        this.gladiaProvider = gladiaProvider;
        this.diamondService = diamondService;
        this.cacheManager = cacheManager;
    }

    /**
     * Try fetching native captions using the Supadata Provider
     */
    async fetchNativeCaptions(context, videoId, lang, options = {}) {
        // Assume context object contains { db, r2, cache, env, waitUntil, ... }
        const { db, r2, cache, env, waitUntil } = context;

        // Fetch captions via Provider
        const nativeResult = await this.supadataProvider.fetchCaptions(videoId, lang, cache, options.retryTimeout);

        if (nativeResult?.segments?.length > 0) {
            const actualLang = normalizeLanguageCode(nativeResult.detectedLang);
            const cleanedSegments = cleanTranscriptSegments(nativeResult.segments);
            if (!actualLang || !cleanedSegments.length) {
                return { unavailable: true, segments: [], availableLangs: [] };
            }
            const languageMismatch = actualLang !== normalizeLanguageCode(lang);

            const rawAvailable = nativeResult.availableLangs?.length > 0 ? nativeResult.availableLangs : [actualLang];
            const availableLangs = Array.from(new Set(rawAvailable.map(normalizeLanguageCode).filter(Boolean)));
            if (!availableLangs.includes(actualLang)) {
                availableLangs.unshift(actualLang);
            }

            // Self-heal: Derive duration from cleanedSegments if options.duration is missing
            let effectiveDuration = options.duration || null;
            if (!effectiveDuration && cleanedSegments.length > 0) {
                const last = cleanedSegments[cleanedSegments.length - 1];
                const inferred = Math.round((last.start || 0) + (last.duration || 0));
                if (inferred > 0) effectiveDuration = inferred;
            }

            // Background async persistence and morphological enrichment
            // Persist useful captions before any optional enrichment work.
            const backgroundSaveTask = async () => {
                const persisted = !languageMismatch && await saveTranscriptToR2(
                    r2, videoId, actualLang, cleanedSegments, nativeResult.source || 'supadata', null, nativeResult.trackLanguage,
                    null, env.TRANSCRIPT_GZIP_WRITES === 'true', env.TRANSCRIPT_COMPACT_WRITES === 'true'
                );
                if (persisted && serverGradingEnabled(env) && waitUntil) {
                    waitUntil(scheduleVideoGrade(env, videoId, actualLang, { regrade: true }));
                }
                const savePromises = [
                    deleteNoTranscript(db, videoId, actualLang, 'native')
                ];

                let avatar = options.channelAvatar || null;
                if (!videoEligibilityEnabled(env) && !avatar && db && (options.title || options.channel || effectiveDuration)) {
                    try { avatar = await resolveVideoChannelAvatar(videoId); } catch { }
                }
                savePromises.push(saveVideoLanguages(
                    db,
                    videoId,
                    availableLangs,
                    effectiveDuration,
                    options.title || null,
                    options.channel || null,
                    false,
                    null,
                    avatar,
                    persisted ? [actualLang] : null, null, null, context.assetGeneration
                ));

                await Promise.allSettled(savePromises);
                if (persisted) {
                    if (serverGradingEnabled(env) && !waitUntil) {
                        await scheduleVideoGrade(env, videoId, actualLang, { regrade: true });
                    }
                    await enrichPublishedTranscript(
                        r2,
                        videoId,
                        actualLang,
                        waitUntil ? BACKGROUND_ENRICHMENT_BUDGET_MS : 3000,
                        false,
                        { assets: env?.ASSETS, requestUrl: context?.request?.url },
                        env.TRANSCRIPT_COMPACT_WRITES === 'true'
                    );
                }
            };

            if (waitUntil) {
                waitUntil(backgroundSaveTask());
            } else {
                await backgroundSaveTask();
            }

            return {
                ...nativeResult,
                segments: cleanedSegments,
                detectedLang: actualLang,
                availableLangs,
                languageMismatch
            };
        }

        // If native captions for requested lang were not found, but other languages are available (e.g. video is in zh, user asked for ja)
        if (nativeResult?.availableLangs?.length > 0) {
            const normalizedAvailable = Array.from(new Set(nativeResult.availableLangs.map(normalizeLanguageCode).filter(Boolean)));
            const savePromises = [];
            if (options.title || options.channel || options.duration) {
                const saveLanguages = async () => {
                    let avatar = options.channelAvatar || null;
                    if (!videoEligibilityEnabled(env) && !avatar && db) {
                        try { avatar = await resolveVideoChannelAvatar(videoId); } catch { }
                    }
                    await saveVideoLanguages(
                        db,
                        videoId,
                        normalizedAvailable,
                        options.duration || null,
                        options.title || null,
                        options.channel || null,
                        false,
                        null,
                        avatar, null, null, null, context.assetGeneration
                    );
                };
                savePromises.push(saveLanguages());
            } else if (context.assetGeneration != null) {
                savePromises.push(saveVideoLanguages(db, videoId, normalizedAvailable,
                    null, null, null, false, null, null, null, null, null, context.assetGeneration));
            } else {
                savePromises.push(addVideoLanguages(db, videoId, normalizedAvailable));
            }
            if (waitUntil) {
                waitUntil(Promise.allSettled(savePromises));
            } else {
                await Promise.allSettled(savePromises);
            }
            return {
                segments: [],
                availableLangs: normalizedAvailable,
                unavailable: nativeResult.unavailable,
                languageMismatch: nativeResult.languageMismatch ?? !normalizedAvailable.includes(normalizeLanguageCode(lang))
            };
        }

        // Only cache failure if the provider explicitly confirmed captions do NOT exist (404/notFound).
        // Never poison the negative cache on transient network failures, timeouts, or exhausted keys!
        const hasSupadataKey = (this.supadataProvider?.apiKeys?.length ?? 0) > 0 || resolveSupadataApiKeys(env).length > 0;
        if (nativeResult?.notFound && hasSupadataKey && context.assetGeneration == null) {
            const negativeOps = [
                markNoTranscript(db, cache, videoId, lang, 'native')
            ];
            // Only mark global wildcard if the entire video was confirmed to have 0 caption tracks
            if (!lang || lang === '*' || nativeResult.allTracksEmpty) {
                negativeOps.push(markNoTranscript(db, cache, videoId, '*', 'native'));
                if (options.title || options.channel || options.duration) {
                    negativeOps.push(saveVideoLanguages(
                        db,
                        videoId,
                        [],
                        options.duration || null,
                        options.title || null,
                        options.channel || null,
                        false,
                        null,
                        options.channelAvatar || null
                    ));
                }
            }
            const runOps = Promise.allSettled(negativeOps);
            if (waitUntil) {
                waitUntil(runOps);
            } else {
                await runOps;
            }
        }

        return nativeResult;
    }

    async _verifiedAIPrice(context, videoId, user, fresh = false) {
        const tier = this.diamondService.resolveTier(user);
        const maxDurationSeconds = getTierDiamondConfig(tier).maxVideoDurationSec || MAX_AI_VIDEO_DURATION_SECONDS;
        const details = videoEligibilityEnabled(context.env)
            ? (!fresh && context.videoDetails) || await requireVideoEligibility(context, videoId, { fresh, maxDuration: maxDurationSeconds })
            : await resolveVerifiedVideoMetadata(context, videoId, { fresh });
        if (details.isLive) throw new Error('LIVESTREAM_NOT_SUPPORTED: Live streams cannot be transcribed with AI.');
        const cost = transcriptionDiamondCost(details.duration);
        return { cost, tier, assetGeneration: details.assets?.generation, durationSeconds: details.duration, maxDurationSeconds, source: details.source, verifiedAt: details.verifiedAt };
    }

    // A quote never reserves a job, debits credits or submits provider work.
    async quoteAIJob(context, { videoId, lang, user, diamondInfo }) {
        const db = context.db || context.env?.VOCAB_DB;
        const r2 = context.r2 || context.env?.TRANSCRIPT_STORAGE;
        const normalizedLang = normalizeLanguageCode(lang);
        const cached = await getTranscriptFromR2(r2, videoId, normalizedLang, { preferAI: true });
        const reusable = (cached?.source === 'ai' && cached.segments?.length > 0) ||
            Boolean(await getActiveAiJob(db, videoId, normalizedLang));
        if (reusable) {
            if (videoEligibilityEnabled(context.env) && !context.videoDetails) await requireVideoEligibility(context, videoId);
            return { cost: 0, ...diamondInfo, canGenerate: true, reason: null };
        }
        const price = await this._verifiedAIPrice(context, videoId, user);
        let reason = price.durationSeconds > price.maxDurationSeconds ? 'VIDEO_TOO_LONG' :
            diamondInfo.diamonds < price.cost ? 'INSUFFICIENT_DIAMONDS' : null;
        const cycle = reason === null ? scribeBudgetCycle(context.env) : null;
        if (cycle && !(await scribeBudgetAllows(db, cycle, price.durationSeconds))) {
            reason = AI_AUDIO_BUDGET_EXHAUSTED;
        }
        return { cost: price.cost, ...diamondInfo, durationSeconds: price.durationSeconds,
            maxDurationSeconds: price.maxDurationSeconds, canGenerate: reason === null, reason };
    }

    /**
     * Start an AI transcription job using the configured provider
     */
    async startAIJob(context, params) {
        const db = context.db || context.env?.VOCAB_DB;
        const r2 = context.r2 || context.env?.TRANSCRIPT_STORAGE;
        const env = context.env || {};
        const { videoId, lang, clientId, user, diamondInfo, availableLanguages } = params;

        const normalizedLang = normalizeLanguageCode(lang);

        // 2. Check if an AI transcript already exists in R2 for this language (avoid duplicate diamond charges)
        const existingR2 = await getTranscriptFromR2(r2, videoId, normalizedLang, { preferAI: true });
        if (existingR2?.segments?.length > 0 && existingR2.source === 'ai') {
            return {
                status: 'done',
                videoInfo: {
                    videoId,
                    language: normalizedLang,
                    requestedLanguage: normalizedLang,
                    segments: existingR2.segments,
                    wordTimings: existingR2.wordTimings,
                    source: 'ai',
                    sourceDetail: existingR2.source,
                    availableLanguages: adjustAvailableLanguages(params.availableLanguages, normalizedLang, 'ai')
                }
            };
        }

        // Refresh joins existing work; it never cancels somebody else's charge.
        const activeJob = await getActiveAiJob(db, videoId, normalizedLang);
        if (activeJob) return { status: 'processing', jobId: activeJob.id, videoId, availableLanguages, diamondInfo };

        const useElevenLabs = env.ASR_PROVIDER === 'elevenlabs';
        if (useElevenLabs && !hasElevenLabsConfig(env)) {
            throw new Error('AI_SERVICE_ERROR: ElevenLabs configuration is incomplete.');
        }

        // Existing D1 durations may originate from clients or incomplete captions.
        // Verify once, only on the path that can create a new paid operation.
        const price = await this._verifiedAIPrice(context, videoId, user, true);
        const requiredDiamonds = price.cost;
        const tier = price.tier;
        if (price.durationSeconds > price.maxDurationSeconds) throw new Error(`VIDEO_TOO_LONG: Video exceeds the ${Math.round(price.maxDurationSeconds / 60)} minute tier limit.`);
        if (params.body?.expectedDiamondCost != null && params.body.expectedDiamondCost !== requiredDiamonds) {
            throw new Error('DIAMOND_PRICE_CHANGED: Confirm the updated diamond cost before generating.');
        }

        // 5. Atomic Lock Reservation Pattern:
        // Reserve job slot in D1. If another request just reserved it, isNew will be false.
        const reservation = await reserveAiJob(db, {
            videoId,
            language: normalizedLang,
            userId: user?.id || null,
            clientId,
            userTier: tier,
            diamondsCharged: requiredDiamonds,
            verifiedDurationSeconds: price.durationSeconds, durationSource: price.source, durationVerifiedAt: price.verifiedAt,
            scribeCycle: scribeBudgetCycle(env),
            assetGeneration: price.assetGeneration
        });

        if (!reservation.isNew) {
            // Concurrent request acquired the lock first -> piggyback with 0 diamonds charged!
            return {
                status: 'processing',
                jobId: reservation.job.id,
                videoId,
                availableLanguages,
                diamondInfo
            };
        }

        const jobId = reservation.job.id;

        // 6. Consume diamond(s) with correct parameter order: (clientId, cost, user, env, context)
        const consumeResult = await this.diamondService.consumeDiamond(clientId, requiredDiamonds, user, env, context, jobId);
        if (consumeResult.success !== true || !Number.isSafeInteger(consumeResult.diamonds) || consumeResult.diamonds < 0) {
            // Mark the reservation row as failed so concurrent waiters are notified cleanly
            await atomicFailAndRefundAiJob(db, jobId, null, consumeResult.reason || 'insufficient_diamonds');
            if (env.VOCAB_DB) await recoverJobRefund(env, jobId);
            if (consumeResult.reason === 'insufficient_diamonds') {
                throw new Error(`INSUFFICIENT_DIAMONDS: Requires ${consumeResult.requiredDiamonds} AI diamonds (you have ${consumeResult.diamonds}).`);
            }
            throw new Error('NO_DIAMONDS: No diamonds remaining for AI transcription.');
        }

        await db.prepare("UPDATE ai_transcription_jobs SET charge_status='confirmed' WHERE id=?").bind(jobId).run();

        const updatedDiamondInfo = {
            diamonds: consumeResult.diamonds,
            maxDiamonds: diamondInfo.maxDiamonds,
            nextRegenAt: consumeResult.nextRegenAt
        };

        // Persist submission intent and provider before the chargeable upstream request.
        const submission = await db.prepare(`UPDATE ai_transcription_jobs
            SET submission_state='submitting',submission_started_at=strftime('%s','now'),asr_provider=?
            WHERE id=? AND status='queued' AND charge_status='confirmed'
              AND refund_status='none' AND submission_state='not_started'
            RETURNING id`).bind(useElevenLabs ? 'elevenlabs' : 'gladia', jobId).first();
        if (submission?.id !== jobId) throw new Error('AI_SERVICE_ERROR: Submission authorization unavailable.');

        const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
        let upstream;
        try {
            if (useElevenLabs) {
                const provider = new ElevenLabsProvider(env.ELEVENLABS_API_KEY, env.ELEVENLABS_WEBHOOK_ID);
                upstream = await provider.submitTranscriptionJob(youtubeUrl, { jobId });
            } else {
                const token = await generateDerivedWebhookToken(env.GLADIA_API_KEY || '', jobId, videoId, lang);
                const origin = env.PUBLIC_ORIGIN || env.APP_URL || 'https://voca.study';
                const callbackUrl = `${origin}/api/gladia-webhook?token=${token}&jobId=${jobId}&videoId=${videoId}&lang=${encodeURIComponent(lang)}`;
                upstream = await this.gladiaProvider.submitTranscriptionJob(youtubeUrl, callbackUrl, { jobId, language: normalizedLang });
            }
        } catch (error) {
            if (error.ambiguous) {
                await db.prepare("UPDATE ai_transcription_jobs SET submission_state='uncertain' WHERE id=? AND submission_state='submitting'").bind(jobId).run();
                return { status: 'processing', jobId, videoId, availableLanguages, diamondInfo: updatedDiamondInfo };
            }
            await db.prepare("UPDATE ai_transcription_jobs SET submission_state='rejected' WHERE id=? AND submission_state='submitting'").bind(jobId).run();
            await atomicFailAndRefundAiJob(db, jobId, null, error.message || 'asr_submission_failed');
            if (env.VOCAB_DB) await recoverJobRefund(env, jobId);
            throw error;
        }

        await activateAiJob(db, jobId, upstream.id);

        return {
            status: 'processing',
            jobId,
            videoId,
            availableLanguages,
            diamondInfo: updatedDiamondInfo
        };
    }

    /**
     * Poll AI transcription job status by opaque jobId
     * Features self-healing fallback if webhook is delayed (>15s)
     * @param {Object} context
     * @param {Object} params
     * @returns {Promise<Object>}
     */
    async pollAiJobStatus(context, params) {
        const db = context.db || context.env?.VOCAB_DB;
        const r2 = context.r2 || context.env?.TRANSCRIPT_STORAGE;
        const env = { ...context.env, VOCAB_DB: db, TRANSCRIPT_STORAGE: context.env?.TRANSCRIPT_STORAGE ?? r2 };
        const { jobId, videoId, availableLanguages, diamondInfo } = params;

        if (!jobId) {
            return { status: 'error', error: 'Missing jobId for status check' };
        }

        let job = await getAiJobById(db, jobId);
        if (videoEligibilityEnabled(env) && job && job.video_id !== videoId) {
            return { status: 'error', error: 'Transcription job not found or expired' };
        }
        if (!job) {
            // Self-healing fallback: Check if R2 already contains completed transcript for (videoId, lang)
            const fallbackVideoId = videoId || params?.cleanVideoId;
            const fallbackLang = params?.lang || 'ja';
            if (fallbackVideoId) {
                const r2Transcript = await getTranscriptFromR2(r2, fallbackVideoId, fallbackLang, { preferAI: true });
                if (r2Transcript?.segments?.length > 0) {
                    const resolvedLang = r2Transcript.language || fallbackLang;
                    const isMismatch = normalizeLanguageCode(resolvedLang) !== normalizeLanguageCode(fallbackLang);
                    return {
                        status: 'done',
                        videoInfo: {
                            videoId: fallbackVideoId,
                            language: resolvedLang,
                            requestedLanguage: fallbackLang,
                            languageMismatch: isMismatch,
                            segments: r2Transcript.segments,
                            wordTimings: r2Transcript.wordTimings,
                            source: 'ai',
                            sourceDetail: r2Transcript.source || 'gladia',
                            availableLanguages: adjustAvailableLanguages(availableLanguages, resolvedLang, 'ai'),
                            subLanguages: [resolvedLang]
                        }
                    };
                }
            }
            return { status: 'error', error: 'Transcription job not found or expired' };
        }

        if (job.asr_provider === 'elevenlabs' && ['queued', 'processing'].includes(job.status)) {
            const timeout = job.gladia_job_id ? SCRIBE_ACCEPTED_TIMEOUT_SECONDS : SCRIBE_UNCONFIRMED_TIMEOUT_SECONDS;
            if ((job.submission_started_at ?? job.created_at) <= Date.now() / 1000 - timeout) {
                // An accepted job gets one last recovery attempt before expiry.
                if (job.gladia_job_id && env.ELEVENLABS_API_KEY) {
                    try {
                        await ingestGladiaJob(env, jobId, this.gladiaProvider, Date.now() + 10000, { force: true });
                    } catch {
                        // A missing provider result must not indefinitely hold the charge.
                    }
                }
                await expireStalledScribeJobs(db, jobId);
                job = await getAiJobById(db, jobId) ?? job;
            }
        }
        if (job.error_code === ASR_SUBMISSION_TIMEOUT && job.refund_status === 'pending') {
            await recoverJobRefund(env, jobId);
        }

        const targetVideoId = job.video_id || videoId;
        const targetLang = job.detected_language || job.language;
        const isMismatch = normalizeLanguageCode(targetLang) !== normalizeLanguageCode(job.language);

        // 1. Completed: Read transcript from R2
        if (job.status === 'completed') {
            const r2Transcript = await getTranscriptFromR2(r2, targetVideoId, targetLang, { preferAI: true });
            if (r2Transcript?.segments?.length > 0) {
                if (context.waitUntil && segmentsNeedEnrichment(r2Transcript.segments, targetLang)) {
                    context.waitUntil(
                        enrichPublishedTranscript(
                            r2,
                            targetVideoId,
                            targetLang,
                            BACKGROUND_ENRICHMENT_BUDGET_MS,
                            true,
                            { assets: env?.ASSETS, requestUrl: context?.request?.url },
                            env.TRANSCRIPT_COMPACT_WRITES === 'true'
                        )
                    );
                }
                return {
                    status: 'done',
                    videoInfo: {
                        videoId: targetVideoId,
                        language: targetLang,
                        requestedLanguage: job.language,
                        languageMismatch: isMismatch,
                        segments: r2Transcript.segments,
                        wordTimings: r2Transcript.wordTimings,
                        source: 'ai',
                        sourceDetail: job.asr_provider || 'gladia',
                        availableLanguages: adjustAvailableLanguages(availableLanguages, targetLang, 'ai'),
                        subLanguages: [targetLang]
                    }
                };
            }
        }

        // 2. Failed: Return error
        if (job.status === 'failed') {
            return {
                status: 'error',
                errorCode: job.error_code === ASR_SUBMISSION_TIMEOUT
                    ? 'AI_JOB_FAILED'
                    : (job.error_code || 'AI_JOB_FAILED'),
                error: job.error_message || 'AI transcription failed'
            };
        }

        // 3. Queued or processing: Self-healing check if job is > 15s old and has gladia_job_id
        const nowSec = Math.floor(Date.now() / 1000);
        const jobAge = nowSec - (job.created_at || nowSec);

        if (job.asr_provider !== 'elevenlabs' && !job.gladia_job_id && ['submitting', 'uncertain'].includes(job.submission_state)) {
            try { await recoverGladiaSubmission(env, jobId); }
            catch { console.warn('[TranscriptService] Submission reconciliation deferred'); }
        }

        if (jobAge > 15 && job.gladia_job_id && (job.asr_provider === 'elevenlabs' ? env.ELEVENLABS_API_KEY : env.GLADIA_API_KEY)) {
            try {
                const outcome = await ingestGladiaJob(env, jobId, this.gladiaProvider, Date.now() + 20000);
                if (outcome?.status === 'done' && context.waitUntil) {
                    context.waitUntil(
                        enrichPublishedTranscript(
                            r2,
                            targetVideoId,
                            outcome.language,
                            BACKGROUND_ENRICHMENT_BUDGET_MS,
                            true,
                            { assets: env?.ASSETS, requestUrl: context?.request?.url },
                            env.TRANSCRIPT_COMPACT_WRITES === 'true'
                        )
                    );
                }
                if (outcome?.status === 'error') return outcome;
                if (outcome?.status === 'done') return {
                    status: 'done', videoInfo: {
                        videoId: targetVideoId, language: outcome.language, requestedLanguage: job.language,
                        languageMismatch: normalizeLanguageCode(outcome.language) !== normalizeLanguageCode(job.language),
                        segments: outcome.segments, wordTimings: outcome.wordTimings, source: 'ai',
                        sourceDetail: job.asr_provider || 'gladia', availableLanguages, subLanguages: [outcome.language]
                    }
                };
            } catch (healErr) {
                console.warn('[TranscriptService] Self-healing poll check warning:', healErr.message);
            }
        }

        return {
            status: 'processing',
            jobId,
            videoId: targetVideoId,
            availableLanguages,
            diamondInfo
        };
    }

    /**
     * Legacy pollAIJob (backwards-compatibility shim for older clients or resultUrl)
     */
    async pollAIJob(context, params) {
        if (params.jobId) {
            return await this.pollAiJobStatus(context, params);
        }

        const { resultUrl } = params;
        if (!resultUrl) {
            return { status: 'error', error: 'Missing jobId or resultUrl' };
        }

        const { db } = context;
        const { videoId, lang, availableLanguages, diamondInfo } = params;

        try {
            // Resolve legacy URLs to the durable job when possible. Unknown legacy
            // results remain readable but cannot publish over a tracked transcript.
            const providerId = new URL(resultUrl).pathname.split('/').pop();
            const tracked = await db?.prepare("SELECT id FROM ai_transcription_jobs WHERE gladia_job_id=? AND asr_provider='gladia' LIMIT 1").bind(providerId).first();
            if (tracked) return this.pollAiJobStatus(context, { ...params, jobId: tracked.id });
            const resultData = await this.gladiaProvider.checkJobStatus(resultUrl);
            if (resultData.status === 'done') {
                const extracted = extractGladiaResult(resultData);
                const cleanedSegments = extracted.wordTimings?.length
                    ? extracted.segments
                    : cleanTranscriptSegments(extracted.segments);
                const detectedLang = resolveIngestedLanguage(
                    cleanedSegments,
                    extractGladiaDetectedLanguage(resultData, lang),
                    lang,
                );

                if (videoId && cleanedSegments.length > 0) {
                    const enrichedSegments = cleanedSegments;
                    return {
                        status: 'done',
                        videoInfo: {
                            videoId,
                            language: detectedLang,
                            requestedLanguage: lang,
                            segments: enrichedSegments,
                            wordTimings: extracted.wordTimings,
                            source: 'ai',
                            sourceDetail: 'gladia',
                            availableLanguages: adjustAvailableLanguages(availableLanguages, detectedLang || lang, 'ai'),
                            subLanguages: [detectedLang || lang]
                        }
                    };
                }
            }

            if (resultData.status === 'error') {
                return { status: 'error', error: `AI transcription failed: ${resultData.error_message || 'Please try again'}` };
            }

            return {
                status: 'processing',
                resultUrl,
                videoId,
                availableLanguages,
                diamondInfo
            };
        } catch {
            return {
                status: 'processing',
                resultUrl,
                videoId,
                availableLanguages,
                diamondInfo
            };
        }
    }
}
