import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-footer',
  styleUrl: './footer.component.css',
  templateUrl: './footer.component.html',
})
export class FooterComponent {
  readonly year = new Date().getFullYear();

  email = signal('');
  touched = signal(false);
  subscribed = signal(false);

  readonly shop = [
    { label: 'All Products', to: '/shop' },
    { label: 'Categories', to: '/categories' },
    { label: 'Brands', to: '/brands' },
  ];

  readonly account = [
    { label: 'Wishlist', to: '/wishlist' },
    { label: 'Shopping Cart', to: '/cart' },
    { label: 'Sign In', to: '/login' },
    { label: 'Create Account', to: '/register' },
    { label: 'Forgot Password', to: '/forgetPassword' },
  ];

  readonly socials = [
    { icon: 'fa-facebook-f', label: 'Facebook', href: 'https://facebook.com' },
    { icon: 'fa-twitter', label: 'Twitter', href: 'https://twitter.com' },
    { icon: 'fa-instagram', label: 'Instagram', href: 'https://instagram.com' },
    { icon: 'fa-youtube', label: 'YouTube', href: 'https://youtube.com' },
  ];

  readonly perks = [
    { icon: 'fa-truck-fast', text: 'Free shipping over 500 EGP' },
    { icon: 'fa-shield-halved', text: 'Secure payments' },
    { icon: 'fa-rotate-left', text: '14-day returns' },
    { icon: 'fa-headset', text: '24/7 support' },
  ];

  get valid(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim());
  }

  onEmail(e: Event): void {
    this.email.set((e.target as HTMLInputElement).value);
  }

  subscribe(e: Event): void {
    e.preventDefault();
    this.touched.set(true);
    if (!this.valid) return;
    // TODO: اربطها بالـ API لو عندك endpoint للـ newsletter
    this.subscribed.set(true);
    this.email.set('');
  }

  scrollTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}