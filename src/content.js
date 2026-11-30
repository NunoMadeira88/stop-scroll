// Stop Scroll — content script.
// Cada site tem várias "funcionalidades" (uma por opção do popup). Cada uma pode ter:
//   css        → seletores a esconder
//   redirect   → para onde mandar quando se abre uma certa página
//   textRules  → esconder um bloco se tiver um destes textos (ex.: "Patrocinado")
//   run        → código a correr quando a página muda (devolve true quando já não precisa)
(() => {
  const { defaults: DEFAULTS, siteForHost } = self.STOP_SCROLL; // ver src/catalog.js

  const info = siteForHost(location.hostname);
  if (!info) return;

  const HIDDEN_ATTR = 'data-stop-scroll-hidden';
  const PAGE_ATTR = 'data-stop-scroll-page';
  const hide = (selectors) => selectors.join(',\n') + ' { display: none !important; }\n';

  // Textos que identificam conteúdo que não vem de quem segues, em todas as
  // línguas suportadas (a rede social pode estar numa língua diferente do browser).
  // Comparação exata, sem maiúsculas: o texto inteiro do elemento tem de ser igual.
  const WORDS = {
    ad: {
      en: ['sponsored', 'promoted'],
      pt: ['patrocinado', 'patrocinada', 'publicidade', 'promovido', 'promovida', 'anúncio'],
      es: ['patrocinado', 'patrocinada', 'publicidad', 'promocionado', 'promocionada', 'anuncio'],
      fr: ['sponsorisé', 'sponsorisée', 'publicité', 'promu', 'promue', 'post sponsorisé'],
      de: ['gesponsert', 'anzeige', 'werbung', 'beworben'],
      it: ['sponsorizzato', 'sponsorizzata', 'pubblicità', 'promosso', 'promossa', 'annuncio'],
    },
    suggested: {
      en: ['suggested for you', 'suggested', 'suggested posts', 'recommended for you', 'people you may know'],
      pt: ['sugestões para si', 'sugestões para ti', 'sugestões para você', 'sugerido para si', 'sugerido para ti',
        'sugerido para você', 'sugerido', 'sugerida', 'publicações sugeridas', 'recomendado para si',
        'recomendado para ti', 'recomendado para você', 'pessoas que talvez conheças', 'pessoas que talvez conheça',
        'pessoas que você talvez conheça'],
      es: ['sugerencias para ti', 'sugerido para ti', 'sugerido', 'sugerida', 'publicaciones sugeridas',
        'recomendado para ti', 'personas que quizá conozcas', 'personas que tal vez conozcas'],
      fr: ['suggestions pour vous', 'suggéré pour vous', 'suggéré', 'suggérée', 'publications suggérées',
        'recommandé pour vous', 'vous connaissez peut-être', 'personnes que vous pourriez connaître'],
      de: ['vorschläge für dich', 'für dich vorgeschlagen', 'vorgeschlagen', 'vorgeschlagene beiträge',
        'empfohlen für dich', 'personen, die du kennen könntest', 'leute, die du vielleicht kennst'],
      it: ['suggeriti per te', 'suggerimenti per te', 'suggerito per te', 'suggerito', 'suggerita', 'post suggeriti',
        'consigliati per te', 'persone che potresti conoscere'],
    },
    // Um botão "Seguir" num post do feed = é de alguém que não segues.
    follow: {
      en: ['follow', '+ follow', 'join', 'join group'],
      pt: ['seguir', '+ seguir', 'aderir', 'aderir ao grupo', 'participar', 'participar do grupo'],
      es: ['seguir', '+ seguir', 'unirse', 'unirte', 'unirse al grupo', 'unirte al grupo'],
      fr: ['suivre', '+ suivre', 'rejoindre', 'rejoindre le groupe'],
      de: ['folgen', '+ folgen', 'beitreten', 'gruppe beitreten'],
      it: ['segui', '+ segui', 'iscriviti', 'unisciti', 'unisciti al gruppo'],
    },
    whoToFollow: {
      en: ['who to follow', 'you might like', 'relevant people'],
      pt: ['quem seguir', 'talvez gostes', 'você pode gostar', 'pessoas relevantes'],
      es: ['a quién seguir', 'te puede gustar', 'personas relevantes'],
      fr: ['suggestions', 'vous pourriez aimer', 'personnes pertinentes'],
      de: ['wem folgen', 'das könnte dir gefallen', 'relevante personen'],
      it: ['chi seguire', 'potrebbe piacerti', 'persone pertinenti'],
    },
    reels: {
      en: ['reels', 'reels and short videos'],
      pt: ['reels e vídeos curtos', 'reels e vídeos de curta duração'],
      es: ['reels y videos cortos', 'reels y vídeos cortos'],
      fr: ['reels et vidéos courtes'],
      de: ['reels und kurze videos'],
      it: ['reel e video brevi', 'reel'],
    },
  };
  const words = (k) => [...new Set(Object.values(WORDS[k]).flat())];
  const AD = words('ad');
  // "Ad" sozinho só é rótulo de anúncio no X; noutros sites dava falsos positivos
  // (ex.: "Ad" + "ministração" em pedaços separados).
  const AD_X = [...AD, 'ad'];
  const SUGGESTED = words('suggested');
  const FOLLOW = words('follow');
  const WHO_TO_FOLLOW = words('whoToFollow');
  const REELS = words('reels');

  // aria-label do botão "Explorar" e do rótulo "Patrocinado" nas várias línguas
  const EXPLORE_ARIA = ['Explore', 'Explorar', 'Explorer', 'Entdecken', 'Esplora'];
  const SPONSORED_ARIA = ['Sponsored', 'Patrocinado', 'Publicidad', 'Sponsorisé', 'Gesponsert', 'Sponsorizzato'];

  const isHome = () => location.pathname === '/';
  const BLOCK = 'BLOCK';

  const SITES = {
    youtube: {
      // Cliques em links para páginas redirecionadas (logótipo → "/", Shorts…) vão
      // diretamente para o destino. Ver interceptLink().
      interceptLinks: true,
      shorts: {
        css: hide([
          'ytd-reel-shelf-renderer',
          'ytd-rich-shelf-renderer[is-shorts]',
          'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
          'ytd-rich-section-renderer:has(ytm-shorts-lockup-view-model)',
          'grid-shelf-view-model:has(ytm-shorts-lockup-view-model)',
          'ytm-shorts-lockup-view-model',
          'ytm-shorts-lockup-view-model-v2',
          'ytd-reel-item-renderer',
          'ytd-rich-item-renderer:has(a[href^="/shorts/"])',
          'ytd-video-renderer:has(a[href^="/shorts/"])',
          'ytd-grid-video-renderer:has(a[href^="/shorts/"])',
          'ytd-compact-video-renderer:has(a[href^="/shorts/"])',
          'yt-lockup-view-model:has(a[href^="/shorts/"])',
          'ytd-guide-entry-renderer:has(a[title="Shorts"])',
          'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
          'yt-tab-shape[tab-title="Shorts"]',
          'yt-chip-cloud-chip-renderer:has(yt-formatted-string[title="Shorts"])',
          'ytm-reel-shelf-renderer',
          'ytm-rich-section-renderer:has(ytm-reel-shelf-renderer)',
          'ytm-pivot-bar-item-renderer:has(.pivot-shorts)',
        ]),
        redirect({ pathname: p }) {
          const id = p.match(/^\/shorts\/([\w-]+)/);
          if (id) return `/watch?v=${id[1]}`; // abre o Short como vídeo normal, sem feed infinito
          if (/^\/shorts\/?$/.test(p)) return '/';
          const tab = p.match(/^(\/(?:@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+))\/shorts\/?$/);
          if (tab) return `${tab[1]}/videos`;
        },
      },
      home: {
        css: hide([
          'ytd-guide-entry-renderer:has(a[href="/"])',
          'ytd-mini-guide-entry-renderer:has(a[href="/"])',
        ]),
        redirect: ({ pathname: p }) => (p === '/' ? '/feed/subscriptions' : undefined),
      },
      related: {
        css: hide(['#related', 'ytd-watch-next-secondary-results-renderer']),
      },
      endscreen: {
        css: hide(['.ytp-endscreen-content', '.ytp-ce-element', '.ytp-fullscreen-grid', '.ytp-pause-overlay']),
      },
      autoplay: {
        // Desliga uma vez; o YouTube passa a lembrar-se.
        run() {
          const toggle = document.querySelector('.ytp-autonav-toggle-button');
          if (!toggle) return false;
          if (toggle.getAttribute('aria-checked') === 'true') toggle.click();
          return true;
        },
      },
      ads: {
        css: hide([
          'ytd-ad-slot-renderer',
          'ytd-rich-item-renderer:has(ytd-ad-slot-renderer)',
          'ytd-in-feed-ad-layout-renderer',
          'ytd-banner-promo-renderer',
          '#masthead-ad',
          'ytd-promoted-sparkles-web-renderer',
          'ytd-promoted-video-renderer',
          'ytd-search-pyv-renderer',
          'ytd-brand-video-singleton-renderer',
          'ytd-statement-banner-renderer',
          '#player-ads',
          'ytd-merch-shelf-renderer',
          'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
        ]),
      },
      explore: {
        css: hide([
          'ytd-search ytd-shelf-renderer',
          'ytd-search ytd-horizontal-card-list-renderer',
          'ytd-guide-section-renderer:has(a[href^="/feed/trending"])',
          'ytd-guide-section-renderer:has(a[href^="/feed/explore"])',
          'ytd-guide-section-renderer:has(a[href="/premium"])',
          'ytd-guide-section-renderer:has(a[href*="music.youtube.com"])',
        ]),
        redirect: ({ pathname: p }) =>
          /^\/(feed\/(trending|explore)|gaming)(\/|$)/.test(p) ? '/feed/subscriptions' : undefined,
      },
    },

    instagram: {
      // Etiqueta a página atual, para CSS que só se aplica em certas páginas
      page: ({ pathname: p }) => (p === '/' ? 'ig-home' : /^\/explore\/?$/.test(p) ? 'ig-explore' : ''),
      reels: {
        // Só o botão "Reels" do menu e o separador Reels dos perfis. Nada dentro de
        // publicações: os reels do feed são links "/reels/<id>/" que envolvem a
        // imagem, e escondê-los deixava o post sem foto.
        css: hide(['a[href="/reels/"]:not(article a)', 'a[href$="/reels/"]:not(article a)']),
        redirect({ pathname: p }) {
          const id = p.match(/^\/reels?\/([\w-]+)/);
          if (id) return `/p/${id[1]}/`; // mostra o reel como publicação, sem swipe
          if (/^\/reels\/?$/.test(p)) return '/';
          const tab = p.match(/^\/([\w.]+)\/reels\/?$/);
          if (tab) return `/${tab[1]}/`;
        },
      },
      following: {
        // Feed "A seguir": só contas que segues, por ordem cronológica
        redirect: ({ pathname: p, search }) =>
          p === '/' && !/variant=following/.test(search) ? '/?variant=following' : undefined,
      },
      ads: {
        textRules: [{ container: 'article', labels: AD }],
      },
      suggestions: {
        css: hide([
          // Bloco "Sugestões para si", só na página inicial e depois de os posts
          // carregarem (senão escondia o feed inteiro)
          'html[data-stop-scroll-page="ig-home"] main:has(article) div:has(a[href="/explore/people/"]):not(:has(article))',
        ]),
        redirect: ({ pathname: p }) => (/^\/explore\/people\/?$/.test(p) ? '/' : undefined),
        textRules: [
          { container: 'article', labels: SUGGESTED },
          { container: 'article', labels: FOLLOW, when: isHome },
        ],
      },
      explore: {
        css: hide([
          // Botão "Explorar" do computador. No telemóvel o mesmo link é o botão de
          // pesquisa (ícone "Pesquisar"), por isso esse fica.
          ...EXPLORE_ARIA.map((l) => `a[href="/explore/"]:has(svg[aria-label="${l}"])`),
          // Página Explorar: esconde a grelha e deixa a pesquisa
          'html[data-stop-scroll-page="ig-explore"] main a[href*="/p/"]',
          'html[data-stop-scroll-page="ig-explore"] main a[href*="/reel/"]',
          'html[data-stop-scroll-page="ig-explore"] main div:has(> a[href*="/p/"])',
          'html[data-stop-scroll-page="ig-explore"] main div:has(> a[href*="/reel/"])',
        ]),
      },
      threads: {
        css: hide(['a[href*="threads.net"]', 'a[href*="threads.com"]', 'a[href*="meta.ai"]']),
      },
    },

    facebook: {
      reels: {
        css: hide([
          'a[href^="/reel/"]',
          'a[href*="facebook.com/reel/"]',
          'a[href="/reels/"]',
          'a[href*="facebook.com/reels/"]',
          'div[data-pagelet^="FeedUnit"]:has(a[href*="/reel/"])',
          'div[role="article"]:has(a[href*="/reel/"])',
        ]),
        redirect: ({ pathname: p }) => (/^\/reels?(\/|$)/.test(p) ? '/' : undefined),
        textRules: [
          {
            container: 'div[role="feed"] > div, div[data-pagelet^="FeedUnit"]',
            labels: REELS,
          },
        ],
      },
      ads: {
        textRules: [
          {
            container: 'div[role="feed"] > div, div[data-pagelet^="FeedUnit"]',
            labels: AD,
            selectors: ['a[href*="/ads/about"]', ...SPONSORED_ARIA.map((l) => `[aria-label="${l}"]`)].join(', '),
          },
        ],
      },
      suggestions: {
        textRules: [
          { container: 'div[role="feed"] > div, div[data-pagelet^="FeedUnit"]', labels: SUGGESTED },
          { container: 'div[role="feed"] > div, div[data-pagelet^="FeedUnit"]', labels: FOLLOW, when: isHome },
        ],
      },
      sidebar: {
        css: hide(['div[role="complementary"]']),
      },
      tabs: {
        css: hide([
          'div[role="banner"] a[href*="/watch"]',
          'div[role="banner"] a[href*="/marketplace"]',
          'div[role="banner"] a[href*="/gaming"]',
          'div[role="navigation"] a[href*="/watch"]',
          'div[role="navigation"] a[href*="/marketplace"]',
          'div[role="navigation"] a[href*="/gaming"]',
        ]),
        redirect({ pathname: p, search }) {
          if (/^\/watch\/?$/.test(p) && !/[?&]v=/.test(search)) return '/';
          if (/^\/gaming(\/|$)/.test(p)) return '/';
        },
      },
    },

    x: {
      following: {
        // Muda do separador "Para ti" para "A seguir"
        run() {
          if (location.pathname !== '/home') return false;
          const tabs = document.querySelectorAll('[data-testid="primaryColumn"] [role="tablist"] [role="tab"]');
          if (tabs.length >= 2 && tabs[0].getAttribute('aria-selected') === 'true') tabs[1].click();
          return false; // continua a vigiar: o X pode voltar a "Para ti"
        },
      },
      ads: {
        textRules: [{ container: 'div[data-testid="cellInnerDiv"]', labels: AD_X }],
      },
      whotofollow: {
        css: hide([
          '[data-testid="sidebarColumn"]',
          '[data-testid="primaryColumn"] aside',
          'div[data-testid="cellInnerDiv"]:has(a[href^="/i/connect_people"])',
        ]),
        textRules: [
          {
            container: 'div[data-testid="cellInnerDiv"]',
            labels: WHO_TO_FOLLOW,
            selectors: '[data-testid="UserCell"]',
            when: () => location.pathname === '/home',
          },
        ],
      },
      explore: {
        css: hide([
          'a[data-testid="AppTabBar_Explore_Link"]',
          'a[href="/explore"]',
          'a[href="/i/grok"]',
          'a[href^="/i/premium"]',
          'a[href^="/i/verified"]',
          'a[href="/jobs"]',
        ]),
        redirect: ({ pathname: p }) => (/^\/explore(\/|$)/.test(p) ? '/home' : undefined),
      },
    },

    linkedin: {
      ads: {
        textRules: [
          {
            container: '.feed-shared-update-v2, div[data-urn^="urn:li:activity"], div[data-id^="urn:li:activity"]',
            labels: AD,
          },
        ],
      },
      suggestions: {
        textRules: [
          {
            container: '.feed-shared-update-v2, div[data-urn^="urn:li:activity"], div[data-id^="urn:li:activity"]',
            labels: [...SUGGESTED, ...FOLLOW],
            when: () => /^\/feed\/?$/.test(location.pathname),
          },
        ],
      },
      news: {
        css: hide(['aside.scaffold-layout__aside', '.ad-banner-container', '#feed-news-module', '.feed-follows-module']),
      },
    },

    snapchat: {
      spotlight: {
        css: hide(['a[href*="/spotlight"]']),
        redirect: ({ pathname: p }) => (/^\/spotlight(\/|$)/.test(p) ? BLOCK : undefined),
      },
    },

    tiktok: { block: { redirect: () => BLOCK } },
    kwai: { block: { redirect: () => BLOCK } },
  };

  const site = SITES[info.id];
  const features = info.options.map((o) => ({ id: o.id, ...site[o.id] }));

  // Regras de texto agrupadas por contentor (um id único cada): um só querySelectorAll
  // e uma só passagem pelos textos de cada bloco, seja qual for o número de regras.
  const MAX_LABEL = 40;
  const groups = new Map(); // contentor → [regras]
  let ruleCount = 0;
  for (const f of features) {
    for (const r of f.textRules || []) {
      if (!groups.has(r.container)) groups.set(r.container, []);
      groups.get(r.container).push({
        ...r,
        feature: f.id,
        id: ruleCount++,
        labels: new Set(r.labels.map((l) => l.toLowerCase())),
      });
    }
  }
  const ALL = [...groups.keys()].join(', '); // todos os contentores (para closest/matches)

  let settings = { ...DEFAULTS };
  let active = []; // funcionalidades ligadas neste momento
  let activeIds = new Set();
  let rulesOn = false; // alguma regra de texto ligada
  const runDone = new Set();

  const computeActive = () => {
    const siteOn = settings.enabled && settings[info.id];
    active = siteOn ? features.filter((f) => settings[`${info.id}.${f.id}`]) : [];
    activeIds = new Set(active.map((f) => f.id));
    rulesOn = active.some((f) => f.textRules && f.textRules.length);
  };

  // ---------- CSS ----------
  const style = document.createElement('style');
  style.id = 'stop-scroll-style';
  const applyCss = () => {
    let css = '';
    for (const f of active) {
      if (f.css) css += f.css;
      if (f.textRules) css += `[${HIDDEN_ATTR}="${f.id}"] { display: none !important; }\n`;
    }
    style.textContent = css;
    if (!style.isConnected) (document.head || document.documentElement).appendChild(style);
  };

  // ---------- Redirecionamentos ----------
  const go = (target) => {
    // Proteção contra ciclos: não repete o mesmo redirecionamento em 5 s
    try {
      const last = JSON.parse(sessionStorage.getItem('stopScrollLast') || 'null');
      if (last && last.target === target && Date.now() - last.at < 5000) return;
      sessionStorage.setItem('stopScrollLast', JSON.stringify({ target, at: Date.now() }));
    } catch (e) {
      /* sessionStorage indisponível */
    }
    if (target === BLOCK) {
      location.replace(
        chrome.runtime.getURL('blocked/blocked.html') + '?site=' + encodeURIComponent(location.hostname)
      );
    } else {
      location.replace(target);
    }
  };

  // Para onde redirecionar um endereço (ou undefined se pode ficar)
  const redirectFor = (loc) => {
    const here = loc.pathname + loc.search;
    for (const f of active) {
      const target = f.redirect && f.redirect(loc);
      if (target && target !== here) return target;
    }
  };

  // YouTube: enquanto carrega uma página por dentro (sem recarregar), não redirecionar.
  // Recarregar a meio cancela os pedidos em curso e o YouTube mostra a página
  // "Sem ligação à Internet". Limite de 5 s caso o fim da navegação nunca chegue.
  let spaBusyAt = 0;
  const spaBusy = () => Date.now() - spaBusyAt < 5000;

  let lastHref = '';
  const checkUrl = () => {
    if (spaBusy() || location.href === lastHref) return;
    lastHref = location.href;

    const page = active.length && site.page ? site.page(location) : '';
    if (page) document.documentElement.setAttribute(PAGE_ATTR, page);
    else document.documentElement.removeAttribute(PAGE_ATTR);

    const target = redirectFor(location);
    if (target) go(target);
  };

  // Links internos que iam dar a uma página redirecionada (ex.: logótipo do YouTube → "/").
  // Em vez de deixar o site começar a navegação e recarregar a meio, vai logo para o destino.
  const interceptLink = (e) => {
    if (!site.interceptLinks || !active.length || e.defaultPrevented) return;
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // novo separador: deixa
    const a = e.composedPath().find((n) => n.tagName === 'A' && n.href);
    if (!a || (a.target && a.target !== '_self')) return;
    let url;
    try {
      url = new URL(a.href, location.href);
    } catch (err) {
      return;
    }
    if (url.origin !== location.origin) return;
    const target = redirectFor(url);
    if (!target || target === BLOCK) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // Se já houver um link para o destino na página (ex.: "Subscrições" no menu),
    // clica nele e o site muda de página sem recarregar. Senão, carrega a página.
    const link = document.querySelector(`a[href="${CSS.escape(target)}"]`);
    if (link && link !== a) link.click();
    else location.assign(target);
  };

  // ---------- Esconder por texto (anúncios, sugestões…) ----------
  // Uma só passagem pelos textos do bloco para todas as regras do contentor; ganha a
  // primeira regra da lista. Percorre só os nós de texto (muito mais barato do que ler
  // o textContent de cada <span>). Rótulos partidos em várias letras (truque do
  // Facebook) são reconstruídos a partir do elemento que os agrupa.
  const matchRule = (root, rs) => {
    let best = rs.length;
    for (let i = 0; i < rs.length; i++) {
      if (rs[i].selectors && root.querySelector(rs[i].selectors)) {
        best = i;
        break;
      }
    }
    const test = (t) => {
      for (let i = 0; i < best; i++) {
        if (rs[i].labels.has(t)) {
          best = i;
          return;
        }
      }
    };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let lastGroup = null;
    for (let n = best > 0 && walker.nextNode(); n && best > 0; n = walker.nextNode()) {
      const d = n.data;
      if (d.length > MAX_LABEL + 10) continue;
      const t = d.trim().toLowerCase();
      if (!t) continue;
      test(t);
      if (t.length <= 3 && best > 0) {
        const group = n.parentElement && n.parentElement.parentElement;
        if (group && group !== lastGroup && group !== root && group.childElementCount <= MAX_LABEL) {
          lastGroup = group;
          const g = group.textContent.trim().toLowerCase();
          if (g.length <= MAX_LABEL) test(g);
        }
      }
    }
    return rs[best];
  };

  // Só se analisam os blocos que mudaram desde a última vez (vistos nas mutações).
  // Análise completa só no arranque, ao mudar de opções/página, ou se houver
  // mudanças demais acumuladas (ex.: separador em segundo plano).
  const MAX_PENDING = 2000;
  const touched = new Set(); // elementos onde entraram/saíram filhos
  const added = new Set(); // elementos acabados de entrar na página
  let fullScan = true;
  let lastSig = '';

  const onMutations = (records) => {
    if (rulesOn && !fullScan) {
      for (const r of records) {
        if (r.target.nodeType === 1) touched.add(r.target);
        for (const n of r.addedNodes) if (n.nodeType === 1) added.add(n);
      }
      if (touched.size + added.size > MAX_PENDING) {
        fullScan = true;
        touched.clear();
        added.clear();
      }
    }
    queueScan();
  };

  // Blocos afetados pelas mutações pendentes (o próprio bloco e os que o contêm)
  const dirtyBlocks = () => {
    const blocks = new Set();
    const up = (el) => {
      for (let c = el.closest(ALL); c && !blocks.has(c); c = c.parentElement && c.parentElement.closest(ALL)) {
        blocks.add(c);
      }
    };
    for (const n of touched) if (n.isConnected) up(n);
    for (const n of added) {
      if (!n.isConnected) continue;
      if (n.matches(ALL)) blocks.add(n);
      for (const c of n.querySelectorAll(ALL)) blocks.add(c);
    }
    touched.clear();
    added.clear();
    return blocks;
  };

  const scan = () => {
    // Regras que valem agora (opção ligada e, se tiver "when", na página certa)
    const now = [];
    for (const [container, list] of groups) {
      const rs = list.filter((r) => activeIds.has(r.feature) && (!r.when || r.when()));
      if (rs.length) now.push({ container, rs });
    }
    const sig = now.map((g) => g.rs.map((r) => r.id).join()).join('|');
    if (sig !== lastSig) {
      lastSig = sig;
      fullScan = true; // regras novas: rever tudo
    }

    let blocks = null;
    if (fullScan || !now.length) {
      fullScan = false;
      touched.clear();
      added.clear();
    } else {
      blocks = dirtyBlocks();
    }

    for (const { container, rs } of now) {
      const els = blocks ? [...blocks].filter((b) => b.matches(container)) : document.querySelectorAll(container);
      for (const el of els) {
        if (el.hasAttribute(HIDDEN_ATTR)) continue;
        const rule = matchRule(el, rs);
        if (rule) el.setAttribute(HIDDEN_ATTR, rule.feature);
      }
    }

    let finished = false;
    for (const f of active) {
      if (f.run && !runDone.has(f.id) && f.run()) {
        runDone.add(f.id);
        finished = true;
      }
    }
    if (finished) syncObserver();
  };

  // No máximo uma análise a cada 300 ms, e nenhuma em separadores em segundo plano.
  let scanTimer = 0;
  let scanPending = false;
  const queueScan = () => {
    if (document.hidden) {
      scanPending = true;
      return;
    }
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      scan();
    }, 300);
  };

  // Só vigia a página quando há alguma coisa para fazer nela.
  let observer = null;
  const needsObserver = () =>
    active.some((f) => (f.textRules && f.textRules.length) || (f.run && !runDone.has(f.id)));
  function syncObserver() {
    if (needsObserver()) {
      if (!observer) {
        fullScan = true; // não viu o que mudou enquanto esteve desligado
        observer = new MutationObserver(onMutations);
        observer.observe(document.documentElement, { childList: true, subtree: true });
      }
    } else if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  // ---------- Arranque e alterações de definições ----------
  const refresh = () => {
    computeActive();
    // Volta a mostrar o que foi escondido por opções que entretanto foram desligadas
    for (const el of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
      if (!activeIds.has(el.getAttribute(HIDDEN_ATTR))) el.removeAttribute(HIDDEN_ATTR);
    }
    fullScan = true;
    applyCss();
    lastHref = '';
    checkUrl();
    syncObserver();
    queueScan();
  };

  // CSS por omissão logo no início, para não haver "flash" antes de ler as definições
  computeActive();
  applyCss();

  chrome.storage.sync.get(DEFAULTS, (stored) => {
    settings = { ...DEFAULTS, ...stored };
    refresh();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    for (const [k, { newValue }] of Object.entries(changes)) {
      settings[k] = newValue === undefined ? DEFAULTS[k] : newValue;
    }
    refresh();
  });

  // Estes sites são SPAs: o URL muda sem recarregar a página. Verifica logo a
  // seguir a cliques e ao botão "voltar"; o temporizador é só uma rede de
  // segurança e fica parado nos separadores em segundo plano.
  const checkSoon = () => {
    setTimeout(checkUrl, 100);
    setTimeout(checkUrl, 500);
  };
  document.addEventListener('click', checkSoon, { capture: true, passive: true });
  window.addEventListener('popstate', checkUrl);
  window.addEventListener('click', interceptLink, { capture: true }); // antes dos handlers do site
  document.addEventListener('yt-navigate-start', () => {
    spaBusyAt = Date.now();
  });
  document.addEventListener('yt-navigate-finish', () => {
    spaBusyAt = 0;
    checkUrl();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    checkUrl();
    if (scanPending) {
      scanPending = false;
      queueScan();
    }
  });
  setInterval(() => {
    if (!document.hidden) checkUrl();
  }, 1000);
})();
