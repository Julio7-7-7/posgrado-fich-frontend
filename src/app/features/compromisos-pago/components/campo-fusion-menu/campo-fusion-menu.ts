import { Component, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { CAMPOS_FUSION } from '../../models/compromiso-pago.model';

@Component({
  selector: 'app-campo-fusion-menu',
  standalone: true,
  imports: [MatButtonModule, MatMenuModule, MatIconModule],
  template: `
    <button mat-stroked-button type="button" [matMenuTriggerFor]="menu">
      <mat-icon>add_box</mat-icon>
      Insertar campo
    </button>
    <mat-menu #menu="matMenu">
      @for (campo of campos; track campo.token) {
        <button mat-menu-item type="button" (click)="insertar.emit(campo.token)">{{ campo.etiqueta }}</button>
      }
    </mat-menu>
  `,
})
export class CampoFusionMenuComponent {
  campos = CAMPOS_FUSION;
  insertar = output<string>();
}
