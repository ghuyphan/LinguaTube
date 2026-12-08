import { Component, ChangeDetectionStrategy, signal, effect, inject, PLATFORM_ID, computed, Injector, OnDestroy, NgZone, untracked } from '@angular/core';
import { CommonModule, isPlatformBrowser, DOCUMENT } from '@angular/common';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';
import { IconComponent } from './shared/components/icon/icon.component';
import { SettingsSheetComponent } from './components/settings-sheet/settings-sheet.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { BottomSheetComponent } from './shared/components/bottom-sheet/bottom-sheet.component';
import { OnboardingComponent } from './components/onboarding/onboarding.component';
import { CommandPaletteComponent } from './shared/components/command-palette/command-palette.component';
import { StreakDialogComponent } from './components/streak-dialog/streak-dialog.component';
import { AiCreditsDialogComponent } from './components/ai-credits-dialog/ai-credits-dialog.component';
import { AchievementsDialogComponent } from './components/achievements-dialog/achievements-dialog.component';
import { ProUpgradeDialogComponent } from './components/pro-upgrade-dialog/pro-upgrade-dialog.component';
import { GrammarPopupComponent } from './features/dictionary/grammar-popup/grammar-popup.component';
import { ToastComponent } from './shared/components/toast/toast.component';
import { I18nService, SettingsService, SeoService, PwaService, GamificationService, AppUpdateService, KeyboardShortcutService } from './core/services';
import { YoutubeService, TranscriptService, PlayerViewService } from './features/video';
import { StreakService } from './services/streak.service';
import { GrammarService } from './services/grammar.service';
import { BottomSheetService } from './services/bottom-sheet.service';
import { PlaylistService } from './features/playlist/playlist.service';
import { VocabularyService } from './features/vocabulary/vocabulary.service';
import { VideoRecommendationService } from './core/services/video-recommendation.service';
import { OptionPickerComponent } from './shared/components/option-picker/option-picker.component';
import { RouteExperienceService } from './core/services/route-experience.service';
import { UILanguage } from './core/services/i18n.service';
import { IdlePreloadStrategy } from './core/strategies/idle-preload.strategy';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    IconComponent,
    SettingsSheetComponent,
    SidebarComponent,
    BottomSheetComponent,
    OnboardingComponent,
    OptionPickerComponent,
    CommandPaletteComponent,
    StreakDialogComponent,
    AiCreditsDialogComponent,
    AchievementsDialogComponent,
    ProUpgradeDialogComponent,
    GrammarPopupComponent,
    ToastComponent
  ],
  template: `
    <div class="app" [class.has-sidebar]="!experience.publicLayout()" [class.public-layout]="experience.publicLayout()" [class.sidebar-collapsed]="sidebarCollapsed()">
      
      <!-- Desktop Sidebar -->
      @if (!experience.publicLayout()) {
      <app-sidebar 
        class="desktop-sidebar"
        (openSettings)="showSettingsSheet.set(true)"
        (openCommandPalette)="showCommandPalette.set(true)"
        (openStreak)="showStreakSheet.set(true)"
        (openAiCredits)="showAiCreditsSheet.set(true)"
        (openAchievements)="showAchievementsSheet.set(true)"
        (openProUpgrade)="showProUpgradeSheet.set(true)"
      />
      }

        <div class="app__content">
          @if (experience.publicLayout()) {
            <header class="public-header">
              <a class="public-brand" routerLink="/"><img src="/icons/icon-192x192.png" alt="" width="34" height="34" /><span>Voca</span></a>
              <div class="public-header__actions">
                <button type="button" class="btn btn-secondary public-language" (click)="showPublicLanguagePicker.set(true)"
                  [attr.aria-label]="i18n.t('settings.interfaceLanguage') + ': ' + currentPublicLanguage().nativeName" aria-haspopup="dialog" [attr.aria-expanded]="showPublicLanguagePicker()">
                  <img [src]="currentPublicLanguage().flag" width="18" height="18" alt="" />
                  <span>{{ currentPublicLanguage().nativeName }}</span>
                  <app-icon name="chevron-down" [size]="14" />
                </button>
                @defer (when showPublicLanguagePicker()) {
                  @if (showPublicLanguagePicker()) {
                    <app-option-picker [options]="i18n.languageOptions" [value]="i18n.currentLanguage()"
                      [isOpen]="showPublicLanguagePicker()" [title]="i18n.t('settings.interfaceLanguage')"
                      (selected)="setPublicLanguage($event)" (closed)="showPublicLanguagePicker.set(false)" />
                  }
                }
                <a class="btn btn-secondary" routerLink="/account">{{ i18n.t('accountExperience.account') }}</a>
                <a class="btn btn-primary" href="https://app.voca.study/">
                  <app-icon name="play-circle" [size]="16" />
                  <span>{{ i18n.t('landing.launchWebApp') }}</span>
                </a>
              </div>
            </header>
            @if (appUpdate.forceUpdateRequired()) {
              <aside class="public-update" role="status">
                <span>{{ i18n.t('app.updateRequiredDesc') }}</span>
                <button class="btn btn-primary" (click)="appUpdate.applyUpdate()" [disabled]="appUpdate.isApplyingUpdate()">{{ i18n.t('app.reloadNow') }}</button>
              </aside>
            }
          }
          <main class="main" [class.video-active]="hasVideo()">
            <div class="container">
              <router-outlet />
            </div>
          </main>
          @if (experience.publicLayout()) {
            <footer class="public-footer">
              <span>Voca</span>
              <nav [attr.aria-label]="i18n.t('legal.documents')">
                <a routerLink="/">{{ i18n.t('landing.homeLink') }}</a>
                <a routerLink="/" fragment="download">{{ i18n.t('landing.mobileAppLink') }}</a>
                <a routerLink="/terms">{{ i18n.t('legal.tabTerms') }}</a>
                <a routerLink="/privacy">{{ i18n.t('legal.tabPrivacy') }}</a>
                <a href="https://app.voca.study/">{{ i18n.t('legal.backToApp') }}</a>
              </nav>
            </footer>
          }
        </div>

        @if (!experience.publicLayout()) {
        <!-- Mobile Bottom Navigation (Material 3) -->
        <nav class="bottom-nav">
          <div class="bottom-nav__items">
            <a
              class="bottom-nav__item"
              routerLink="/video"
              (click)="onLearnNavClick($event)"
              (pointerenter)="onNavHover('/video')"
              (touchstart)="onNavHover('/video')"
              [class.active]="isVideoActive()"
              [attr.aria-current]="isVideoActive() ? 'page' : null"
            >
              <div class="bottom-nav__icon-wrap">
                <app-icon name="play-circle" [size]="22" />
              </div>
              <span>{{ i18n.t('nav.watch') }}</span>
            </a>
            <a
              class="bottom-nav__item"
              routerLink="/study"
              (click)="onStudyNavClick($event)"
              (pointerenter)="onNavHover('/study')"
              (touchstart)="onNavHover('/study')"
              [class.active]="isStudyActive()"
              [attr.aria-current]="isStudyActive() ? 'page' : null"
            >
              <div class="bottom-nav__icon-wrap">
                <app-icon name="graduation-cap" [size]="22" />
              </div>
              <span>{{ i18n.t('nav.review') }}</span>
            </a>
            <button
              class="bottom-nav__item--create"
              type="button"
              (click)="openNewVideo()"
              [attr.aria-label]="i18n.t('nav.newVideo') || 'New Video'"
              [attr.title]="i18n.t('nav.newVideo') || 'New Video'"
            >
              <div class="create-btn-core">
                <app-icon name="plus" [size]="20" />
              </div>
            </button>
            <a
              class="bottom-nav__item"
              routerLink="/dictionary"
              (pointerenter)="onNavHover('/dictionary')"
              (touchstart)="onNavHover('/dictionary')"
              [class.active]="isDictionaryActive()"
              [attr.aria-current]="isDictionaryActive() ? 'page' : null"
            >
              <div class="bottom-nav__icon-wrap">
                <app-icon name="book-open" [size]="22" />
              </div>
              <span>{{ i18n.t('nav.vocab') }}</span>
            </a>
            <button
              class="bottom-nav__item"
              type="button"
              [class.active]="isMoreActive()"
              (click)="toggleMoreSheet()"
              aria-haspopup="dialog"
              [attr.aria-expanded]="showMoreSheet()"
              [attr.aria-label]="i18n.t('nav.more') || 'More'"
            >
              <div class="bottom-nav__icon-wrap">
                <app-icon name="more-horizontal" [size]="22" />
                @if (gamification.hasClaimableRewards()) {
                  <span class="bottom-nav__dot"></span>
                }
              </div>
              <span>{{ i18n.t('nav.more') }}</span>
            </button>
          </div>
        </nav>

        <!-- More Menu Sheet -->
        <app-bottom-sheet
          [isOpen]="showMoreSheet()"
          [title]="i18n.t('nav.more') || 'More'"
          [showCloseButton]="false"
          [maxHeight]="'auto'"
          (closed)="showMoreSheet.set(false)"
        >
          <div class="more-menu">
            <!-- Mobile Motivation, Level & AI Credits Quick Bar -->
            <div class="more-menu__stats">
              <button class="more-stat-card" (click)="openStreakFromMore()">
                <app-icon name="fire" [size]="20" class="stat-icon--fire" />
                <div class="more-stat-info">
                  <span class="more-stat-val">{{ streak.currentStreak() }}</span>
                  <span class="more-stat-lbl">{{ i18n.t('streak.dayStreak') || 'Day Streak' }}</span>
                </div>
              </button>
              <button class="more-stat-card" (click)="openAchievementsFromMore()">
                <div class="more-stat-icon-wrap">
                  <app-icon [name]="gamification.userLevelIcon()" [size]="20" class="stat-icon--level" />
                  @if (gamification.hasClaimableRewards()) {
                    <span class="more-stat-dot"></span>
                  }
                </div>
                <div class="more-stat-info">
                  <span class="more-stat-val">{{ gamification.userLevel() }}</span>
                  <span class="more-stat-lbl">{{ i18n.t('gamification.level') || 'Level' }}</span>
                </div>
              </button>
              <button class="more-stat-card" (click)="openAiCreditsFromMore()">
                <app-icon name="diamond" [size]="20" class="stat-icon--diamond" />
                <div class="more-stat-info">
                  <span class="more-stat-val">{{ transcript.diamonds() }}/{{ transcript.maxDiamonds() }}</span>
                  <span class="more-stat-lbl">{{ i18n.t('subtitle.aiCredits') }}</span>
                </div>
              </button>
            </div>

            <!-- Action Rows (Personal Library & Settings) -->
            <button class="more-menu__item" (click)="navigateFromMore('/explore')"
              (pointerenter)="onNavHover('/explore')" (touchstart)="onNavHover('/explore')">
              <div class="more-menu__item-icon">
                <app-icon name="list-video" [size]="18" />
              </div>
              <div class="more-menu__item-text">
                <span class="more-menu__item-title">{{ i18n.t('playlist.title') || i18n.t('nav.playlists') }}</span>
              </div>
              <app-icon name="chevron-right" [size]="16" class="more-menu__chevron" />
            </button>

            <button class="more-menu__item" (click)="navigateFromMore('/history')"
              (pointerenter)="onNavHover('/history')" (touchstart)="onNavHover('/history')">
              <div class="more-menu__item-icon">
                <app-icon name="history" [size]="18" />
              </div>
              <div class="more-menu__item-text">
                <span class="more-menu__item-title">{{ i18n.t('history.title') }}</span>
              </div>
              <app-icon name="chevron-right" [size]="16" class="more-menu__chevron" />
            </button>

            @if (pwa.canInstall()) {
              <button class="more-menu__item more-menu__item--install" (click)="installAppFromMore()">
                <div class="more-menu__item-icon more-menu__item-icon--install">
                  <app-icon name="download" [size]="18" />
                </div>
                <div class="more-menu__item-text">
                  <span class="more-menu__item-title">{{ i18n.t('pwa.installApp') }}</span>
                  <span class="more-menu__item-desc">{{ i18n.t('pwa.installDesc') }}</span>
                </div>
                <app-icon name="chevron-right" [size]="16" class="more-menu__chevron" />
              </button>
            }

            @if (appUpdate.updateAvailable()) {
              <button class="more-menu__item more-menu__item--update" (click)="openUpdateFromMore()">
                <div class="more-menu__item-icon more-menu__item-icon--update">
                  <app-icon name="refresh-cw" [size]="18" />
                </div>
                <div class="more-menu__item-text">
                  <span class="more-menu__item-title">{{ i18n.t('app.updateAvailable') }}</span>
                  <span class="more-menu__item-desc">{{ i18n.t('settings.updateReady') }}</span>
                </div>
                <span class="update-badge-dot"></span>
                <app-icon name="chevron-right" [size]="16" class="more-menu__chevron" />
              </button>
            }

            <div class="more-menu__divider"></div>

            <button class="more-menu__item" (click)="openSettingsFromMore()">
              <div class="more-menu__item-icon">
                <app-icon name="settings" [size]="18" />
              </div>
              <div class="more-menu__item-text">
                <span class="more-menu__item-title">{{ i18n.t('nav.settings') }}</span>
              </div>
              <app-icon name="chevron-right" [size]="16" class="more-menu__chevron" />
            </button>
          </div>
        </app-bottom-sheet>

        <!-- Bottom Sheets -->
        @defer (when showSettingsSheet(); prefetch on idle) {
          <app-settings-sheet 
            [isOpen]="showSettingsSheet()" 
            (closed)="showSettingsSheet.set(false)" 
            (openStreak)="openStreakFromSettings()"
            (openAchievements)="openAchievementsFromSettings()"
            (openAiCredits)="openAiCreditsFromSettings()"
            (openProUpgrade)="showProUpgradeSheet.set(true)"
          />
        }

        @defer (when showStreakSheet(); prefetch on idle) {
          <app-bottom-sheet
            [isOpen]="showStreakSheet()"
            [title]="i18n.t('streak.dayStreak') || 'Streak'"
            [showCloseButton]="true"
            (closed)="showStreakSheet.set(false)"
          >
            <app-streak-dialog [isOpen]="showStreakSheet()" (dismissed)="sheetService.closeTop()" />
          </app-bottom-sheet>
        }

        @defer (when showAiCreditsSheet(); prefetch on idle) {
          <app-bottom-sheet
            [isOpen]="showAiCreditsSheet()"
            [title]="i18n.t('subtitle.aiCredits') || 'Audio Sync Passes'"
            [showCloseButton]="true"
            (closed)="showAiCreditsSheet.set(false)"
          >
            @if (showAiCreditsSheet()) {
              <app-ai-credits-dialog (dismissed)="sheetService.closeTop()" (openProUpgrade)="openProUpgradeFromAiCredits()" />
            }
          </app-bottom-sheet>
        }

        @defer (when showAchievementsSheet(); prefetch on idle) {
          <app-bottom-sheet
            [isOpen]="showAchievementsSheet()"
            [title]="i18n.t('achievements.title') || 'Achievements & Level'"
            [showCloseButton]="true"
            maxWidth="500px"
            (closed)="showAchievementsSheet.set(false)"
          >
            @if (showAchievementsSheet()) {
              <app-achievements-dialog (dismissed)="sheetService.closeTop()" />
            }
          </app-bottom-sheet>
        }

        @defer (when showProUpgradeSheet(); prefetch on idle) {
          <app-bottom-sheet
            [isOpen]="showProUpgradeSheet()"
            [title]="i18n.t('pro.title') || 'Voca Pro'"
            [showCloseButton]="true"
            maxWidth="460px"
            (closed)="showProUpgradeSheet.set(false)"
          >
            @if (showProUpgradeSheet()) {
              <app-pro-upgrade-dialog (dismissed)="showProUpgradeSheet.set(false)" />
            }
          </app-bottom-sheet>
        }

        <!-- Command Palette (lazy loaded on demand) -->
        @defer (when showCommandPalette(); prefetch on idle) {
          <app-command-palette
            [isOpen]="showCommandPalette()"
            (submitted)="onCommandPaletteSearch($event)"
            (closed)="showCommandPalette.set(false)"
          />
        }

        <!-- Onboarding Welcome Flow (lazy loaded when not completed) -->
        @defer (when onboardingVisible(); prefetch on idle) {
          @if (onboardingVisible()) {
            <app-onboarding (dismissed)="dismissOnboarding()" />
          }
        }

        <!-- App-Wide Grammar Popup (lazy loaded on demand) -->
        @defer (when grammar.isPopupVisible(); prefetch on idle) {
          @if (grammar.selectedPattern()) {
            <app-grammar-popup
              [pattern]="grammar.selectedPattern()"
              [isOpen]="grammar.isPopupVisible()"
              (closed)="grammar.closePopup()"
            />
          }
        }

        }

      <!-- Update prompts are deferred while reading public pages. -->
      <app-bottom-sheet
        [isOpen]="!experience.publicLayout() && appUpdate.showUpdateSheet()"
        [title]="(appUpdate.forceUpdateRequired() ? i18n.t('app.updateRequired') : i18n.t('app.updateAvailable')) || 'Update Available'"
        [showCloseButton]="!appUpdate.forceUpdateRequired()"
        [maxHeight]="'85vh'"
        (closed)="appUpdate.dismissUpdate()"
      >
        <div class="update-sheet">
          <div class="update-sheet__icon" [class.update-sheet__icon--alert]="appUpdate.forceUpdateRequired()">
            <app-icon [name]="appUpdate.forceUpdateRequired() ? 'alert-circle' : 'refresh-cw'" [size]="32" />
          </div>
          <div class="update-sheet__header-group">
            <h3 class="update-sheet__title">
              {{ appUpdate.forceUpdateRequired() ? i18n.t('app.updateRequired') : i18n.t('app.updateAvailable') }}
            </h3>
            <span class="update-sheet__version-badge">
              v{{ appUpdate.incomingVersion() || appUpdate.currentVersion() }}
            </span>
          </div>
          <p class="update-sheet__message">
            {{ appUpdate.forceUpdateRequired() ? i18n.t('app.updateRequiredDesc') : i18n.t('app.updateMessage') }}
          </p>

          @if (appUpdate.incomingHighlights().length > 0) {
            <div class="update-sheet__changelog">
              <div class="update-sheet__changelog-title">
                <app-icon name="star" [size]="15" />
                <span>{{ i18n.t('app.whatsNew') || "What's New" }}</span>
              </div>
              <ul class="update-sheet__changelog-list">
                @for (item of appUpdate.incomingHighlights(); track $index) {
                  <li class="update-sheet__changelog-item">
                    <span class="update-sheet__bullet">•</span>
                    <span>{{ item }}</span>
                  </li>
                }
              </ul>
            </div>
          }

          <div class="update-sheet__actions">
            @if (!appUpdate.forceUpdateRequired()) {
              <button class="update-sheet__btn update-sheet__btn--secondary" (click)="appUpdate.dismissUpdate()">
                {{ i18n.t('app.updateLater') }}
              </button>
            }
            <button class="update-sheet__btn update-sheet__btn--primary" (click)="appUpdate.applyUpdate()">
              {{ i18n.t('app.updateNow') }}
            </button>
          </div>
        </div>
      </app-bottom-sheet>

      <!-- iOS Install Guide Sheet -->
      <app-bottom-sheet
        [isOpen]="!experience.publicLayout() && pwa.showIosInstallGuide()"
        [title]="i18n.t('pwa.iosGuideTitle') || 'Install Voca'"
        [showCloseButton]="true"
        [maxHeight]="'auto'"
        (closed)="pwa.closeIosInstallGuide()"
      >
        <div class="ios-install-sheet">
          <div class="ios-install-sheet__header">
            <div class="ios-install-sheet__icon">
              <img src="icons/apple-icon-180.png" alt="Voca" class="ios-install-logo" />
            </div>
            <h3 class="ios-install-sheet__title">{{ i18n.t('pwa.iosGuideTitle') }}</h3>
            <p class="ios-install-sheet__desc">{{ i18n.t('pwa.installDesc') }}</p>
          </div>

          <div class="ios-install-steps">
            <div class="ios-step-card">
              <div class="ios-step-num">1</div>
              <div class="ios-step-text">
                <span>{{ i18n.t('pwa.iosStep1') }}</span>
                <span class="ios-step-hint">
                  <app-icon name="share-ios" [size]="16" />
                </span>
              </div>
            </div>

            <div class="ios-step-card">
              <div class="ios-step-num">2</div>
              <div class="ios-step-text">
                <span>{{ i18n.t('pwa.iosStep2') }}</span>
                <span class="ios-step-hint">
                  <app-icon name="plus" [size]="16" />
                </span>
              </div>
            </div>

            <div class="ios-step-card">
              <div class="ios-step-num">3</div>
              <div class="ios-step-text">
                <span>{{ i18n.t('pwa.iosStep3') }}</span>
              </div>
            </div>
          </div>

          <button class="ios-install-btn" (click)="pwa.closeIosInstallGuide()">
            {{ i18n.t('pwa.gotIt') }}
          </button>
        </div>
      </app-bottom-sheet>

      <!-- App Updating Sheet (Consistent with all Voca Bottom Sheets) -->
      <app-bottom-sheet
        [isOpen]="appUpdate.isApplyingUpdate()"
        [title]="i18n.t('app.updatingApp') || 'Updating Voca...'"
        [showDragHandle]="false"
        [showCloseButton]="false"
        [allowBackdropClose]="false"
        [allowEscapeClose]="false"
        [zIndex]="100000"
      >
        <div class="update-sheet update-sheet--updating">
          <div class="update-sheet__logo-wrap">
            <div class="update-sheet__logo-box">
              <img src="icons/icon-192x192.png" alt="Voca" class="update-sheet__logo" />
            </div>
            <div class="update-sheet__pulse-ring"></div>
          </div>

          <div class="update-sheet__header-group">
            <h3 class="update-sheet__title">
              {{ i18n.t('app.updatingApp') || 'Updating Voca...' }}
            </h3>
            @if (appUpdate.incomingVersion() || appUpdate.currentVersion()) {
              <span class="update-sheet__version-badge">
                v{{ appUpdate.incomingVersion() || appUpdate.currentVersion() }}
              </span>
            }
          </div>

          <p class="update-sheet__message">
            {{ i18n.t('app.updatingDesc') || 'Getting the latest features ready for you...' }}
          </p>

          <div class="update-sheet__progress" role="progressbar" aria-label="Updating Voca">
            <div class="update-sheet__progress-bar"></div>
          </div>

          @if (appUpdate.showReloadFallback()) {
            <button class="update-sheet__reload-btn" (click)="appUpdate.forceReload()" type="button">
              <app-icon name="refresh-cw" [size]="12" />
              <span>{{ i18n.t('app.reloadNow') || 'Reload' }}</span>
            </button>
          }
        </div>
      </app-bottom-sheet>

      @if (!experience.publicLayout()) { <app-toast /> }
    </div>
  `,
  styleUrls: ['./public-layout.scss'],
  styles: [`
    .app {
      min-height: 100vh;
      min-height: var(--app-height, 100dvh);
      display: flex;
      flex-direction: column;
      background: var(--bg-primary);
    }

    .app__content {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .main {
      flex: 1;
      padding: var(--space-lg) 0;
    }

    /* Desktop: with sidebar */
    @media (min-width: 769px) and (min-height: 501px) {
      .app.has-sidebar {
        flex-direction: row;
      }

      .app.has-sidebar .app__content {
        /* Use exact sidebar width - content adjusts smoothly when sidebar toggles */
        padding-left: var(--sidebar-width, 15.75rem); /* Match .sidebar width exactly */
        transition: padding-left 0.3s cubic-bezier(0.2, 0, 0, 1);
        will-change: padding-left;
      }

      .app.has-sidebar.sidebar-collapsed .app__content {
        padding-left: 4.5rem; /* Match .sidebar.collapsed width exactly */
      }

      .bottom-nav {
        display: none !important;
      }
    }

    /* Mobile portrait: hide sidebar, show bottom nav */
    @media (max-width: 768px) {
      .desktop-sidebar {
        display: none !important;
      }

      .app__content {
        margin-left: 0;
        width: 100%;
      }

      .main {
        padding: max(var(--space-md), env(safe-area-inset-top, var(--space-md))) 0 calc(var(--bottom-nav-total-height) + var(--space-xs)) 0;
      }

      .main.video-active {
        padding-top: 0;
      }
    }

    /* Landscape phones: treat as mobile */
    @media (max-height: 500px) and (orientation: landscape) {
      .desktop-sidebar {
        display: none !important;
      }

      .app__content {
        margin-left: 0;
        width: 100%;
      }

      .main {
        padding: var(--space-sm) 0 calc(var(--safe-area-bottom) + var(--space-xs)) 0;
      }

      .main.video-active {
        padding-top: 0;
      }
    }

    /* Update Sheet Styles */
    .update-sheet {
      padding: var(--space-lg) var(--space-lg) calc(var(--space-lg) + env(safe-area-inset-bottom, 0px));
      max-width: 440px;
      margin: 0 auto;
      text-align: center;
    }

    .update-sheet__icon {
      width: 4rem;
      height: 4rem;
      margin: 0 auto var(--space-md);
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(74, 111, 165, 0.1);
      border-radius: var(--border-radius-round);
      color: var(--info);

      &.update-sheet__icon--alert {
        background: rgba(239, 68, 68, 0.12);
        color: #ef4444;
      }
    }

    .update-sheet__header-group {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-xs);
      margin-bottom: var(--space-xs);
      flex-wrap: wrap;
    }

    .update-sheet__title {
      font-size: 1.125rem;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: var(--text-primary);
      margin: 0;
    }

    .update-sheet__version-badge {
      display: inline-flex;
      align-items: center;
      padding: 0.125rem 0.5rem;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-round);
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--accent-primary);
    }

    .update-sheet__message {
      font-size: 0.875rem;
      color: var(--text-muted);
      margin: 0 0 var(--space-md);
      line-height: 1.5;
    }

    .update-sheet__changelog {
      text-align: left;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-md);
      padding: var(--space-sm) var(--space-md);
      margin: 0 0 var(--space-lg);
    }

    .update-sheet__changelog-title {
      display: flex;
      align-items: center;
      gap: var(--space-2xs);
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--text-primary);
      margin-bottom: var(--space-2xs);

      app-icon {
        color: var(--accent-primary);
      }
    }

    .update-sheet__changelog-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .update-sheet__changelog-item {
      display: flex;
      align-items: flex-start;
      gap: var(--space-xs);
      font-size: 0.8125rem;
      line-height: 1.4;
      color: var(--text-secondary);
    }

    .update-sheet__bullet {
      color: var(--accent-primary);
      font-weight: 700;
      line-height: 1.4;
    }

    .update-sheet__actions {
      display: flex;
      gap: var(--space-sm);
    }

    .update-sheet__btn {
      flex: 1;
      min-height: 2.75rem;
      padding: 0 var(--space-md);
      border-radius: var(--border-radius-md);
      font-size: 0.9375rem;
      font-weight: 600;
      border: none;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: all var(--transition-fast);
    }

    .update-sheet__btn--secondary {
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      color: var(--text-primary);
    }

    .update-sheet__btn--primary {
      background: var(--accent-primary);
      color: white;
    }

    @media (hover: hover) {
      .update-sheet__btn--secondary:hover {
        background: var(--bg-hover);
      }

      .update-sheet__btn--primary:hover {
        opacity: 0.9;
      }
    }

    /* Updating State inside Bottom Sheet */
    .update-sheet--updating {
      user-select: none;
    }

    .update-sheet__logo-wrap {
      position: relative;
      width: 4rem;
      height: 4rem;
      margin: 0 auto var(--space-md);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .update-sheet__logo-box {
      width: 4rem;
      height: 4rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 50%, #BAE6FD 100%);
      border-radius: var(--border-radius-lg, 16px);
      border: 1px solid rgba(255, 255, 255, 0.7);
      box-shadow: 0 6px 20px rgba(2, 132, 199, 0.2), inset 0 1px 1px rgba(255, 255, 255, 0.8);
      animation: crestFloat 3.2s ease-in-out infinite alternate;
      position: relative;
      z-index: 2;
      overflow: hidden;
    }

    .update-sheet__logo {
      width: 100%;
      height: 100%;
      display: block;
    }

    .update-sheet__pulse-ring {
      position: absolute;
      inset: -6px;
      border-radius: 22px;
      border: 2px solid var(--accent-primary, #E84562);
      opacity: 0;
      animation: updateRing 2.2s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
      z-index: 1;
    }

    .update-sheet__progress {
      width: 100%;
      max-width: 220px;
      height: 4px;
      background: var(--bg-secondary);
      border-radius: var(--border-radius-pill);
      overflow: hidden;
      position: relative;
      margin: 0 auto;
    }

    .update-sheet__progress-bar {
      position: absolute;
      top: 0;
      left: 0;
      bottom: 0;
      background: linear-gradient(
        90deg,
        var(--accent-primary-hover, #D83855),
        var(--accent-primary, #E84562),
        #FF7E93
      );
      border-radius: var(--border-radius-pill);
      box-shadow: 0 0 8px rgba(var(--accent-primary-rgb, 232, 69, 98), 0.4);
      animation: updateProgressIndeterminate 1.4s infinite ease-in-out;
    }

    .update-sheet__reload-btn {
      margin-top: var(--space-lg);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-pill);
      font-size: var(--text-xs, 0.75rem);
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      animation: fadeIn 0.25s ease-out;
      transition: all var(--transition-fast);

      &:hover {
        background: var(--bg-hover);
        color: var(--text-primary);
        border-color: var(--border-color-hover, var(--border-color));
      }
    }

    @keyframes updateRing {
      0% { transform: scale(0.9); opacity: 0.8; }
      100% { transform: scale(1.4); opacity: 0; }
    }

    @keyframes updateProgressIndeterminate {
      0% { left: -40%; width: 40%; }
      50% { left: 20%; width: 60%; }
      100% { left: 100%; width: 40%; }
    }

    @media (prefers-reduced-motion: reduce) {
      .update-sheet__logo-box,
      .update-sheet__pulse-ring,
      .update-sheet__progress-bar {
        animation: none !important;
      }

      .update-sheet__progress-bar {
        left: 0 !important;
        width: 100% !important;
        opacity: 0.8;
      }
    }

    /* More Menu */
    .more-menu {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: var(--space-xs) 0 calc(var(--space-md) + env(safe-area-inset-bottom, 0px));
      max-width: 440px;
      margin: 0 auto;
    }

    .more-menu__stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--space-xs);
      padding: 0 var(--space-md) var(--space-xs);
    }

    .more-stat-card {
      display: flex;
      align-items: center;
      gap: var(--space-xs);
      padding: 0.625rem 0.5rem;
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-md);
      cursor: pointer;
      text-align: left;
      min-width: 0;
      transition: background-color var(--transition-fast), border-color var(--transition-fast);
    }

    .more-stat-card:active {
      background: var(--bg-hover);
      border-color: var(--accent-primary);
    }

    .stat-icon--fire {
      color: var(--color-fire);
      flex-shrink: 0;
    }

    .stat-icon--diamond {
      color: var(--color-diamond);
      flex-shrink: 0;
    }

    .stat-icon--trophy {
      color: #f59e0b;
      flex-shrink: 0;
    }

    .stat-icon--level {
      color: #f59e0b;
      flex-shrink: 0;
      transition: color var(--transition-fast);
    }

    .more-stat-icon-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .more-stat-dot {
      position: absolute;
      top: -2px;
      right: -2px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--accent-primary, #f45b74);
      box-shadow: 0 0 0 1.5px var(--bg-secondary);
      pointer-events: none;
    }

    .more-stat-info {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .more-stat-val {
      font-size: 0.9375rem;
      font-weight: 800;
      color: var(--text-primary);
      line-height: 1.1;
    }

    .more-stat-lbl {
      font-size: 0.6875rem;
      color: var(--text-muted);
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .more-menu__item {
      display: flex;
      align-items: center;
      gap: var(--space-md);
      padding: 0.625rem var(--space-md);
      min-height: 48px;
      margin: 0 var(--space-xs);
      width: calc(100% - var(--space-sm));
      background: none;
      border: none;
      border-radius: var(--border-radius-md);
      color: var(--text-primary);
      cursor: pointer;
      transition: background-color var(--transition-fast);
    }

    .more-menu__item:active {
      background: var(--bg-hover);
    }

    .more-menu__item-icon {
      width: 2.25rem;
      height: 2.25rem;
      border-radius: var(--border-radius-sm);
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-secondary);
      flex-shrink: 0;
    }

    .more-menu__item-text {
      flex: 1;
      display: flex;
      flex-direction: column;
      text-align: left;
      min-width: 0;
    }

    .more-menu__item-title {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--text-primary);
    }

    .more-menu__chevron {
      color: var(--text-muted);
      flex-shrink: 0;
    }

    .more-menu__divider {
      height: 1px;
      background: var(--border-color);
      margin: var(--space-xs) var(--space-md);
    }

    .more-menu__item-icon--install {
      color: var(--accent-primary);
      background: var(--accent-primary-soft);
      border-color: rgba(var(--accent-primary-rgb), 0.2);
    }

    .more-menu__item-icon--update {
      color: #3b82f6;
      background: rgba(59, 130, 246, 0.12);
      border-color: rgba(59, 130, 246, 0.25);
    }

    .update-badge-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #3b82f6;
      margin-left: auto;
      margin-right: var(--space-xs);
    }

    .more-menu__item-desc {
      font-size: 0.75rem;
      color: var(--text-muted);
      font-weight: 400;
      margin-top: 1px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* iOS Install Guide Sheet */
    .ios-install-sheet {
      padding: var(--space-md) var(--space-lg) calc(var(--space-lg) + env(safe-area-inset-bottom, 0px));
      max-width: 440px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .ios-install-sheet__header {
      margin-bottom: var(--space-lg);
    }

    .ios-install-sheet__icon {
      width: 3.5rem;
      height: 3.5rem;
      border-radius: var(--border-radius-md);
      background: linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 50%, #BAE6FD 100%);
      border: 1px solid rgba(255, 255, 255, 0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto var(--space-sm);
      overflow: hidden;
      box-shadow: 0 6px 18px rgba(2, 132, 199, 0.2), inset 0 1px 1px rgba(255, 255, 255, 0.8);
    }

    .ios-install-logo {
      width: 100%;
      height: 100%;
      display: block;
    }

    .ios-install-sheet__title {
      font-size: 1.125rem;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: var(--text-primary);
      margin: 0 0 4px;
    }

    .ios-install-sheet__desc {
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin: 0;
    }

    .ios-install-steps {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: var(--space-sm);
      margin-bottom: var(--space-lg);
    }

    .ios-step-card {
      display: flex;
      align-items: center;
      gap: var(--space-md);
      padding: var(--space-sm) var(--space-md);
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-md);
      text-align: left;
    }

    .ios-step-num {
      width: 1.75rem;
      height: 1.75rem;
      border-radius: var(--border-radius-round);
      background: var(--accent-primary);
      color: white;
      font-weight: 700;
      font-size: 0.875rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .ios-step-text {
      flex: 1;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--text-primary);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .ios-step-hint {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px;
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius-sm);
      color: var(--text-secondary);
    }

    .ios-install-btn {
      width: 100%;
      min-height: 2.75rem;
      padding: 0 var(--space-md);
      border-radius: var(--border-radius-md);
      background: var(--accent-primary);
      color: white;
      font-size: 0.9375rem;
      font-weight: 600;
      border: none;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: opacity var(--transition-fast);
    }

    .ios-install-btn:active {
      opacity: 0.85;
    }
  `]
})
export class AppComponent implements OnDestroy {
  private platformId = inject(PLATFORM_ID);
  private ngZone = inject(NgZone);
  private youtube = inject(YoutubeService);
  private router = inject(Router);
  private injector = inject(Injector);
  private document = inject(DOCUMENT);
  i18n = inject(I18nService);
  settings = inject(SettingsService);
  vocab = inject(VocabularyService);
  grammar = inject(GrammarService);
  streak = inject(StreakService);
  transcript = inject(TranscriptService);
  gamification = inject(GamificationService);
  protected playlistService = inject(PlaylistService);
  protected sheetService = inject(BottomSheetService);
  appUpdate = inject(AppUpdateService);
  private videoRecommendation = inject(VideoRecommendationService);
  protected playerView = inject(PlayerViewService);
  private seo = inject(SeoService);
  pwa = inject(PwaService);
  private keyboardShortcuts = inject(KeyboardShortcutService);
  private preloader = inject(IdlePreloadStrategy);

  onNavHover(path: string): void {
    this.ngZone.runOutsideAngular(() => {
      this.preloader.preloadNow(path);
    });
  }

  private cleanupFns: Array<() => void> = [];

  constructor() {
    this.initKeyboardShortcuts();
    this.initPointerBlur();

    // Ensure all app-level dialogs/sheets are dismissed if learning language changes
    let prevLang = '';
    effect(() => {
      const currentLang = this.settings.settings().language;
      if (prevLang && prevLang !== currentLang) {
        untracked(() => {
          this.showSettingsSheet.set(false);
          this.showMoreSheet.set(false);
          this.showStreakSheet.set(false);
          this.showAiCreditsSheet.set(false);
          this.showAchievementsSheet.set(false);
          this.showProUpgradeSheet.set(false);
          this.showCommandPalette.set(false);
        });
      }
      prevLang = currentLang;
    });

    // Scroll to top on distinct route changes (e.g. /video -> /study), avoiding same-path or queryParam resets
    let lastPath = '';
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(e => {
        this.showPublicLanguagePicker.set(false);
        const newPath = e.urlAfterRedirects.split('?')[0].split('#')[0];
        if (lastPath && newPath !== lastPath && isPlatformBrowser(this.platformId)) {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
        lastPath = newPath;
      });
  }

  ngOnDestroy(): void {
    this.cleanupFns.forEach(cleanup => cleanup());
  }


  showSettingsSheet = signal(false);
  showStreakSheet = signal(false);
  showAiCreditsSheet = signal(false);
  showAchievementsSheet = signal(false);
  showProUpgradeSheet = signal(false);
  showCommandPalette = signal(false);
  showMoreSheet = signal(false);
  readonly showPublicLanguagePicker = signal(false);
  readonly currentPublicLanguage = this.i18n.currentLanguageInfo;
  showOnboardingSheet = signal(!this.settings.settings().hasCompletedOnboarding);
  sidebarCollapsed = computed(() => this.settings.settings().sidebarCollapsed);


  // Track current URL to know which page we're on
  private currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects),
      startWith(this.router.url)
    )
  );

  readonly experience = inject(RouteExperienceService);
  readonly onboardingVisible = computed(() =>
    this.showOnboardingSheet() && this.experience.onboardingEligible()
  );

  private readonly publicLayoutEffect = effect(() => {
    if (!this.experience.publicLayout()) return;
    untracked(() => {
      this.showSettingsSheet.set(false);
      this.showMoreSheet.set(false);
      this.showStreakSheet.set(false);
      this.showAiCreditsSheet.set(false);
      this.showAchievementsSheet.set(false);
      this.showProUpgradeSheet.set(false);
      this.showCommandPalette.set(false);
      this.grammar.closePopup();
      this.pwa.closeIosInstallGuide();
    });
  });

  setPublicLanguage(value: string): void {
    this.showPublicLanguagePicker.set(false);
    if (this.i18n.availableLanguages.some(language => language.code === value)) {
      this.i18n.setLanguage(value as UILanguage);
    }
  }

  // Check if video is loaded AND we're on the video page
  hasVideo = computed(() => {
    const isOnVideoPage = this.currentUrl()?.startsWith('/video') ?? false;
    const videoLoaded = !!this.youtube.currentVideo() || !!this.youtube.pendingVideoId();
    return isOnVideoPage && videoLoaded;
  });

  // Check if any sheet is open (for bottom nav active state)
  anySheetOpen = computed(() =>
    this.showSettingsSheet() || this.showStreakSheet() || this.showCommandPalette() || this.showAiCreditsSheet() || this.showAchievementsSheet() || this.showProUpgradeSheet() || this.showMoreSheet() || this.onboardingVisible()
  );

  // Check if current route matches
  readonly isVideoActive = computed(() => !this.anySheetOpen() && (this.currentUrl()?.startsWith('/video') ?? false));
  readonly isStudyActive = computed(() => !this.anySheetOpen() && (this.currentUrl()?.startsWith('/study') ?? false));
  readonly isDictionaryActive = computed(() => !this.anySheetOpen() && (this.currentUrl()?.startsWith('/dictionary') ?? false));
  readonly isMoreActive = computed(() => {
    if (this.showMoreSheet()) return true;
    const url = this.currentUrl();
    return !!url && (url.startsWith('/history') || url.startsWith('/explore') || url.startsWith('/playlists'));
  });

  isRouteActive(route: string): boolean {
    return this.currentUrl()?.startsWith(route) ?? false;
  }

  dismissOnboarding(): void {
    this.showOnboardingSheet.set(false);
    if (!this.settings.settings().hasCompletedOnboarding) {
      this.settings.completeOnboarding();
    }
  }

  /**
   * Initialize keyboard shortcuts (Cmd/Ctrl + K for command palette via centralized service)
   */
  private initKeyboardShortcuts(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.keyboardShortcuts.events$
      .pipe(takeUntilDestroyed())
      .subscribe(event => {
        if (!this.experience.publicLayout() && event.type === 'open-command-palette') {
          this.showCommandPalette.set(true);
        }
      });
  }

  /**
   * Automatically blurs buttons and clickable selectors when activated by mouse/touch.
   * This prevents clicked buttons from remaining active elements in the DOM, which causes
   * subsequent Space bar presses to highlight and re-trigger them instead of performing
   * global shortcuts (e.g. video play/pause or flashcard flip). Keyboard navigation via
   * Tab/Enter remains untouched and fully accessible.
   */
  private initPointerBlur(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.ngZone.runOutsideAngular(() => {
      const onGlobalClick = (e: MouseEvent) => {
        // e.detail > 0 signifies a pointer (mouse/touch/pen) click, while keyboard Enter/Space is 0
        if (e.detail > 0) {
          const target = e.target as HTMLElement | null;
          if (target && !target.closest('input, textarea, select, [contenteditable="true"]')) {
            const interactive = target.closest('button, a, [role="button"], [tabindex="0"]');
            if (interactive instanceof HTMLElement) {
              interactive.blur();
            }
          }
        }
      };

      this.document.addEventListener('click', onGlobalClick, { capture: true, passive: true });
      this.cleanupFns.push(() => this.document.removeEventListener('click', onGlobalClick, { capture: true }));
    });
  }

  onLearnNavClick(event: MouseEvent): void {
    const isOnVideoPage = this.router.url.startsWith('/video');
    const activeVideo = this.youtube.currentVideo();

    if (isOnVideoPage) {
      event.preventDefault();
      if (isPlatformBrowser(this.platformId)) {
        if (!activeVideo) {
          const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
          if (scrollY > 80) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            // Already near top of Home Feed: tap-to-refresh like YouTube/Twitter!
            if ('vibrate' in navigator) {
              try { navigator.vibrate(10); } catch { }
            }
            this.videoRecommendation.triggerHomeFeedRefresh();
          }
        } else {
          // Active video playing: toggle miniplayer without destroying playback!
          if (!this.playerView.isMiniplayer()) {
            this.playerView.minimize();
          } else {
            const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
            if (scrollY > 80) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              this.playerView.expand();
            }
          }
        }
      }
    } else if (activeVideo) {
      // Navigating back from another page while video is active: Resume current video
      event.preventDefault();
      this.playerView.expand();
      const playlistId = this.playlistService.currentPlaylist()?.id;
      void this.router.navigate(['/video'], {
        queryParams: {
          id: activeVideo.id,
          ...(playlistId ? { playlist: playlistId } : {})
        }
      });
    }
  }

  onStudyNavClick(_event: MouseEvent): void {
    if (this.router.url.startsWith('/study')) {
      this.vocab.requestStudyReset();
    }
  }

  toggleSettingsSheet(): void {
    this.showSettingsSheet.update(v => !v);
  }

  toggleMoreSheet(): void {
    this.showMoreSheet.update(v => !v);
  }

  openStreakFromMore(): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    this.showStreakSheet.set(true);
  }

  openAiCreditsFromMore(): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    this.showAiCreditsSheet.set(true);
  }

  openAchievementsFromMore(): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    this.showAchievementsSheet.set(true);
  }

  openStreakFromSettings(): void {
    this.sheetService.skipNextHistoryPop();
    this.showSettingsSheet.set(false);
    this.showStreakSheet.set(true);
  }

  openAchievementsFromSettings(): void {
    this.sheetService.skipNextHistoryPop();
    this.showSettingsSheet.set(false);
    this.showAchievementsSheet.set(true);
  }

  openAiCreditsFromSettings(): void {
    this.sheetService.skipNextHistoryPop();
    this.showSettingsSheet.set(false);
    this.showAiCreditsSheet.set(true);
  }

  openProUpgradeFromAiCredits(): void {
    this.sheetService.skipNextHistoryPop();
    this.showAiCreditsSheet.set(false);
    this.showProUpgradeSheet.set(true);
  }

  openNewVideo(): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    this.showCommandPalette.set(true);
  }

  openSettingsFromMore(): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    this.showSettingsSheet.set(true);
  }

  navigateFromMore(route: string): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    void this.router.navigate([route]);
  }

  async installAppFromMore(): Promise<void> {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    await this.pwa.install();
  }

  onCommandPaletteSearch(videoId: string): void {
    this.showCommandPalette.set(false);
    this.router.navigate(['/video'], { queryParams: { id: videoId } });
  }

  openUpdateFromMore(): void {
    this.sheetService.skipNextHistoryPop();
    this.showMoreSheet.set(false);
    this.appUpdate.promptUpdate();
  }
}
