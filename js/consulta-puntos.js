/* ==========================================================================
   MÓDULO DE CONSULTA DE PUNTOS, VOZ, ASISTENTE Y RECOMENDADOR (V1 + V3)
   ========================================================================== */

(() => {
  const searchInput = document.getElementById("buscar-punto");
  const categoryFilter = document.getElementById("filtro-categoria");
  const resultStatus = document.getElementById("estado-consulta");
  const noResultsMessage = document.getElementById("sin-resultados");
  const mapButton = document.getElementById("mostrar-mapa");
  const mapFigure = document.getElementById("mapa-puntos");
  const waterPoints = Array.from(document.querySelectorAll(".respuesta[data-categoria]"));

  if (
    !(searchInput instanceof HTMLInputElement) ||
    !(categoryFilter instanceof HTMLSelectElement) ||
    !(resultStatus instanceof HTMLElement) ||
    !(noResultsMessage instanceof HTMLElement) ||
    !(mapButton instanceof HTMLButtonElement) ||
    !(mapFigure instanceof HTMLElement) ||
    waterPoints.length === 0
  ) {
    return;
  }

  function normalizeText(text) {
    return text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es");
  }

  function updateResults() {
    const searchTerm = normalizeText(searchInput.value.trim());
    const selectedCategory = categoryFilter.value;
    let visibleCount = 0;

    waterPoints.forEach((point) => {
      const matchesCategory =
        selectedCategory === "todos" || point.dataset.categoria === selectedCategory;
      const matchesSearch = normalizeText(point.textContent).includes(searchTerm);
      const isVisible = matchesCategory && matchesSearch;

      point.hidden = !isVisible;
      if (isVisible) visibleCount += 1;
    });

    noResultsMessage.hidden = visibleCount > 0;
    resultStatus.textContent = `Se encontraron ${visibleCount} ${
      visibleCount === 1 ? "punto" : "puntos"
    }. Información de demostración.`;

    mapButton.hidden = selectedCategory !== "dispensador";
    if (mapButton.hidden) {
      mapFigure.hidden = true;
      mapButton.setAttribute("aria-expanded", "false");
      mapButton.textContent = "Ver mapa de dispensadores";
    }
  }

  searchInput.addEventListener("input", updateResults);
  categoryFilter.addEventListener("change", updateResults);
  mapButton.addEventListener("click", () => {
    const showMap = mapFigure.hidden;
    mapFigure.hidden = !showMap;
    mapButton.setAttribute("aria-expanded", String(showMap));
    mapButton.textContent = showMap ? "Ocultar mapa" : "Ver mapa de dispensadores";
  });
  updateResults();

  // === RECONOCIMIENTO DE VOZ EN BÚSQUEDA DE PUNTOS (V3) ===
  const voiceBtn = document.getElementById("btn-voz-busqueda");
  const voiceStatus = document.getElementById("estado-voz-busqueda");
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (voiceBtn && voiceStatus) {
    if (!SpeechRecognition) {
      voiceBtn.disabled = true;
      voiceStatus.textContent = "Tu navegador no soporta dictado por voz. Usa el buscador de texto.";
    } else {
      const recognition = new SpeechRecognition();
      recognition.lang = "es-PE";
      recognition.interimResults = false;
      let escuchando = false;

      window.detenerVozConsulta = () => {
        if (escuchando) recognition.stop();
      };

      voiceBtn.addEventListener("click", () => {
        if (escuchando) {
          recognition.stop();
          return;
        }
        if (window.detenerVozReporte) window.detenerVozReporte();
        if (window.detenerVozGlobal) window.detenerVozGlobal();

        escuchando = true;
        voiceBtn.classList.add("escuchando");
        voiceBtn.setAttribute("aria-pressed", "true");
        voiceBtn.textContent = "⏹ Escuchando...";
        voiceStatus.textContent = "Habla ahora (ej. 'Campus Central' o 'fuga')...";
        recognition.start();
      });

      recognition.onresult = (event) => {
        const transcripcion = event.results[0][0].transcript;
        searchInput.value = transcripcion;
        updateResults();
        voiceStatus.textContent = `Escuché: "${transcripcion}". Puedes editar el texto si deseas.`;
      };

      recognition.onerror = (event) => {
        voiceStatus.textContent =
          event.error === "not-allowed"
            ? "Permiso de micrófono denegado. Usa el teclado."
            : "No se pudo captar audio. Verifica el micrófono o escribe manualmente.";
      };

      recognition.onend = () => {
        escuchando = false;
        voiceBtn.classList.remove("escuchando");
        voiceBtn.setAttribute("aria-pressed", "false");
        voiceBtn.textContent = "🎤 Dictar";
      };
    }
  }

  // === ASISTENTE DE ORIENTACIÓN HÍDRICA (V3) ===
  const respAsistente = document.getElementById("respuesta-asistente");
  const btnLimpiarAsistente = document.getElementById("limpiar-asistente");
  const preguntasBtns = document.querySelectorAll(".btn-pregunta");

  const guiasAsistente = {
    beber: "El punto HD-01 (Dispensador Campus Central) cuenta con filtración y control bacteriológico al día. Puedes filtrar por 'Dispensadores públicos' arriba.",
    hervir: "El Tanque Comunitario Sector 3 (HD-02) almacena agua no tratada; por seguridad sanitaria debe hervirse antes de consumirse.",
    fuga: "Dirígete a la sección 'Reportar Fuga', elige 'Fuga de agua' en el formulario e indica o dicta la ubicación exacta para alertar a la cuadrilla."
  };

  if (respAsistente && preguntasBtns.length > 0) {
    preguntasBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const tema = btn.dataset.tema;
        respAsistente.textContent = guiasAsistente[tema] || "Consulta no disponible.";
      });
    });

    if (btnLimpiarAsistente) {
      btnLimpiarAsistente.addEventListener("click", () => {
        respAsistente.textContent = "Elige una consulta arriba y te indicaré qué hacer en la plataforma.";
      });
    }
  }

  // === RECOMENDACIONES PERSONALIZADAS (V3) ===
  const prefSelect = document.getElementById("preferencia-usuario");
  const motivoRec = document.getElementById("motivo-recomendacion");

  const mapaPreferencias = {
    consumo: {
      categoria: "dispensador",
      motivo: "Recomendado porque HD-01 ofrece agua filtrada con control bacteriológico vigente."
    },
    reserva: {
      categoria: "tanque",
      motivo: "Recomendado porque HD-02 muestra el nivel de reserva comunitaria (85 %) y alerta de hervido."
    },
    incidencia: {
      categoria: "red",
      motivo: "Recomendado porque HD-03 registra incidencias activas en la red vecinal."
    }
  };

  if (prefSelect && motivoRec) {
    prefSelect.addEventListener("change", () => {
      const val = prefSelect.value;
      waterPoints.forEach((p) => p.classList.remove("recomendado"));

      if (val === "ninguna") {
        categoryFilter.value = "todos";
        motivoRec.textContent = "";
        updateResults();
        return;
      }

      const rec = mapaPreferencias[val];
      categoryFilter.value = rec.categoria;
      updateResults();
      motivoRec.textContent = rec.motivo;

      waterPoints.forEach((p) => {
        if (p.dataset.categoria === rec.categoria) {
          p.classList.add("recomendado");
        }
      });
    });
  }
})();