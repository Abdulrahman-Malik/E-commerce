
import { CurrencyPipe, DecimalPipe, isPlatformBrowser } from '@angular/common';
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  CategoriesServices,
  CategoryProduct,
} from '../../../../core/services/categories.services';

import { Categories } from '../../../../core/models/categories.interface';
import { Reveal } from '../../../../shared/directives/reveal';

// ---------- Types ----------
type SortKey = 'default' | 'low' | 'high' | 'rating';
type ViewMode = 'grid' | 'list';
type StatKey = 'count' | 'rating' | 'off' | 'min';

interface CategoryStats {
  count: number;
  rating: number;
  off: number;
  min: number;
  max: number;
}

// ---------- Component ----------
@Component({
  imports: [RouterLink, CurrencyPipe, DecimalPipe, Reveal],
  selector: 'app-categories-details',
  styleUrl: './categories-details.component.css',
  templateUrl: './categories-details.component.html',
})
export class CategoriesDetailsComponent implements OnInit {

  // ---------- Injectors ----------
  private readonly categoriesServices = inject(CategoriesServices);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly isBrowser = isPlatformBrowser(this.platformId);

  // ---------- Data ----------
  categoryId = signal('');

  category = signal<Categories | null>(null);

  others = signal<Categories[]>([]);

  products = signal<CategoryProduct[]>([]);

  loading = signal(true);

  failed = signal(false);

  productsLoading = signal(true);

  // ---------- Filters ----------
  query = signal('');

  sort = signal<SortKey>('default');

  onlyDeals = signal(false);

  cap = signal<number | null>(null);

  view = signal<ViewMode>('grid');

  wishlist = signal<Set<string>>(new Set());

  // ---------- UI ----------
  scrollPct = signal(0);

  showTop = signal(false);

  shown = signal<Record<StatKey, number>>({
    count: 0,
    rating: 0,
    off: 0,
    min: 0,
  });

  // ---------- Static Data ----------
  readonly ticker = Array(8);

  readonly skeletons = Array(8);

  readonly particles = Array.from({ length: 16 }, (_, i) => i);

  readonly heroChips = [
    { icon: 'fa-leaf', label: 'Farm fresh' },
    { icon: 'fa-truck-fast', label: 'Fast delivery' },
    { icon: 'fa-rotate-left', label: 'Easy returns' },
  ];

  readonly sorts: {
    key: SortKey;
    label: string;
    icon: string;
  }[] = [
    {
      key: 'default',
      label: 'Featured',
      icon: 'fa-wand-magic-sparkles',
    },
    {
      key: 'low',
      label: 'Price: Low to High',
      icon: 'fa-arrow-down-1-9',
    },
    {
      key: 'high',
      label: 'Price: High to Low',
      icon: 'fa-arrow-down-9-1',
    },
    {
      key: 'rating',
      label: 'Top Rated',
      icon: 'fa-star',
    },
  ];

  readonly statDefs: {
    key: StatKey;
    icon: string;
    label: string;
    tint: string;
    suffix?: string;
  }[] = [
    {
      key: 'count',
      icon: 'fa-box-open',
      label: 'Products',
      tint: 'bg-emerald-100 text-emerald-600',
    },
    {
      key: 'rating',
      icon: 'fa-star',
      label: 'Avg. rating',
      tint: 'bg-amber-100 text-amber-500',
    },
    {
      key: 'off',
      icon: 'fa-tags',
      label: 'Up to',
      tint: 'bg-rose-100 text-rose-500',
      suffix: '% off',
    },
    {
      key: 'min',
      icon: 'fa-coins',
      label: 'Starting from',
      tint: 'bg-sky-100 text-sky-600',
      suffix: ' EGP',
    },
  ];

  // ---------- Computed ----------
  chars = computed(() =>
    Array.from(this.category()?.name ?? ''),
  );

  orbs = computed(() =>
    this.products().slice(0, 6),
  );

  stats = computed<CategoryStats>(() => {
    const list = this.products();

    if (!list.length) {
      return {
        count: 0,
        rating: 0,
        off: 0,
        min: 0,
        max: 0,
      };
    }

    const prices = list.map(
      (p) => p.priceAfterDiscount ?? p.price,
    );

    return {
      count: list.length,

      rating:
        list.reduce(
          (sum, p) => sum + p.ratingsAverage,
          0,
        ) / list.length,

      off: Math.max(
        ...list.map((p) => this.discount(p)),
      ),

      min: Math.floor(Math.min(...prices)),

      max: Math.ceil(Math.max(...prices)),
    };
  });

  effectiveCap = computed(
    () => this.cap() ?? this.stats().max,
  );

  visibleProducts = computed(() => {
    const q = this.query().trim().toLowerCase();

    const cap = this.cap();

    const price = (p: CategoryProduct) =>
      p.priceAfterDiscount ?? p.price;

    const list = this.products().filter((p) => {
      const matchesQuery =
        !q || p.title.toLowerCase().includes(q);

      const matchesDeals =
        !this.onlyDeals() || !!p.priceAfterDiscount;

      const matchesPrice =
        cap === null || price(p) <= cap;

      return (
        matchesQuery &&
        matchesDeals &&
        matchesPrice
      );
    });

    switch (this.sort()) {
      case 'low':
        return [...list].sort(
          (a, b) => price(a) - price(b),
        );

      case 'high':
        return [...list].sort(
          (a, b) => price(b) - price(a),
        );

      case 'rating':
        return [...list].sort(
          (a, b) => b.ratingsAverage - a.ratingsAverage,
        );

      default:
        return list;
    }
  });

  // ---------- Animation ----------
  private firstLoad = true;

  private raf: number | null = null;

  constructor() {
    // Animate statistics whenever stats change
    effect(() => {
      this.animateStats(this.stats());
    });

    // Cleanup animation safely
    this.destroyRef.onDestroy(() => {
      this.cancelStatsAnimation();
    });
  }

  // ---------- Lifecycle ----------
  ngOnInit(): void {
    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((param) => {
        const id = param.get('id');

        if (!id) return;

        this.categoryId.set(id);

        this.resetPageState();

        if (this.isBrowser && !this.firstLoad) {
          window.scrollTo({
            top: 0,
            behavior: 'smooth',
          });
        }

        this.firstLoad = false;

        this.getCategoryDetails();

        this.getOthers();

        this.getProducts();
      });
  }

  // ---------- Reset ----------
  private resetPageState(): void {
    this.loading.set(true);

    this.failed.set(false);

    this.productsLoading.set(true);

    this.query.set('');

    this.sort.set('default');

    this.onlyDeals.set(false);

    this.cap.set(null);

    this.category.set(null);

    this.products.set([]);

    this.others.set([]);

    this.shown.set({
      count: 0,
      rating: 0,
      off: 0,
      min: 0,
    });

    this.cancelStatsAnimation();
  }

  // ---------- API ----------
  getCategoryDetails(): void {
    this.categoriesServices
      .getSpecificCategory(this.categoryId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.category.set(res.data);

          this.loading.set(false);
        },

        error: () => {
          this.failed.set(true);

          this.loading.set(false);
        },
      });
  }

  getOthers(): void {
    this.categoriesServices
      .allCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.others.set(
            res.data.filter(
              (c: Categories) =>
                c._id !== this.categoryId(),
            ),
          );
        },

        error: () => {
          this.others.set([]);
        },
      });
  }

  getProducts(): void {
    this.productsLoading.set(true);

    this.categoriesServices
      .getProductsByCategory(this.categoryId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.products.set(res.data);

          this.productsLoading.set(false);
        },

        error: () => {
          this.products.set([]);

          this.productsLoading.set(false);
        },
      });
  }

  // ---------- Helpers ----------
  discount(p: CategoryProduct): number {
    if (!p.priceAfterDiscount) return 0;

    return Math.round(
      (1 - p.priceAfterDiscount / p.price) * 100,
    );
  }

  // ---------- Stats Animation ----------
  private animateStats(
    stats: CategoryStats,
  ): void {
    // SSR protection
    if (!this.isBrowser) return;

    this.cancelStatsAnimation();

    const start = performance.now();

    const duration = 1300;

    const step = (now: number): void => {
      const progress = Math.min(
        (now - start) / duration,
        1,
      );

      const ease =
        1 - Math.pow(1 - progress, 3);

      this.shown.set({
        count: Math.round(stats.count * ease),

        rating: +(
          stats.rating * ease
        ).toFixed(1),

        off: Math.round(stats.off * ease),

        min: Math.round(stats.min * ease),
      });

      if (progress < 1) {
        this.raf = requestAnimationFrame(step);
      } else {
        this.raf = null;
      }
    };

    this.raf = requestAnimationFrame(step);
  }

  private cancelStatsAnimation(): void {
    // SSR protection
    if (!this.isBrowser) return;

    if (this.raf !== null) {
      cancelAnimationFrame(this.raf);

      this.raf = null;
    }
  }

  // ---------- Wishlist ----------
  isWished(id: string): boolean {
    return this.wishlist().has(id);
  }

  toggleWish(id: string, e: Event): void {
    e.preventDefault();

    e.stopPropagation();

    this.wishlist.update((current) => {
      const updated = new Set(current);

      if (updated.has(id)) {
        updated.delete(id);
      } else {
        updated.add(id);
      }

      return updated;
    });
  }

  // ---------- Search ----------
  onSearch(e: Event): void {
    const input = e.target as HTMLInputElement;

    this.query.set(input.value);
  }

  // ---------- Price Filter ----------
  onCap(e: Event): void {
    const input = e.target as HTMLInputElement;

    this.cap.set(Number(input.value));
  }

  // ---------- Reset Filters ----------
  resetFilters(): void {
    this.query.set('');

    this.onlyDeals.set(false);

    this.cap.set(null);

    this.sort.set('default');
  }

  // ---------- Hero Mouse Effect ----------
  onHeroMove(e: MouseEvent): void {
    if (!this.isBrowser) return;

    const el = e.currentTarget as HTMLElement;

    const rect = el.getBoundingClientRect();

    const mx =
      (e.clientX - rect.left) / rect.width - 0.5;

    const my =
      (e.clientY - rect.top) / rect.height - 0.5;

    el.style.setProperty(
      '--mx',
      mx.toFixed(3),
    );

    el.style.setProperty(
      '--my',
      my.toFixed(3),
    );

    el.style.setProperty(
      '--sx',
      `${e.clientX - rect.left}px`,
    );

    el.style.setProperty(
      '--sy',
      `${e.clientY - rect.top}px`,
    );
  }

  onHeroLeave(e: MouseEvent): void {
    if (!this.isBrowser) return;

    const el = e.currentTarget as HTMLElement;

    el.style.setProperty('--mx', '0');

    el.style.setProperty('--my', '0');
  }

  // ---------- Product Card Mouse Effect ----------
  onCardMove(e: MouseEvent): void {
    if (!this.isBrowser) return;

    const el = e.currentTarget as HTMLElement;

    const rect = el.getBoundingClientRect();

    const x = e.clientX - rect.left;

    const y = e.clientY - rect.top;

    el.style.setProperty('--x', `${x}px`);

    el.style.setProperty('--y', `${y}px`);

    el.style.setProperty(
      '--rx',
      `${(-(y / rect.height - 0.5) * 8).toFixed(2)}deg`,
    );

    el.style.setProperty(
      '--ry',
      `${((x / rect.width - 0.5) * 8).toFixed(2)}deg`,
    );
  }

  onCardLeave(e: MouseEvent): void {
    if (!this.isBrowser) return;

    const el = e.currentTarget as HTMLElement;

    el.style.setProperty('--rx', '0deg');

    el.style.setProperty('--ry', '0deg');
  }

  // ---------- Horizontal Scroll ----------
  scrollRail(
    rail: HTMLElement,
    dir: 1 | -1,
  ): void {
    if (!this.isBrowser) return;

    rail.scrollBy({
      left: dir * 320,
      behavior: 'smooth',
    });
  }

  // ---------- Scroll To Products ----------
  goToProducts(): void {
    if (!this.isBrowser) return;

    document
      .getElementById('products')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
  }

  // ---------- Scroll To Top ----------
  scrollTop(): void {
    if (!this.isBrowser) return;

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // ---------- Scroll Tracking ----------
  @HostListener('window:scroll')
  onScroll(): void {
    if (!this.isBrowser) return;

    const html = document.documentElement;

    const maxScroll =
      html.scrollHeight - html.clientHeight;

    this.scrollPct.set(
      maxScroll > 0
        ? (html.scrollTop / maxScroll) * 100
        : 0,
    );

    this.showTop.set(
      html.scrollTop > 700,
    );
  }
}
