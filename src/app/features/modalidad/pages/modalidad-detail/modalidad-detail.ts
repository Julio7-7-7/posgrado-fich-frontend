import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ModalidadService } from '../../services/modalidad.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ModalidadAcademicaResponse } from '../../models/modalidad.model';
import { ModalidadFormComponent } from '../modalidad-form/modalidad-form';

@Component({
  selector: 'app-modalidad-detail',
  standalone: true,
  imports: [
    CommonModule, RouterModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule,
  ],
  templateUrl: './modalidad-detail.html',
  styleUrl: './modalidad-detail.css',
})
export class ModalidadDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ModalidadService);
  private navBack = inject(NavigationBackService);
  private dialog = inject(MatDialog);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  modalidad = signal<ModalidadAcademicaResponse | null>(null);
  cargando = signal(true);

  canEditar = computed(() => this.auth.hasPermiso('modalidades_academicas.editar'));

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.cargando.set(false);
      return;
    }

    this.service.getById(id).subscribe({
      next: (m) => {
        this.modalidad.set(m);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
      },
    });
  }

  abrirEditar(): void {
    const actual = this.modalidad();
    if (!actual) return;
    const ref = this.dialog.open(ModalidadFormComponent, {
      width: '640px',
      data: actual,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(r => {
      if (r) {
        this.service.getById(actual.id_modalidad_academica).subscribe(m => this.modalidad.set(m));
      }
    });
  }

  volver(): void {
    this.navBack.retornar(['/']);
  }
}
