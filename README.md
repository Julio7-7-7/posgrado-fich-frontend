<div align="center">

# 🎓 Sistema de Gestión de Posgrado · Frontend

**Interfaz web del sistema de gestión administrativa y académica de la Unidad de Posgrado**
Facultad Integral del Chaco · UAGRM

<a href="https://github.com/Julio7-7-7/posgrado-fich-frontend/actions/workflows/ci.yml"><img src="https://github.com/Julio7-7-7/posgrado-fich-frontend/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
<img src="https://img.shields.io/badge/Angular-21-DD0031?style=flat&logo=angular&logoColor=white" />
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white" />
<img src="https://img.shields.io/badge/Angular_Material-1e3a8a?style=flat&logo=angular&logoColor=white" />
<img src="https://img.shields.io/badge/Chart.js-FF6384?style=flat&logo=chartdotjs&logoColor=white" />
<img src="https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white" />

[Backend (FastAPI)](https://github.com/Julio7-7-7/postgrado-backend) · [Pantallas](#-pantallas) · [Puesta en marcha](#-puesta-en-marcha) · [Despliegue](#-despliegue)

<br/>

<img src="docs/img/landing.jpg" width="95%" alt="Página pública con la oferta académica" />

</div>

---

## 📌 Qué es

Es la aplicación que usa el personal de la Unidad de Posgrado en su día a día, y también la cara pública de la unidad:

- 🌐 **Portal público** con la oferta académica y la postulación en línea.
- 🧭 **Panel de trabajo** con el cronograma de módulos y lo que requiere atención hoy.
- 📚 **Gestión académica:** programas, versiones, ediciones, módulos, horarios y docentes.
- 📝 **Inscripciones y admisión:** postulantes, revisión de documentos y requisitos por modalidad.
- 💳 **Pagos:** cuotas por módulo, becas y descuentos, deuda y órdenes de pago.
- 📊 **Notas, certificados y reportes:** calificaciones, actas, informes y reportes económicos y académicos.
- 🔐 **Acceso por roles:** cada usuario ve solo lo que su rol le permite (administración, docentes y alumnos).

---

## 🖼️ Pantallas

<table>
  <tr>
    <td width="50%"><img src="docs/img/rol.jpg" alt="Selección de perfil" /><p align="center"><b>Inicio de sesión</b><br/><sub>Login en dos pasos: credenciales y luego el perfil</sub></p></td>
    <td width="50%"><img src="docs/img/dashboard.jpg" alt="Panel principal" /><p align="center"><b>Panel principal</b><br/><sub>Cronograma de módulos y lo que requiere atención hoy</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/img/inscripciones.jpg" alt="Gestión de inscripciones" /><p align="center"><b>Inscripciones</b><br/><sub>Ediciones de cada programa, con búsqueda de alumnos</sub></p></td>
    <td width="50%"><img src="docs/img/pagos.jpg" alt="Gestión de pagos" /><p align="center"><b>Pagos</b><br/><sub>Lo recaudado y la deuda de cada edición, de un vistazo</sub></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/img/reportes.jpg" alt="Reporte económico" /><p align="center"><b>Reporte económico</b><br/><sub>Ingresos por mes y por programa, deuda pendiente y deudores, listo para imprimir</sub></p></td>
  </tr>
</table>

---

## 🧰 Stack

- **Angular 21** con componentes standalone, signals y lazy loading por módulo
- **Angular Material** + un sistema de diseño propio (colores, tipografía y espaciado en [`DESIGN.md`](DESIGN.md))
- **Chart.js** para gráficos y **Quill** para textos enriquecidos
- **Interceptores HTTP** para el token JWT y el manejo de errores
- **Guards** por rol y por permiso en las rutas

---

## 🚀 Puesta en marcha

### 1. Requisitos

- **Node.js 22** (está en `.nvmrc`: con nvm, `nvm use`)
- El **[backend](https://github.com/Julio7-7-7/postgrado-backend)** corriendo, por defecto en `http://localhost:8000`

### 2. Clonar e instalar

```bash
git clone https://github.com/Julio7-7-7/posgrado-fich-frontend.git
cd posgrado-fich-frontend
npm install
```

### 3. Apuntar a la API

En `src/environments/environment.ts`:

```ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8000',   // URL del backend
  turnstileSiteKey: '',              // vacío = sin anti-bots en local
};
```

> En el backend, `ALLOWED_ORIGINS` tiene que incluir `http://localhost:4200` para que el navegador permita las peticiones.

### 4. Levantar

```bash
npm start
```

Abrí **http://localhost:4200**. Para entrar, usá el usuario que crea el `seed.py` del backend.

### Otros comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo con recarga automática |
| `npm run build` | Build de producción en `dist/frontend/browser` |
| `npm test` | Pruebas unitarias (Vitest) |

### Pruebas y CI

Cada push a `main` y cada pull request pasan por **GitHub Actions** ([`ci.yml`](.github/workflows/ci.yml)): instala con `npm ci`, corre las pruebas unitarias y hace el build de producción. Si algo no compila o una prueba falla, no llega a Vercel sin que se note.

Las pruebas cubren, entre otras cosas, el **monto en letras** de los comprobantes, la **validación de edad mínima** de los formularios y el **diálogo de confirmación** usado en todas las acciones delicadas.

---

## ☁️ Despliegue

El frontend se despliega en **Vercel** con cada push. En producción usa `apiUrl: '/api'` y [`vercel.json`](vercel.json) redirige esas llamadas al backend, así el navegador habla siempre con el mismo dominio y no hay problemas de CORS:

```json
{ "source": "/api/(.*)", "destination": "https://<tu-backend>/$1" }
```

---

## 🗂️ Estructura

```
src/app/
├── core/        # Configuración, rutas, interceptores, guards y servicios base
├── layout/      # Cabecera, navegación y estructura general
├── shared/      # Componentes y utilidades reutilizables
└── features/    # Una carpeta por módulo: programas, inscripciones, pagos, notas, reportes…
```

---

<div align="center">

Desarrollado por **[Julio César Toledo Vaca](https://github.com/Julio7-7-7)** · [LinkedIn](https://www.linkedin.com/in/julio-cesar-toledo-vaca)

</div>
