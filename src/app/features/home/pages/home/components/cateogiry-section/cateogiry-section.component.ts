import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SectionTitleComponent } from '../../../../../../shared/ui/section-title/section-title.component';
import { CategoriesServices } from '../../../../../../core/services/categories.services';
import { Categories } from '../../../../../../core/models/categories.interface';
import { Reveal } from '../../../../../../shared/directives/reveal';
import { CategoriesDetailsComponent } from '../../../../../categories/pages/categories-details/categories-details.component';

@Component({
  imports: [SectionTitleComponent, RouterLink, Reveal , CategoriesDetailsComponent],
  selector: 'app-cateogiry-section',
  styleUrl: './cateogiry-section.component.css',
  templateUrl: './cateogiry-section.component.html',
})
export class CateogirySectionComponent implements OnInit {
  private readonly categoriesServices = inject(CategoriesServices);
  private readonly destroyRef = inject(DestroyRef);

  allCategories = signal<Categories[]>([]);
  loading = signal(true);
  copiedCode = signal('');
  time = signal<Record<'h' | 'm' | 's', string>>({ h: '00', m: '00', s: '00' });

  readonly skeletons = Array(6);
  readonly units: { k: 'h' | 'm' | 's'; l: string }[] = [
    { k: 'h', l: 'Hours' },
    { k: 'm', l: 'Mins' },
    { k: 's', l: 'Secs' },
  ];

  readonly features = [
    { icon: 'fa-truck-fast', title: 'Free Shipping', desc: 'On orders over 500 EGP', tint: 'bg-blue-50 text-blue-600' },
    { icon: 'fa-shield-halved', title: 'Secure Payment', desc: '100% secure transactions', tint: 'bg-emerald-50 text-emerald-600' },
    { icon: 'fa-rotate-left', title: 'Easy Returns', desc: '14-day return policy', tint: 'bg-orange-50 text-orange-600' },
    { icon: 'fa-headset', title: '24/7 Support', desc: 'Dedicated support team', tint: 'bg-purple-50 text-purple-600' },
  ];

  readonly marqueeItems = [...this.features, ...this.features];

  readonly banners = [
    {
      badge: 'Deal of the Day',
      title: 'Fresh Organic Fruits',
      text: 'Get up to 40% off on selected organic fruits',
      discount: '40% OFF',
      code: 'ORGANIC40',
      cta: 'Shop Now',
      link: '/products',
      countdown: true,
      bg: 'bg-linear-to-br from-[#12a664] to-[#066b3d]',
      ctaColor: 'text-[#088a50]',
      floaters: [
        { icon: 'fa-apple-whole', cls: 'right-8 top-8 text-7xl', delay: 0, rot: -12 },
        { icon: 'fa-lemon', cls: 'right-32 bottom-10 text-5xl', delay: -2000, rot: 15 },
        { icon: 'fa-leaf', cls: 'right-4 bottom-24 text-4xl', delay: -4000, rot: 30 },
      ],
    },
    {
      badge: 'New Arrivals',
      title: 'Exotic Vegetables',
      text: 'Discover our latest collection of premium vegetables',
      discount: '25% OFF',
      code: 'FRESH25',
      cta: 'Explore Now',
      link: '/products',
      countdown: false,
      bg: 'bg-linear-to-br from-[#ff8736] via-[#fe5c4e] to-[#e11d63]',
      ctaColor: 'text-[#f25c4e]',
      floaters: [
        { icon: 'fa-carrot', cls: 'right-8 top-8 text-7xl', delay: -1000, rot: 20 },
        { icon: 'fa-pepper-hot', cls: 'right-32 bottom-10 text-5xl', delay: -3000, rot: -15 },
        { icon: 'fa-seedling', cls: 'right-4 bottom-24 text-4xl', delay: -5000, rot: 10 },
      ],
    },
  ];

  ngOnInit(): void {
    this.getAllCategories();
    this.updateTime();
    const id = setInterval(() => this.updateTime(), 1000);
    this.destroyRef.onDestroy(() => clearInterval(id));
  }

  getAllCategories(): void {
    this.categoriesServices.allCategories().subscribe({
      next: (res) => {
        this.allCategories.set(res.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  copy(code: string): void {
    navigator.clipboard?.writeText(code).then(() => {
      this.copiedCode.set(code);
      setTimeout(() => this.copiedCode.set(''), 2000);
    });
  }

  private updateTime(): void {
    const now = new Date();
    const end = new Date(now);
    end.setHours(24, 0, 0, 0);
    const diff = end.getTime() - now.getTime();
    const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
    this.time.set({
      h: pad(diff / 3_600_000),
      m: pad((diff % 3_600_000) / 60_000),
      s: pad((diff % 60_000) / 1000),
    });
  }
}