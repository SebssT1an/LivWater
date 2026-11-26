/* ==========================================================================
   WIDGET FLOTANTE GLOBAL DE BÚSQUEDA Y NAVEGACIÓN POR VOZ - LIVWATER (V2)
   ========================================================================== */

(() => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  const pageIndex = [
    {
      title: "Inicio",
      url: "index.html#inicio",
      summary: "Página principal y bienvenida de LIVWater",
      keywords: ["inicio", "principal", "home", "portada", "livwater"]
    },
    {
      title: "Nosotros",
      url: "index.html#nosotros",
      summary: "Información del equipo y propósito del proyecto",
      keywords: ["nosotros", "quienes somos", "quiénes somos", "equipo", "mision", "misión", "vision", "visión"]
    },
    {
      title: "Servicios",
      url: "index.html#servicios",
      summary: "Servicios disponibles dentro de Resolver",
      keywords: ["servicio", "servicios", "resolver", "ayuda"]
    },
    {
      title: "Proyectos",
      url: "index.html#proyectos",
      summary: "Proyectos e iniciativas de agua y acopio",
      keywords: ["proyecto", "proyectos", "iniciativa", "agua"]
    },
    {
      title: "Consultar Puntos",
      url: "index.html#orientador",
      summary: "Orientador para ubicar o consultar puntos hídricos",
      keywords: ["punto", "puntos", "consultar puntos", "orientador", "acopio", "lugar", "ubicacion", "ubicación", "mapa"]
    },
    {
      title: "Reportar Fuga",
      url: "index.html#contacto",
      summary: "Formulario multimodal para reportar fugas",
      keywords: ["fuga", "fugas", "reportar fuga", "reportar", "contacto", "denunciar", "aviso"]
    },
    {
      title: "Video y guía",
      url: "recursos.html",
      summary: "Videos, guías y recursos informativos",
      keywords: ["video", "videos", "guia", "guía", "guias", "guías", "recurso", "recursos", "tutorial", "material"]
    },
    {
      title: "Confirmación",
      url: "confirmacion.html",
      summary: "Pantalla de confirmación y comprobante",
      keywords: ["confirmacion", "confirmación", "confirmar", "comprobante", "enviado", "registro"]
    }
  ];

  function normalizeText(text) {
    return (text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s#]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cleanSearchQuery(raw) {
    return normalizeText(raw)
      .replace(/^(buscar|busca|buscame|búscame|encontrar|encuentra|ir a|llevar a|abrir|mostrar|muestra)\s+/i, "")
      .trim();
  }

  function speak(text) {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "es-PE";
      window.speechSynthesis.speak(utterance);
    }
  }

  function searchRoutes(query) {
    const q = cleanSearchQuery(query);
    if (!q) return [];

    const terms = q.split(" ").filter(Boolean);

    return pageIndex
      .map((item) => {
        const haystack = normalizeText(
          `${item.title} ${item.summary} ${item.keywords.join(" ")}`
        );
        let score = 0;

        if (haystack.includes(q)) score += 10;
        for (const term of terms) {
          if (haystack.includes(term)) score += 3;
        }

        return { ...item, score, kind: "route" };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  function searchCurrentPageDOM(query) {
    const q = cleanSearchQuery(query);
    if (!q) return [];

    const terms = q.split(" ").filter(Boolean);
    const candidates = Array.from(
      document.querySelectorAll("main section, section, article, h1, h2, h3, h4, p, li, a, label")
    ).filter((el) => !el.closest(".voice-search-widget"));

    const results = [];
    const seenTexts = new Set();

    for (const el of candidates) {
      if (el.children.length > 4 && !["SECTION", "ARTICLE"].includes(el.tagName)) {
        continue;
      }
      const text = (el.innerText || "").trim();
      if (!text || text.length < 3 || text.length > 220) continue;

      const norm = normalizeText(text);
      if (seenTexts.has(norm)) continue;

      let score = 0;
      if (norm.includes(q)) score += 6;
      for (const term of terms) {
        if (term.length >= 3 && norm.includes(term)) score += 2;
      }

      if (score > 0) {
        seenTexts.add(norm);
        const anchor = el.closest("[id]") || el;
        results.push({
          title: text.slice(0, 70) + (text.length > 70 ? "..." : ""),
          summary: "Coincidencia en esta página",
          element: anchor,
          score,
          kind: "dom"
        });
      }
      if (results.length >= 5) break;
    }

    return results.sort((a, b) => b.score - a.score);
  }

  function createSearchUI() {
    const wrapper = document.createElement("div");
    wrapper.className = "voice-search-widget";
    wrapper.innerHTML = `
      <div class="vsearch-panel" id="vsearch-panel" hidden>
        <div class="vsearch-bar">
          <input
            type="search"
            id="vsearch-input"
            class="vsearch-input"
            placeholder="Buscar por voz o texto (ej. fugas, puntos, guía)..."
            aria-label="Buscar en el sitio"
          />
          <button type="button" id="vsearch-mic" class="vsearch-mic" aria-pressed="false" aria-label="Buscar por voz">
            🎤
          </button>
        </div>
        <div id="vsearch-status" class="vsearch-status" role="status" aria-live="polite"></div>
        <ul id="vsearch-results" class="vsearch-results"></ul>
      </div>
      <button type="button" id="vsearch-toggle" class="vsearch-fab" aria-expanded="false" aria-label="Abrir buscador por voz">
        🔍 Voz
      </button>
    `;
    document.body.appendChild(wrapper);

    const style = document.createElement("style");
    style.textContent = `
      .voice-search-widget {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 10px;
        font-family: inherit;
      }
      .vsearch-fab {
        padding: 12px 18px;
        border: none;
        border-radius: 999px;
        background: #0284c7;
        color: #fff;
        font-size: 0.95rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22);
      }
      .vsearch-fab:hover {
        background: #0369a1;
      }
      .vsearch-panel {
        width: min(340px, calc(100vw - 32px));
        background: #ffffff;
        color: #111827;
        border-radius: 12px;
        padding: 12px;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
        border: 1px solid #bae6fd;
      }
      .vsearch-bar {
        display: flex;
        gap: 6px;
      }
      .vsearch-input {
        flex: 1;
        padding: 8px 10px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        font-size: 0.9rem;
      }
      .vsearch-mic {
        padding: 8px 12px;
        border: none;
        border-radius: 8px;
        background: #0284c7;
        color: #fff;
        cursor: pointer;
        font-size: 1rem;
      }
      .vsearch-mic[aria-pressed="true"] {
        background: #dc2626;
      }
      .vsearch-status {
        margin-top: 8px;
        font-size: 0.8rem;
        color: #4b5563;
      }
      .vsearch-results {
        list-style: none;
        margin: 8px 0 0;
        padding: 0;
        max-height: 220px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .vsearch-item {
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        padding: 8px 10px;
        cursor: pointer;
        background: #f9fafb;
        text-align: left;
      }
      .vsearch-item:hover {
        background: #f0f9ff;
        border-color: #7dd3fc;
      }
      .vsearch-item-title {
        display: block;
        font-weight: 600;
        font-size: 0.88rem;
        color: #0f172a;
      }
      .vsearch-item-sub {
        display: block;
        font-size: 0.76rem;
        color: #64748b;
      }
    `;
    document.head.appendChild(style);

    return {
      toggleBtn: document.getElementById("vsearch-toggle"),
      panel: document.getElementById("vsearch-panel"),
      input: document.getElementById("vsearch-input"),
      micBtn: document.getElementById("vsearch-mic"),
      status: document.getElementById("vsearch-status"),
      resultsList: document.getElementById("vsearch-results")
    };
  }

  function initWidget() {
    const ui = createSearchUI();

    function renderResults(rawQuery, autoOpenSingle = false) {
      const cleaned = cleanSearchQuery(rawQuery);
      ui.resultsList.innerHTML = "";

      if (!cleaned) {
        ui.status.textContent = "Escribe o dicta qué deseas buscar.";
        return;
      }

      const routeMatches = searchRoutes(cleaned);
      const domMatches = searchCurrentPageDOM(cleaned);
      const combined = [...routeMatches, ...domMatches];

      if (combined.length === 0) {
        ui.status.textContent = `Sin resultados para "${rawQuery}".`;
        speak(`No encontré resultados para ${rawQuery}`);
        return;
      }

      ui.status.textContent = `Resultados para "${rawQuery}" (${combined.length}):`;

      for (const item of combined) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "vsearch-item";
        btn.style.width = "100%";
        btn.innerHTML = `
          <span class="vsearch-item-title">${item.title}</span>
          <span class="vsearch-item-sub">${item.summary}</span>
        `;
        btn.addEventListener("click", () => {
          if (item.kind === "route") {
            speak(`Abriendo ${item.title}`);
            window.location.href = item.url;
          } else if (item.element) {
            speak(`Mostrando ${item.title}`);
            item.element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        });
        li.appendChild(btn);
        ui.resultsList.appendChild(li);
      }

      if (autoOpenSingle && routeMatches.length === 1) {
        speak(`Yendo a ${routeMatches[0].title}`);
        window.location.href = routeMatches[0].url;
      } else {
        speak(`Encontré ${combined.length} resultados para ${rawQuery}`);
      }
    }

    ui.toggleBtn.addEventListener("click", () => {
      const isOpen = !ui.panel.hidden;
      ui.panel.hidden = isOpen;
      ui.toggleBtn.setAttribute("aria-expanded", String(!isOpen));
      if (!isOpen) ui.input.focus();
    });

    ui.input.addEventListener("input", () => {
      renderResults(ui.input.value, false);
    });

    if (!SpeechRecognition) {
      ui.micBtn.disabled = true;
      ui.status.textContent = "Voz no compatible en este navegador; usa el campo de texto.";
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "es-PE";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    let listening = false;

    window.detenerVozGlobal = () => {
      if (listening) recognition.stop();
    };

    ui.micBtn.addEventListener("click", () => {
      ui.panel.hidden = false;
      ui.toggleBtn.setAttribute("aria-expanded", "true");
      if (listening) {
        recognition.stop();
        return;
      }
      if (window.detenerVozConsulta) window.detenerVozConsulta();
      if (window.detenerVozReporte) window.detenerVozReporte();
      try {
        recognition.start();
      } catch (_) {}
    });

    recognition.addEventListener("start", () => {
      listening = true;
      ui.micBtn.setAttribute("aria-pressed", "true");
      ui.status.textContent = "Escuchando tu búsqueda...";
    });

    recognition.addEventListener("result", (event) => {
      const spoken = event.results[0][0].transcript;
      ui.input.value = spoken;
      renderResults(spoken, true);
    });

    recognition.addEventListener("error", (event) => {
      ui.status.textContent =
        event.error === "not-allowed"
          ? "Permiso de micrófono denegado."
          : `Error de voz: ${event.error}`;
    });

    recognition.addEventListener("end", () => {
      listening = false;
      ui.micBtn.setAttribute("aria-pressed", "false");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWidget);
  } else {
    initWidget();
  }
})();