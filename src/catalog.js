// Catálogo partilhado pelo content script, pelo popup e pela página de bloqueio:
// que sites existem, que opções tem cada um e o valor por omissão de cada opção.
// Os textos de cada opção estão em _locales/<língua>/messages.json, com as chaves
//   opt_<site>_<opção>        → nome da opção
//   opt_<site>_<opção>_hint   → explicação (opcional)
//
// Chaves guardadas em storage.sync:
//   enabled             → extensão ligada/desligada
//   <site>              → site ligado/desligado (ex.: "youtube")
//   <site>.<opção>      → opção ligada/desligada (ex.: "youtube.shorts")
(() => {
  const sites = [
    {
      id: 'youtube',
      name: 'YouTube',
      match: '(^|\\.)youtube\\.com$',
      options: [
        { id: 'shorts' },
        { id: 'home' },
        { id: 'related', default: false },
        { id: 'endscreen' },
        { id: 'autoplay' },
        { id: 'ads' },
        { id: 'explore' },
      ],
    },
    {
      id: 'instagram',
      name: 'Instagram',
      match: '(^|\\.)instagram\\.com$',
      options: [
        { id: 'reels' },
        { id: 'following' },
        { id: 'ads' },
        { id: 'suggestions' },
        { id: 'explore' },
        { id: 'threads' },
      ],
    },
    {
      id: 'facebook',
      name: 'Facebook',
      match: '(^|\\.)facebook\\.com$',
      options: [
        { id: 'reels' },
        { id: 'ads' },
        { id: 'suggestions' },
        { id: 'sidebar' },
        { id: 'tabs' },
      ],
    },
    {
      id: 'x',
      name: 'X / Twitter',
      match: '(^|\\.)(x|twitter)\\.com$',
      options: [
        { id: 'following' },
        { id: 'ads' },
        { id: 'whotofollow' },
        { id: 'explore' },
      ],
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      match: '(^|\\.)linkedin\\.com$',
      options: [
        { id: 'ads' },
        { id: 'suggestions' },
        { id: 'news' },
      ],
    },
    {
      id: 'snapchat',
      name: 'Snapchat',
      match: '(^|\\.)snapchat\\.com$',
      options: [{ id: 'spotlight' }],
    },
    {
      id: 'tiktok',
      name: 'TikTok',
      match: '(^|\\.)tiktok\\.com$',
      options: [{ id: 'block' }],
    },
    {
      id: 'kwai',
      name: 'Kwai',
      match: '(^|\\.)kwai\\.com$',
      options: [{ id: 'block' }],
    },
  ];

  const defaults = { enabled: true };
  for (const s of sites) {
    defaults[s.id] = true;
    for (const o of s.options) defaults[`${s.id}.${o.id}`] = o.default !== false;
  }

  const siteForHost = (host) => sites.find((s) => new RegExp(s.match).test(host || ''));

  self.STOP_SCROLL = Object.freeze({ sites, defaults: Object.freeze(defaults), siteForHost });
})();
