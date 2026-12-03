/* Confirmación de eliminar en ventana emergente (mejora progresiva).
   Un enlace con data-confirm-delete abre el <dialog class="ui-modal"> de la
   página; su formulario envía POST a la URL del enlace. Sin JS, el enlace
   sigue llevando a la página de confirmación. */
(() => {
  'use strict';

  const dialog = document.querySelector('dialog.ui-modal');
  if (!dialog) return;
  const form = dialog.querySelector('form');
  const nameSlot = dialog.querySelector('[data-modal-name]');

  const open = (trigger) => {
    form.action = trigger.href;
    nameSlot.textContent = trigger.dataset.confirmName;
    dialog.showModal();
  };

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-confirm-delete]');
    if (trigger) {
      event.preventDefault();
      open(trigger);
    // Clic en el fondo (el propio <dialog>) o en un botón de cierre
    } else if (event.target === dialog || event.target.closest('[data-modal-close]')) {
      dialog.close();
    }
  });
})();
