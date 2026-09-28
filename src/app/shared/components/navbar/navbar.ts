import { Component, inject, computed, signal, effect, OnDestroy, AfterViewInit, HostListener, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { NAV_MODULES, NavModuleGroup, NavItem } from '../../../core/config/nav.config';
import { LOGO_UPGC } from '../../../core/utils/imagenes';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule, RouterLink, RouterLinkActive,
    MatToolbarModule, MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, MatTooltipModule,
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent implements OnDestroy, AfterViewInit {
  router = inject(Router);
  auth = inject(AuthService);
  theme = inject(ThemeService);
  readonly LOGO_UPGC = LOGO_UPGC;

  @ViewChild('navModulesEl') navModulesEl?: ElementRef<HTMLElement>;

  openModule = signal<string | null>(null);
  dropdownPos = signal<{ top: number; left: number } | null>(null);
  menuAbierto = signal(false);
  canScrollLeft = signal(false);
  canScrollRight = signal(false);

  constructor() {
    // La lista de módulos depende del rol (auth.user() puede resolverse
    // async), así que el ancho real del riel de íconos no se conoce hasta
    // que el DOM se actualiza — de ahí el queueMicrotask.
    effect(() => {
      this.visibleModules();
      queueMicrotask(() => this.updateScrollState());
    });
  }

  ngAfterViewInit(): void {
    this.updateScrollState();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateScrollState();
    this.openModule.set(null);
  }

  onNavScroll(): void {
    this.updateScrollState();
    // La fila de módulos scrollea horizontal (11 módulos no entran a ningún
    // ancho razonable) — un dropdown abierto posicionado por rect quedaría
    // "flotando" desconectado de su trigger si el usuario sigue scrolleando.
    this.openModule.set(null);
  }

  updateScrollState(): void {
    const el = this.navModulesEl?.nativeElement;
    if (!el) return;
    this.canScrollLeft.set(el.scrollLeft > 4);
    this.canScrollRight.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  scrollNav(dir: 1 | -1): void {
    this.navModulesEl?.nativeElement.scrollBy({ left: dir * 260, behavior: 'smooth' });
  }

  toggleMenu(): void {
    this.menuAbierto.set(!this.menuAbierto());
    if (this.menuAbierto()) this.openModule.set(null);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
    this.openModule.set(null);
  }

  user = computed(() => this.auth.user());
  isLogged = computed(() => this.auth.isLogged());
  hasMultipleRoles = computed(() => this.auth.roles().length > 1);

  profileRoute = computed(() => {
    const user = this.auth.user();
    if (!user) return null;
    if (user.rol === 'alumno') return '/alumnos/perfil';
    if (user.rol === 'docente') return '/docente';
    return null;
  });

  docenteItems: NavItem[] = [
    { path: '/docente', label: 'Mi Perfil', icon: 'badge', exact: true, feature: 'docente', permiso: 'notas.ver' },
    { path: '/docente/mis-modulos', label: 'Mis Módulos', icon: 'menu_book', feature: 'docente', permiso: 'notas.ver' },
  ];

  studentModules = computed<NavModuleGroup[]>(() => {
    const items: NavModuleGroup[] = [
      {
        key: 'inicio',
        label: 'Mis Inscripciones',
        icon: 'assignment_ind',
        permiso: 'dashboard.ver',
        items: [{ path: '/alumnos/inscripciones', label: 'Mis Inscripciones', icon: 'assignment_ind', feature: 'alumno', permiso: 'dashboard.ver' }],
      },
      {
        key: 'oferta',
        label: 'Oferta Académica',
        icon: 'school',
        permiso: 'dashboard.ver',
        items: [{ path: '/', label: 'Ver Oferta', icon: 'school', feature: 'alumno', permiso: 'dashboard.ver', exact: true }],
      },
    ];
    return items.filter(m => m.items.some(i => this.auth.hasPermiso(i.permiso)));
  });

  adminModules = computed<NavModuleGroup[]>(() => {
    return NAV_MODULES
      .map(m => ({ ...m, items: m.items.filter(i => this.auth.hasPermiso(i.permiso)) }))
      .filter(m => m.items.length > 0);
  });

  docenteModules = computed<NavModuleGroup[]>(() => {
    return [{
      key: 'docente',
      label: 'Docente',
      icon: 'badge',
      permiso: 'notas.ver',
      items: this.docenteItems.filter(i => this.auth.hasPermiso(i.permiso)),
    }];
  });

  visibleModules = computed(() => {
    const user = this.auth.user();
    if (user?.rol === 'alumno') return this.studentModules();
    if (user?.rol === 'docente') return this.docenteModules();
    return this.adminModules();
  });

  toggleModule(key: string, event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    if (this.openModule() === key) {
      this.openModule.set(null);
      return;
    }
    // El dropdown usa position:fixed calculado desde el trigger en vez de
    // absolute — .nav-modules scrollea horizontal (overflow-x:auto obliga a
    // overflow-y a comportarse como auto también, CSS no permite un eje
    // clip y el otro visible en la misma caja), así que un dropdown
    // absolute quedaba recortado por esa misma caja sin ningún error visible.
    const trigger = (event.currentTarget as HTMLElement).closest('.nav-module') as HTMLElement;
    const rect = trigger.getBoundingClientRect();
    this.dropdownPos.set({ top: rect.bottom + 6, left: rect.left });
    this.openModule.set(key);
  }

  closeModule(): void {
    this.openModule.set(null);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openModule.set(null);
  }

  isActive(path: string, exact: boolean = false): boolean {
    if (exact) return this.router.url === path;
    return this.router.url.startsWith(path) && path !== '/';
  }

  isModuleActive(module: NavModuleGroup): boolean {
    return module.items.some(i => this.isActive(i.path, i.exact));
  }

  isItemActive(item: NavItem): boolean {
    return this.isActive(item.path, item.exact);
  }

  onNavClick(): void {
    this.openModule.set(null);
    this.menuAbierto.set(false);
  }

  ngOnDestroy(): void {}

  logout() {
    this.auth.logout();
  }

  cambiarRol() {
    this.router.navigate(['/login'], { queryParams: { cambiar: '1' } });
  }
}
