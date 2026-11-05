import { Component, OnInit, signal, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { DetalleService } from '../../services/detalle.service';
import { ListaModuloGenerarResponse } from '../../models/lista-modulo.model';
import { PrintListaModuloComponent } from '../../../imprimibles/lista-modulo/print-lista-modulo';

@Component({
  selector: 'app-lista-modulo-preview',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, MatSnackBarModule, MatProgressSpinnerModule, PrintListaModuloComponent],
  templateUrl: './lista-modulo-preview.html',
  styleUrl: './lista-modulo-preview.css',
})
export class ListaModuloPreviewComponent implements OnInit {
  private service = inject(DetalleService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  data = signal<ListaModuloGenerarResponse | null>(null);
  cargando = signal(false);

  ngOnInit(): void {
    const detalleId = Number(this.route.snapshot.paramMap.get('detalleId'));
    const nav = this.router.getCurrentNavigation();
    const stateData = nav?.extras?.state?.['lista'] ?? history.state?.['lista'];
    if (stateData) {
      this.data.set(stateData);
      return;
    }

    const idLista = Number(this.route.snapshot.queryParamMap.get('idLista'));
    if (detalleId && idLista) {
      this.cargando.set(true);
      this.service.obtenerListaProgramacion(detalleId, idLista).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: lista => { this.data.set(lista); this.cargando.set(false); },
        error: () => {
          this.cargando.set(false);
          this.snackbar.open('Lista no encontrada', 'Cerrar', { duration: 3000 });
          this.volver();
        },
      });
      return;
    }

    this.volver();
  }

  fechaDisplay(): string {
    const d = this.data();
    return d ? new Date(d.created_at).toLocaleDateString('es-BO') : '';
  }

  volver(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  imprimir(): void {
    window.print();
  }
}
