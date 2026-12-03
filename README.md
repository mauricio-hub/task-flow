# TaskFlow

Gestor de tareas con React, TypeScript, Django REST Framework y PostgreSQL.
Permite crear, editar, filtrar y eliminar tareas, y descargar archivos adjuntos
de hasta 10 MB.

## Ejecutar con Docker

Requisitos: Docker Desktop iniciado con contenedores Linux y Docker Compose.
Desde la raíz del proyecto, en PowerShell:

```powershell
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
```

Si ya tienes un archivo `.env`, conserva sus valores. Las credenciales de ejemplo
son para desarrollo local.

- Aplicación: http://localhost:5173
- API: http://localhost:8000/api/tasks/
- Estado de la base de datos: http://localhost:8000/api/health/

El backend aplica las migraciones y crea tres tareas de ejemplo al arrancar.
La carga de ejemplos no duplica ni sobrescribe las tareas existentes.
PostgreSQL y los adjuntos se conservan en volúmenes de Docker.

```powershell
docker compose logs --tail=100 backend frontend
docker compose exec backend python manage.py test
docker compose exec frontend npm run build
docker compose down
```

`docker compose down` detiene los servicios y conserva los datos.

## Desarrollar el frontend localmente

Con el backend de Docker disponible en el puerto 8000:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Vite redirige `/api` al backend. Puedes cambiar el destino con la variable
`API_PROXY_TARGET`. Para verificar TypeScript y generar la compilación:

```powershell
npm.cmd run build
```

## Alcance actual

Los servicios están configurados para desarrollo local. La API permite acceso
sin autenticación. El despliegue en AWS todavía no está configurado en este
repositorio.
