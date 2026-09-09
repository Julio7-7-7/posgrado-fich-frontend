import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { SituacionAcademicaComponent } from './situacion-academica';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';

@Component({
  selector: 'app-situacion-admin-page',
  standalone: true,
  imports: [MatIconModule, MatButtonModule, SituacionAcademicaComponent],
  template: `
    <div class="page-container">
      <div class="sa-back">
        <button mat-stroked-button (click)="volver()">
          <mat-icon>arrow_back</mat-icon>
          Volver a estudiantes
        </button>
      </div>
      <app-situacion-academica [idAlumno]="idAlumno" modo="admin" />
    </div>
  `,
  styles: [`
    :host { display: block; }
    .sa-back { margin-bottom: 16px; }
  `],
})
export class SituacionAdminPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private navBack = inject(NavigationBackService);

  idAlumno = 0;

  ngOnInit(): void {
    this.idAlumno = Number(this.route.snapshot.paramMap.get('idAlumno') || 0);
  }

  volver(): void {
    this.navBack.retornar(['/estudiantes']);
  }
}