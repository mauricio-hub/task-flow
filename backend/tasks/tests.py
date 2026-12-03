import tempfile
from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import OperationalError
from django.test import override_settings
from rest_framework.test import APITestCase
from .models import Task


class TaskTests(APITestCase):
    def setUp(self):
        self.media = tempfile.TemporaryDirectory()
        self.override = override_settings(MEDIA_ROOT=self.media.name)
        self.override.enable()
        self.addCleanup(self.media.cleanup)
        self.addCleanup(self.override.disable)

    def test_crud_and_attachment_lifecycle(self):
        response = self.client.post('/api/tasks/', {'title': 'Aprender AWS', 'attachment': SimpleUploadedFile('nota.txt', b'hola')}, format='multipart')
        self.assertEqual(response.status_code, 201)
        pk = response.data['id']
        self.assertIn('created_at', response.data)
        self.assertEqual(len(self.client.get('/api/tasks/').data), 1)
        download = self.client.get(response.data['attachment_url'])
        self.assertEqual(b''.join(download.streaming_content), b'hola')
        old_file = Task.objects.get(pk=pk).attachment
        storage, old_name = old_file.storage, old_file.name
        response = self.client.patch(f'/api/tasks/{pk}/', {'status': 'done', 'title': 'Listo', 'attachment': SimpleUploadedFile('otra.txt', b'otra')}, format='multipart')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], 'done')
        self.assertFalse(storage.exists(old_name))
        current_name = Task.objects.get(pk=pk).attachment.name
        self.assertEqual(self.client.delete(f'/api/tasks/{pk}/').status_code, 204)
        self.assertFalse(storage.exists(current_name))
        self.assertEqual(self.client.get(f'/api/tasks/{pk}/').status_code, 404)

    def test_validation(self):
        for data in [{'title': ' '}, {'title': 'a' * 201}, {'title': 'Válida', 'status': 'unknown'}]:
            self.assertEqual(self.client.post('/api/tasks/', data).status_code, 400)
        response = self.client.post('/api/tasks/', {'title': 'Grande', 'attachment': SimpleUploadedFile('large.txt', b'x' * (10 * 1024 * 1024 + 1))}, format='multipart')
        self.assertEqual(response.status_code, 400)

    def test_health(self):
        self.assertEqual(self.client.get('/api/health/').data, {'status': 'ok', 'database': 'ok'})
        with patch('tasks.views.connection.cursor', side_effect=OperationalError):
            self.assertEqual(self.client.get('/api/health/').status_code, 503)

    def test_seed_does_not_duplicate_or_overwrite(self):
        call_command('seed_tasks')
        self.assertEqual(Task.objects.count(), 3)
        task = Task.objects.first()
        task.title = 'Título editado'
        task.save()
        call_command('seed_tasks')
        self.assertEqual(Task.objects.count(), 3)
        task.refresh_from_db()
        self.assertEqual(task.title, 'Título editado')
