import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { UserAdminResponse, UserAdminUpdate } from '../models/usuarios.model';
import { UsuariosService } from '../services/usuarios.service';
import { EDAD_MINIMA_ANIOS, cumpleEdadMinima } from '../../../core/utils/edad-utils';

export interface UsuarioEditData {
  usuario: UserAdminResponse;
}

@Component({
  selector: 'app-usuario-edit-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatIconModule, MatSnackBarModule, MatDatepickerModule,
  ],
  templateUrl: './usuario-edit-dialog.html',
  styleUrl: './usuario-edit-dialog.css',
})
export class UsuarioEditDialog {
  private service = inject(UsuariosService);
  private snackBar = inject(MatSnackBar);

  form = {
    email: '',
    password: '',
    ci: '',
    nombre: '',
    apellido: '',
    celular: '',
    genero: '',
    pasaporte: '',
    direccion: '',
    numero_registro: '',
    fecha_nacimiento: null as Date | null,
    cargo: '',
    expedido: '',
    grado: '',
    titulo: '',
  };

  readonly generos = ['masculino', 'femenino'];
  readonly expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TJ', 'BN', 'PD'];
  readonly grados = ['Dr.', 'MSc.', 'Mg.', 'Esp.', 'Ing.', 'Lic.', 'Otro'];

  tieneAlumno = false;
  tieneDocente = false;
  tieneAdmin = false;

  loading = false;

  constructor(
    public dialogRef: MatDialogRef<UsuarioEditDialog>,
    @Inject(MAT_DIALOG_DATA) public data: UsuarioEditData,
  ) {
    const u = data.usuario;
    this.tieneAlumno = u.perfiles.some(p => p.type === 'alumno');
    this.tieneDocente = u.perfiles.some(p => p.type === 'docente');
    this.tieneAdmin = u.perfiles.some(p => p.type === 'administrativo');

    this.form.email = u.email ?? '';
    this.form.ci = u.ci ?? '';
    this.form.nombre = u.nombre ?? '';
    this.form.apellido = u.apellido ?? '';
    this.form.celular = u.celular ?? '';
    this.form.genero = u.genero ?? '';
    this.form.pasaporte = u.pasaporte ?? '';
    this.form.direccion = u.direccion ?? '';
    this.form.numero_registro = u.numero_registro ?? '';
    this.form.fecha_nacimiento = u.fecha_nacimiento
      ? new Date(`${u.fecha_nacimiento.slice(0, 10)}T00:00:00`)
      : null;
    this.form.cargo = u.cargo ?? '';
    this.form.expedido = u.expedido ?? '';
    this.form.grado = u.grado ?? '';
    this.form.titulo = u.titulo ?? '';
  }

  soloNumeros(event: KeyboardEvent) {
    const char = event.key;
    if (char.length === 1 && !/^[0-9]$/.test(char)) {
      event.preventDefault();
    }
  }

  guardar(): void {
    if (!this.form.email.trim()) {
      this.snackBar.open('El email es obligatorio', 'Cerrar', { duration: 3000 });
      return;
    }
    if ((this.tieneAlumno || this.tieneDocente) && !this.form.genero) {
      this.snackBar.open('Seleccioná un género', 'Cerrar', { duration: 3000 });
      return;
    }
    if (!cumpleEdadMinima(this.form.fecha_nacimiento)) {
      this.snackBar.open(`Debe tener al menos ${EDAD_MINIMA_ANIOS} años`, 'Cerrar', { duration: 3000 });
      return;
    }

    const payload: UserAdminUpdate = {
      email: this.form.email.trim().toLowerCase(),
      nombre: this.form.nombre.trim() || undefined,
      apellido: this.form.apellido.trim() || undefined,
      ci: this.form.ci.trim() || undefined,
      celular: this.form.celular.trim() || null,
    };

    if (this.form.password) {
      payload.password = this.form.password;
    }

    if (this.tieneAlumno) {
      payload.numero_registro = this.form.numero_registro.trim() || null;
      payload.fecha_nacimiento = this.fechaNacimientoIso();
      payload.pasaporte = this.form.pasaporte.trim() || null;
      payload.direccion = this.form.direccion.trim() || null;
    }
    if (this.tieneAlumno || this.tieneDocente) {
      payload.genero = this.form.genero || null;
    }
    if (this.tieneDocente) {
      payload.expedido = this.form.expedido || null;
      payload.grado = this.form.grado || null;
      payload.titulo = this.form.titulo.trim() || null;
    }
    if (this.tieneAdmin) {
      payload.cargo = this.form.cargo.trim() || null;
    }

    this.loading = true;
    this.service.update(this.data.usuario.id_usuario, payload).subscribe({
      next: () => {
        this.snackBar.open('Usuario actualizado', 'Cerrar', { duration: 3000 });
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err: any) => {
        this.loading = false;
        this.snackBar.open(err.error?.detail || 'Error al actualizar', 'Cerrar', { duration: 4000 });
      },
    });
  }

  private fechaNacimientoIso(): string | null {
    const d = this.form.fecha_nacimiento;
    if (!d) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}