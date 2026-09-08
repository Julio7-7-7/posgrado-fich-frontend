import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-redirect-explorer',
  standalone: true,
  template: '',
})
export class RedirectExplorerComponent implements OnInit {
  private router = inject(Router);

  ngOnInit(): void {
    const match = this.router.url.match(/\/programas\/(\d+)/);
    const programaId = match ? match[1] : null;
    this.router.navigate(programaId ? ['/programas', programaId] : ['/programas'], {
      replaceUrl: true,
    });
  }
}
