# Validación local — 14 de noviembre de 2026

Aplicación iniciada con `docker compose up --build -d`.
Frontend: http://localhost:5173. API: http://localhost:8000/api/tasks/.

## Resultados

- PostgreSQL 17 y backend saludables; frontend accesible mediante Vite.
- `docker compose exec -T backend python manage.py test`: 4 pruebas correctas con PostgreSQL.
- `python manage.py check`: sin problemas.
- `python manage.py makemigrations --check --dry-run`: sin cambios pendientes.
- `docker compose exec -T frontend npm run build`: TypeScript y compilación correctos.
- Flujo en Chrome mediante `.validation-tools/flow.cjs`: correcto.

El flujo de navegador comprobó creación con y sin adjunto, descarga y contenido
del archivo, edición y cancelación, los tres estados y sus filtros, conservación
y reemplazo de adjuntos, persistencia al recargar, cancelación y confirmación de
eliminación, y respuesta 404 tras eliminar la tarea y su adjunto.

También comprobó el rechazo de títulos en blanco y archivos mayores de 10 MB,
la vista de 390 px sin desbordamiento horizontal, el estado vacío con una
respuesta simulada y la recuperación tras un fallo de red simulado. No hubo
excepciones JavaScript en la página. Las tareas de prueba se eliminaron.

Capturas: `.validation-tools/desktop.png` y `.validation-tools/mobile.png`.
La herramienta temporal usa Playwright y Chrome instalado en el equipo.

## Corrección realizada

Se eliminó un `download.close()` redundante en `backend/tasks/tests.py`:
el cliente de pruebas de Django ya cierra la respuesta al consumir el flujo.
El segundo cierre cerraba la conexión PostgreSQL dentro de la transacción de
prueba. La suite completa pasó después de esta corrección.

## Hallazgo pendiente

`npm audit` informa una dependencia con severidad alta: Vite 7.1.12.
Propone Vite 7.3.8 como actualización sin cambio de versión mayor.
No se modificaron dependencias durante esta validación. Los puertos publicados
por Compose están limitados a `127.0.0.1`.
