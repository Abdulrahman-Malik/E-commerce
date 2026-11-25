import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import Swal, { SweetAlertIcon } from 'sweetalert2';

import { environment } from '../../../environments/environment';
// import { Product } from '...';  <-- add the real path of your Product interface

interface WishlistResponse {
  status: string;
  count: number;
  data: Product[];
}

/** POST / DELETE return the updated list of product ids */
interface WishlistMutation {
  status: string;
  message: string;
  data: string[];
}

@Injectable({ providedIn: 'root' })
export class WishlistServices {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly url = `${environment.baseUrl}wishlist`;

  /** Single source of truth for "is this product wished?" across the app */
  private readonly _ids = signal<ReadonlySet<string>>(new Set());
  readonly count = computed(() => this._ids().size);

  private readonly pending = new Set<string>();

  /** Created lazily and only in the browser: SweetAlert needs window/document */
  private toastInstance?: ReturnType<typeof Swal.mixin>;

  private get toast() {
    return (this.toastInstance ??= Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 2400,
      timerProgressBar: true,
      customClass: { popup: 'app-toast' },
      showClass: { popup: 'app-toast-in' },
      hideClass: { popup: 'app-toast-out' },
    }));
  }

  // ---------- API ----------
  getWishlist(): Observable<WishlistResponse> {
    return this.http
      .get<WishlistResponse>(this.url)
      .pipe(tap((res) => this._ids.set(new Set(res.data.map((p) => p.id)))));
  }

  add(productId: string): Observable<WishlistMutation> {
    return this.http
      .post<WishlistMutation>(this.url, { productId })
      .pipe(tap((res) => this._ids.set(new Set(res.data))));
  }

  remove(productId: string): Observable<WishlistMutation> {
    return this.http
      .delete<WishlistMutation>(`${this.url}/${productId}`)
      .pipe(tap((res) => this._ids.set(new Set(res.data))));
  }

  // ---------- Helpers ----------
  /** Reactive: safe to call from templates, e.g. [wished]="wishlist.isWished(p.id)" */
  isWished(productId: string): boolean {
    return this._ids().has(productId);
  }

  /** Add or remove, with a toast. Ignores double clicks while a request is in flight. */
  toggle(productId: string): void {
    if (this.pending.has(productId)) return;
    this.pending.add(productId);

    const adding = !this.isWished(productId);
    const request = adding ? this.add(productId) : this.remove(productId);

    request.subscribe({
      next: () => {
        this.pending.delete(productId);
        this.notify('success', adding ? 'Added to wishlist' : 'Removed from wishlist');
      },
      error: (err) => {
        console.error(err);
        this.pending.delete(productId);

        if (err.status === 401) {
          this.notify('warning', 'Please log in', 'Log in to use your wishlist');
        } else {
          this.notify('error', 'Something went wrong', 'Please try again');
        }
      },
    });
  }

  /** No-op on the server, so it can never throw "window is not defined" */
  notify(icon: SweetAlertIcon, title: string, text?: string): void {
    if (!this.isBrowser) return;
    this.toast.fire({ icon, title, text });
  }
}
