import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../../../core/services/auth.service';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';
import { AdministrativoService } from '../../services/administrativo.service';
import { Administrativo } from '../../models/administrativo.model';

@Component({
  selector: 'app-administrativo-perfil',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule, MatIconModule, MatDividerModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './administrativo-perfil.html',
  styleUrl: './administrativo-perfil.css',
})
export class AdministrativoPerfilComponent implements OnInit {
  private auth = inject(AuthService);
  private service = inject(AdministrativoService);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  nombreCompleto = nombreCompleto;

  administrativo = signal<Administrativo | null>(null);
  loading = signal(true);

  ngOnInit(): void {
    if (!this.auth.user()?.id_profile) {
      this.router.navigate(['/login']);
      return;
    }
    this.loading.set(true);
    this.service.getMiPerfil().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: admin => {
        this.administrativo.set(admin);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.snackbar.open('Error al cargar tu perfil', 'Cerrar', { duration: 4000 });
      },
    });
  }

  iniciales(): string {
    const a = this.administrativo();
    if (!a) return '';
    return (a.nombre.charAt(0) + a.apellido.charAt(0)).toUpperCase();
  }
}
