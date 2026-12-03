
from django.contrib.auth.mixins import LoginRequiredMixin, UserPassesTestMixin
from django.views.generic import ListView, CreateView, UpdateView, DeleteView
from ..models import Course
from django.urls import reverse, reverse_lazy


class InstructorRequiredMixin(LoginRequiredMixin, UserPassesTestMixin):
    # Verifica si el usuario es un instructor
    def test_func(self):
        return self.request.user.is_instructor


class CourseListView(InstructorRequiredMixin, ListView):
    # Vista para listar los cursos del instructor actual
    model = Course
    template_name = 'instructor/course_list.html'
    context_object_name = 'courses'
    paginate_by = 8
    # Obtiene la lista de cursos del instructor actual

    def get_queryset(self):
        return Course.objects.filter(owner=self.request.user)


class CourseCreateView(InstructorRequiredMixin, CreateView):
    model = Course
    fields = ['title', 'slug', 'overview',
              'image', 'level', 'duration', 'categories']
    template_name = 'instructor/course_form.html'
    # URL de éxito después de crear un curso
    success_url = reverse_lazy('instructor:course_list')

    # Asigna el instructor actual como propietario del curso antes de guardarlo
    def form_valid(self, form):
        form.instance.owner = self.request.user
        return super().form_valid(form)


class CourseUpdateView(InstructorRequiredMixin, UpdateView):
    model = Course
    fields = ['title', 'slug', 'overview',
              'image', 'level', 'duration', 'categories']
    template_name = 'instructor/course_form.html'
    success_url = reverse_lazy('instructor:course_list')

    # Verifica que el instructor actual sea el propietario del curso antes de permitir la actualización
    def test_func(self):
        course = self.get_object()
        return course.owner == self.request.user

    def get_queryset(self):
        return Course.objects.filter(owner=self.request.user)


class CourseDeleteView(InstructorRequiredMixin, DeleteView):
    model = Course
    template_name = 'instructor/course_confirm_delete.html'
    success_url = reverse_lazy('instructor:course_list')

    # Verifica que el instructor actual sea el propietario del curso antes de permitir la eliminación
    def test_func(self):
        course = self.get_object()
        return course.owner == self.request.user
    # Obtiene la lista de cursos del instructor actual para la eliminación

    def get_queryset(self):
        return Course.objects.filter(owner=self.request.user)
