
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ToastrService } from '@openng/ngx-toastr';
import { finalize } from 'rxjs';

import { CartServices } from '../../../../core/services/cart.services';
import { ShopServices } from '../../../../core/services/shop.services';

// ============================================================
// Types
// ============================================================

interface ProductSize {
  label: string;
  stock: number;
}

type StockState = 'none' | 'out' | 'low' | 'ok';

type TabId = 'about' | 'specs' | 'shipping';

type ToastKind = 'success' | 'error' | 'warning';

// ============================================================
// Settings
// ============================================================

const DEFAULT_SIZES: string[] = ['S', 'M', 'L', 'XL', 'XXL'];

const LOW_STOCK_LIMIT = 5;

const SWIPE_THRESHOLD = 50;

const TILT_MIN_WIDTH = 1024;

const TILT_MAX_DEG = 4;

const STICKY_BAR_OFFSET = 640;

const ADDED_FEEDBACK_MS = 1800;

/** Price count-up settings */
const PRICE_COUNT_DELAY_MS = 600;
const PRICE_COUNT_DURATION_MS = 900;

const FLY_DURATION_MS = 900;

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
  // Inject
  // ============================================================

  private readonly destroyRef = inject(DestroyRef);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly shopServices = inject(ShopServices);
  private readonly cartServices = inject(CartServices);
  private readonly toastrService = inject(ToastrService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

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
  lightboxOpen = signal(false);

  /** Animated number shown in the price block */
  displayPrice = signal(0);

  tilt = signal({
    rx: '0deg',
    ry: '0deg',
    gx: '50%',
    gy: '50%',
  });

  readonly tabs: { id: TabId; label: string }[] = [
    { id: 'about', label: 'About' },
    { id: 'specs', label: 'Specs' },
    { id: 'shipping', label: 'Shipping' },
  ];

  readonly burst = Array.from({ length: 12 }, (_, i) => i);

  readonly lowStockLimit = LOW_STOCK_LIMIT;

  /** Number of repeated brand names in the marquee */
  readonly brandRepeat = [1, 2, 3, 4, 5, 6];

  private touchStartX = 0;
  private swiped = false;

  private addedTimer?: ReturnType<typeof setTimeout>;

  private priceRaf = 0;

  // ============================================================
  // Derived: Images & Text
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

  counter = computed(() =>
    String(this.activeIndex() + 1).padStart(2, '0')
  );

  total = computed(() =>
    String(this.allImages().length).padStart(2, '0')
  );

  titleWords = computed<string[]>(() =>
    String(this.product().title ?? '')
      .split(/\s+/)
      .filter(Boolean)
  );

  /** Brand name for the moving brand marquee */
  brandName = computed(
    () => this.product()?.brand?.name ?? ''
  );

  tabIndex = computed(() =>
    this.tabs.findIndex((t) => t.id === this.activeTab())
  );

  ratingPercent = computed(() =>
    Math.min(
      100,
      Math.max(0, ((this.product().ratingsAverage ?? 0) / 5) * 100)
    )
  );

  // ============================================================
  // Derived: Price
  // ============================================================

  discountPercent = computed(() => {
    const { price, priceAfterDiscount } = this.product();

    if (!price || !priceAfterDiscount) return 0;

    return Math.round(
      ((price - priceAfterDiscount) / price) * 100
    );
  });

  // ============================================================
  // Derived: Sizes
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
  // Derived: Stock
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
  // Derived: Cart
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

    return 'Add to cart';
  });

  // ============================================================
  // Lifecycle
  // ============================================================

  ngOnInit(): void {
    this.getId();

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.addedTimer);

      if (this.isBrowser) {
        cancelAnimationFrame(this.priceRaf);
        this.lockScroll(false);
      }
    });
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

        this.closeLightbox();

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

          this.animatePrice(
            res.data.priceAfterDiscount ||
              res.data.price ||
              0
          );
        },

        error: (err: HttpErrorResponse) => {
          this.notify(
            'error',
            err.error?.message ||
              'Unable to load product details.',
            'Product Loading Failed'
          );
        },
      });
  }

  // ============================================================
  // Motion: Price Count-up
  // ============================================================

  private animatePrice(target: number): void {
    // Server / reduced motion: show the final number directly.
    if (!this.isBrowser || this.prefersReducedMotion()) {
      this.displayPrice.set(target);
      return;
    }

    cancelAnimationFrame(this.priceRaf);

    this.displayPrice.set(0);

    const start =
      performance.now() + PRICE_COUNT_DELAY_MS;

    const tick = (now: number) => {
      const t = Math.min(
        Math.max(
          (now - start) / PRICE_COUNT_DURATION_MS,
          0
        ),
        1
      );

      const eased = 1 - Math.pow(1 - t, 4);

      this.displayPrice.set(
        t === 1 ? target : Math.round(target * eased)
      );

      if (t < 1) {
        this.priceRaf = requestAnimationFrame(tick);
      }
    };

    this.priceRaf = requestAnimationFrame(tick);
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
    this.touchStartX =
      event.changedTouches[0].clientX;

    this.swiped = false;
  }

  onTouchEnd(event: TouchEvent): void {
    const diff =
      event.changedTouches[0].clientX -
      this.touchStartX;

    if (Math.abs(diff) < SWIPE_THRESHOLD) return;

    // A swipe must not also count as a tap.
    this.swiped = true;

    if (diff < 0) {
      this.nextImage();
    } else {
      this.previousImage();
    }
  }

  // ============================================================
  // Actions: Lightbox
  // ============================================================

  openLightbox(): void {
    if (this.swiped || !this.allImages().length) return;

    this.lightboxOpen.set(true);
    this.lockScroll(true);
  }

  closeLightbox(): void {
    if (!this.lightboxOpen()) return;

    this.lightboxOpen.set(false);
    this.lockScroll(false);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.lightboxOpen()) return;

    switch (event.key) {
      case 'Escape':
        this.closeLightbox();
        break;

      case 'ArrowRight':
        this.nextImage();
        break;

      case 'ArrowLeft':
        this.previousImage();
        break;
    }
  }

  private lockScroll(lock: boolean): void {
    if (!this.isBrowser) return;

    this.document.body.style.overflow =
      lock ? 'hidden' : '';
  }

  // ============================================================
  // Actions: 3D Tilt + Zoom Origin
  // ============================================================

  onMouseMove(event: MouseEvent): void {
    if (!this.isBrowser) return;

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
    this.tilt.set({
      rx: '0deg',
      ry: '0deg',
      gx: '50%',
      gy: '50%',
    });
  }

  // ============================================================
  // Actions: Magnetic CTA
  // ============================================================

  onMagnet(event: MouseEvent): void {
    if (!this.isBrowser) return;

    if (window.innerWidth < TILT_MIN_WIDTH) return;

    const el = event.currentTarget as HTMLElement;

    if ((el as HTMLButtonElement).disabled) return;

    const rect = el.getBoundingClientRect();

    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    el.style.setProperty(
      '--mx',
      `${(x - rect.width / 2) * 0.1}px`
    );

    el.style.setProperty(
      '--my',
      `${(y - rect.height / 2) * 0.22}px`
    );

    el.style.setProperty('--px', `${x}px`);
    el.style.setProperty('--py', `${y}px`);
  }

  onMagnetLeave(event: MouseEvent): void {
    const el = event.currentTarget as HTMLElement;

    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
  }

  // ============================================================
  // Actions: Wishlist
  // ============================================================

  toggleWishlist(): void {
    this.isWishlisted.update((value) => !value);
  }

  // ============================================================
  // Actions: Share & Scroll
  // ============================================================

  async share(): Promise<void> {
    if (!this.isBrowser) return;

    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: this.product().title,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);

        this.notify(
          'success',
          'Link copied to clipboard.',
          'Copied'
        );
      }
    } catch {
      // User cancelled sharing or sharing failed.
    }
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (!this.isBrowser) return;

    const visible =
      window.scrollY > STICKY_BAR_OFFSET;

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
    // Ignore repeated taps while the request is in flight.
    if (this.isAddingToCart()) return;

    // A size must be chosen first.
    if (this.showSizes() && !this.selectedSize()) {
      this.shakeSizes.set(true);

      setTimeout(
        () => this.shakeSizes.set(false),
        500
      );

      this.notify(
        'warning',
        'Please select a size before adding the product.',
        'Size Required'
      );

      return;
    }

    if (!this.canAddToCart()) {
      this.notify(
        'warning',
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
        finalize(() =>
          this.isAddingToCart.set(false)
        )
      )
      .subscribe({
        next: () => {
          this.notify(
            'success',
            'Your product is now waiting in your cart. Happy shopping!',
            'Successfully Added'
          );

          this.showAddedFeedback();
          this.flyToCart();
        },

        error: (err: HttpErrorResponse) => {
          this.notify(
            'error',
            err.error?.message ||
              'Please try again in a moment.',
            'Oops! Something went wrong'
          );
        },
      });
  }

  /**
   * A copy of the product image flies to the cart icon.
   */
  private flyToCart(): void {
    if (!this.isBrowser || this.prefersReducedMotion()) {
      return;
    }

    const source =
      this.host.nativeElement.querySelector<HTMLImageElement>(
        '.sd-slide.is-active'
      );

    if (!source) return;

    const rect = source.getBoundingClientRect();

    const size = Math.min(
      rect.width,
      rect.height,
      200
    );

    const startX =
      rect.left + rect.width / 2 - size / 2;

    const startY =
      rect.top + rect.height / 2 - size / 2;

    const rtl =
      getComputedStyle(
        this.document.documentElement
      ).direction === 'rtl';

    const endX = rtl
      ? 40
      : window.innerWidth - 40 - size;

    const endY = 24;

    const dx = endX - startX;
    const dy = endY - startY;

    const ghost =
      this.document.createElement('img');

    ghost.src = source.currentSrc || source.src;
    ghost.alt = '';

    ghost.setAttribute('aria-hidden', 'true');

    Object.assign(ghost.style, {
      position: 'fixed',
      left: `${startX}px`,
      top: `${startY}px`,
      width: `${size}px`,
      height: `${size}px`,
      objectFit: 'cover',
      borderRadius: '24px',
      zIndex: '9999',
      pointerEvents: 'none',
      boxShadow: '0 30px 60px rgba(0,0,0,.35)',
    });

    this.document.body.appendChild(ghost);

    const animation = ghost.animate(
      [
        {
          transform:
            'translate(0, 0) scale(1) rotate(0deg)',
          opacity: 1,
          borderRadius: '24px',
        },
        {
          transform: `translate(${dx * 0.45}px, ${
            dy * 0.45 - 90
          }px) scale(0.6) rotate(-6deg)`,
          opacity: 1,
          offset: 0.45,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(0.12) rotate(10deg)`,
          opacity: 0.2,
          borderRadius: '50%',
        },
      ],
      {
        duration: FLY_DURATION_MS,
        easing: 'cubic-bezier(.5, 0, .3, 1)',
        fill: 'forwards',
      }
    );

    animation.onfinish = () => ghost.remove();
    animation.oncancel = () => ghost.remove();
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

  /** Toasts should only run in the browser. */
  private notify(
    kind: ToastKind,
    message: string,
    title: string
  ): void {
    if (!this.isBrowser) return;

    this.toastrService[kind](message, title);
  }

  private prefersReducedMotion(): boolean {
    return (
      this.isBrowser &&
      matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
    );
  }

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

    const current = images.indexOf(
      this.activeImage()
    );

    const next =
      (current + step + images.length) %
      images.length;

    this.activeImage.set(images[next]);
  }

  private buildFallbackSizes(
    totalQuantity: number
  ): ProductSize[] {
    const count = DEFAULT_SIZES.length;

    const base = Math.floor(
      totalQuantity / count
    );

    const remainder =
      totalQuantity % count;

    return DEFAULT_SIZES.map((label, i) => ({
      label,
      stock: base + (i < remainder ? 1 : 0),
    }));
  }
}
