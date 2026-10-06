import { Component, inject, computed, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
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

const COLLAPSE_KEY = 'fich-sidebar-collapsed';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule, RouterLink,
    MatToolbarModule, MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, MatTooltipModule,
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent {
  router = inject(Router);
  auth = inject(AuthService);
  theme = inject(ThemeService);
  readonly LOGO_UPGC = LOGO_UPGC;

  openModule = signal<string | null>(null);
  mobileOpen = signal(false);
  collapsed = signal(this.readCollapsedPref());

  // El drawer móvil SIEMPRE muestra etiquetas completas, sin importar la
  // preferencia de "colapsado a íconos" guardada para el sidebar de
  // escritorio — son dos cosas distintas que comparten la misma señal
  // `collapsed` solo para la clase CSS del ancho del riel.
  effectivelyCollapsed = computed(() => this.collapsed() && !this.mobileOpen());

  constructor() {
    // El resto del layout (app.css) no conoce la estructura interna del
    // navbar — se comunica el ancho real del sidebar vía clases en <html>
    // para que .app-content pueda correrse (push, no overlay) sin acoplar
    // los dos componentes.
    effect(() => {
      const el = document.documentElement;
      el.classList.toggle('has-sidebar', this.isLogged());
      el.classList.toggle('sidebar-collapsed', this.collapsed());
    });
  }

  private readCollapsedPref(): boolean {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  }

  toggleCollapse(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch {
      /* localStorage puede fallar en navegación privada — no es crítico, el
         estado sigue funcionando en memoria para el resto de la sesión. */
    }
  }

  // Un solo botón en la barra superior (siempre fija, con el logo intacto)
  // controla el sidebar de navegación: en escritorio colapsa/expande el
  // riel, en mobile abre/cierra el drawer. Se decide por ancho real de
  // ventana al momento del click, no hace falta trackear resize.
  onToggleClick(): void {
    if (window.innerWidth < 900) {
      this.mobileOpen.set(!this.mobileOpen());
      if (this.mobileOpen()) this.openModule.set(null);
    } else {
      this.toggleCollapse();
    }
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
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

  // El último módulo, cuando es un link suelto sin desplegable (items.length
  // === 1), se separa del resto con un divisor y se ancla abajo — mezclado
  // en el mismo scroll que los grupos con acordeón se leía como un ítem más
  // de la lista en vez de la excepción que es (sin chevron, no expande).
  mainModules = computed<NavModuleGroup[]>(() => {
    const mods = this.visibleModules();
    if (mods.length > 1 && mods[mods.length - 1].items.length === 1) {
      return mods.slice(0, -1);
    }
    return mods;
  });

  pinnedModule = computed<NavModuleGroup | null>(() => {
    const mods = this.visibleModules();
    if (mods.length > 1 && mods[mods.length - 1].items.length === 1) {
      return mods[mods.length - 1];
    }
    return null;
  });

  toggleModule(key: string, event: MouseEvent): void {
    event.stopPropagation();
    // En modo colapsado (riel de íconos) no hay espacio para desplegar los
    // sub-ítems in-line — se expande el sidebar primero y de una vez se abre
    // el grupo, en vez de un flyout flotante sobre el riel.
    if (this.collapsed() && !this.mobileOpen()) {
      this.collapsed.set(false);
      try { localStorage.setItem(COLLAPSE_KEY, '0'); } catch { /* no crítico */ }
    }
    this.openModule.set(this.openModule() === key ? null : key);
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
    this.mobileOpen.set(false);
  }

  logout() {
    this.auth.logout();
  }

  cambiarRol() {
    this.router.navigate(['/login'], { queryParams: { cambiar: '1' } });
  }
}
