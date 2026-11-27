# BellasBotique · Centro de cuentas

Aplicación local construida con React, TypeScript y Vite.

## Ejecutar el proyecto

```sh
pnpm install
pnpm run dev
```

## Funciones locales

- Inicio de sesión, registro y recuperación local de contraseña.
- Perfil editable y administración de usuarios con búsqueda, filtros, roles, estados y exportación CSV.
- Los datos se guardan en `localStorage` y se sincronizan entre las pantallas y pestañas del mismo navegador.
- La sesión recordada se cierra automáticamente tras 15 minutos de inactividad.

Cuenta de demostración:

- Correo: `valentina.torres@bellasbotique.com`
- Contraseña: `Bella2026!`

> Es un prototipo sin servidor: las contraseñas se guardan sin cifrar en el almacenamiento local del navegador. No uses datos reales ni lo despliegues como sistema de autenticación de producción.
