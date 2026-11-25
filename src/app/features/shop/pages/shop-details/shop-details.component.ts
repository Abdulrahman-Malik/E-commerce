import {
  Component,
  HostListener,
  computed,
  inject,
  OnInit,
  signal,
  DestroyRef,
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { ActivatedRoute, RouterLink } from '@angular/router';

import { ShopServices } from '../../../../core/services/shop.services';
import { CartServices } from '../../../../core/services/cart.services';

import { ToastrService } from 'ngx-toastr';

// ============================================================
// Types
// ============================================================

interface ProductSize {
  label: string;
  stock: number;
}

type StockState = 'none' | 'out' | 'low' | 'ok';

type TabId = 'about' | 'specs' | 'shipping';

// ============================================================
// Settings
// ============================================================

const DEFAULT_SIZES: string[] = ['S', 'M', 'L', 'XL', 'XXL'];

const LOW_STOCK_LIMIT = 5;

const SWIPE_THRESHOLD = 50;

const TILT_MIN_WIDTH = 1024;

const TILT_MAX_DEG = 5;

const STICKY_BAR_OFFSET = 640;

const ADDED_FEEDBACK_MS = 1800;

const CLOTHING_KEYWORDS: string[] = [
  'fashion',
  'clothes',
  'clothing',
  'apparel',
  'wear',
  'shoes',
  'ملابس',
  'أزياء',
  'موضة',
];

const STOCK_DOT_COLORS: Record<StockState, string> = {
  none: 'bg-gray-300',
  out: 'bg-rose-500',
  low: 'bg-amber-400',
  ok: 'bg-emerald-500',
};

const SIZE_BUTTON_CLASSES = {
  base: 'sd-size relative grid h-12 place-items-center rounded-xl border-2 text-sm font-black transition-all duration-300 sm:h-14 sm:rounded-2xl',

  soldOut:
    'cursor-not-allowed border-gray-200 bg-gray-50 text-gray-300 line-through',

  selected:
    'cursor-pointer border-[#173e2d] bg-[#173e2d] text-white shadow-lg',

  normal:
    'cursor-pointer border-gray-200 bg-white text-gray-800 hover:border-emerald-600 active:scale-95',
};

// ============================================================
// Component
// ============================================================

@Component({
  selector: 'app-shop-details',
  imports: [RouterLink],
  templateUrl: './shop-details.component.html',
  styleUrl: './shop-details.component.css',
})
export class ShopDetailsComponent implements OnInit {

  // ============================================================
  // Inject Services
  // ============================================================

  private readonly destroyRef = inject(DestroyRef);

  private readonly activatedRoute = inject(ActivatedRoute);

  private readonly shopServices = inject(ShopServices);

  private readonly cartServices = inject(CartServices);

  private readonly toastrService = inject(ToastrService);

  // ============================================================
  // State
  // ============================================================

  product = signal<any>({});

  productId = signal('');

  activeImage = signal('');

  selectedSize = signal('');

  isAddingToCart = signal(false);

  justAdded = signal(false);

  isWishlisted = signal(false);

  activeTab = signal<TabId>('about');

  showStickyBar = signal(false);

  shakeSizes = signal(false);

  tilt = signal({ rx: '0deg', ry: '0deg', gx: '50%', gy: '50%' });

  readonly tabs: { id: TabId; label: string }[] = [
    { id: 'about', label: 'About' },
    { id: 'specs', label: 'Specs' },
    { id: 'shipping', label: 'Shipping' },
  ];

  readonly burst = [0, 1, 2, 3, 4, 5, 6, 7];

  readonly lowStockLimit = LOW_STOCK_LIMIT;

  private touchStartX = 0;

  private addedTimer?: ReturnType<typeof setTimeout>;

  // ============================================================
  // Derived data: Images
  // ============================================================

  allImages = computed<string[]>(() => {
    const p = this.product();

    return p.imageCover
      ? [p.imageCover, ...(p.images ?? [])]
      : [];
  });

  activeIndex = computed(() =>
    Math.max(0, this.allImages().indexOf(this.activeImage()))
  );

  tabIndex = computed(() =>
    this.tabs.findIndex((t) => t.id === this.activeTab())
  );

  ratingPercent = computed(() =>
    Math.min(100, Math.max(0, ((this.product().ratingsAverage ?? 0) / 5) * 100))
  );

  // ============================================================
  // Derived data: Price
  // ============================================================

  discountPercent = computed(() => {
    const { price, priceAfterDiscount } = this.product();

    if (!price || !priceAfterDiscount) return 0;

    return Math.round(
      ((price - priceAfterDiscount) / price) * 100
    );
  });

  // ============================================================
  // Derived data: Sizes
  // ============================================================

  isClothing = computed(() => {
    const categoryName = (
      this.product().category?.name ?? ''
    ).toLowerCase();

    return CLOTHING_KEYWORDS.some((word) =>
      categoryName.includes(word)
    );
  });

  showSizes = computed(() => {
    const p = this.product();

    const apiHasSizes =
      Array.isArray(p.sizes) && p.sizes.length > 0;

    return this.isClothing() || apiHasSizes;
  });

  sizes = computed<ProductSize[]>(() => {
    if (!this.showSizes()) return [];

    const p = this.product();

    if (Array.isArray(p.sizes) && p.sizes.length) {
      return p.sizes.map((s: any) =>
        typeof s === 'string'
          ? {
              label: s,
              stock: p.quantity ?? 0,
            }
          : {
              label: s.label ?? s.size,
              stock: s.stock ?? s.quantity ?? 0,
            }
      );
    }

    return this.buildFallbackSizes(p.quantity ?? 0);
  });

  currentSize = computed(() =>
    this.sizes().find(
      (s) => s.label === this.selectedSize()
    )
  );

  // ============================================================
  // Derived data: Stock
  // ============================================================

  isInStock = computed(
    () => (this.product().quantity ?? 0) > 0
  );

  availableStock = computed(() =>
    this.showSizes()
      ? (this.currentSize()?.stock ?? 0)
      : (this.product().quantity ?? 0)
  );

  stockState = computed<StockState>(() => {
    if (this.showSizes() && !this.currentSize()) {
      return 'none';
    }

    const stock = this.availableStock();

    if (stock === 0) return 'out';

    if (stock <= LOW_STOCK_LIMIT) return 'low';

    return 'ok';
  });

  stockDotClass = computed(
    () => STOCK_DOT_COLORS[this.stockState()]
  );

  stockMessage = computed(() => {
    switch (this.stockState()) {
      case 'none':
        return 'اختر مقاسًا لمعرفة التوفر';

      case 'out':
        return this.showSizes()
          ? 'المقاس غير متوفر'
          : 'غير متوفر حاليًا';

      case 'low':
        return `متبقي ${this.availableStock()} قطع فقط`;

      default:
        return 'متوفر في المخزون';
    }
  });

  // ============================================================
  // Derived data: Cart
  // ============================================================

  canAddToCart = computed(() => {
    if (!this.isInStock()) return false;

    if (!this.showSizes()) return true;

    return (this.currentSize()?.stock ?? 0) > 0;
  });

  cartLabel = computed(() => {
    if (!this.isInStock()) return 'Out of stock';

    if (this.showSizes() && !this.selectedSize()) {
      return 'Select a size';
    }

    return 'Add To Cart';
  });

  // ============================================================
  // Lifecycle
  // ============================================================

  ngOnInit(): void {
    this.getId();

    this.destroyRef.onDestroy(() =>
      clearTimeout(this.addedTimer)
    );
  }

  // ============================================================
  // Data: Product
  // ============================================================

  getId(): void {
    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((param) => {
        const id = param.get('id');

        if (!id) return;

        this.productId.set(id);

        this.selectedSize.set('');

        this.isWishlisted.set(false);

        this.activeTab.set('about');

        this.getProductDetails();
      });
  }

  getProductDetails(): void {
    this.shopServices
      .getSpecificProduct(this.productId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.product.set(res.data);

          this.activeImage.set(res.data.imageCover);

          this.selectedSize.set('');
        },

        error: (err) => {
          this.toastrService.error(
            err.error?.message ||
              'Unable to load product details.',
            'Product Loading Failed'
          );
        },
      });
  }

  // ============================================================
  // Actions: Images
  // ============================================================

  changeImage(imageUrl: string): void {
    this.activeImage.set(imageUrl);
  }

  nextImage(): void {
    this.moveImage(1);
  }

  previousImage(): void {
    this.moveImage(-1);
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.changedTouches[0].clientX;
  }

  onTouchEnd(event: TouchEvent): void {
    const diff =
      event.changedTouches[0].clientX - this.touchStartX;

    if (Math.abs(diff) < SWIPE_THRESHOLD) return;

    if (diff < 0) {
      this.nextImage();
    } else {
      this.previousImage();
    }
  }

  // ============================================================
  // Actions: 3D tilt (desktop only)
  // ============================================================

  onMouseMove(event: MouseEvent): void {
    if (window.innerWidth < TILT_MIN_WIDTH) return;

    const rect = (
      event.currentTarget as HTMLElement
    ).getBoundingClientRect();

    const x = (event.clientX - rect.left) / rect.width;

    const y = (event.clientY - rect.top) / rect.height;

    this.tilt.set({
      rx: `${(0.5 - y) * TILT_MAX_DEG * 2}deg`,
      ry: `${(x - 0.5) * TILT_MAX_DEG * 2}deg`,
      gx: `${x * 100}%`,
      gy: `${y * 100}%`,
    });
  }

  onMouseLeave(): void {
    this.tilt.set({ rx: '0deg', ry: '0deg', gx: '50%', gy: '50%' });
  }

  // ============================================================
  // Actions: Wishlist
  // ============================================================

  toggleWishlist(): void {
    this.isWishlisted.update((value) => !value);
  }

  // ============================================================
  // Actions: Share & scroll
  // ============================================================

  async share(): Promise<void> {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title: this.product().title, url });
      } else {
        await navigator.clipboard.writeText(url);

        this.toastrService.success('Link copied to clipboard.', 'Copied');
      }
    } catch {
      // المستخدم لغى المشاركة
    }
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const visible = window.scrollY > STICKY_BAR_OFFSET;

    if (visible !== this.showStickyBar()) {
      this.showStickyBar.set(visible);
    }
  }

  // ============================================================
  // Actions: Size
  // ============================================================

  selectSize(size: ProductSize): void {
    if (size.stock === 0) return;

    this.selectedSize.set(size.label);
  }

  // ============================================================
  // Actions: Cart
  // ============================================================

  addToCart(): void {

    // منع الضغط المتكرر أثناء تنفيذ الطلب
    if (this.isAddingToCart()) return;

    // التأكد من اختيار المقاس
    if (this.showSizes() && !this.selectedSize()) {
      this.shakeSizes.set(true);

      setTimeout(() => this.shakeSizes.set(false), 500);

      this.toastrService.warning(
        'Please select a size before adding the product.',
        'Size Required'
      );

      return;
    }

    // التأكد من توفر المنتج
    if (!this.canAddToCart()) {
      this.toastrService.warning(
        'This product is currently unavailable.',
        'Out of Stock'
      );

      return;
    }

    this.isAddingToCart.set(true);

    this.cartServices
      .addAllProductToCart(this.productId())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isAddingToCart.set(false))
      )
      .subscribe({
        next: () => {
          this.toastrService.success(
            'Your product is now waiting in your cart. Happy shopping!',
            'Successfully Added'
          );

          this.showAddedFeedback();
        },

        error: (err) => {
          this.toastrService.error(
            err.error?.message ||
              'Please try again in a moment.',
            'Oops! Something went wrong'
          );
        },
      });
  }

  // ============================================================
  // Styles: Size Buttons
  // ============================================================

  sizeButtonClass(size: ProductSize): string {
    const {
      base,
      soldOut,
      selected,
      normal,
    } = SIZE_BUTTON_CLASSES;

    if (size.stock === 0) {
      return `${base} ${soldOut}`;
    }

    if (this.selectedSize() === size.label) {
      return `${base} ${selected}`;
    }

    return `${base} ${normal}`;
  }

  // ============================================================
  // Helpers
  // ============================================================

  private showAddedFeedback(): void {
    clearTimeout(this.addedTimer);

    this.justAdded.set(true);

    this.addedTimer = setTimeout(
      () => this.justAdded.set(false),
      ADDED_FEEDBACK_MS
    );
  }

  private moveImage(step: 1 | -1): void {
    const images = this.allImages();

    if (!images.length) return;

    const current = images.indexOf(this.activeImage());

    const next =
      (current + step + images.length) % images.length;

    this.activeImage.set(images[next]);
  }

  private buildFallbackSizes(
    totalQuantity: number
  ): ProductSize[] {
    const count = DEFAULT_SIZES.length;

    const base = Math.floor(totalQuantity / count);

    const remainder = totalQuantity % count;

    return DEFAULT_SIZES.map((label, i) => ({
      label,
      stock: base + (i < remainder ? 1 : 0),
    }));
  }
}
