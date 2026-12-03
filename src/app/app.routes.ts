import { inject } from '@angular/core';
import { CanActivateFn, Routes, Router } from '@angular/router';

const learningPage = { layout: 'app', onboarding: true } as const;
const accountPage = { layout: 'app', onboarding: false } as const;
const publicPage = { layout: 'public', onboarding: false } as const;

const REFERRAL_CODE_RE = /^(?:VOCA-)?[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,8}$/;

const referralAppRedirect: CanActivateFn = (route) => {
    const raw = (route.paramMap.get('code') ?? '').replace(/\s+/g, '').toUpperCase();
    const target = REFERRAL_CODE_RE.test(raw)
        ? `https://app.voca.study/invite/${raw.startsWith('VOCA-') ? raw : `VOCA-${raw}`}`
        : 'https://app.voca.study/';
    if (typeof window !== 'undefined') {
        window.location.replace(target);
    }
    return false;
};

const landingVideoParamRedirect: CanActivateFn = (route) => {
    const params = route.queryParamMap;
    if (params.has('v') || params.has('id') || params.has('playlist')) {
        return inject(Router).createUrlTree(['/video'], {
            queryParams: route.queryParams,
            fragment: route.fragment ?? undefined
        });
    }
    return true;
};

export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        canActivate: [landingVideoParamRedirect],
        title: 'Voca — Learn Languages from YouTube with Interactive Subtitles',
        data: {
            ...publicPage,
            description: 'Learn Japanese, Chinese, Korean, English, and Vietnamese by watching YouTube videos with interactive dual subtitles, dictionary lookups, AI transcription, and SM-2 flashcards on Web and Mobile.',
            keywords: 'youtube language learning, voca app, flutter language app, dual subtitles, furigana, pinyin, srs flashcards, japanese, chinese, korean, english, vietnamese'
        },
        loadComponent: () => import('./features/landing/landing-page.component')
            .then(m => m.LandingPageComponent)
    },
    {
        path: 'r/:code',
        canActivate: [referralAppRedirect],
        data: publicPage,
        loadComponent: () => import('./features/landing/landing-page.component')
            .then(m => m.LandingPageComponent)
    },
    {
        path: 'r',
        pathMatch: 'full',
        canActivate: [referralAppRedirect],
        data: publicPage,
        loadComponent: () => import('./features/landing/landing-page.component')
            .then(m => m.LandingPageComponent)
    },
    {
        path: 'invite/:code',
        canActivate: [referralAppRedirect],
        data: publicPage,
        loadComponent: () => import('./features/landing/landing-page.component')
            .then(m => m.LandingPageComponent)
    },
    {
        path: 'invite',
        pathMatch: 'full',
        canActivate: [referralAppRedirect],
        data: publicPage,
        loadComponent: () => import('./features/landing/landing-page.component')
            .then(m => m.LandingPageComponent)
    },
    { path: 'learner/:userId', data: publicPage, title: 'Learner Profile | Voca', loadComponent: () => import('./features/learner/learner-page.component').then(m => m.LearnerPageComponent) },
    { path: 'account/subscription', data: accountPage, title: 'Subscription | Voca', loadComponent: () => import('./features/account/subscription-page.component').then(m => m.SubscriptionPageComponent) },
    { path: 'auth/mobile-recovery', title: 'Password Recovery | Voca', data: {...publicPage, recovery: true}, loadComponent: () => import('./features/account/account-page.component').then(m => m.AccountPageComponent) },
    { path: 'account/recovery', title: 'Password Recovery | Voca', data: {...publicPage, recovery: true}, loadComponent: () => import('./features/account/account-page.component').then(m => m.AccountPageComponent) },
    { path: 'account', data: accountPage, title: 'Account | Voca', loadComponent: () => import('./features/account/account-page.component').then(m => m.AccountPageComponent) },
    { path: 'video/:videoId', redirectTo: ({params, queryParams}) => inject(Router).createUrlTree(['/video'], {queryParams: {...queryParams, id: params['videoId']}}) },
    {
        path: 'video',
        title: 'Watch & Learn with Subtitles | Voca',
        data: {
            ...learningPage,
            description: 'Watch YouTube videos with interactive dual subtitles, real-time furigana, pinyin, and instant dictionary lookups.',
            keywords: 'youtube language learning, dual subtitles, furigana, pinyin, shadow reading, learn japanese, learn chinese, learn korean'
        },
        loadComponent: () => import('./features/video/video-page/video-page.component')
            .then(m => m.VideoPageComponent)
    },
    {
        path: 'dictionary',
        title: 'Dictionary & Grammar Lookup | Voca',
        data: {
            ...learningPage,
            description: 'Comprehensive multilingual dictionary and grammar pattern search for Japanese, Chinese, Korean, and English.',
            keywords: 'japanese dictionary, chinese dictionary, korean dictionary, grammar patterns, pitch accent, hanzi, kanji lookup'
        },
        loadComponent: () => import('./features/dictionary/dictionary-page/dictionary-page.component')
            .then(m => m.DictionaryPageComponent)
    },
    {
        path: 'study',
        title: 'Flashcard Review | Voca',
        data: {
            ...learningPage,
            description: 'Review saved vocabulary with smart flashcards, native audio pronunciations, and daily streak tracking.',
            keywords: 'vocabulary flashcards, language review, spaced repetition, vocabulary notebook, memorize words'
        },
        loadComponent: () => import('./features/vocabulary/study-page/study-page.component')
            .then(m => m.StudyPageComponent)
    },
    {
        path: 'explore',
        title: 'Explore Curated Playlists & Channels | Voca',
        data: {
            ...learningPage,
            description: 'Discover authentic YouTube channels and curated playlists organized by language level and topic.',
            keywords: 'language learning playlists, japanese youtube channels, chinese youtube channels, korean youtube channels'
        },
        loadComponent: () => import('./features/playlist/playlist-page/playlist-page.component')
            .then(m => m.PlaylistPageComponent)
    },
    {
        path: 'history',
        title: 'Learning History & Watch Log | Voca',
        data: {
            ...learningPage,
            description: 'Track your language learning journey, resume watched videos, and review saved study progress.',
            keywords: 'learning history, watch progress, resume video'
        },
        loadComponent: () => import('./features/history/history-page/history-page.component')
            .then(m => m.HistoryPageComponent)
    },
    {
        path: 'terms',
        title: 'Terms of Service | Voca',
        data: {
            ...publicPage,
            description: 'Terms of Service and user agreement for the Voca language immersion platform.',
            keywords: 'terms of service, user agreement, youtube terms, voca terms'
        },
        loadComponent: () => import('./features/legal/terms-page/terms-page.component')
            .then(m => m.TermsPageComponent)
    },
    {
        path: 'privacy',
        title: 'Privacy Policy | Voca',
        data: {
            ...publicPage,
            description: 'Privacy Policy and data practices for the Voca language immersion platform.',
            keywords: 'privacy policy, data protection, offline storage, supabase, voca privacy'
        },
        loadComponent: () => import('./features/legal/privacy-page/privacy-page.component')
            .then(m => m.PrivacyPageComponent)
    },
    {
        path: 'tos',
        redirectTo: 'terms',
        pathMatch: 'full'
    },
    {
        path: 'terms-of-service',
        redirectTo: 'terms',
        pathMatch: 'full'
    },
    {
        path: 'privacy-policy',
        redirectTo: 'privacy',
        pathMatch: 'full'
    },
    {
        path: 'playlists',
        redirectTo: 'explore',
        pathMatch: 'full'
    },
    {
        path: 'playlist',
        redirectTo: 'explore',
        pathMatch: 'full'
    },
    {
        path: 'vocabulary',
        redirectTo: 'dictionary',
        pathMatch: 'full'
    },
    { path: '**', data: publicPage, title: 'Page Not Found | Voca', loadComponent: () => import('./features/account/not-found-page.component').then(m => m.NotFoundPageComponent) }
];
