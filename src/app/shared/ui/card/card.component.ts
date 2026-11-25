
import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CartServices } from '../../../core/services/cart.services';

export interface Product {
  id: string;
  slug: string;
  title: string;
  imageCover: string;
  price: number;
  priceAfterDiscount?: number;
  quantity: number;
  ratingsAverage: number;
  ratingsQuantity: number;
  category?: {
    name: string;
  };
}

@Component({
  selector: 'app-card',
  imports: [RouterLink],
  templateUrl: './card.component.html',
  styleUrl: './card.component.css',
})
export class CardComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cartServices = inject(CartServices);

  // Inputs
  product = input.required<Product>();
  wished = input(false);

  // Outputs
  wishToggle = output<string>();
  cartAdd = output<string>();

  // UI States
  added = signal(false);
  isAddingToCart = signal(false);
  burst = signal(false);

  // Animation Values
  readonly stars = [0, 1, 2, 3, 4];
  readonly sparks = [0, 1, 2, 3, 4, 5];

  // Product Computed Values
  inStock = computed(() => this.product().quantity > 0);

  lowStock = computed(
    () =>
      this.inStock() &&
      this.product().quantity <= 5
  );

  ratingPct = computed(() => {
    const rating = this.product().ratingsAverage || 0;

    return Math.min(100, Math.max(0, (rating / 5) * 100));
  });

  discount = computed(() => {
    const product = this.product();

    if (
      !product.priceAfterDiscount ||
      product.price <= 0 ||
      product.priceAfterDiscount >= product.price
    ) {
      return 0;
    }

    return Math.round(
      (1 - product.priceAfterDiscount / product.price) * 100
    );
  });

  displayPrice = computed(
    () =>
      this.product().priceAfterDiscount ??
      this.product().price
  );

  // Timers
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.timers.forEach((timer) => clearTimeout(timer));
    });
  }

  private later(callback: () => void, delay: number): void {
    const timer = setTimeout(callback, delay);

    this.timers.push(timer);
  }

  // Mouse Animation
  onMove(event: MouseEvent): void {
    const element = event.currentTarget as HTMLElement;
    const rect = element.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const normalizedX = x / rect.width - 0.5;
    const normalizedY = y / rect.height - 0.5;

    element.style.setProperty('--x', `${x}px`);
    element.style.setProperty('--y', `${y}px`);

    element.style.setProperty('--mx', normalizedX.toFixed(3));
    element.style.setProperty('--my', normalizedY.toFixed(3));

    element.style.setProperty(
      '--rx',
      `${(-normalizedY * 9).toFixed(2)}deg`
    );

    element.style.setProperty(
      '--ry',
      `${(normalizedX * 9).toFixed(2)}deg`
    );
  }

  onLeave(event: MouseEvent): void {
    const element = event.currentTarget as HTMLElement;

    ['--mx', '--my'].forEach((property) =>
      element.style.setProperty(property, '0')
    );

    ['--rx', '--ry'].forEach((property) =>
      element.style.setProperty(property, '0deg')
    );
  }

  // Wishlist
  toggleWish(): void {
    if (!this.wished()) {
      this.burst.set(true);

      this.later(() => {
        this.burst.set(false);
      }, 800);
    }

    this.wishToggle.emit(this.product().id);
  }

  // Add To Cart
  addToCart(): void {
    if (!this.inStock() || this.isAddingToCart() || this.added()) {
      return;
    }

    this.isAddingToCart.set(true);

    this.cartServices
      .addAllProductToCart(this.product().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.added.set(true);

          // Notify Parent after successful API request
          this.cartAdd.emit(this.product().id);

          this.later(() => {
            this.added.set(false);
          }, 1900);
        },

        error: (error) => {
          console.error('Failed to add product to cart:', error);

          this.isAddingToCart.set(false);
        },

        complete: () => {
          this.isAddingToCart.set(false);
        },
      });
  }
}
