import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LoaderService } from 'src/app/utils/services/loader.service';
import { FormErrorLabelComponent } from 'src/app/utils/components/form-error-label/form-error-label.component';
import { NotificationService } from '@shared/services/notification.service';

@Component({
  selector: 'app-login-page.component',
  imports: [ReactiveFormsModule, FormErrorLabelComponent],
  templateUrl: './login-page.component.html',
})
export class LoginPageComponent {
  private fb = inject(FormBuilder);
  authService = inject(AuthService);
  loader = inject(LoaderService);
  notificacionService = inject(NotificationService);
  router = inject(Router);

  private _isLoading = signal<boolean>(false);
  isLoading = computed(() => this._isLoading());
  errorMessage = signal<string | null>(null);

  showPassword = signal<boolean>(false);

  togglePasswordVisibility() {
    this.showPassword.set(!this.showPassword());
  }

  formLogin = this.fb.group({
    email: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  constructor() {
    this.formLogin.valueChanges.subscribe(() => {
      if (this.errorMessage()) {
        this.errorMessage.set(null);
      }
    });
  }

  async onSubmit() {
    if (this._isLoading()) return;

    this.errorMessage.set(null);
    const valid = this.formLogin.valid;
    this.formLogin.markAllAsTouched();

    if (!valid) {
      this.notificacionService.error(
        'Por favor, completa los campos requeridos.',
        'Campos no válidos',
        4000,
      );
      return;
    }

    this._isLoading.set(true);

    const { email, password } = this.formLogin.value;

    this.authService
      .login(email!, password!)
      .subscribe({
        next: async (isAuthenticaded) => {
          if (isAuthenticaded.success == true) {
            this.notificacionService.success(
              'Has iniciado sesión correctamente',
              '¡Bienvenido!',
              3000,
            );
            await this.router.navigateByUrl('/panel/dashboard');
            this._isLoading.set(false);
            return;
          }

          this._isLoading.set(false);
          const message =
            isAuthenticaded.error?.message ||
            'Credenciales incorrectas. Verifica tu correo y contraseña.';
          this.errorMessage.set(message);
          this.notificacionService.error(
            message,
            'Error de autenticación',
            5000,
          );
        },
        error: () => {
          this._isLoading.set(false);
          const message = 'No se pudo conectar con el servidor. Intenta nuevamente.';
          this.errorMessage.set(message);
          this.notificacionService.error(message, 'Error de autenticación', 5000);
        },
      });
  }
}
