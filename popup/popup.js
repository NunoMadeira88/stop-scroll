// Popup: mostra as opções do site que está aberto no separador atual.
// Cada alteração é guardada no momento, por isso ao clicar fora do popup
// (o browser fecha-o) não se perde nada.
const { sites, defaults, siteForHost } = self.STOP_SCROLL; // ver src/catalog.js
localize(); // textos na língua do browser (ver src/i18n.js)

const view = document.getElementById('view');
const statusBar = document.getElementById('status');
const globalSwitch = document.getElementById('enabled');
const STATUS_TEXT = statusBar.textContent;

let settings = { ...defaults };
let currentSite = null; // site do separador atual (null se não for uma rede suportada)

// ---------- utilitários ----------
const el = (tag, props = {}, ...children) => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  for (const c of children) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
};

const makeSwitch = (checked, label, onChange) => {
  const input = el('input', { type: 'checkbox', checked });
  input.setAttribute('aria-label', label);
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { className: 'switch' }, input, el('span'));
};

let statusTimer = 0;
const save = (key, value) => {
  settings[key] = value;
  chrome.storage.sync.set({ [key]: value }, () => {
    statusBar.textContent = t('popupSaved');
    statusBar.classList.add('ok');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusBar.textContent = STATUS_TEXT;
      statusBar.classList.remove('ok');
    }, 1500);
  });
};

const optLabel = (site, o) => t(`opt_${site.id}_${o.id}`) || o.id;
const optHint = (site, o) => t(`opt_${site.id}_${o.id}_hint`);

const activeCount = (site) => site.options.filter((o) => settings[`${site.id}.${o.id}`]).length;

// ---------- vista de um site ----------
function renderSite(site) {
  const isCurrent = currentSite && currentSite.id === site.id;

  const options = el('ul', { className: 'options' });
  const syncDim = () => options.classList.toggle('off', !settings[site.id]);

  for (const o of site.options) {
    const key = `${site.id}.${o.id}`;
    options.append(
      el(
        'li',
        {},
        el('div', { className: 'text' }, el('span', { className: 'label', textContent: optLabel(site, o) }),
          optHint(site, o) && el('span', { className: 'hint', textContent: optHint(site, o) })),
        makeSwitch(!!settings[key], optLabel(site, o), (v) => save(key, v))
      )
    );
  }

  const head = el(
    'div',
    { className: 'site-head' },
    el('div', {},
      el('h2', { textContent: site.name }),
      el('span', { className: 'hint', textContent: isCurrent ? t('popupOnThisSite') : t('popupOptionsCount', site.options.length) })),
    makeSwitch(!!settings[site.id], t('popupToggleSite', site.name), (v) => {
      save(site.id, v);
      syncDim();
    })
  );

  const back = el('button', { className: 'link', textContent: isCurrent ? t('popupAllSites') : t('popupBackToAll') });
  back.addEventListener('click', renderList);

  view.replaceChildren(isCurrent ? head : back, isCurrent ? options : head, isCurrent ? back : options);
  syncDim();
}

// ---------- vista com todos os sites ----------
function renderList() {
  const list = el('ul', { className: 'sites' });
  for (const site of sites) {
    const count = activeCount(site);
    const summary = el('span', { className: 'hint' });
    const setSummary = () => {
      summary.textContent = settings[site.id] ? t('popupActiveCount', count, site.options.length) : t('popupSiteOff');
    };
    setSummary();

    const open = el('button', { className: 'site-row' },
      el('span', { className: 'label', textContent: site.name }), summary);
    open.addEventListener('click', () => renderSite(site));

    list.append(el('li', {}, open, makeSwitch(!!settings[site.id], t('popupToggleSite', site.name), (v) => {
      save(site.id, v);
      setSummary();
    })));
  }

  const note = currentSite
    ? null
    : el('p', { className: 'note', textContent: t('popupUnsupported') });

  if (currentSite) {
    const back = el('button', { className: 'link', textContent: t('popupBackToSite', currentSite.name) });
    back.addEventListener('click', () => renderSite(currentSite));
    view.replaceChildren(back, list);
  } else {
    view.replaceChildren(note, list);
  }
}

// ---------- descobrir o site do separador atual ----------
const detectSite = () =>
  new Promise((resolve) => {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const url = tabs && tabs[0] && tabs[0].url;
        if (!url) return resolve(null);
        try {
          const u = new URL(url);
          // Página de bloqueio da própria extensão (TikTok, Kwai, Spotlight)
          if (u.protocol.endsWith('-extension:') && u.pathname.endsWith('/blocked/blocked.html')) {
            return resolve(siteForHost(u.searchParams.get('site')) || null);
          }
          resolve(siteForHost(u.hostname) || null);
        } catch (e) {
          resolve(null);
        }
      });
    } catch (e) {
      resolve(null);
    }
  });

const loadSettings = () =>
  new Promise((resolve) => chrome.storage.sync.get(defaults, (s) => resolve({ ...defaults, ...s })));

// ---------- arranque ----------
Promise.all([loadSettings(), detectSite()]).then(([s, site]) => {
  settings = s;
  currentSite = site;

  globalSwitch.checked = !!settings.enabled;
  view.classList.toggle('off', !settings.enabled);
  globalSwitch.addEventListener('change', () => {
    save('enabled', globalSwitch.checked);
    view.classList.toggle('off', !globalSwitch.checked);
  });

  if (currentSite) renderSite(currentSite);
  else renderList();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
});
