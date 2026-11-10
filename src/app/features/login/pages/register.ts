import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/services/auth.service';
import { LOGO_UPGC } from '../../../core/utils/imagenes';
import { TurnstileWidgetComponent } from '../../../shared/components/turnstile-widget/turnstile-widget';
import { EDAD_MINIMA_ANIOS, cumpleEdadMinima } from '../../../core/utils/edad-utils';

const MIN_EDAD_ANIOS = EDAD_MINIMA_ANIOS;

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatNativeDateModule, MatSnackBarModule,
    TurnstileWidgetComponent,
  ],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class RegisterComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  readonly LOGO_UPGC = LOGO_UPGC;

  loading = false;

  currentStep = signal(1);

  email = '';
  password = '';
  confirmPassword = '';
  ci = '';
  expedido = '';
  pasaporte = '';
  nombre = '';
  apellido = '';
  numeroRegistro = '';
  fechaNacimiento: string | null = null;
  genero: string | null = null;
  celular = '';
  direccion = '';
  honeypot = '';
  turnstileToken = '';

  soloNumeros(event: KeyboardEvent) {
    const char = event.key;
    if (char.length === 1 && !/^[0-9]$/.test(char)) {
      event.preventDefault();
    }
  }

  onTurnstileToken(token: string): void {
    this.turnstileToken = token;
  }

  generos = ['masculino', 'femenino'];
  expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TJ', 'BN', 'PD'];

  showPassword = false;
  showConfirmPassword = false;

  ngOnInit(): void {
    if (this.auth.isLogged()) {
      this.router.navigate(['/']);
    }
  }

  siguiente(): void {
    if (this.currentStep() === 1 && !this.validarPaso1()) return;
    if (this.currentStep() === 2 && !this.validarPaso2()) return;
    if (this.currentStep() === 3 && !this.validarPaso3()) return;
    this.currentStep.update(s => s + 1);
  }

  anterior(): void {
    this.currentStep.update(s => s - 1);
  }

  private validarPaso1(): boolean {
    if (!this.email || !this.password || !this.confirmPassword) {
      this.snackBar.open('Completá todos los campos', 'Cerrar', { duration: 3000 });
      return false;
    }
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email);
    if (!emailValido) {
      this.snackBar.open('Ingresá un correo electrónico válido', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (this.password !== this.confirmPassword) {
      this.snackBar.open('Las contraseñas no coinciden', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (this.password.length < 8) {
      this.snackBar.open('La contraseña debe tener al menos 8 caracteres', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!/[A-Za-z]/.test(this.password) || !/\d/.test(this.password)) {
      this.snackBar.open('La contraseña debe incluir al menos una letra y un número', 'Cerrar', { duration: 3000 });
      return false;
    }
    return true;
  }

  private validarPaso2(): boolean {
    if (!this.nombre.trim() || !this.apellido.trim()) {
      this.snackBar.open('Completá nombre y apellido', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!this.ci.trim() && !this.pasaporte.trim()) {
      this.snackBar.open('Debés proporcionar al menos CI o pasaporte', 'Cerrar', { duration: 3000 });
      return false;
    }
    return true;
  }

  private validarPaso3(): boolean {
    if (!this.fechaNacimiento) {
      this.snackBar.open('Seleccioná tu fecha de nacimiento', 'Cerrar', { duration: 3000 });
      return false;
    }
    const nacimiento = new Date(this.fechaNacimiento + 'T12:00:00');
    if (isNaN(nacimiento.getTime()) || nacimiento > new Date()) {
      this.snackBar.open('La fecha de nacimiento no puede ser hoy ni en el futuro', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!cumpleEdadMinima(nacimiento, MIN_EDAD_ANIOS)) {
      this.snackBar.open(`Debés tener al menos ${MIN_EDAD_ANIOS} años para registrarte`, 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!this.celular.trim()) {
      this.snackBar.open('Ingresá tu número de celular', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!/^\d{6,12}$/.test(this.celular.replace(/\s/g, ''))) {
      this.snackBar.open('El celular debe tener solo números (6 a 12 dígitos)', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!this.genero) {
      this.snackBar.open('Seleccioná un género', 'Cerrar', { duration: 3000 });
      return false;
    }
    return true;
  }

  register(): void {
    this.loading = true;
    this.auth.register({
      email: this.email,
      password: this.password,
      ci: this.ci.trim() || null,
      expedido: this.expedido || null,
      pasaporte: this.pasaporte.trim() || null,
      nombre: this.nombre.trim(),
      apellido: this.apellido.trim(),
      numero_registro: this.numeroRegistro.trim() || null,
      fecha_nacimiento: this.fechaNacimiento,
      genero: this.genero,
      celular: this.celular.trim() || null,
      direccion: this.direccion.trim() || null,
      honeypot: this.honeypot,
      turnstile_token: this.turnstileToken || null,
    }).subscribe({
      next: (resp) => {
        this.auth.guardarSesion(resp);
        this.loading = false;
        this.snackBar.open('¡Cuenta creada correctamente!', 'Cerrar', { duration: 4000 });
        this.router.navigate(['/'], { replaceUrl: true });
      },
      error: (err) => {
        this.loading = false;
        const detail = err.error?.detail;
        const msg = Array.isArray(detail)
          ? detail.map((e: any) => e.msg).join(', ')
          : (detail || 'Error al crear la cuenta');
        this.snackBar.open(msg, 'Cerrar', { duration: 4000 });
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}
