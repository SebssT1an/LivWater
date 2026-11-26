/* ==========================================================================
   MÓDULO DE REPORTE MULTIMODAL (VOZ + IMAGEN) - LIVWATER (V1)
   Aplica principios HAI: Control del usuario, Transparencia y Recuperación.
   ========================================================================== */

(() => {
  const btnVoz = document.getElementById("btn-voz");
  const btnRegrabar = document.getElementById("btn-regrabar");
  const btnLimpiarTexto = document.getElementById("btn-limpiar-texto");
  const estadoVoz = document.getElementById("estado-voz");
  const campoDetalle = document.getElementById("detalle");

  const inputFoto = document.getElementById("foto-incidencia");
  const contenedorPreview = document.getElementById("contenedor-preview");
  const imgPreview = document.getElementById("img-preview");
  const nombreArchivo = document.getElementById("nombre-archivo");
  const btnQuitarFoto = document.getElementById("btn-quitar-foto");
  const formReporte = document.getElementById("form-reporte-multimodal");

  // 1. RECONOCIMIENTO DE VOZ (Web Speech API)
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let estaGrabando = false;

  function actualizarBotonesEdicion() {
    if (!campoDetalle || !btnLimpiarTexto || !btnRegrabar) return;
    const tieneTexto = campoDetalle.value.trim().length > 0;
    btnLimpiarTexto.hidden = !tieneTexto;
    btnRegrabar.hidden = !tieneTexto || !SpeechRecognition;
  }

  if (SpeechRecognition && btnVoz && campoDetalle) {
    recognition = new SpeechRecognition();
    recognition.lang = "es-PE";
    recognition.continuous = false;
    recognition.interimResults = true;

    let textoPrevio = "";

    window.detenerVozReporte = () => {
      if (estaGrabando) recognition.stop();
    };

    recognition.onstart = () => {
      estaGrabando = true;
      textoPrevio = campoDetalle.value.trim();
      btnVoz.textContent = "⏹️ Detener dictado";
      btnVoz.classList.add("activo");
      btnVoz.setAttribute("aria-pressed", "true");
      estadoVoz.textContent = "Escuchando...";
      estadoVoz.className = "badge-estado grabando";
    };

    recognition.onresult = (event) => {
      let transcripcionActual = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcripcionActual += event.results[i][0].transcript;
      }
      const separador = textoPrevio ? " " : "";
      campoDetalle.value = `${textoPrevio}${separador}${transcripcionActual}`.slice(0, 240);
      actualizarBotonesEdicion();
    };

    recognition.onerror = (event) => {
      estaGrabando = false;
      btnVoz.textContent = "🎙️ Dictar por voz";
      btnVoz.classList.remove("activo");
      btnVoz.setAttribute("aria-pressed", "false");

      const mensajesError = {
        "not-allowed": "Permiso de micrófono denegado. Puedes escribir manualmente.",
        "no-speech": "No se detectó voz. Intenta hablar más cerca o escribe.",
        "network": "Error de red al transcribir. Usa el teclado."
      };
      estadoVoz.textContent = mensajesError[event.error] || "No se pudo transcribir. Usa el teclado.";
      estadoVoz.className = "badge-estado error";
    };

    recognition.onend = () => {
      estaGrabando = false;
      btnVoz.textContent = "🎙️ Dictar por voz";
      btnVoz.classList.remove("activo");
      btnVoz.setAttribute("aria-pressed", "false");
      if (!estadoVoz.classList.contains("error")) {
        estadoVoz.textContent = "Transcripción lista para revisar";
        estadoVoz.className = "badge-estado";
      }
      actualizarBotonesEdicion();
    };

    btnVoz.addEventListener("click", () => {
      if (estaGrabando) {
        recognition.stop();
      } else {
        if (window.detenerVozConsulta) window.detenerVozConsulta();
        if (window.detenerVozGlobal) window.detenerVozGlobal();
        recognition.start();
      }
    });

    btnRegrabar.addEventListener("click", () => {
      if (estaGrabando) recognition.stop();
      if (window.detenerVozConsulta) window.detenerVozConsulta();
      if (window.detenerVozGlobal) window.detenerVozGlobal();
      campoDetalle.value = "";
      actualizarBotonesEdicion();
      recognition.start();
    });
  } else if (btnVoz && estadoVoz) {
    btnVoz.disabled = true;
    estadoVoz.textContent = "Voz no soportada en este navegador";
    estadoVoz.className = "badge-estado error";
  }

  if (campoDetalle && btnLimpiarTexto) {
    campoDetalle.addEventListener("input", actualizarBotonesEdicion);
    btnLimpiarTexto.addEventListener("click", () => {
      campoDetalle.value = "";
      estadoVoz.textContent = "Voz lista";
      estadoVoz.className = "badge-estado";
      actualizarBotonesEdicion();
      campoDetalle.focus();
    });
  }

  // 2. PREVISUALIZACIÓN DE IMAGEN
  if (inputFoto && contenedorPreview && imgPreview) {
    inputFoto.addEventListener("change", () => {
      const archivo = inputFoto.files && inputFoto.files[0];
      if (!archivo) {
        contenedorPreview.hidden = true;
        return;
      }

      if (!archivo.type.startsWith("image/")) {
        alert("Por favor, selecciona un archivo de imagen válido.");
        inputFoto.value = "";
        return;
      }

      const lector = new FileReader();
      lector.onload = (e) => {
        imgPreview.src = e.target.result;
        nombreArchivo.textContent = `${archivo.name} (${Math.round(archivo.size / 1024)} KB)`;
        contenedorPreview.hidden = false;
      };
      lector.readAsDataURL(archivo);
    });

    btnQuitarFoto.addEventListener("click", () => {
      inputFoto.value = "";
      imgPreview.src = "";
      contenedorPreview.hidden = true;
    });
  }

  // Restablecer estado visual al limpiar el formulario completo
  if (formReporte) {
    formReporte.addEventListener("reset", () => {
      setTimeout(() => {
        contenedorPreview.hidden = true;
        imgPreview.src = "";
        estadoVoz.textContent = "Voz lista";
        estadoVoz.className = "badge-estado";
        actualizarBotonesEdicion();
      }, 0);
    });
  }
})();