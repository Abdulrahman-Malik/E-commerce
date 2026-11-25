import { Component, computed, inject, OnInit, signal } from '@angular/core';
import Swal, { SweetAlertOptions } from 'sweetalert2';

import { Reveal } from '../../../../shared/directives/reveal';
import { CartServices } from '../../../../core/services/cart.services';
import { Cart } from '../../../../core/models/cart.interface';

type CartItem = NonNullable<Cart['products']>[number];

@Component({
  selector: 'app-cart',
  imports: [Reveal],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.css',
})
export class CartComponent implements OnInit {
  private readonly cartServices = inject(CartServices);

  // State
  cartDetials = signal<Cart>({} as Cart);
  loading = signal(true);
  busyId = signal<string | null>(null);
  removingId = signal<string | null>(null);

  // Derived
  products = computed(() => this.cartDetials().products ?? []);
  count = computed(() => this.products().length);
  totalUnits = computed(() =>
    this.products().reduce((sum, item) => sum + item.count, 0),
  );

  private readonly toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true,
    customClass: { popup: 'app-toast' },
    showClass: { popup: 'app-toast-in' },
    hideClass: { popup: 'app-toast-out' },
    didOpen: (el) => {
      el.addEventListener('mouseenter', Swal.stopTimer);
      el.addEventListener('mouseleave', Swal.resumeTimer);
    },
  });

  private readonly confirmBase: SweetAlertOptions = {
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Confirm',
    cancelButtonText: 'Cancel',
    reverseButtons: true,
    buttonsStyling: false,
    focusCancel: true,
    customClass: {
      popup: 'app-modal',
      title: 'app-modal__title',
      htmlContainer: 'app-modal__text',
      actions: 'app-modal__actions',
      confirmButton: 'app-btn app-btn--danger',
      cancelButton: 'app-btn app-btn--ghost',
    },
    showClass: { popup: 'app-modal-in' },
    hideClass: { popup: 'app-modal-out' },
  };

  ngOnInit(): void {
    this.getCartData();
  }

  /** silent = refresh without showing the skeleton */
  getCartData(silent = false): void {
    if (!silent) this.loading.set(true);

    this.cartServices.getLoggedProductToCart().subscribe({
      next: (res) => {
        this.cartDetials.set(res.data);
        this.loading.set(false);
      },
      error: (err) => {
        console.error(err);
        this.loading.set(false);
        this.toast.fire({ icon: 'error', title: 'Failed to load cart' });
      },
    });
  }

  changeCount(item: CartItem, next: number): void {
    if (this.busyId() || next < 1 || next > item.product.quantity) return;

    this.busyId.set(item.product.id);

    this.cartServices.updateToCart(item.product.id, next).subscribe({
      next: () => {
        this.busyId.set(null);
        this.getCartData(true); // refetch so products stay populated
      },
      error: (err) => {
        console.error(err);
        this.busyId.set(null);
        this.toast.fire({ icon: 'error', title: 'Could not update quantity' });
      },
    });
  }

  async removeItem(item: CartItem): Promise<void> {
    if (this.busyId()) return;

    const result = await Swal.fire({
      ...this.confirmBase,
      title: 'Remove this item?',
      text: `${item.product.title} will be removed from your cart.`,
      confirmButtonText: 'Yes, remove',
      cancelButtonText: 'No, keep it',
    });
    if (!result.isConfirmed) return;

    const id = item.product.id;
    this.busyId.set(id);

    this.cartServices.removeSpecificCartItem(id).subscribe({
      next: () => {
        this.removingId.set(id); // plays the exit animation
        setTimeout(() => {
          this.removingId.set(null);
          this.busyId.set(null);
          this.getCartData(true);
          this.toast.fire({
            icon: 'success',
            title: 'Item removed',
            text: `${item.product.title} was removed from your cart`,
          });
        }, 350);
      },
      error: (err) => {
        console.error(err);
        this.busyId.set(null);
        this.toast.fire({ icon: 'error', title: 'Could not remove item' });
      },
    });
  }

  async clearAll(): Promise<void> {
    if (!this.count()) return;

    const result = await Swal.fire({
      ...this.confirmBase,
      title: 'Clear your cart?',
      text: 'All items will be removed from your cart.',
      confirmButtonText: 'Yes, clear all',
      cancelButtonText: 'No, keep items',
    });
    if (!result.isConfirmed) return;

    this.cartServices.clearUserCart().subscribe({
      next: () => {
        this.cartDetials.set({ products: [], totalCartPrice: 0 } as unknown as Cart);
        this.toast.fire({ icon: 'success', title: 'Cart cleared' });
      },
      error: (err) => {
        console.error(err);
        this.toast.fire({ icon: 'error', title: 'Could not clear cart' });
      },
    });
  }

  checkout(): void {
    if (!this.count()) return;
    this.toast.fire({ icon: 'info', title: 'Redirecting to checkout…' });
    // this.router.navigate(['/checkout']);
  }
}
