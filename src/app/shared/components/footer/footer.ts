import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LOGO_UPGC } from '../../../core/utils/imagenes';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
  readonly LOGO_UPGC = LOGO_UPGC;
}
