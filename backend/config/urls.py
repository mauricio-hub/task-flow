from django.conf import settings
from django.conf.urls.static import static
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from tasks.views import TaskViewSet, health, attachment

router = DefaultRouter()
router.register('tasks', TaskViewSet, basename='task')
urlpatterns = [
    path('api/health/', health),
    path('api/tasks/<int:pk>/attachment/', attachment),
    path('api/', include(router.urls)),
]
