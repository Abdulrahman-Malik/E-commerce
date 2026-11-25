import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { initFlowbite } from 'flowbite';
import { AuthServices } from '../../features/auth/services/auth.services';

export type AppLang = 'en' | 'ar';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly authServices = inject(AuthServices);

  currentLang = signal<AppLang>('en');
  isLogOut = computed(() => this.authServices.isLogOut());

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      initFlowbite();
    }
  }

  setLang(lang: AppLang): void {
    this.currentLang.set(lang);
    const htmlEl = this.document.documentElement;
    htmlEl.lang = lang;
    htmlEl.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }

  onSearch(query: string): void {
    const trimmed = query.trim();
    this.router.navigate(['/shop'], {
      queryParams: trimmed ? { search: trimmed } : {},
      queryParamsHandling: 'merge',
    });
  }

  onLogout(): void {
      console.log('Navbar isLogOut:', this.authServices.isLogOut());

    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('token');
    }
    this.authServices.isLogOut.set(true);
    this.router.navigate(['/login']);
  }
}