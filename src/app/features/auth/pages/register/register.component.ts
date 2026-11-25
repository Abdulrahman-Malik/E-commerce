import { Component, inject } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthServices } from '../../services/auth.services';
import { routes } from '../../../../app.routes';

@Component({
  imports: [RouterLink, ReactiveFormsModule],
  selector: 'app-register',
  styleUrl: './register.component.css',
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authServices = inject(AuthServices);
  private readonly router = inject(Router);

  registerForm = this.fb.group(
    {
      name: [
        ' ',
        [Validators.required, Validators.min(3), Validators.pattern(/^[\u0600-\u06FFa-zA-Z ]+$/)],
      ],
      email: [' ', [Validators.required, Validators.email]],
      password: [
        ' ',
        [
          Validators.required,
          Validators.pattern(
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
          ),
        ],
      ],
      rePassword: [' ', [Validators.required]],
      phone: [' ', [Validators.required, Validators.pattern(/^01[0125][0-9]{8}$/)]],
    },
    { validators: this.confirmPassword },
  );

  submitForm() {
    if (this.registerForm.valid) {
      this.authServices.signUp(this.registerForm.value).subscribe({
        next: () => {
          this.router.navigate(['/login']);
        },
      });
    } else {
      this.registerForm.markAllAsTouched();
    }
  }

  confirmPassword(group: AbstractControl) {
    const password = group.get('password')?.value;
    const rePassword = group.get('rePassword')?.value;
    if (password !== rePassword) {
      return { mismatch: true };
    } else {
      return null;
    }
  }

  showPassword = false;
  showConfirmPassword = false;

  mouseX = 0;
  mouseY = 0;

  onMouseMove(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();

    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
  }
}
