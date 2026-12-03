import {
    Component,
    ChangeDetectionStrategy,
    inject,
    signal,
    computed,
    effect,
    OnDestroy,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SupabaseService, I18nService } from '../../core/services';
import { isSupportedLearningLanguage } from '../../models';
import { PanelComponent } from '../../shared/components/panel/panel.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { LocaleNumberPipe } from '../../shared/pipes/locale-format.pipe';
import { Title, Meta, DomSanitizer, SafeUrl } from '@angular/platform-browser';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Learner {
    id: string;
    name: string;
    avatarUrl: string;
    country: string;
    targetLang: string;
    bio: string;
    level: number;
    currentStreak: number;
    totalVideosWatched: number;
    pinnedStamps: { id: string; imagePath: string }[];
}

function normalizeSharedLearner(raw: unknown): Learner | null {
    if (!raw || typeof raw !== 'object') return null;
    const record = raw as Record<string, unknown>;
    if (record['is_public'] === false) return null;
    const id = typeof record['id'] === 'string'
        ? record['id']
        : typeof record['user_id'] === 'string'
            ? record['user_id']
            : '';
    if (!UUID_RE.test(id)) return null;
    const rawStamps = Array.isArray(record['pinnedStamps'])
        ? record['pinnedStamps']
        : Array.isArray(record['pinned_stamps'])
            ? record['pinned_stamps']
            : [];
    const pinnedStamps = rawStamps
        .filter((s): s is { id: string; imagePath: string } =>
            !!s && typeof s === 'object' && typeof (s as Record<string, unknown>)['id'] === 'string' && typeof (s as Record<string, unknown>)['imagePath'] === 'string',
        );
    return {
        id,
        name: typeof record['name'] === 'string' ? record['name'] : '',
        avatarUrl: typeof record['avatarUrl'] === 'string'
            ? record['avatarUrl']
            : typeof record['avatar_url'] === 'string'
                ? record['avatar_url']
                : '',
        country: typeof record['country'] === 'string' ? record['country'] : '',
        targetLang: typeof record['targetLang'] === 'string'
            ? record['targetLang']
            : typeof record['target_lang'] === 'string'
                ? record['target_lang']
                : '',
        bio: typeof record['bio'] === 'string' ? record['bio'] : '',
        level: Number.isFinite(Number(record['level'])) ? Number(record['level']) : 1,
        currentStreak: Number.isFinite(Number(record['currentStreak'] ?? record['current_streak']))
            ? Number(record['currentStreak'] ?? record['current_streak'])
            : 0,
        totalVideosWatched: Number.isFinite(Number(record['totalVideosWatched'] ?? record['total_videos_watched']))
            ? Number(record['totalVideosWatched'] ?? record['total_videos_watched'])
            : 0,
        pinnedStamps,
    };
}
@Component({
    selector: 'app-learner-page',
    standalone: true,
    imports: [PanelComponent, RouterLink, IconComponent, EmptyStateComponent, LocaleNumberPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../account/account-experience.scss'],
    templateUrl: './learner-page.component.html',
})
export class LearnerPageComponent implements OnDestroy {
    private readonly route = inject(ActivatedRoute);
    private readonly supabase = inject(SupabaseService);
    private readonly sanitizer = inject(DomSanitizer);
    readonly i18n = inject(I18nService);
    private readonly title = inject(Title);
    private readonly meta = inject(Meta);
    readonly profile = signal<Learner | null>(null);
    readonly loading = signal(true);
    readonly failed = signal(false);
    readonly message = signal('');
    readonly avatarImgFailed = signal(false);
    readonly android =
        typeof navigator !== 'undefined' &&
        /Android/i.test(navigator.userAgent);
    readonly appUrl = computed(() => {
        const profile = this.profile();
        if (!profile || !UUID_RE.test(profile.id)) return '';
        const encodedId = encodeURIComponent(profile.id);
        const fallback = encodeURIComponent('https://app.voca.study/learner/' + encodedId);
        return `intent://learner/${encodedId}#Intent;scheme=voca;package=com.voca.voca_flutter;S.browser_fallback_url=${fallback};end`;
    });
    readonly safeAppUrl = computed<SafeUrl | null>(() => {
        const url = this.appUrl();
        return url ? this.sanitizer.bypassSecurityTrustUrl(url) : null;
    });
    readonly learner = computed(() => {
        const profile = this.profile();
        if (!profile) return null;
        const locale = this.i18n.currentLanguage();
        const country = /^[a-z]{2}$/i.test(profile.country || '')
            ? new Intl.DisplayNames([locale], { type: 'region' }).of(profile.country.toUpperCase()) : '';
        const language = isSupportedLearningLanguage(profile.targetLang)
            ? new Intl.DisplayNames([locale], { type: 'language' }).of(profile.targetLang) : '';
        return {
            ...profile,
            avatar: this.avatarImgFailed() ? null : this.safeImage(profile.avatarUrl),
            details: [country, language].filter(Boolean).join(' · '),
            stamps: profile.pinnedStamps.map(stamp => ({ ...stamp, image: this.safeImage(stamp.imagePath) })).filter(stamp => stamp.image),
        };
    });
    private readonly titleEffect = effect(() => {
        this.title.setTitle(this.i18n.t('accountExperience.profileTitle') + ' | Voca');
    });
    private generation = 0;
    private readonly subscription = this.route.paramMap.subscribe(() => {
        void this.load();
    });
    label(key: string): string {
        return this.i18n.t(`accountExperience.${key}`);
    }
    safeImage(value: string): string | null {
        if (
            value?.startsWith('/avatars/') ||
            value?.startsWith('/assets/avatars/')
        )
            return value;
        try {
            const url = new URL(value);
            return url.protocol === 'https:' ? url.href : null;
        } catch {
            return null;
        }
    }
    async load(): Promise<void> {
        const generation = ++this.generation;
        this.profile.set(null);
        this.loading.set(true);
        this.failed.set(false);
        this.message.set('');
        this.avatarImgFailed.set(false);
        this.meta.updateTag({ name: 'robots', content: 'noindex' });
        const id = this.route.snapshot.paramMap.get('userId') || '';
        if (!UUID_RE.test(id)) {
            this.loading.set(false);
            return;
        }
        try {
            const { data, error } = await this.supabase.client.rpc(
                'get_shared_learner_profile',
                { p_user_id: id },
            );
            if (generation !== this.generation) return;
            if (error) throw error;
            const normalized = normalizeSharedLearner(data);
            if (normalized) this.profile.set(normalized);
        } catch {
            if (generation === this.generation) this.failed.set(true);
        } finally {
            if (generation === this.generation) this.loading.set(false);
        }
    }
    async copy(): Promise<void> {
        const profile = this.profile(), generation = this.generation;
        if (!profile) return;
        try {
            await navigator.clipboard.writeText(
                'https://voca.study/learner/' + profile.id,
            );
            if (generation === this.generation) this.message.set(this.label('copied'));
        } catch {
            if (generation === this.generation) this.message.set(this.label('failed'));
        }
    }
    async share(): Promise<void> {
        const profile = this.profile(), generation = this.generation;
        if (!profile) return;
        if (!navigator.share) {
            await this.copy();
            return;
        }
        try {
            await navigator.share({
                title: profile.name,
                url: 'https://voca.study/learner/' + profile.id,
            });
        } catch (error) {
            if (generation === this.generation && !(error instanceof DOMException && error.name === 'AbortError'))
                this.message.set(this.label('failed'));
        }
    }
    ngOnDestroy(): void {
        this.generation++;
        this.subscription.unsubscribe();
        this.meta.removeTag('name="robots"');
    }
}
