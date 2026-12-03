import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { I18nService } from '../../../core/services/i18n.service';
import { TERMS_SECTIONS, TERMS_SIDEBAR } from '../legal.i18n';

@Component({
  selector: 'app-terms-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, IconComponent],
  templateUrl: './terms-page.component.html',
  styleUrls: ['./terms-page.component.scss']
})
export class TermsPageComponent {
  readonly i18n = inject(I18nService);
  readonly sections = computed(() => TERMS_SECTIONS[this.i18n.currentLanguage()] ?? TERMS_SECTIONS.en);
  readonly sidebar = computed(() => TERMS_SIDEBAR[this.i18n.currentLanguage()] ?? TERMS_SIDEBAR.en);
}
