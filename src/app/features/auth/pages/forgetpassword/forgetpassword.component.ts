import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthServices } from '../../services/auth.services';

@Component({
  imports: [RouterLink, ReactiveFormsModule],
  selector: 'app-forgetpassword',
  styleUrl: './forgetpassword.component.css',
  templateUrl: './forgetpassword.component.html',
})
export class ForgetpasswordComponent {
  private readonly authServices = inject(AuthServices);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly steps = [
    { n: 1, icon: 'fa-envelope', label: 'Email' },
    { n: 2, icon: 'fa-key', label: 'Verify' },
    { n: 3, icon: 'fa-lock', label: 'Reset' },
  ];

  step = signal(1);
  cooldown = signal(0);
  showPassword = signal(false);
  private timer?: ReturnType<typeof setInterval>;

  email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  code = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
  });
  newPassword = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/),
    ],
  });

  mouseX = 0;
  mouseY = 0;

  constructor() {
    this.destroyRef.onDestroy(() => clearInterval(this.timer));
  }

  private startCooldown(seconds = 60): void {
    clearInterval(this.timer);
    this.cooldown.set(seconds);
    this.timer = setInterval(() => {
      this.cooldown.update((v) => v - 1);
      if (this.cooldown() <= 0) clearInterval(this.timer);
    }, 1000);
  }

  submitEmail(e: Event): void {
    e.preventDefault();
    if (this.email.invalid) return;

    this.authServices.forgotPasswords({ email: this.email.value }).subscribe({
      next: () => {
        this.step.set(2);
        this.startCooldown();
      },
    });
  }

  resendCode(): void {
    if (this.cooldown() > 0 || this.email.invalid) return;

    this.authServices.forgotPasswords({ email: this.email.value }).subscribe({
      next: () => {
        this.code.reset();
        this.startCooldown();
      },
    });
  }

  submitCode(e: Event): void {
    e.preventDefault();
    if (this.code.invalid) return;

    this.authServices.verifyResetCode({ resetCode: this.code.value }).subscribe({
      next: () => this.step.set(3),
    });
  }

  submitPassword(e: Event): void {
    e.preventDefault();
    if (this.newPassword.invalid) return;

    this.authServices
      .resetPassword({ email: this.email.value, newPassword: this.newPassword.value })
      .subscribe({
        next: () => this.router.navigate(['/login']),
      });
  }

  backToEmail(): void {
    clearInterval(this.timer);
    this.cooldown.set(0);
    this.code.reset();
    this.step.set(1);
  }

  onMouseMove(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
  }
}