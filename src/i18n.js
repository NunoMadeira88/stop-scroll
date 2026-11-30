// Traduções das páginas da extensão (popup e página de bloqueio).
// Os textos estão em _locales/<língua>/messages.json; o browser escolhe a
// língua automaticamente (inglês quando a língua do utilizador não existe).
//   data-i18n="chave"        → texto do elemento
//   data-i18n-title="chave"  → atributo title
//   data-i18n-aria="chave"   → atributo aria-label
self.t = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String)) || '';

self.localize = (root = document) => {
  document.documentElement.lang = chrome.i18n.getUILanguage();
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
};
