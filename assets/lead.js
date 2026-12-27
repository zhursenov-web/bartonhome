/* Contact page: "Связаться со мной" dialog. */
(function () {
  var dlg = document.querySelector('[data-lead]'), open = document.querySelector('[data-lead-open]');
  if (!dlg || !open) return;
  var form = dlg.querySelector('form'), status = dlg.querySelector('.lead-status'), submit = form.querySelector('[type="submit"]');
  var phone = '+7 (812) 708-02-88';
  open.addEventListener('click', function () { status.textContent = ''; dlg.showModal(); });
  dlg.querySelector('[data-lead-close]').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var url = dlg.dataset.endpoint;
    if (!url) { status.textContent = 'Приём заявок через сайт пока не подключён. Позвоните нам: ' + phone; return; }
    submit.disabled = true;
    status.textContent = 'Отправляем…';
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: form.elements.name.value, phone: form.elements.phone.value, comment: form.elements.comment.value })
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      form.reset();
      status.textContent = 'Спасибо! Мы перезвоним.';
    }).catch(function () {
      status.textContent = 'Не удалось отправить. Позвоните нам: ' + phone;
    }).then(function () { submit.disabled = false; });
  });
})();
