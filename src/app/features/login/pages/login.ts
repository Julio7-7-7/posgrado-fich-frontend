import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService, RolInfo } from '../../../core/services/auth.service';
import { LOGO_UPGC } from '../../../core/utils/imagenes';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSnackBarModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  readonly LOGO_UPGC = LOGO_UPGC;

  step = signal<'credentials' | 'roles' | 'cambio'>('credentials');
  userRoles = signal<RolInfo[]>([]);
  loginUserId = signal<number>(0);
  email = '';
  password = '';
  nuevaPassword = '';
  confirmarPassword = '';
  loading = false;
  inscribirId: number | null = null;
  incorporarId: number | null = null;
  cambiarRol = false;

  ngOnInit(): void {
    this.inscribirId = Number(this.route.snapshot.queryParams['inscribir']) || null;
    this.incorporarId = Number(this.route.snapshot.queryParams['incorporar']) || null;
    this.cambiarRol = this.route.snapshot.queryParams['cambiar'] === '1';

    if (this.auth.isLogged()) {
      const user = this.auth.user();
      if (this.cambiarRol) {
        this.userRoles.set(this.auth.roles());
        this.loginUserId.set(user?.id_usuario ?? 0);
        this.step.set('roles');
        return;
      }
      if (user?.must_change_password) {
        this.step.set('cambio');
        return;
      }
      if (this.incorporarId && user?.rol === 'alumno') {
        this.router.navigate(['/alumnos', 'inscribir', this.incorporarId], { replaceUrl: true });
        return;
      }
      if (this.inscribirId && user?.rol === 'alumno') {
        this.router.navigate(['/alumnos', 'inscribir', this.inscribirId], { replaceUrl: true });
        return;
      }
      this.redirectAfterLogin(user?.rol || '', user?.id_profile);
      return;
    }
  }

  login(): void {
    if (!this.email || !this.password) {
      this.snackBar.open('Completá todos los campos', 'Cerrar', { duration: 3000 });
      return;
    }

    this.loading = true;
    this.auth.login(this.email, this.password).subscribe({
      next: (resp) => {
        this.loading = false;
        this.userRoles.set(resp.roles);
        this.loginUserId.set(resp.id_usuario);

        if (this.inscribirId || this.incorporarId) {
          const rolAlumno = resp.roles.find(r => r.nombre === 'alumno');
          if (rolAlumno) {
            this.seleccionarRol(rolAlumno.id_rol);
            return;
          }
        }

        if (resp.roles.length === 1) {
          this.seleccionarRol(resp.roles[0].id_rol);
        } else {
          this.step.set('roles');
        }
      },
      error: (err) => {
        this.loading = false;
        const msg = err.error?.detail || 'Credenciales inválidas';
        this.snackBar.open(msg, 'Cerrar', { duration: 6000 });
      },
    });
  }

  seleccionarRol(id_rol: number): void {
    this.loading = true;
    this.auth.seleccionarRol(this.loginUserId(), id_rol).subscribe({
      next: (resp) => {
        this.auth.guardarSesion(resp);
        this.loading = false;

        if (resp.user.must_change_password) {
          this.step.set('cambio');
          return;
        }

        if (this.incorporarId && resp.user.rol === 'alumno') {
          this.router.navigate(['/alumnos', 'inscribir', this.incorporarId], { replaceUrl: true });
        } else if (this.inscribirId && resp.user.rol === 'alumno') {
          this.router.navigate(['/alumnos', 'inscribir', this.inscribirId], { replaceUrl: true });
        } else {
          this.redirectAfterLogin(resp.user.rol, resp.user.id_profile);
        }
      },
      error: () => {
        this.loading = false;
        this.snackBar.open('Error al seleccionar rol', 'Cerrar', { duration: 4000 });
      },
    });
  }

  volver(): void {
    if (this.cambiarRol) {
      this.router.navigate(['/']);
      return;
    }
    this.step.set('credentials');
    this.userRoles.set([]);
  }

  cambiarPasswordObligatorio(): void {
    if (!this.nuevaPassword || this.nuevaPassword !== this.confirmarPassword) {
      this.snackBar.open('Las contraseñas no coinciden', 'Cerrar', { duration: 4000 });
      return;
    }
    if (this.nuevaPassword.length < 6) {
      this.snackBar.open('La contraseña debe tener al menos 6 caracteres', 'Cerrar', { duration: 4000 });
      return;
    }

    this.loading = true;
    this.auth.cambiarPassword('', this.nuevaPassword).subscribe({
      next: () => {
        this.loading = false;
        this.auth.logout();
        this.step.set('credentials');
        this.nuevaPassword = '';
        this.confirmarPassword = '';
        this.snackBar.open('Contraseña actualizada. Iniciá sesión con tu nueva contraseña.', 'OK', { duration: 5000 });
      },
      error: (err) => {
        this.loading = false;
        this.snackBar.open(err.error?.detail || 'Error al cambiar la contraseña', 'Cerrar', { duration: 5000 });
      },
    });
  }

  getRolIcon(nombre: string): string {
    const icons: Record<string, string> = {
      'adm_informatico': 'admin_panel_settings',
      'adm_legal': 'gavel',
      'adm_contable': 'account_balance',
      'adm_director': 'business',
      'adm_pasante': 'support_agent',
      'docente': 'badge',
      'alumno': 'school',
    };
    return icons[nombre] || 'person';
  }

  getRolLabel(nombre: string): string {
    const labels: Record<string, string> = {
      'adm_informatico': 'Administrativo Informático',
      'adm_legal': 'Adm. Legal',
      'adm_contable': 'Adm. Contable',
      'adm_director': 'Director',
      'adm_pasante': 'Pasante',
      'docente': 'Docente',
      'alumno': 'Estudiante',
    };
    return labels[nombre] || nombre;
  }

  getRolColor(nombre: string): string {
    const colors: Record<string, string> = {
      'adm_informatico': '#1e3a8a',
      'adm_legal': '#7c3aed',
      'adm_contable': '#b45309',
      'adm_director': '#0f766e',
      'adm_pasante': '#6b7280',
      'docente': '#0f766e',
      'alumno': '#0e7490',
    };
    return colors[nombre] || '#4338ca';
  }

  private redirectAfterLogin(rol: string, id_profile?: number | null): void {
    if (rol === 'alumno') {
      this.router.navigate(['/']);
    } else if (rol === 'docente') {
      this.router.navigate(['/docente/mis-modulos']);
    } else {
      this.router.navigate(['/dashboard']);
    }
  }

  goToRegister(): void {
    const qp: Record<string, number> = {};
    if (this.inscribirId) qp['inscribir'] = this.inscribirId;
    if (this.incorporarId) qp['incorporar'] = this.incorporarId;
    this.router.navigate(['/registro'], { queryParams: Object.keys(qp).length ? qp : undefined });
  }
}
