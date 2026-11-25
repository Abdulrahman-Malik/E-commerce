import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthServices } from '../../services/auth.services';
import { ForgetpasswordComponent } from '../forgetpassword/forgetpassword.component';
// تم حذف استيراد stream/consumers الخاطئ

@Component({
  imports: [RouterLink, ReactiveFormsModule ,ForgetpasswordComponent],
  selector: 'app-login',
  styleUrl: './login.component.css',
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authServices = inject(AuthServices);
  private readonly router = inject(Router);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/),
      ],
    ],
  });

  submitsignIn() {
    if (this.loginForm.valid) {
      this.authServices.signIn(this.loginForm.value).subscribe({
        next: (res: any) => {
  if (res.message === 'success') {
    localStorage.setItem('token', res.token);
    localStorage.setItem('user', JSON.stringify(res.user));

    this.authServices.isLogOut.set(false);

    this.router.navigate(['/']);
  }

  console.log(res);
},
        error: (err) => {
          console.error('Login failed', err);
        }
      });
    } else {
      this.loginForm.markAllAsTouched();
    }
  }

  showPassword = false;

  mouseX = 0;
  mouseY = 0;

  onMouseMove(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();

    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
  }
} 