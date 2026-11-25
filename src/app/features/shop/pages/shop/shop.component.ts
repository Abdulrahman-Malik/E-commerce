import { Component, computed, inject, OnInit, signal } from '@angular/core';

import { CardComponent, Product } from '../../../../shared/ui/card/card.component';
import { WishlistServices } from '../../../../core/services/whishlist.services';
import { ShopServices } from '../../../../core/services/shop.services';

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'discount';

const ALL = 'All';

@Component({
  selector: 'app-shop',
  imports: [CardComponent],
  styleUrl: './shop.component.css',
  templateUrl: './shop.component.html',
})
export class ShopComponent implements OnInit {
  private readonly productsServices = inject(ShopServices);

  /** protected so the template can call wishlist.isWished / wishlist.toggle */
  protected readonly wishlist = inject(WishlistServices);

  // Data
  products = signal<Product[]>([]);
  loading = signal(true);
  loadingMore = signal(false);
  failed = signal(false);

  // Filters
  query = signal('');
  category = signal(ALL);
  sort = signal<SortKey>('featured');
  inStockOnly = signal(false);

  readonly sortOptions: { value: SortKey; label: string }[] = [
    { value: 'featured', label: 'Featured' },
    { value: 'price-asc', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
    { value: 'rating', label: 'Top Rated' },
    { value: 'discount', label: 'Biggest Discount' },
  ];

  readonly skeletons = [1, 2, 3, 4, 5, 6, 7, 8];

  // Pagination
  private page = 1;
  private numberOfPages = 1;

  // Derived
  categories = computed(() => {
    const names = this.products()
      .map((p) => p.category?.name)
      .filter((name): name is string => !!name);

    return [ALL, ...new Set(names)];
  });

  filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const category = this.category();
    const inStockOnly = this.inStockOnly();

    const list = this.products().filter(
      (p) =>
        (!query || p.title.toLowerCase().includes(query)) &&
        (category === ALL || p.category?.name === category) &&
        (!inStockOnly || p.quantity > 0),
    );

    switch (this.sort()) {
      case 'price-asc':
        return [...list].sort((a, b) => this.priceOf(a) - this.priceOf(b));
      case 'price-desc':
        return [...list].sort((a, b) => this.priceOf(b) - this.priceOf(a));
      case 'rating':
        return [...list].sort((a, b) => b.ratingsAverage - a.ratingsAverage);
      case 'discount':
        return [...list].sort((a, b) => this.discountOf(b) - this.discountOf(a));
      default:
        return list;
    }
  });

  hasActiveFilters = computed(
    () =>
      !!this.query().trim() ||
      this.category() !== ALL ||
      this.inStockOnly() ||
      this.sort() !== 'featured',
  );

  get hasMore(): boolean {
    return this.page < this.numberOfPages;
  }

  ngOnInit(): void {
    this.loadProducts();

    // Loads saved ids once, so hearts show as active on wished products
    this.wishlist.getWishlist().subscribe({ error: (err) => console.error(err) });
  }

  // ---------- Data ----------
  loadProducts(): void {
    this.loading.set(true);
    this.failed.set(false);

    this.productsServices.getAllProduct().subscribe({
      next: (res) => {
        this.products.set(res.data);
        this.page = res.metadata.currentPage;
        this.numberOfPages = res.metadata.numberOfPages;
        this.loading.set(false);
      },
      error: (err) => {
        console.error(err);
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  loadMore(): void {
    if (!this.hasMore || this.loadingMore()) return;

    this.loadingMore.set(true);

    this.productsServices.getAllProduct().subscribe({
      next: (res) => {
        this.products.update((list) => [...list, ...res.data]);
        this.page = res.metadata.currentPage;
        this.numberOfPages = res.metadata.numberOfPages;
        this.loadingMore.set(false);
      },
      error: (err) => {
        console.error(err);
        this.loadingMore.set(false);
        this.wishlist.notify('error', 'Could not load more products');
      },
    });
  }

  // ---------- Filters ----------
  onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  onSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortKey);
  }

  setCategory(name: string): void {
    this.category.set(name);
  }

  toggleInStock(): void {
    this.inStockOnly.update((value) => !value);
  }

  resetFilters(): void {
    this.query.set('');
    this.category.set(ALL);
    this.sort.set('featured');
    this.inStockOnly.set(false);
  }

  // ---------- Events ----------
  onCartAdd(product: Product): void {
    this.wishlist.notify('success', 'Added to cart', product.title);
  }

  // ---------- Helpers ----------
  private priceOf(p: Product): number {
    return p.priceAfterDiscount ?? p.price;
  }

  private discountOf(p: Product): number {
    return p.priceAfterDiscount && p.price > 0 ? 1 - p.priceAfterDiscount / p.price : 0;
  }
}
