import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { I18nService } from '../../../core/services/i18n.service';
import { PRIVACY_SECTIONS, PRIVACY_SIDEBAR } from '../legal.i18n';

@Component({
  selector: 'app-privacy-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, IconComponent],
  templateUrl: './privacy-page.component.html',
  styleUrls: ['./privacy-page.component.scss']
})
export class PrivacyPageComponent {
  readonly i18n = inject(I18nService);
  readonly sections = computed(() => PRIVACY_SECTIONS[this.i18n.currentLanguage()] ?? PRIVACY_SECTIONS.en);
  readonly sidebar = computed(() => PRIVACY_SIDEBAR[this.i18n.currentLanguage()] ?? PRIVACY_SIDEBAR.en);
}
