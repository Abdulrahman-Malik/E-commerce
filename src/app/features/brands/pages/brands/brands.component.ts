import {
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';

import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';

import { BrandServices } from '../../../../core/services/brand.services';
import { Brand } from '../../../../core/models/brand.interface';
import { Reveal } from '../../../../shared/directives/reveal';

type SortKey = 'asc' | 'desc';

@Component({
  selector: 'app-brands',
  imports: [RouterLink, Reveal],
  styleUrl: './brands.component.css',
  templateUrl: './brands.component.html',
})
export class BrandsComponent implements OnInit {
  // ---------- Dependencies ----------
  private readonly brandServices = inject(BrandServices);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // ---------- Signals ----------
  allBrands = signal<Brand[]>([]);
  loading = signal(true);
  failed = signal(false);

  query = signal('');
  letter = signal('');
  sort = signal<SortKey>('asc');

  shownCount = signal(0);
  scrollPct = signal(0);
  showTop = signal(false);

  // ---------- Static Data ----------
  readonly skeletons = Array(12);
  readonly particles = Array.from({ length: 14 }, (_, i) => i);

  readonly heroChips = [
    { icon: 'fa-certificate', label: '100% original' },
    { icon: 'fa-truck-fast', label: 'Fast delivery' },
    { icon: 'fa-shield-halved', label: 'Secure payment' },
  ];

  // ---------- Computed ----------
  private sorted = computed(() =>
    [...this.allBrands()].sort((a, b) => a.name.localeCompare(b.name)),
  );

  letters = computed(() => {
    const set = new Set(this.sorted().map((b) => this.firstChar(b.name)));

    return [...set].sort();
  });

  visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    const l = this.letter();

    const list = this.sorted().filter(
      (b) => (!q || b.name.toLowerCase().includes(q)) && (!l || this.firstChar(b.name) === l),
    );

    return this.sort() === 'asc' ? list : [...list].reverse();
  });

  rowA = computed(() => {
    const half = this.allBrands().filter((_, i) => i % 2 === 0);
    return [...half, ...half];
  });

  rowB = computed(() => {
    const half = this.allBrands().filter((_, i) => i % 2 === 1);
    return [...half, ...half];
  });

  // ---------- Animation ----------
  private raf: number | null = null;

  constructor() {
    // Animate count when brands change
    effect(() => {
      this.animateCount(this.allBrands().length);
    });

    // Cleanup animation safely
    this.destroyRef.onDestroy(() => {
      if (this.isBrowser && this.raf !== null) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
    });
  }

  // ---------- Lifecycle ----------
  ngOnInit(): void {
    this.getAllBrand();
  }

  // ---------- API ----------
  getAllBrand(): void {
    this.loading.set(true);
    this.failed.set(false);

    this.brandServices.getAllBrand().subscribe({
      next: (res) => {
        this.allBrands.set(res.data);
        this.loading.set(false);
      },

      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  // ---------- Helpers ----------
  firstChar(name: string): string {
    const c = name.trim().charAt(0).toUpperCase();

    return /[A-Z\u0600-\u06FF]/.test(c) ? c : '#';
  }

  // ---------- Counter Animation ----------
  private animateCount(target: number): void {
    // Animation is browser-only
    if (!this.isBrowser) return;

    if (this.raf !== null) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }

    const start = performance.now();
    const duration = 1200;

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);

      this.shownCount.set(Math.round(target * (1 - Math.pow(1 - progress, 3))));

      if (progress < 1) {
        this.raf = requestAnimationFrame(step);
      } else {
        this.raf = null;
      }
    };

    this.raf = requestAnimationFrame(step);
  }

  // ---------- Search & Filters ----------
  onSearch(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }

  pickLetter(l: string): void {
    this.letter.set(this.letter() === l ? '' : l);
  }

  resetFilters(): void {
    this.query.set('');
    this.letter.set('');
    this.sort.set('asc');
  }

  // ---------- Hero Events ----------
  onHeroMove(e: MouseEvent): void {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();

    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));

    el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));

    el.style.setProperty('--sx', `${e.clientX - r.left}px`);
    el.style.setProperty('--sy', `${e.clientY - r.top}px`);
  }

  onHeroLeave(e: MouseEvent): void {
    const el = e.currentTarget as HTMLElement;

    el.style.setProperty('--mx', '0');
    el.style.setProperty('--my', '0');
  }

  // ---------- Card Events ----------
  onCardMove(e: MouseEvent): void {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();

    const x = e.clientX - r.left;
    const y = e.clientY - r.top;

    el.style.setProperty('--x', `${x}px`);
    el.style.setProperty('--y', `${y}px`);

    el.style.setProperty('--rx', `${(-(y / r.height - 0.5) * 10).toFixed(2)}deg`);

    el.style.setProperty('--ry', `${((x / r.width - 0.5) * 10).toFixed(2)}deg`);
  }

  onCardLeave(e: MouseEvent): void {
    const el = e.currentTarget as HTMLElement;

    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  }

  // ---------- Navigation ----------
  goToGrid(): void {
    if (!this.isBrowser) return;

    document.getElementById('grid')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  scrollTop(): void {
    if (!this.isBrowser) return;

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // ---------- Scroll Events ----------
  @HostListener('window:scroll')
  onScroll(): void {
    if (!this.isBrowser) return;

    const h = document.documentElement;

    const max = h.scrollHeight - h.clientHeight;

    this.scrollPct.set(max > 0 ? (h.scrollTop / max) * 100 : 0);

    this.showTop.set(h.scrollTop > 600);
  }
}
