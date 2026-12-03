/* Validación de formularios en el cliente (solo mejora de UX: el backend sigue
   siendo la validación oficial). Usa la Constraint Validation API del
   navegador como motor y reemplaza la burbuja nativa por alertas propias. */
(() => {
  'use strict';

  // Mensajes por tipo de ValidityState. "{label}" sale del <label> del campo.
  // Clave "<tipo>:<estado>" para variantes por tipo de campo. Se puede
  // sobrescribir por campo con data-msg-<estado-en-kebab-case>.
  const MESSAGES = {
    valueMissing: 'El campo {label} es obligatorio',
    'checkbox:valueMissing': 'Debes aceptar {label}',
    'file:valueMissing': 'Selecciona un archivo en {label}',
    'select-one:valueMissing': 'Selecciona una opción en {label}',
    'select-multiple:valueMissing': 'Selecciona al menos una opción en {label}',
    typeMismatch: 'El valor de {label} no es válido',
    'email:typeMismatch': 'Introduce un correo electrónico válido',
    'url:typeMismatch': 'Introduce una URL válida (https://…)',
    tooShort: '{label} debe tener al menos {minlength} caracteres',
    tooLong: '{label} admite como máximo {maxlength} caracteres',
    patternMismatch: 'El formato de {label} no es válido',
    rangeUnderflow: '{label} debe ser como mínimo {min}',
    rangeOverflow: '{label} debe ser como máximo {max}',
    badInput: 'Introduce un valor válido en {label}',
    stepMismatch: 'El valor de {label} no es válido',
  };
  const TOAST_TEXT = (n) => `Revisa ${n} ${n === 1 ? 'campo' : 'campos'}`;
  const LEAVE_MS = 200; // debe coincidir con la transición de [data-leaving]
  const TOAST_MS = 4000;
  const SKIP_FORM = '[data-no-validate]';

  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const isField = (el) => el.matches('input, select, textarea') && el.willValidate;
  const errorId = (field) => `${field.id || field.name}-error`;
  const tokens = (field) => (field.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);

  // Texto del <label> asociado, sin los dos puntos finales
  const labelOf = (field) => {
    const label = field.form.querySelector(`label[for="${field.id}"]`);
    return (label ? label.textContent : field.name).trim().replace(/:$/, '');
  };

  // Resuelve el mensaje: atributo data-msg-* > tipo de campo > genérico
  const resolveMessage = (field) => {
    const state = Object.keys(MESSAGES).find((k) => !k.includes(':') && field.validity[k]);
    if (!state) return field.validationMessage;
    const template =
      field.getAttribute(`data-msg-${kebab(state)}`) ?? MESSAGES[`${field.type}:${state}`] ?? MESSAGES[state];
    const vars = { label: labelOf(field), minlength: field.minLength, maxlength: field.maxLength, min: field.min, max: field.max };
    return template.replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  };

  // Anima la salida de un elemento y luego lo quita (o lo oculta)
  const leave = (el, done) => {
    el.setAttribute('data-leaving', '');
    setTimeout(() => el.hasAttribute('data-leaving') && done(el), reduceMotion() ? 0 : LEAVE_MS);
  };

  // Oculta el errorlist que mandó el servidor para este campo (evita duplicados)
  // y quita el aria-invalid que Django puso junto a él.
  const dismissServerError = (field) => {
    const lists = tokens(field)
      .map((id) => document.getElementById(id))
      .filter((el) => el && el.matches('.errorlist'));
    if (lists.length) field.removeAttribute('aria-invalid');
    lists.forEach((el) => leave(el, (node) => (node.hidden = true)));
  };

  const showError = (field, message) => {
    dismissServerError(field);
    const id = errorId(field);
    let alert = document.getElementById(id);
    if (!alert) {
      alert = document.createElement('p');
      alert.id = id;
      alert.className = 'ui-field-error';
      alert.setAttribute('role', 'alert');
      alert.setAttribute('aria-live', 'polite');
      field.insertAdjacentElement('afterend', alert);
    }
    alert.removeAttribute('data-leaving');
    alert.textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', [...new Set([...tokens(field), id])].join(' '));
  };

  const hideError = (field) => {
    const id = errorId(field);
    const alert = document.getElementById(id);
    field.removeAttribute('aria-invalid');
    const rest = tokens(field).filter((t) => t !== id).join(' ');
    rest ? field.setAttribute('aria-describedby', rest) : field.removeAttribute('aria-describedby');
    if (alert) leave(alert, (node) => node.remove());
  };

  // Valida un campo, actualiza su alerta y devuelve si es válido
  const validateField = (field) => {
    const valid = field.checkValidity();
    valid ? hideError(field) : showError(field, resolveMessage(field));
    return valid;
  };

  // Toast resumen accesible; un único elemento reutilizado
  let toast, toastTimer;
  const showToast = (text) => {
    toast = toast || Object.assign(document.createElement('div'), { className: 'ui-toast' });
    toast.setAttribute('role', 'status');
    toast.textContent = text;
    document.body.append(toast);
    requestAnimationFrame(() => toast.setAttribute('data-visible', ''));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.removeAttribute('data-visible'), TOAST_MS);
  };

  const initForm = (form) => {
    let attempted = false;
    const touched = new WeakSet();
    const fields = () => [...form.elements].filter(isField);

    form.noValidate = true; // suprime la burbuja nativa; el motor sigue activo

    form.addEventListener('submit', (event) => {
      attempted = true;
      const invalid = fields().filter((field) => !validateField(field));
      if (!invalid.length) return; // válido: el envío sigue normal al backend
      event.preventDefault();
      invalid[0].scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
      invalid[0].focus({ preventScroll: true });
      showToast(TOAST_TEXT(invalid.length));
    });

    // blur: marca como tocado y valida (salvo al ir directo al botón de envío)
    form.addEventListener('focusout', ({ target, relatedTarget }) => {
      if (!isField(target) || relatedTarget?.type === 'submit') return;
      touched.add(target);
      validateField(target);
    });

    // input/change: validación gradual solo en campos tocados o tras un intento
    const onEdit = ({ target }) => {
      if (!isField(target)) return;
      dismissServerError(target);
      if (attempted || touched.has(target)) validateField(target);
    };
    form.addEventListener('input', onEdit);
    form.addEventListener('change', onEdit);
  };

  document.querySelectorAll('form').forEach((form) => {
    if (!form.matches(SKIP_FORM) && form.querySelector(':required')) initForm(form);
  });
})();
