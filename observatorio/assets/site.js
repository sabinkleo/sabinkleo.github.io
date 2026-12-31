(() => {
  "use strict";

  const storageKey = "vertice.observatorio.favoritos.v1";
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return new Set(Array.isArray(data) ? data.filter(value => typeof value === "string" && slugPattern.test(value)) : []);
    } catch {
      return new Set();
    }
  }
  // Forward only tags generated for this edition and an exact known channel pair.
  const tool = document.querySelector("a[data-campaign]");
  if (tool) {
    const tags = new URLSearchParams(window.location.search);
    const source = tags.get("utm_source");
    const medium = tags.get("utm_medium");
    const channels = JSON.parse(tool.dataset.channels);
    const unique = ["utm_source", "utm_medium", "utm_campaign"].every(key => tags.getAll(key).length === 1);
    if (unique && tags.get("utm_campaign") === tool.dataset.campaign && Object.hasOwn(channels, source) && channels[source] === medium) {
      const destination = new URL(tool.href);
      destination.searchParams.set("utm_source", source);
      destination.searchParams.set("utm_medium", medium);
      tool.href = destination.href;
    }
  }
  // Build contextual article navigation from the published sections, without
  // sending article contents or visitor input to a remote service.
  const article = document.querySelector("main article");
  const sidebar = article?.querySelector(".file");
  const sections = [...(article?.querySelectorAll(".prose > section") || [])];
  if (sidebar && sections.length) {
    const nav = document.createElement("nav");
    nav.className = "article-navigation";
    nav.setAttribute("aria-label", document.documentElement.lang === "en" ? "In this article" : "Nesta matéria");
    const title = document.createElement("h2");
    title.textContent = document.documentElement.lang === "en" ? "In this article" : "Nesta matéria";
    const list = document.createElement("ol");
    for (const [index, section] of sections.entries()) {
      const heading = section.querySelector("h2");
      if (!heading) continue;
      if (!section.id) {
        let id = "materia-secao-" + (index + 1);
        while (document.getElementById(id)) id += "-x";
        section.id = id;
      }
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#" + section.id;
      link.textContent = heading.textContent;
      item.append(link);
      list.append(item);
    }
    nav.append(title, list);
    sidebar.append(nav);
  }

  // Editorial excerpts are selected locally; no remote assistant request.
  const slug = location.pathname.match(/^\/(?:observatorio|en\/observatory)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/)?.[1];
  const en = document.documentElement.lang === 'en';
  const tr = (english, portuguese) => en ? english : portuguese;
  if (article && slug && article.querySelector(".storyhead") && article.querySelector(".prose")) {
    const panel = document.createElement("section");
    panel.className = "article-assistant";
    panel.setAttribute("aria-labelledby", "article-assistant-title");
    const title = document.createElement("h2");
    title.id = "article-assistant-title";
    title.textContent = tr("Article guide","Guia da matéria");
    const note = document.createElement("p");
    note.textContent = tr("Explore published editorial excerpts.","Explore trechos editoriais publicados.");
    const actions = document.createElement("div");
    actions.className = "article-questions";
    const output = document.createElement("div");
    output.className = "article-answer";
    output.setAttribute("role","status");
    output.setAttribute("aria-live","polite");
    output.hidden = true;
    const modes = [
      ["summary",tr("Read the summary","Leia o resumo")],
      ["explain",tr("Read the explanation","Leia a explicação")],
      ["risks",tr("What are the limitations?","Quais são as limitações?")],
      ["actions",tr("What should I do next?","O que fazer agora?")]
    ];
    function ask(mode, button) {
      for (const b of actions.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
      output.hidden = false;
      output.dataset.source = 'editorial';
      const prose = article.querySelector('.prose');
      const headings = {summary:0,explain:0,risks:3,actions:2};
      const selected = [...prose.querySelectorAll(':scope > section')][headings[mode]];
      const excerpt = mode === 'summary' ? article.querySelector('.storyhead .intro')?.textContent : selected?.innerText;
      output.textContent = tr('Editorial excerpt:', 'Trecho editorial:') + '\n\n' + (excerpt?.trim() || tr('Read the published article below.','Leia a matéria publicada abaixo.'));
    }
    for (const [mode,label] of modes) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-pressed","false");
      button.dataset.articleMode = mode;
      button.addEventListener("click",()=>ask(mode,button));
      actions.append(button);
    }
    panel.append(title,note,actions,output);
    article.querySelector(".storyhead").after(panel);
  }

  let favorites = restore();
  const buttons = [...document.querySelectorAll("[data-save]")];
  const form = document.querySelector("#filtros");
  const cards = [...document.querySelectorAll("[data-card]")];
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

  function updateFilter() {
    if (!form) return;
    const filters = form.elements;
    const terms = normalize(filters.busca.value).trim().split(/\s+/);
    let count = 0;
    for (const card of cards) {
      const text = normalize(card.dataset.search);
      const matches = terms.every(term => text.includes(term)) &&
        (!filters.categoria.value || filters.categoria.value === card.dataset.category) &&
        (!filters.setor.value || filters.setor.value === card.dataset.sector) &&
        (!filters.salvas.checked || favorites.has(card.dataset.card));
      card.hidden = !matches;
      if (matches) count++;
    }
    document.querySelector("#contagem").textContent = count === 1 ? "1 matéria" : count + " matérias";
    document.querySelector("#sem-resultados").hidden = count > 0 || cards.length === 0;
  }

  function refresh() {
    for (const button of buttons) {
      const saved = favorites.has(button.dataset.save);
      button.setAttribute("aria-pressed", String(saved));
      button.querySelector("[aria-hidden]").textContent = saved ? "★" : "☆";
      button.querySelector("[data-label]").textContent = saved ? "Salvo" : "Salvar";
      button.hidden = false;
    }
    updateFilter();
  }

  const saveError = document.createElement("p");
  saveError.setAttribute("role", "status");
  saveError.hidden = true;
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const slug = button.dataset.save;
      const next = new Set(favorites);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...next]));
      } catch {
        button.after(saveError);
        saveError.hidden = false;
        saveError.textContent = tr("Could not update favorites. Check browser storage.",
          "Não foi possível atualizar os favoritos. Confira o armazenamento do navegador.");
        return;
      }
      saveError.hidden = true;
      favorites = next;
      refresh();
      if (button.closest("[hidden]") && form) form.elements.salvas.focus();
    });
  }
  window.addEventListener("storage", event => {
    if (event.key === storageKey || event.key === null) {
      favorites = restore();
      refresh();
    }
  });
  // Back/forward navigation can restore a frozen page with an outdated list.
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      favorites = restore();
      refresh();
    }
  });
  if (form && cards.length) {
    form.hidden = false;
    form.addEventListener("input", updateFilter);
    form.addEventListener("change", updateFilter);
    form.addEventListener("submit", event => event.preventDefault());
    const clear = document.querySelector("#limpar");
    form.after(clear);
    const showClear = () => {
      const {busca, categoria, setor, salvas} = form.elements;
      clear.hidden = !(busca.value || categoria.value || setor.value || salvas.checked);
    };
    form.addEventListener("input", showClear);
    form.addEventListener("change", showClear);
    window.addEventListener("pageshow", showClear);
    showClear();
    clear.addEventListener("click", () => {
      form.reset();
      showClear();
      updateFilter();
      form.elements.busca.focus();
    });
  }
  refresh();
})();
