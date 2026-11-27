# BellasBotique · Centro de cuentas

Aplicación local construida con React, TypeScript y Vite.

## Intalacion de Node.js
- Instalar Node.js
- Ingresar a la página oficial: https://nodejs.org/en/download
- Descargar el instalador .msi
- Ejecutar el instalador .msi descargado.
- Seguir los pasos del instalador dejando las opciones predeterminadas.
- Finalizar la instalación.
- Node.js incluye npm, que se utiliza para instalar las dependencias del proyecto.



## Ejecutar el proyecto

### Abrir la terminal en VS Code

- En VS Code, ir al menú:
- Terminal → New Terminal

### Instalar las dependencias
- Ejecutar el siguiente comando en la terminal:
- npm install

Este comando instala las dependencias necesarias para ejecutar el proyecto.
Este paso solamente es necesario la primera vez que se descarga el proyecto o cuando se agregan nuevas dependencias.

### Ejecutar el proyecto

- Una vez finalizada la instalación, ejecutar:
- npm run dev
- La terminal mostrará una dirección local.

Este comando se debe de ejecutar cada vez que desee correr el proyecto.


### Detener el proyecto

- Para detener el servidor de desarrollo, en la terminal de VS Code debe presionar :
- Ctrl + C

## Solución a errores de npm en Windows (PowerShell)

En algunas computadoras, PowerShell puede bloquear la ejecución de npm debido a las políticas de seguridad de Windows.
- Si al ejecutar: npm install aparece un error similar a:
- No se puede cargar el archivo npm.ps1 porque la ejecución de scripts está deshabilitada en este sistema.

No significa que Node.js esté mal instalado.

### Opción 1: Utilizar npm.cmd (recomendado)
Para evitar modificar la configuración de seguridad de Windows, se puede utilizar npm.cmd en lugar de npm.
- En la terminal de VS Code, ejecutar:
- npm.cmd install

Una vez instaladas las dependencias, iniciar el proyecto con:
- npm.cmd run dev

### Opción 2: Habilitar npm en PowerShell
Si se desea utilizar normalmente los comandos npm install y npm run dev, se puede habilitar la ejecución de scripts locales para el usuario actual.
- Abrir PowerShell.
- Ejecutar el siguiente comando:
- Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
- Si se le solicita confirmación, escribir Y y presionar Enter.
- Cerrar y volver a abrir Visual Studio Code.

Después de realizar este procedimiento, se podrán ejecutar normalmente:
- npm install
- npm run dev

Esta configuración afecta únicamente al usuario actual de Windows.


## Funciones locales

- Inicio de sesión, registro y recuperación local de contraseña.
- Perfil editable y administración de usuarios con búsqueda, filtros, roles, estados y exportación CSV.
- Los datos se guardan en `localStorage` y se sincronizan entre las pantallas y pestañas del mismo navegador.
- La sesión recordada se cierra automáticamente tras 15 minutos de inactividad.

Cuenta de demostración:

- Correo: `valentina.torres@bellasbotique.com`
- Contraseña: `Bella2026!`

> Es un prototipo sin servidor: las contraseñas se guardan sin cifrar en el almacenamiento local del navegador. No uses datos reales ni lo despliegues como sistema de autenticación de producción.
