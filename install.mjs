// Every download and command is also readable without running JavaScript.
export function enhanceInstall(root) {
  const section = root.querySelector('.yam-install');
  if (!section) return;
  const status = section.querySelector('.yam-copy-status');
  const entries = [...section.querySelectorAll('.yam-entry')];
  if (entries.length > 1) {
    const select = document.createElement('select');
    select.className = 'yam-model';
    select.setAttribute('aria-label', 'Модель Станции для пакета YAM');
    select.add(new Option('Выберите модель', ''));
    for (const entry of entries) {
      const label = entry.querySelector('strong');
      select.add(new Option(label.textContent, entry.dataset.model));
      label.hidden = true;
      entry.hidden = true;
    }
    select.addEventListener('change', () => {
      status.textContent = '';
      for (const entry of entries) entry.hidden = entry.dataset.model !== select.value;
    });
    entries[0].before(select);
  }

  for (const button of section.querySelectorAll('.yam-copy')) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const code = button.parentElement.querySelector('code');
      try {
        await navigator.clipboard.writeText(code.textContent);
        status.textContent = 'Команда скопирована';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Команда выделена. Скопируйте её вручную.';
      }
    });
  }
}

if (document.querySelector('.project-page')) enhanceInstall(document);
