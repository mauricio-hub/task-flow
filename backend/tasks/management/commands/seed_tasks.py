from django.core.management.base import BaseCommand
from tasks.models import Task


class Command(BaseCommand):
    help = 'Carga ejemplos solo si no hay tareas; no sobrescribe datos existentes.'

    def handle(self, *args, **options):
        if Task.objects.exists():
            self.stdout.write('Ya existen tareas. No se cargan ejemplos.')
            return
        Task.objects.bulk_create([
            Task(title='Levantar el entorno local', description='Iniciar los tres servicios con Docker Compose.', status='done'),
            Task(title='Probar un archivo adjunto', description='Adjuntar un documento y descargarlo desde la tarea.', status='in_progress'),
            Task(title='Explorar el mapa de AWS', description='Leer ARCHITECTURE.md e identificar EC2, RDS y S3.'),
        ])
        self.stdout.write(self.style.SUCCESS('Se crearon 3 tareas de ejemplo.'))
