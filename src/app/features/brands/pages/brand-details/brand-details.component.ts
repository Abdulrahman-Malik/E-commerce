import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BrandServices, BrandProduct } from '../../../../core/services/brand.services';
import { Brand } from '../../../../core/models/brand.interface';
import { Reveal } from '../../../../shared/directives/reveal';

type SortKey = 'default' | 'low' | 'high' | 'rating';

@Component({
  imports: [RouterLink, CurrencyPipe, Reveal],
  selector: 'app-brand-details',
  styleUrl: './brand-details.component.css',
  templateUrl: './brand-details.component.html',
})
export class BrandDetailsComponent implements OnInit {
  private readonly brandServices = inject(BrandServices);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  brandId = signal('');
  brand = signal<Brand | null>(null);
  products = signal<BrandProduct[]>([]);
  loading = signal(true);
  failed = signal(false);
  productsLoading = signal(true);

  query = signal('');
  sort = signal<SortKey>('default');
  onlyDeals = signal(false);

  scrollPct = signal(0);
  showTop = signal(false);

  readonly skeletons = Array(8);
  readonly particles = Array.from({ length: 12 }, (_, i) => i);

  readonly sorts: { key: SortKey; label: string; icon: string }[] = [
    { key: 'default', label: 'Featured', icon: 'fa-wand-magic-sparkles' },
    { key: 'low', label: 'Price: Low to High', icon: 'fa-arrow-down-1-9' },
    { key: 'high', label: 'Price: High to Low', icon: 'fa-arrow-down-9-1' },
    { key: 'rating', label: 'Top Rated', icon: 'fa-star' },
  ];

  private price = (p: BrandProduct) => p.priceAfterDiscount ?? p.price;

  stats = computed(() => {
    const list = this.products();
    if (!list.length) return { count: 0, rating: 0, deals: 0 };
    return {
      count: list.length,
      rating: list.reduce((s, p) => s + p.ratingsAverage, 0) / list.length,
      deals: list.filter((p) => !!p.priceAfterDiscount).length,
    };
  });

  visibleProducts = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.products().filter(
      (p) => (!q || p.title.toLowerCase().includes(q)) && (!this.onlyDeals() || !!p.priceAfterDiscount),
    );
    switch (this.sort()) {
      case 'low': return [...list].sort((a, b) => this.price(a) - this.price(b));
      case 'high': return [...list].sort((a, b) => this.price(b) - this.price(a));
      case 'rating': return [...list].sort((a, b) => b.ratingsAverage - a.ratingsAverage);
      default: return list;
    }
  });

  private firstLoad = true;

  ngOnInit(): void {
    this.getId();
  }

  getId(): void {
    this.activatedRoute.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((param) => {
      const id = param.get('id');
      if (!id) return;

      this.brandId.set(id);
      this.loading.set(true);
      this.failed.set(false);
      this.resetFilters();

      if (!this.firstLoad) window.scrollTo({ top: 0, behavior: 'smooth' });
      this.firstLoad = false;

      this.getSpecificBrand();
      this.getProducts();
    });
  }

  getSpecificBrand(): void {
    this.brandServices.getSpecificBrands(this.brandId()).subscribe({
      next: (res) => {
        this.brand.set(res.data);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  getProducts(): void {
    this.productsLoading.set(true);
    this.brandServices.getProductsByBrand(this.brandId()).subscribe({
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

  discount(p: BrandProduct): number {
    return p.priceAfterDiscount ? Math.round((1 - p.priceAfterDiscount / p.price) * 100) : 0;
  }

  onSearch(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }

  resetFilters(): void {
    this.query.set('');
    this.sort.set('default');
    this.onlyDeals.set(false);
  }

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

  onCardMove(e: MouseEvent): void {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    el.style.setProperty('--x', `${x}px`);
    el.style.setProperty('--y', `${y}px`);
    el.style.setProperty('--rx', `${(-(y / r.height - 0.5) * 8).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${((x / r.width - 0.5) * 8).toFixed(2)}deg`);
  }

  onCardLeave(e: MouseEvent): void {
    const el = e.currentTarget as HTMLElement;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  }

  goToProducts(): void {
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    this.scrollPct.set(max > 0 ? (h.scrollTop / max) * 100 : 0);
    this.showTop.set(h.scrollTop > 600);
  }
}
