import { Component, OnInit, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { UsuariosService } from '../services/usuarios.service';
import { PersonaCombinada, UserAdminResponse } from '../models/usuarios.model';
import { RolResponse } from '../../roles/models/roles.model';

export interface AsignarCredencialesData {
  persona: PersonaCombinada;
  opciones: RolResponse[];
}

@Component({
  selector: 'app-asignar-credenciales-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatDialogModule, MatCheckboxModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './asignar-credenciales-dialog.html',
  styleUrl: './asignar-credenciales-dialog.css',
})
export class AsignarCredencialesDialog implements OnInit {
  private service = inject(UsuariosService);
  private snackbar = inject(MatSnackBar);

  opciones: RolResponse[];
  seleccionados: Record<number, boolean> = {};
  email = signal('');
  guardando = signal(false);

  asignado = signal<UserAdminResponse | null>(null);

  constructor(
    public dialogRef: MatDialogRef<AsignarCredencialesDialog>,
    @Inject(MAT_DIALOG_DATA) public data: AsignarCredencialesData,
  ) {
    this.opciones = data.opciones.filter(r => r.nombre !== 'alumno');
  }

  ngOnInit(): void {
    const p = this.data.persona;
    this.email.set(p.correo || '');
    if (p.tipo === 'alumno' || p.tipo === 'docente') {
      const base = this.data.opciones.find(r => r.nombre === p.tipo);
      if (base) this.seleccionados[base.id_rol] = true;
    }
  }

  nombrePersona(): string {
    const p = this.data.persona;
    return [p.apellido, p.nombre].filter(Boolean).join(', ');
  }

  etiquetaTipo(): string {
    return { alumno: 'Alumno', docente: 'Docente', administrativo: 'Administrativo' }[this.data.persona.tipo]!;
  }

  hayRoles(): boolean {
    return Object.values(this.seleccionados).some(Boolean);
  }

  puedeConfirmar(): boolean {
    return this.hayRoles() && this.email().trim().length > 0;
  }

  confirmar(): void {
    if (!this.puedeConfirmar() || this.guardando()) return;
    this.guardando.set(true);
    const roles = Object.entries(this.seleccionados)
      .filter(([_, v]) => v)
      .map(([k]) => Number(k));
    this.service.asignarCredenciales({
      tipo: this.data.persona.tipo,
      id_persona: this.data.persona.id_persona,
      roles,
      email: this.email().trim().toLowerCase() || null,
    }).subscribe({
      next: res => {
        this.guardando.set(false);
        this.asignado.set(res);
      },
      error: err => {
        this.guardando.set(false);
        this.snackbar.open(err.error?.detail || 'Error al asignar credenciales', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(this.asignado());
  }
}