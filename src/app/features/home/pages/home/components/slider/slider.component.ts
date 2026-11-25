import { afterNextRender, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { RouterLink } from '@angular/router';
import { register } from 'swiper/element/bundle';

interface HeroSlide {
  image: string;
  badge: string;
  title: string;
  highlight: string;
  description: string;
  offer: string;
  offerNote: string;
  cta: string;
  link: string;
}

@Component({
  selector: 'app-slider',
  imports: [RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // lets Angular accept <swiper-container>
  templateUrl: './slider.component.html',
  styleUrl: './slider.component.css',
})
export class SliderComponent {
  /** One object = one slide. Edit the text and image paths freely. */
  readonly slides: HeroSlide[] = [
    {
      image: '/assets/home-slider-1.d79601a8.png',
      badge: 'Fresh & Healthy Lifestyle',
      title: 'Fresh Products',
      highlight: 'Delivered to Your Door',
      description: 'Discover fresh groceries, delicious products, and amazing deals. Everything you need, delivered right to your doorstep.',
      offer: '20%',
      offerNote: 'Your First Order',
      cta: 'Shop Now',
      link: '/shop',
    },
    {
      image: '/assets/image.jpg',
      badge: 'Straight From The Farm',
      title: 'Organic Fruits',
      highlight: 'Picked Fresh Every Day',
      description: 'Seasonal fruits and vegetables from trusted local farms, packed with flavor and nutrients.',
      offer: '15%',
      offerNote: 'On Fresh Fruits',
      cta: 'Explore Fruits',
      link: '/shop',
    },
    {
      image: '/assets/cardmapr-nl-SGj4fw55Y7w-unsplash.jpg',
      badge: 'Daily Deals',
      title: 'Save More On',
      highlight: 'Your Weekly Groceries',
      description: 'New offers every day on the essentials your family needs, with fast delivery to your door.',
      offer: '30%',
      offerNote: 'On Selected Items',
      cta: 'See Deals',
      link: '/shop',
    },
  ];

  /** Pills shown under the buttons (same on every slide). */
  readonly features = [
    { icon: 'fa-truck-fast', label: 'Fast Delivery' },
    { icon: 'fa-leaf', label: '100% Fresh' },
    { icon: 'fa-shield-heart', label: 'Best Quality' },
  ];

  /** Floating glass chips on the right (depth = parallax strength). */
  readonly chips = [
    { icon: 'fa-apple-whole', label: 'Fresh Fruits', depth: 26 },
    { icon: 'fa-carrot', label: 'Vegetables', depth: -22 },
    { icon: 'fa-seedling', label: 'Daily Deals', depth: 20 },
  ];

  constructor() {
    // Registers the Swiper web components (browser only, so SSR-safe).
    afterNextRender(() => register());
  }

  /** Mouse parallax: writes the pointer position (-0.5 → 0.5) to --mx / --my. */
  onMove(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return; // ignore touch & pen

    const swiper = event.currentTarget as HTMLElement;
    const { left, top, width, height } = swiper.getBoundingClientRect();

    this.setOffset(swiper, (event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5);
  }

  /** Puts the layers back in place when the mouse leaves. */
  onLeave(event: PointerEvent): void {
    this.setOffset(event.currentTarget as HTMLElement, 0, 0);
  }

  private setOffset(el: HTMLElement, x: number, y: number): void {
    el.style.setProperty('--mx', x.toFixed(3));
    el.style.setProperty('--my', y.toFixed(3));
  }
}
