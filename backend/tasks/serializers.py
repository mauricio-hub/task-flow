from rest_framework import serializers
from .models import Task


class TaskSerializer(serializers.ModelSerializer):
    attachment = serializers.FileField(required=False, allow_null=True, write_only=True)
    attachment_url = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = ['id', 'title', 'description', 'status', 'created_at', 'attachment', 'attachment_url']
        read_only_fields = ['id', 'created_at']

    def get_attachment_url(self, obj):
        return f'/api/tasks/{obj.pk}/attachment/' if obj.attachment else None

    def validate_attachment(self, value):
        if value and value.size > 10 * 1024 * 1024:
            raise serializers.ValidationError('El archivo supera el límite de 10 MB.')
        return value
