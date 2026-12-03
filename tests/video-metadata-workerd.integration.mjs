import { applyD1Schema, loadD1Schema } from './fixtures/d1-schema.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const modulePath = process.env.VOCA_MINIFLARE_MODULE;
test('official metadata cache, quota and fresh verification execute in workerd/D1', {skip: !modulePath}, async t => {
    const { Miniflare, Log, LogLevel } = await import(pathToFileURL(modulePath));
    const root = new URL('..', import.meta.url).pathname;
    const folder = await mkdtemp(join(tmpdir(), 'voca-official-metadata-'));
    t.after(() => rm(folder, {recursive:true,force:true}));
    const scriptPath = join(folder,'worker.mjs');
    await build({stdin:{contents:`import { resolveVerifiedVideoMetadata } from ${JSON.stringify(join(root,'functions-src/services/video-metadata.service.js'))};
        import { onRequestGet } from ${JSON.stringify(join(root,'functions-src/api/video-info.js'))};
        export default {async fetch(request,env) {try {const url=new URL(request.url);if(url.searchParams.has('details'))return onRequestGet({request,env});return Response.json(await resolveVerifiedVideoMetadata({env},'abcdefghijk',{fresh:url.searchParams.has('fresh')}));} catch(e) {return Response.json({error:e.message},{status:e.status||500});}}};`,resolveDir:root},bundle:true,format:'esm',platform:'browser',outfile:scriptPath,logLevel:'silent'});
    let calls = 0;
    const mf = new Miniflare({rootPath:folder,modulesRoot:folder,scriptPath,modules:true,compatibilityDate:'2024-12-20',compatibilityFlags:['nodejs_compat'],cf:false,
        d1Databases:['VOCAB_DB'],bindings:{YOUTUBE_DATA_API_KEY:'fixture-only'},log:new Log(LogLevel.ERROR),outboundService:async request=>{
            calls++;const url=new URL(request.url);
            assert.equal(url.hostname,'www.googleapis.com');assert.equal(request.headers.get('X-Goog-Api-Key'),'fixture-only');assert.equal(url.searchParams.has('key'),false);
            return Response.json({items:[{id:'abcdefghijk',contentDetails:{duration:calls===1?'PT601S':'PT1201S',regionRestriction:{allowed:['JP']}},snippet:{liveBroadcastContent:'none',title:'Official fixture title',channelTitle:'Official fixture channel',channelId:'UCaaaaaaaaaaaaaaaaaaaaaa',categoryId:'22',tags:['fixture']}}]});
        }});
    t.after(()=>mf.dispose());
    const db=await mf.getD1Database('VOCAB_DB');
    await applyD1Schema(db, await loadD1Schema(root));
    for(const [path,expected] of [['/',601],['/',601],['/?fresh',1201]]) {
        const response=await mf.dispatchFetch('https://fixture.invalid'+path);
        assert.equal(response.status,200,await response.clone().text());assert.equal((await response.json()).duration,expected);
    }
    const display=await mf.dispatchFetch('https://fixture.invalid/?details&videoId=abcdefghijk',{headers:{'CF-IPCountry':'VN'}});
    assert.equal(display.status,200,await display.clone().text());
    const body=await display.json();assert.equal(body.title,'Official fixture title');assert.equal(body.category,'vlog');assert.equal(body.youtubeCategoryId,'22');
    assert.equal((await db.prepare('SELECT title FROM video_languages').first()).title,'Official fixture title');
    assert.equal(body.playbackAvailability,'region_blocked');
    const before = await db.prepare('SELECT metadata_observed_at, updated_at FROM video_languages').first();
    await db.prepare('UPDATE video_languages SET primary_language = ?, ai_languages = ?, sub_languages = ?')
        .bind('vi', '["zh"]', '["zh","vi"]').run();
    const corrected = await mf.dispatchFetch('https://fixture.invalid/?details&videoId=abcdefghijk');
    assert.equal(corrected.status, 200, await corrected.clone().text());
    assert.equal((await corrected.json()).primaryLanguage, 'zh');
    assert.deepEqual(
        await db.prepare('SELECT primary_language, sub_languages, metadata_observed_at, updated_at FROM video_languages').first(),
        { ...before, primary_language: 'zh', sub_languages: '["zh","vi"]' }
    );

    assert.equal(display.headers.get('Cache-Control'),'private, no-store');
    assert.equal(calls,2);
    assert.equal((await db.prepare('SELECT requests FROM video_metadata_api_budget').first()).requests,2);
    assert.equal((await db.prepare('SELECT duration_seconds FROM verified_video_metadata').first()).duration_seconds,1201);
});
