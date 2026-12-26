(() => {
  const root = document.documentElement;
  // O seletor procura o primeiro elemento compatível. Se ele faltar, dialog recebe null.
  const dialog = document.querySelector('[data-menu-sheet]');
  const openButton = document.querySelector('[data-menu-open]');
  if (!dialog || !openButton) return;

  const closeButton = dialog.querySelector('[data-menu-close]');
  const themeButton = dialog.querySelector('[data-theme-toggle]');
  const themeLabel = dialog.querySelector('[data-theme-label]');
  const isPortuguese = root.lang.toLowerCase().startsWith('pt');

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  root.dataset.theme = 'light';
  try {
    const saved = localStorage.getItem('vl-theme');
    if (saved === 'light' || saved === 'lavender') root.dataset.theme = saved;
  } catch {}

  const targetTheme = () => root.dataset.theme === 'lavender' ? 'light' : 'lavender';
  const syncThemeLabel = () => {
    const target = targetTheme();
    themeMeta?.setAttribute('content', target === 'light' ? '#F5EEFF' : '#FFFFFF');
    const label = target === 'light'
      ? (isPortuguese ? 'Usar fundo branco' : 'Use white background')
      : (isPortuguese ? 'Usar fundo lavanda' : 'Use lavender background');
    if (themeLabel) themeLabel.textContent = label;
    if (themeButton) themeButton.setAttribute('aria-label', label);
  };
  syncThemeLabel();

  const focusables = () => [...dialog.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(node => !node.hasAttribute('hidden') && node.getClientRects().length);

  openButton.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
    openButton.setAttribute('aria-expanded', 'true');
    closeButton?.focus();
  });
  closeButton?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    openButton.setAttribute('aria-expanded', 'false');
    // Native dialogs restore focus. Never steal it back after the next Tab.
    if (document.activeElement === document.body) openButton.focus();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
    if (event.target instanceof Element && event.target.closest('a[href]')) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  themeButton?.addEventListener('click', () => {
    const next = targetTheme();
    root.dataset.theme = next;
    try { localStorage.setItem('vl-theme', next); } catch {}
    syncThemeLabel();
  });
})();
