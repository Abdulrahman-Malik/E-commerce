import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Reveal } from '../../../../shared/directives/reveal'; // adjust paths
import { WishlistServices } from '../../../../core/services/whishlist.services';
import { CardComponent } from '../../../../shared/ui/card/card.component';
// TODO: adjust these two imports to your real files / class name
// import { Product } from '...';  <-- real path of your Product interface

@Component({
  selector: 'app-wishlist',
  imports: [Reveal, CardComponent, RouterLink, DecimalPipe],
  templateUrl: './wishlist.component.html',
  styleUrl: './wishlist.component.css',
})
export class WishlistComponent implements OnInit {
  private readonly wishlist = inject(WishlistServices);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  items = signal<Product[]>([]);
  loading = signal(true);
  removingId = signal<string | null>(null);

  /** blocks double clicks while the DELETE request is in flight */
  private busy = false;

  count = computed(() => this.items().length);
  inStockCount = computed(() => this.items().filter((p) => p.quantity > 0).length);
  totalValue = computed(() =>
    this.items().reduce((sum, p) => sum + (p.priceAfterDiscount ?? p.price), 0),
  );

  ngOnInit(): void {
    // The token lives in localStorage, so on the server the request would
    // always return 401. The server just renders the loading state.
    if (!this.isBrowser) return;
    this.load();
  }

  load(): void {
    this.loading.set(true);

    this.wishlist.getWishlist().subscribe({
      next: (res) => {
        this.items.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        console.error(err);
        this.loading.set(false);

        if (err.status === 401) {
          this.wishlist.notify('warning', 'Please log in', 'Log in to see your wishlist');
        } else {
          this.wishlist.notify('error', 'Failed to load wishlist');
        }
      },
    });
  }

  /** Every card here is already wished, so the heart always means "remove" */
  remove(productId: string): void {
    if (this.busy || this.removingId()) return;
    this.busy = true;

    this.wishlist.remove(productId).subscribe({
      next: () => {
        this.removingId.set(productId); // plays the exit animation

        setTimeout(() => {
          this.items.update((list) => list.filter((p) => p.id !== productId));
          this.removingId.set(null);
          this.busy = false;
          this.wishlist.notify('success', 'Removed from wishlist');
        }, 320);
      },
      error: (err) => {
        console.error(err);
        this.busy = false;
        this.wishlist.notify('error', 'Could not remove item', 'Please try again');
      },
    });
  }

  onCartAdd(product: Product): void {
    this.wishlist.notify('success', 'Added to cart', product.title);
  }
}
