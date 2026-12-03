from django.db import connection
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet
from .models import Task
from .serializers import TaskSerializer


class TaskViewSet(ModelViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer

    def perform_update(self, serializer):
        old_file = serializer.instance.attachment
        serializer.save()
        if 'attachment' in serializer.validated_data and old_file and old_file.name != serializer.instance.attachment.name:
            old_file.delete(save=False)

    def perform_destroy(self, instance):
        file = instance.attachment
        instance.delete()
        if file:
            file.delete(save=False)


@api_view(['GET'])
def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
    except Exception:
        return Response({'status': 'unhealthy', 'database': 'unavailable'}, status=503)
    return Response({'status': 'ok', 'database': 'ok'})


@api_view(['GET'])
def attachment(request, pk):
    task = get_object_or_404(Task, pk=pk)
    if not task.attachment:
        raise Http404
    try:
        response = FileResponse(task.attachment.open('rb'), as_attachment=True)
    except FileNotFoundError:
        raise Http404
    response['X-Content-Type-Options'] = 'nosniff'
    return response
