export type NavModule = 'inicio' | 'usuarios' | 'programas' | 'docentes' | 'catalogos' | 'inscripcion' | 'admision' | 'notas' | 'economico' | 'reportes' | 'backup' | 'docente' | 'oferta';

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  feature: string;
  permiso: string;
  exact?: boolean;
  kind?: 'component' | 'children';
  load?: () => Promise<any>;
  build?: boolean;
}

export interface NavModuleGroup {
  key: NavModule;
  label: string;
  icon: string;
  permiso: string;
  items: NavItem[];
}

// Agrupamiento fuente: tabla de casos de uso por módulo (Usuarios, Programas, Docentes,
// Documentación, Inscripción, Admisión, Notas, Económico, Reportes, Backup). Un caso de uso
// solo tiene botón propio si es alcanzable directamente; lo que requiere pasar antes por otra
// pantalla (Versión, Módulo, Edición, Programación de Módulo, Horario de Módulo — todos bajo
// Programa; Orden de Pago — bajo Pagos; Consultar Resumen Académico — bajo Estudiante) no
// aparece en el navbar.
// Orden de la barra (pedido explícito de Julio, 2026-09-28): Inicio, Programas, Docentes,
// Inscripción, Documentación, Admisión, Notas, Económico, Reportes, Backup, Usuarios.
export const NAV_MODULES: NavModuleGroup[] = [
  {
    key: 'inicio',
    label: 'Inicio',
    icon: 'home',
    permiso: 'dashboard.ver',
    items: [
      {
        path: '/dashboard',
        label: 'Dashboard',
        icon: 'space_dashboard',
        feature: 'home',
        permiso: 'dashboard.ver',
        exact: true,
        build: false,
      },
    ],
  },
  {
    key: 'programas',
    label: 'Programas',
    icon: 'school',
    permiso: 'programas.ver',
    items: [
      {
        path: '/programas',
        label: 'Programas',
        icon: 'school',
        feature: 'programas',
        permiso: 'programas.ver',
        kind: 'children',
        load: () => import('../../features/programa/routes/programa.routes').then(m => m.PROGRAMA_ROUTES),
      },
      {
        path: '/tipos-programa',
        label: 'Tipos de Programa',
        icon: 'category',
        feature: 'tipos-programa',
        permiso: 'tipos_programa.ver',
        kind: 'children',
        load: () => import('../../features/tipo-programa/routes/tipo-programa.routes').then(m => m.TIPO_PROGRAMA_ROUTES),
      },
      {
        path: '/disposicion-horas',
        label: 'Disposición de Horas',
        icon: 'calculate',
        feature: 'tipos-programa',
        permiso: 'disposicion_horas.ver',
        kind: 'children',
        load: () => import('../../features/disposicion-horas/routes/disposicion-horas.routes').then(m => m.DISPOSICION_HORAS_ROUTES),
      },
    ],
  },
  {
    key: 'docentes',
    label: 'Docentes',
    icon: 'badge',
    permiso: 'docentes.ver',
    items: [
      {
        path: '/docentes',
        label: 'Docentes',
        icon: 'badge',
        feature: 'docente',
        permiso: 'docentes.ver',
        kind: 'children',
        load: () => import('../../features/docente/routes/docente.routes').then(m => m.DOCENTE_ROUTES),
      },
      {
        path: '/contrataciones',
        label: 'Contrataciones',
        icon: 'assignment',
        feature: 'contratacion',
        permiso: 'contrataciones.ver',
        kind: 'children',
        load: () => import('../../features/contratacion/routes/contratacion.routes').then(m => m.CONTRATACION_ROUTES),
      },
      {
        path: '/ruta-documental-docentes',
        label: 'Ruta Documental',
        icon: 'route',
        feature: 'contratacion',
        permiso: 'contrataciones.editar',
        kind: 'children',
        load: () => import('../../features/ruta-documental-docentes/routes/ruta-documental-docentes.routes').then(m => m.RUTA_DOCUMENTAL_DOCENTES_ROUTES),
      },
    ],
  },
  {
    key: 'inscripcion',
    label: 'Inscripción',
    icon: 'how_to_reg',
    permiso: 'alumnos.ver',
    items: [
      {
        path: '/estudiantes',
        label: 'Alumnos',
        icon: 'people',
        feature: 'alumno',
        permiso: 'alumnos.ver',
        kind: 'children',
        load: () => import('../../features/alumnos-admin/routes/alumnos-admin.routes').then(m => m.ALUMNOS_ADMIN_ROUTES),
      },
      {
        path: '/inscripciones',
        label: 'Inscripciones',
        icon: 'how_to_reg',
        feature: 'inscripciones',
        permiso: 'alumnos.ver',
        kind: 'children',
        load: () => import('../../features/inscripciones/routes/inscripciones.routes').then(m => m.INSCRIPCIONES_ROUTES),
      },
      {
        path: '/carreras',
        label: 'Carreras',
        icon: 'account_balance',
        feature: 'carreras',
        permiso: 'carreras.ver',
        build: false,
      },
      {
        path: '/incorporaciones',
        label: 'Incorporaciones',
        icon: 'person_add',
        feature: 'solicitudes',
        permiso: 'alumnos.editar',
        kind: 'children',
        load: () => import('../../features/inscripciones/routes/incorporacion.routes').then(m => m.INCORPORACION_ROUTES),
      },
      {
        path: '/reincorporaciones',
        label: 'Reincorporaciones',
        icon: 'restart_alt',
        feature: 'solicitudes',
        permiso: 'alumnos.editar',
        kind: 'children',
        load: () => import('../../features/inscripciones/routes/reincorporacion.routes').then(m => m.REINCORPORACION_ROUTES),
      },
      {
        path: '/migraciones',
        label: 'Migraciones',
        icon: 'sync_alt',
        feature: 'solicitudes',
        permiso: 'alumnos.editar',
        kind: 'children',
        load: () => import('../../features/inscripciones/routes/migracion.routes').then(m => m.MIGRACION_ROUTES),
      },
    ],
  },
  {
    key: 'admision',
    label: 'Admisión',
    icon: 'fact_check',
    permiso: 'documentos.revisar',
    items: [
      {
        path: '/documentacion',
        label: 'Control de Documentación',
        icon: 'description',
        feature: 'documentacion',
        permiso: 'documentos.revisar',
        kind: 'children',
        load: () => import('../../features/documentacion/routes/documentacion.routes').then(m => m.DOCUMENTACION_ROUTES),
      },
      {
        path: '/solicitudes',
        label: 'Solicitudes',
        icon: 'gavel',
        feature: 'solicitudes',
        permiso: 'alumnos.ver',
        kind: 'component',
        load: () => import('../../features/inscripciones/pages/solicitudes-incorporacion/solicitudes-incorporacion').then(m => m.SolicitudesIncorporacionComponent),
      },
    ],
  },
  {
    key: 'economico',
    label: 'Económico',
    icon: 'payments',
    permiso: 'pagos.ver',
    items: [
      {
        path: '/pagos',
        label: 'Pagos',
        icon: 'payments',
        feature: 'pagos',
        permiso: 'pagos.ver',
        kind: 'children',
        load: () => import('../../features/pagos/routes/pagos.routes').then(m => m.PAGOS_ROUTES),
      },
      {
        path: '/informe-economico',
        label: 'Informe Económico',
        icon: 'summarize',
        feature: 'pagos',
        permiso: 'pagos.ver',
        kind: 'children',
        load: () => import('../../features/pagos/routes/informe-economico.routes').then(m => m.INFORME_ECONOMICO_ROUTES),
      },
      {
        path: '/plazo-pago-modulo',
        label: 'Plazo de Pago de Módulo',
        icon: 'event_busy',
        feature: 'pagos',
        permiso: 'plazo_pago_modulo.ver',
        kind: 'children',
        load: () => import('../../features/plazo-pago-modulo/routes/plazo-pago-modulo.routes').then(m => m.PLAZO_PAGO_MODULO_ROUTES),
      },
      {
        path: '/compromisos-pago',
        label: 'Compromiso de Pago',
        icon: 'receipt_long',
        feature: 'pagos',
        permiso: 'compromisos_pago.gestionar',
        kind: 'children',
        load: () => import('../../features/compromisos-pago/routes/compromisos-pago.routes').then(m => m.COMPROMISOS_PAGO_ROUTES),
      },
    ],
  },
  {
    key: 'notas',
    label: 'Notas',
    icon: 'grading',
    permiso: 'notas.ver',
    items: [
      {
        path: '/notas',
        label: 'Notas',
        icon: 'grading',
        feature: 'notas',
        permiso: 'notas.ver',
        kind: 'children',
        load: () => import('../../features/notas/routes/notas.routes').then(m => m.NOTAS_ROUTES),
      },
      {
        path: '/informes-notas',
        label: 'Informes de Notas',
        icon: 'summarize',
        feature: 'informes-notas',
        permiso: 'informes_notas.gestionar',
        kind: 'children',
        load: () => import('../../features/informes-notas/routes/informe-notas.routes').then(m => m.INFORME_NOTAS_ROUTES),
      },
      {
        path: '/certificados-notas',
        label: 'Certificados de Notas',
        icon: 'workspace_premium',
        feature: 'certificados-notas',
        permiso: 'certificados.gestionar',
        kind: 'children',
        load: () => import('../../features/certificados-notas/routes/certificados.routes').then(m => m.CERTIFICADOS_ROUTES),
      },
      {
        path: '/escala-notas',
        label: 'Escala de Calificación',
        icon: 'grading',
        feature: 'escala-notas',
        permiso: 'escala_calificacion.ver',
        kind: 'children',
        load: () => import('../../features/escala-calificacion/routes/escala-calificacion.routes').then(m => m.ESCALA_CALIFICACION_ROUTES),
      },
      {
        path: '/plazo-calificacion',
        label: 'Plazo de Calificación',
        icon: 'event_busy',
        feature: 'notas',
        permiso: 'plazo_calificacion.ver',
        kind: 'children',
        load: () => import('../../features/plazo-calificacion/routes/plazo-calificacion.routes').then(m => m.PLAZO_CALIFICACION_ROUTES),
      },
      {
        path: '/recuperatorios',
        label: 'Recuperatorios',
        icon: 'history_edu',
        feature: 'notas',
        permiso: 'notas.recuperatorio',
        kind: 'children',
        load: () => import('../../features/recuperatorio-director/routes/recuperatorio-director.routes').then(m => m.RECUPERATORIO_DIRECTOR_ROUTES),
      },
    ],
  },
  {
    key: 'catalogos',
    label: 'Documentación',
    icon: 'checklist',
    permiso: 'requisitos.ver',
    items: [
      {
        path: '/requisitos',
        label: 'Requisitos',
        icon: 'checklist',
        feature: 'requisitos',
        permiso: 'requisitos.ver',
        build: false,
      },
      {
        path: '/modalidades',
        label: 'Modalidades',
        icon: 'account_balance',
        feature: 'modalidades',
        permiso: 'modalidades_academicas.ver',
        build: false,
      },
      {
        path: '/descuentos',
        label: 'Descuentos',
        icon: 'local_offer',
        feature: 'descuentos',
        permiso: 'tipos_descuento.ver',
        kind: 'component',
        load: () => import('../../features/tipo-descuento/pages/tipo-descuento-list/tipo-descuento-list').then(m => m.TipoDescuentoListComponent),
      },
      {
        path: '/requisitos-incorporacion',
        label: 'Tipos de Solicitud',
        icon: 'swap_horiz',
        feature: 'solicitudes',
        permiso: 'tipos_solicitud.ver',
        kind: 'children',
        load: () => import('../../features/inscripciones/routes/requisitos-incorporacion.routes').then(m => m.REQUISITOS_INCORPORACION_ROUTES),
      },
      {
        path: '/plazo-entrega-fisica',
        label: 'Plazo de Entrega Física',
        icon: 'local_shipping',
        feature: 'documentacion',
        permiso: 'plazo_entrega_fisica.ver',
        kind: 'children',
        load: () => import('../../features/plazo-entrega-fisica/routes/plazo-entrega-fisica.routes').then(m => m.PLAZO_ENTREGA_FISICA_ROUTES),
      },
    ],
  },
  {
    key: 'reportes',
    label: 'Reportes',
    icon: 'monitoring',
    permiso: 'reportes.ver',
    items: [
      {
        path: '/reportes/economico',
        label: 'Reporte Económico',
        icon: 'payments',
        feature: 'reportes-economico',
        permiso: 'reportes.ver',
        kind: 'children',
        load: () =>
          import('../../features/reportes-economico/routes/reportes-economico.routes').then(
            m => m.REPORTES_ECONOMICO_ROUTES,
          ),
      },
      {
        path: '/reportes/poblacion',
        label: 'Reporte de Población',
        icon: 'groups',
        feature: 'reportes-poblacion',
        permiso: 'reportes.ver',
        kind: 'children',
        load: () =>
          import('../../features/reportes-poblacion/routes/reportes-poblacion.routes').then(
            m => m.REPORTES_POBLACION_ROUTES,
          ),
      },
      {
        path: '/reportes/rendimiento',
        label: 'Reporte de Rendimiento',
        icon: 'insights',
        feature: 'reportes-rendimiento',
        permiso: 'reportes.ver',
        kind: 'children',
        load: () =>
          import('../../features/reportes-rendimiento/routes/reportes-rendimiento.routes').then(
            m => m.REPORTES_RENDIMIENTO_ROUTES,
          ),
      },
    ],
  },
  {
    key: 'usuarios',
    label: 'Usuarios',
    icon: 'manage_accounts',
    permiso: 'roles.gestionar',
    items: [
      {
        path: '/roles',
        label: 'Roles',
        icon: 'shield',
        feature: 'roles',
        permiso: 'roles.gestionar',
        kind: 'component',
        load: () => import('../../features/roles/pages/roles-list/roles-list').then(m => m.RolesListComponent),
      },
      {
        path: '/usuarios',
        label: 'Usuarios',
        icon: 'group',
        feature: 'usuarios',
        permiso: 'usuarios.gestionar',
        kind: 'component',
        load: () => import('../../features/usuarios/pages/usuarios-list/usuarios-list').then(m => m.UsuariosListComponent),
      },
      {
        path: '/administrativos',
        label: 'Administrativos',
        icon: 'badge',
        feature: 'administrativos',
        permiso: 'administrativos.ver',
        kind: 'children',
        load: () => import('../../features/administrativos/routes/administrativo.routes').then(m => m.ADMINISTRATIVO_ROUTES),
      },
    ],
  },
  {
    key: 'backup',
    label: 'Backup',
    icon: 'backup',
    permiso: 'backups.ver',
    items: [
      {
        path: '/backups',
        label: 'Backups',
        icon: 'backup',
        feature: 'backups',
        permiso: 'backups.ver',
        kind: 'children',
        load: () => import('../../features/backups/routes/backups.routes').then(m => m.BACKUPS_ROUTES),
      },
    ],
  },
];

export const NAV_ITEMS = NAV_MODULES.flatMap(m => m.items);
