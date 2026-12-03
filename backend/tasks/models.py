import uuid
from pathlib import Path
from django.db import models


def attachment_path(instance, filename):
    return f'attachments/{uuid.uuid4().hex}{Path(filename).suffix[:16]}'


class Task(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pendiente'
        IN_PROGRESS = 'in_progress', 'En progreso'
        DONE = 'done', 'Completada'

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)
    attachment = models.FileField(upload_to=attachment_path, blank=True, null=True)

    class Meta:
        ordering = ['-created_at', '-id']
