const { defaults, siteForHost } = self.STOP_SCROLL; // ver src/catalog.js
localize();

const host = new URLSearchParams(location.search).get('site') || '';
const site = /^[a-z0-9.-]+$/i.test(host) ? siteForHost(host) : null;
if (site) document.getElementById('site').textContent = host.replace(/^www\./, '');

const back = document.getElementById('back');
if (history.length > 1) back.addEventListener('click', () => history.back());
else back.hidden = true; // separador novo: não há página anterior

// Se o utilizador desbloquear o site no popup, volta a abri-lo.
if (site) {
  const blockKey = `${site.id}.${site.options[0].id}`;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    chrome.storage.sync.get(defaults, (s) => {
      if (!(s.enabled && s[site.id] && s[blockKey])) location.replace(`https://${host}/`);
    });
  });
}
