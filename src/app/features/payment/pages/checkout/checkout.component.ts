import {
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';

import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';

import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { ActivatedRoute, Router } from '@angular/router';

import { CheckoutServices } from '../../../../core/services/checkout.services';

// =============================================
// Types
// =============================================

type Method = 'card' | 'cash';

type AddrKey = 'details' | 'phone' | 'city';

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  s: number;
  c: string;
  life: number;
}

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

// =============================================
// Component
// =============================================

@Component({
  selector: 'app-payment-method',
  standalone: true,
  imports: [ReactiveFormsModule, NgTemplateOutlet],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css',
})
export class CheckoutComponent implements OnDestroy {
  // =============================================
  // Dependencies
  // =============================================

  private readonly fb = inject(FormBuilder);

  private readonly zone = inject(NgZone);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly platformId = inject(PLATFORM_ID);

  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly destroyRef = inject(DestroyRef);

  private readonly route = inject(ActivatedRoute);

  private readonly router = inject(Router);

  private readonly checkoutService = inject(CheckoutServices);

  // =============================================
  // Inputs & Outputs
  // =============================================

  // Cart ID comes from checkout/:id
  id = input<string | null>('');

  // Total cart price
  total = input<number | string | null>(0);

  paid = output<{ method: Method }>();

  // =============================================
  // View Children
  // =============================================

  fx = viewChild<ElementRef<HTMLCanvasElement>>('fx');

  bg = viewChild<ElementRef<HTMLCanvasElement>>('bg');

  // =============================================
  // Payment State
  // =============================================

  method = signal<Method>('card');

  flipped = signal(false);

  status = signal<'idle' | 'loading' | 'success'>('idle');

  btnShake = signal(false);

  errorMsg = signal('');

  // =============================================
  // Payment Information
  // =============================================

  readonly title = 'Payment'.split('');

  readonly digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  isDigit = (c: string) => c >= '0' && c <= '9';

  // =============================================
  // Total Price
  // =============================================

  private readonly ready = signal(false);

  private fmt(value: number | string | null | undefined): string {
    const amount = Number(value ?? 0);

    const safeAmount = Number.isFinite(amount) ? amount : 0;

    return safeAmount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  totalFinal = computed(() => this.fmt(this.total()));

  totalChars = computed(() => {
    const value = this.totalFinal();

    return (this.ready() ? value : value.replace(/\d/g, '0')).split('');
  });

  // =============================================
  // Pointer / Parallax
  // =============================================

  px = signal(0);

  py = signal(0);

  gx = computed(() => 50 + this.px() * 40);

  gy = computed(() => 50 + this.py() * 40);

  // =============================================
  // Cash Payment Steps
  // =============================================

  readonly cashSteps = [
    {
      icon: 'fa-box-open',
      title: 'We pack your order',
      text: 'Your items are checked and packed with care.',
    },
    {
      icon: 'fa-motorcycle',
      title: 'Courier on the way',
      text: 'You can follow your delivery in real time.',
    },
    {
      icon: 'fa-hand-holding-dollar',
      title: 'Pay on arrival',
      text: 'Hand the exact amount to the courier.',
    },
  ];

  // =============================================
  // Shipping Address Form
  // =============================================

  addressForm = this.fb.nonNullable.group({
    details: ['', [Validators.required, Validators.minLength(5)]],

    phone: ['', [Validators.required, Validators.pattern(/^01[0125][0-9]{8}$/)]],

    city: ['', [Validators.required, Validators.minLength(2)]],
  });

  private readonly addrState = toSignal(this.addressForm.statusChanges, {
    initialValue: this.addressForm.status,
  });

  addrProgress = computed(() => {
    this.addrState();

    const controls = this.addressForm.controls;

    return [controls.details, controls.phone, controls.city].filter((control) => control.valid)
      .length;
  });

  // =============================================
  // Card Preview Form
  // للعرض فقط، لا يتم إرسال بيانات البطاقة للـ API
  // =============================================

  cardForm = this.fb.nonNullable.group({
    number: ['', [Validators.required, Validators.minLength(19)]],

    holder: ['', [Validators.required, Validators.minLength(3)]],

    expiry: ['', [Validators.required, Validators.pattern(/^(0[1-9]|1[0-2])\/\d{2}$/)]],

    cvv: ['', [Validators.required, Validators.pattern(/^\d{3,4}$/)]],
  });

  private readonly value = toSignal(this.cardForm.valueChanges, {
    initialValue: this.cardForm.getRawValue(),
  });

  progress = computed(() => {
    this.value();

    const controls = this.cardForm.controls;

    return [controls.number, controls.holder, controls.expiry, controls.cvv].filter(
      (control) => control.valid,
    ).length;
  });

  numberGroups = computed(() => {
    const raw = (this.value().number ?? '').replace(/\s/g, '').padEnd(16, '•');

    return [0, 1, 2, 3].map((group) => raw.slice(group * 4, group * 4 + 4).split(''));
  });

  holderView = computed(() => (this.value().holder || 'FULL NAME').toUpperCase());

  expiryView = computed(() => this.value().expiry || 'MM/YY');

  cvvView = computed(() => (this.value().cvv ?? '').replace(/./g, '•').padEnd(3, '•'));

  brand = computed<'visa' | 'mc' | 'none'>(() => {
    const number = (this.value().number ?? '').replace(/\s/g, '');

    if (number.startsWith('4')) {
      return 'visa';
    }

    if (/^(5[1-5]|2[2-7])/.test(number)) {
      return 'mc';
    }

    return 'none';
  });

  brandIcon = computed(() => {
    const brand = this.brand();

    if (brand === 'visa') {
      return 'fa-cc-visa';
    }

    if (brand === 'mc') {
      return 'fa-cc-mastercard';
    }

    return 'fa-credit-card';
  });

  // =============================================
  // Canvas / Animation Properties
  // =============================================

  private fxCtx?: CanvasRenderingContext2D;

  private bgCtx?: CanvasRenderingContext2D;

  private bits: Bit[] = [];

  private dots: Dot[] = [];

  private w = 0;

  private h = 0;

  private mx = -999;

  private my = -999;

  private fxRaf = 0;

  private bgRaf = 0;

  private fxRunning = false;

  private bgRunning = false;

  private visible = true;

  private reduced = false;

  private timers: ReturnType<typeof setTimeout>[] = [];

  private ro?: ResizeObserver;

  private io?: IntersectionObserver;

  private readonly onVis = () => {
    if (this.isBrowser && !document.hidden) {
      this.startBg();
    }
  };

  // =============================================
  // Timer Helper
  // =============================================

  private later(fn: () => void, ms: number): void {
    const timer = setTimeout(() => {
      this.timers = this.timers.filter((item) => item !== timer);
      fn();
    }, ms);

    this.timers.push(timer);
  }

  // =============================================
  // Constructor
  // =============================================

  constructor() {
    afterNextRender(() => {
      if (!this.isBrowser) {
        return;
      }

      this.initCanvas();

      this.later(() => {
        this.ready.set(true);
      }, 550);
    });
  }

  // =============================================
  // Canvas Initialization
  // =============================================

  private initCanvas(): void {
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fxCv = this.fx()?.nativeElement;

    const bgCv = this.bg()?.nativeElement;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (fxCv) {
      this.fxCtx = fxCv.getContext('2d') ?? undefined;
    }

    if (bgCv) {
      this.bgCtx = bgCv.getContext('2d') ?? undefined;
    }

    const resize = () => {
      if (fxCv && this.fxCtx) {
        const rect = fxCv.getBoundingClientRect();

        this.w = rect.width;
        this.h = rect.height;

        fxCv.width = rect.width * dpr;
        fxCv.height = rect.height * dpr;

        this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      if (bgCv && this.bgCtx) {
        const rect = bgCv.getBoundingClientRect();

        bgCv.width = rect.width * dpr;
        bgCv.height = rect.height * dpr;

        this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        this.seedDots();
      }
    };

    if (fxCv) {
      this.ro = new ResizeObserver(resize);
      this.ro.observe(fxCv);
    }

    resize();

    const root = this.host.nativeElement.querySelector('.pm');

    if (root) {
      this.io = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;

        if (this.visible) {
          this.startBg();
        } else {
          cancelAnimationFrame(this.bgRaf);
          this.bgRunning = false;
        }
      });

      this.io.observe(root);
    }

    document.addEventListener('visibilitychange', this.onVis);

    this.startBg();
  }

  // =============================================
  // Destroy
  // =============================================

  ngOnDestroy(): void {
    if (this.isBrowser) {
      cancelAnimationFrame(this.fxRaf);
      cancelAnimationFrame(this.bgRaf);

      document.removeEventListener('visibilitychange', this.onVis);
    }

    this.timers.forEach((timer) => clearTimeout(timer));

    this.timers = [];

    this.ro?.disconnect();

    this.io?.disconnect();

    this.bits = [];
    this.dots = [];

    this.fxRunning = false;
    this.bgRunning = false;
  }

  // =============================================
  // Ambient Particles
  // =============================================

  private seedDots(): void {
    const canvas = this.bg()?.nativeElement;

    if (!canvas) {
      return;
    }

    const rect = canvas.getBoundingClientRect();

    this.dots = Array.from(
      {
        length: rect.width < 640 ? 20 : 44,
      },
      () => ({
        x: Math.random() * rect.width,
        y: Math.random() * rect.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: 1 + Math.random() * 1.6,
      }),
    );
  }

  private startBg(): void {
    if (
      !this.isBrowser ||
      this.bgRunning ||
      !this.bgCtx ||
      this.reduced ||
      !this.visible ||
      document.hidden
    ) {
      return;
    }

    this.bgRunning = true;

    this.zone.runOutsideAngular(() => {
      const loop = () => {
        if (!this.visible || document.hidden || !this.bgCtx) {
          this.bgRunning = false;
          return;
        }

        this.drawBg();

        this.bgRaf = requestAnimationFrame(loop);
      };

      loop();
    });
  }

  private drawBg(): void {
    if (!this.bgCtx) {
      return;
    }

    const ctx = this.bgCtx;

    const canvas = this.bg()?.nativeElement;

    if (!canvas) {
      return;
    }

    const W = canvas.clientWidth;

    const H = canvas.clientHeight;

    ctx.clearRect(0, 0, W, H);

    for (const dot of this.dots) {
      dot.x += dot.vx;
      dot.y += dot.vy;

      if (Math.hypot(dot.vx, dot.vy) > 0.45) {
        dot.vx *= 0.96;
        dot.vy *= 0.96;
      }

      if (dot.x < 0 || dot.x > W) {
        dot.vx *= -1;
      }

      if (dot.y < 0 || dot.y > H) {
        dot.vy *= -1;
      }

      const dx = dot.x - this.mx;

      const dy = dot.y - this.my;

      const distance = Math.hypot(dx, dy);

      if (distance > 0 && distance < 120) {
        dot.x += (dx / distance) * 1.4;
        dot.y += (dy / distance) * 1.4;
      }
    }

    ctx.fillStyle = 'rgba(19,141,70,0.30)';

    for (let i = 0; i < this.dots.length; i++) {
      const a = this.dots[i];

      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();

      for (let j = i + 1; j < this.dots.length; j++) {
        const b = this.dots[j];

        const distance = Math.hypot(a.x - b.x, a.y - b.y);

        if (distance < 120) {
          ctx.strokeStyle = `rgba(19,141,70,${(1 - distance / 120) * 0.13})`;

          ctx.lineWidth = 1;

          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
  }

  // =============================================
  // Confetti
  // =============================================

  private startFx(): void {
    if (!this.isBrowser || this.fxRunning || !this.fxCtx) {
      return;
    }

    this.fxRunning = true;

    this.zone.runOutsideAngular(() => {
      const loop = () => {
        this.drawFx();

        if (this.bits.length) {
          this.fxRaf = requestAnimationFrame(loop);
        } else {
          this.fxRunning = false;

          this.fxCtx?.clearRect(0, 0, this.w, this.h);
        }
      };

      loop();
    });
  }

  private drawFx(): void {
    if (!this.fxCtx) {
      return;
    }

    const ctx = this.fxCtx;

    ctx.clearRect(0, 0, this.w, this.h);

    for (let i = this.bits.length - 1; i >= 0; i--) {
      const bit = this.bits[i];

      bit.vy += 0.22;
      bit.vx *= 0.99;

      bit.x += bit.vx;
      bit.y += bit.vy;

      bit.rot += bit.vr;
      bit.life -= 0.008;

      if (bit.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }

      ctx.save();

      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.rot);

      ctx.globalAlpha = Math.min(1, bit.life * 2);

      ctx.fillStyle = bit.c;

      ctx.fillRect(-bit.s / 2, -bit.s / 4, bit.s, bit.s / 2);

      ctx.restore();
    }
  }

  private explode(): void {
    if (!this.isBrowser) {
      return;
    }

    const colors = ['#138D46', '#22a95c', '#86d9a8', '#c9a45c', '#e3c98a', '#0b5d2e', '#38bdf8'];

    const btn = this.host.nativeElement.querySelector('.pay-btn') as HTMLElement | null;

    const hostRect = this.host.nativeElement.getBoundingClientRect();

    const btnRect = btn?.getBoundingClientRect();

    const ox = btnRect ? btnRect.left - hostRect.left + btnRect.width / 2 : this.w / 2;

    const oy = btnRect ? btnRect.top - hostRect.top + btnRect.height / 2 : this.h * 0.6;

    const root = this.host.nativeElement.querySelector('.pm') as HTMLElement | null;

    root?.style.setProperty('--ox', `${ox}px`);

    root?.style.setProperty('--oy', `${oy}px`);

    for (const dot of this.dots) {
      const dx = dot.x - ox;

      const dy = dot.y - oy;

      const distance = Math.hypot(dx, dy) || 1;

      dot.vx += (dx / distance) * 3.5;

      dot.vy += (dy / distance) * 3.5;
    }

    for (let i = 0; i < 150; i++) {
      const angle = Math.random() * Math.PI * 2;

      const speed = 4 + Math.random() * 10;

      this.bits.push({
        x: ox,
        y: oy,

        vx: Math.cos(angle) * speed,

        vy: Math.sin(angle) * speed - 7,

        rot: Math.random() * 6,

        vr: (Math.random() - 0.5) * 0.4,

        s: 6 + Math.random() * 8,

        c: colors[i % colors.length],

        life: 1 + Math.random() * 0.6,
      });
    }

    this.startFx();
  }

  // =============================================
  // Pointer / Parallax
  // =============================================

  onPointer(e: PointerEvent): void {
    const rect = this.host.nativeElement.getBoundingClientRect();

    if (!rect.width || !rect.height) {
      return;
    }

    const x = e.clientX - rect.left;

    const y = e.clientY - rect.top;

    this.mx = x;
    this.my = y;

    this.px.set(+((x / rect.width - 0.5) * 2).toFixed(3));

    this.py.set(+((y / rect.height - 0.5) * 2).toFixed(3));
  }

  onLeave(): void {
    this.mx = -999;
    this.my = -999;

    this.px.set(0);
    this.py.set(0);
  }

  // =============================================
  // Magnetic Button
  // =============================================

  btnMove(e: PointerEvent): void {
    const element = e.currentTarget as HTMLElement;

    const rect = element.getBoundingClientRect();

    if (!rect.width || !rect.height) {
      return;
    }

    const x = e.clientX - rect.left;

    const y = e.clientY - rect.top;

    element.style.setProperty('--bx', `${x}px`);

    element.style.setProperty('--by', `${y}px`);

    element.style.setProperty('--mx', ((x / rect.width - 0.5) * 10).toFixed(2));

    element.style.setProperty('--my', ((y / rect.height - 0.5) * 6).toFixed(2));
  }

  btnLeave(e: PointerEvent): void {
    const element = e.currentTarget as HTMLElement;

    element.style.setProperty('--mx', '0');

    element.style.setProperty('--my', '0');
  }

  // =============================================
  // Form Helpers
  // =============================================

  bad(g: FormGroup, name: string): boolean {
    const control = g.get(name);

    return !!control && control.touched && control.invalid;
  }

  // =============================================
  // Choose Payment Method
  // =============================================

  choose(method: Method): void {
    if (this.status() !== 'idle') {
      return;
    }

    this.errorMsg.set('');

    this.method.set(method);

    this.flipped.set(false);
  }

  // =============================================
  // Card Number Formatting
  // =============================================

  onNumber(e: Event): void {
    const element = e.target as HTMLInputElement;

    const value = element.value
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(.{4})/g, '$1 ')
      .trim();

    element.value = value;

    this.cardForm.controls.number.setValue(value);
  }

  // =============================================
  // Expiry Formatting
  // =============================================

  onExpiry(e: Event): void {
    const element = e.target as HTMLInputElement;

    let value = element.value.replace(/\D/g, '').slice(0, 4);

    if (value.length >= 3) {
      value = value.slice(0, 2) + '/' + value.slice(2);
    }

    element.value = value;

    this.cardForm.controls.expiry.setValue(value);
  }

  // =============================================
  // Error Animation
  // =============================================

  private shake(): void {
    this.btnShake.set(true);

    this.later(() => {
      this.btnShake.set(false);
    }, 600);
  }

  private fail(message: string): void {
    this.status.set('idle');

    this.errorMsg.set(message);

    this.shake();
  }

  // =============================================
  // Get Cart ID
  // =============================================

  private getCartId(): string {
    return this.id() || this.route.snapshot.paramMap.get('id') || '';
  }

  // =============================================
  // Payment
  // =============================================

  pay(): void {
    if (this.status() !== 'idle') {
      return;
    }

    this.errorMsg.set('');

    // Validate shipping address
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();

      this.shake();

      const first = (['details', 'phone', 'city'] as AddrKey[]).find(
        (key) => this.addressForm.get(key)?.invalid,
      );

      if (first && this.isBrowser) {
        const element = this.host.nativeElement.querySelector(`#ad-${first}`) as HTMLElement | null;

        element?.focus();
      }

      return;
    }

    // Get cart ID
    const cartId = this.getCartId();

    if (!cartId) {
      this.fail('Cart not found. Please go back to your cart.');

      return;
    }

    // Shipping address payload
    const body = {
      shippingAddress: this.addressForm.getRawValue(),
    };

    const isCard = this.method() === 'card';

    // Select API endpoint
    const request$ = isCard
      ? this.checkoutService.createCheckOut(cartId, body)
      : this.checkoutService.createCashOrder(cartId, body);

    this.status.set('loading');

    // Send request
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        // Card Payment
        if (isCard) {
          const url: string | undefined = res?.session?.url;

          if (!url) {
            this.fail('Could not start the payment. Please try again.');

            return;
          }

          this.status.set('success');

          this.explode();

          // Redirect to payment gateway
          this.later(() => {
            if (this.isBrowser) {
              window.location.href = url;
            }
          }, 2400);
        } else {
          // Cash Payment
          this.status.set('success');

          this.explode();

          this.paid.emit({
            method: 'cash',
          });

          // Existing routes use /orders
          this.later(() => {
            this.router.navigate(['/orders']);
          }, 3000);
        }

        this.later(() => {
          this.status.set('idle');
        }, 3200);
      },

      error: (err) => {
        const message = err?.error?.message ?? 'Something went wrong. Please try again.';

        this.fail(message);
      },
    });
  }
}
