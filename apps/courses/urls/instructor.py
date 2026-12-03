from django.urls import path
from ..views import instructor

# Urls para la sección de instructor
app_name = 'instructor'

# as_view se utiliza para convertir la clase basada en vistas en una vista que Django pueda usar en las URLs
urlpatterns = [
    path('courses/', instructor.CourseListView.as_view(), name='course_list'),
    path('courses/create/', instructor.CourseCreateView.as_view(),
         name='course_create'),
    path('courses/<int:pk>/edit/', instructor.CourseUpdateView.as_view(),
         name='course_edit'),
    path('courses/<int:pk>/delete/', instructor.CourseDeleteView.as_view(),
         name='course_delete'),

]
