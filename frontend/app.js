const API_URL = "https://horasporcliente.onrender.com/api";

let proyectos = [];
let monedaActual = "ARS";

async function cargarConfiguracion() {
  try {
    const configuracion = await peticion("/configuracion");
    monedaActual = configuracion.moneda || "ARS";

    const selector = document.getElementById("moneda");
    if (selector) {
      selector.value = monedaActual;
    }
  } catch (error) {
    console.error("Error al cargar configuración:", error);
  }
}

async function guardarMoneda(moneda) {
  try {
    const configuracion = await peticion("/configuracion", {
      method: "PATCH",
      body: JSON.stringify({ moneda }),
    });

    monedaActual = configuracion.moneda;
    renderizarProyectos();
    actualizarResumen();
  } catch (error) {
    alert("No se pudo guardar la moneda.");
    console.error(error);
  }
}

let intervalo = null;

// ==========================================
// INICIAR APLICACION
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
  await cargarConfiguracion();
  await cargarProyectos();

  document
    .getElementById("btn-nuevo-proyecto")
    .addEventListener("click", abrirNuevoProyecto);

  document
    .getElementById("btn-cerrar-modal")
    .addEventListener("click", cerrarModal);

  document
    .getElementById("btn-cancelar")
    .addEventListener("click", cerrarModal);

  document
    .getElementById("form-proyecto")
    .addEventListener("submit", guardarProyecto);

  document.getElementById("moneda")?.addEventListener("change", (e) => {
    guardarMoneda(e.target.value);
  });

  document
    .getElementById("btn-borrar-ejemplos")
    .addEventListener("click", borrarEjemplos);

  document
    .getElementById("btn-resumen")
    .addEventListener("click", copiarResumen);
});

// ==========================================
// PETICIONES A LA API
// ==========================================

async function peticion(url, opciones = {}) {
  const respuesta = await fetch(`${API_URL}${url}`, {
    ...opciones,
    headers: {
      "Content-Type": "application/json",
      ...opciones.headers,
    },
  });

  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error en la operación");
  }

  return datos;
}

// ==========================================
// CARGAR PROYECTOS
// ==========================================

async function cargarProyectos() {
  try {
    proyectos = await peticion("/proyectos");

    renderizarProyectos();
    actualizarResumen();

    if (!intervalo) {
      intervalo = setInterval(actualizarCronometros, 1000);
    }
  } catch (error) {
    console.error(error);

    document.getElementById("lista-proyectos").innerHTML = `
      <div class="empty-state">
        <h3>No se pudieron cargar los proyectos</h3>
        <p>${escaparHTML(error.message)}</p>
        <button class="btn-primary" onclick="cargarProyectos()">
          Reintentar
        </button>
      </div>
    `;
  }
}

// ==========================================
// RENDERIZAR PROYECTOS
// ==========================================

function renderizarProyectos() {
  const contenedor = document.getElementById("lista-proyectos");

  if (!proyectos.length) {
    contenedor.innerHTML = `
      <div class="empty-state">
        <h3>Todavía no tenés proyectos</h3>
        <p>Creá tu primer proyecto para comenzar a registrar horas.</p>
      </div>
    `;
    return;
  }

  contenedor.innerHTML = proyectos
    .map((proyecto) => {
      const activo = Boolean(proyecto.iniciado_en);
      const tiempo = Number(
        proyecto.tiempo_actual ?? proyecto.tiempo_segundos ?? 0,
      );

      return `
      <article class="project-card" data-id="${proyecto.id}">

        <div class="project-top">

          <div class="project-info">
            <h3>${escaparHTML(proyecto.nombre)}</h3>
            <p>Cliente: ${escaparHTML(proyecto.cliente)}</p>
          </div>

          <div class="project-rate">
            Tarifa por hora
            <strong>${formatearDinero(proyecto.tarifa_hora)}</strong>
          </div>

        </div>

        <div class="timer-area">

          <div>
            <div class="timer-label">
              ${activo ? "● CRONÓMETRO ACTIVO" : "TIEMPO REGISTRADO"}
            </div>

            <div
              class="timer ${activo ? "running" : ""}"
              data-timer="${proyecto.id}"
            >
              ${formatearTiempo(tiempo)}
            </div>
          </div>

          <div class="timer-actions">

            ${
              activo
                ? `<button class="btn-timer btn-pause"
                     onclick="pausarProyecto(${proyecto.id})">
                     ❚❚ Pausar
                   </button>`
                : `<button class="btn-timer"
                     onclick="iniciarProyecto(${proyecto.id})">
                     ▶ Iniciar
                   </button>`
            }

          </div>

        </div>

        <div class="project-bottom">

          <div class="project-total">
            Total a cobrar
            <strong>${formatearDinero(
              calcularImporte(tiempo, proyecto.tarifa_hora),
            )}</strong>
          </div>

          <div class="project-tools">

            <button class="btn-small"
              onclick="ajustarTiempo(${proyecto.id}, 15)">
              +15 min
            </button>

            <button class="btn-small"
              onclick="ajustarTiempo(${proyecto.id}, -15)">
              -15 min
            </button>

            <button class="btn-small"
              onclick="editarProyecto(${proyecto.id})">
              ✎ Editar
            </button>

            <button class="btn-small"
              onclick="eliminarProyecto(${proyecto.id})">
              ✕
            </button>

          </div>

        </div>

      </article>
    `;
    })
    .join("");
}

// ==========================================
// CRONOMETROS EN TIEMPO REAL
// ==========================================

function actualizarCronometros() {
  proyectos.forEach((proyecto) => {
    const tiempo = calcularTiempoActual(proyecto);

    const elemento = document.querySelector(`[data-timer="${proyecto.id}"]`);

    if (elemento) {
      elemento.textContent = formatearTiempo(tiempo);
    }

    const tarjeta = document.querySelector(
      `.project-card[data-id="${proyecto.id}"]`,
    );

    if (tarjeta) {
      const importe = tarjeta.querySelector(".project-total strong");

      if (importe) {
        importe.textContent = formatearDinero(
          calcularImporte(tiempo, proyecto.tarifa_hora),
        );
      }
    }
  });

  actualizarResumen();
}

function calcularTiempoActual(proyecto) {
  const tiempoBase = Number(proyecto.tiempo_segundos || 0);

  if (!proyecto.iniciado_en) {
    return tiempoBase;
  }

  const inicio = new Date(proyecto.iniciado_en).getTime();
  const transcurrido = Math.floor((Date.now() - inicio) / 1000);

  return tiempoBase + Math.max(0, transcurrido);
}

// ==========================================
// INICIAR CRONOMETRO
// ==========================================

async function iniciarProyecto(id) {
  const tarjeta = document.querySelector(`.project-card[data-id="${id}"]`);

  const posicionAnterior = tarjeta ? tarjeta.getBoundingClientRect().top : null;

  try {
    await peticion(`/proyectos/${id}/iniciar`, {
      method: "PATCH",
    });

    await cargarProyectos();

    // Recuperar la posición visual de la tarjeta
    const tarjetaActualizada = document.querySelector(
      `.project-card[data-id="${id}"]`,
    );

    if (tarjetaActualizada && posicionAnterior !== null) {
      const posicionNueva = tarjetaActualizada.getBoundingClientRect().top;

      window.scrollBy(0, posicionNueva - posicionAnterior);
    }
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// PAUSAR CRONOMETRO
// ==========================================

async function pausarProyecto(id) {
  try {
    await peticion(`/proyectos/${id}/pausar`, {
      method: "PATCH",
    });

    await cargarProyectos();
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// AJUSTAR TIEMPO
// ==========================================

async function ajustarTiempo(id, minutos) {
  try {
    await peticion(`/proyectos/${id}/tiempo`, {
      method: "PATCH",
      body: JSON.stringify({ minutos }),
    });

    await cargarProyectos();
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// NUEVO PROYECTO
// ==========================================

function abrirNuevoProyecto() {
  document.getElementById("form-proyecto").reset();
  document.getElementById("proyecto-id").value = "";
  document.getElementById("modal-titulo").textContent = "Nuevo proyecto";
  document.getElementById("modal-proyecto").classList.remove("hidden");
}

function cerrarModal() {
  document.getElementById("modal-proyecto").classList.add("hidden");
}

// ==========================================
// GUARDAR PROYECTO
// ==========================================

async function guardarProyecto(event) {
  event.preventDefault();

  const id = document.getElementById("proyecto-id").value;

  const datos = {
    nombre: document.getElementById("nombre-proyecto").value.trim(),
    cliente: document.getElementById("cliente-proyecto").value.trim(),
    tarifa_hora: Number(document.getElementById("tarifa-proyecto").value),
  };

  try {
    await peticion(id ? `/proyectos/${id}` : "/proyectos", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(datos),
    });

    cerrarModal();
    await cargarProyectos();
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// EDITAR PROYECTO
// ==========================================

function editarProyecto(id) {
  const proyecto = proyectos.find((p) => Number(p.id) === Number(id));

  if (!proyecto) return;

  document.getElementById("proyecto-id").value = proyecto.id;
  document.getElementById("nombre-proyecto").value = proyecto.nombre;
  document.getElementById("cliente-proyecto").value = proyecto.cliente;
  document.getElementById("tarifa-proyecto").value = proyecto.tarifa_hora;

  document.getElementById("modal-titulo").textContent = "Editar proyecto";
  document.getElementById("modal-proyecto").classList.remove("hidden");
}

// ==========================================
// ELIMINAR PROYECTO
// ==========================================

async function eliminarProyecto(id) {
  if (
    !confirm("¿Querés eliminar este proyecto? Se perderá su tiempo registrado.")
  ) {
    return;
  }

  try {
    await peticion(`/proyectos/${id}`, {
      method: "DELETE",
    });

    await cargarProyectos();
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// BORRAR PROYECTOS DE EJEMPLO
// ==========================================

async function borrarEjemplos() {
  if (!confirm("¿Querés borrar todos los proyectos de ejemplo?")) {
    return;
  }

  try {
    await Promise.all(
      proyectos
        .filter((p) => p.es_ejemplo === true)
        .map((p) =>
          peticion(`/proyectos/${p.id}`, {
            method: "DELETE",
          }),
        ),
    );

    await cargarProyectos();
  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// RESUMEN GENERAL
// ==========================================

function actualizarResumen() {
  const totalSegundos = proyectos.reduce(
    (total, p) => total + calcularTiempoActual(p),
    0,
  );

  const totalImporte = proyectos.reduce(
    (total, p) =>
      total + calcularImporte(calcularTiempoActual(p), p.tarifa_hora),
    0,
  );

  document.getElementById("total-tiempo").textContent =
    formatearTiempo(totalSegundos);

  document.getElementById("total-cobrar").textContent =
    formatearDinero(totalImporte);
}

// ==========================================
// CALCULOS
// ==========================================

function calcularImporte(segundos, tarifa) {
  return (Number(segundos) / 3600) * Number(tarifa);
}

function formatearTiempo(segundos) {
  const total = Math.floor(Number(segundos) || 0);

  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const seg = total % 60;

  return `${String(horas).padStart(2, "0")}h ${String(minutos).padStart(2, "0")}m ${String(seg).padStart(2, "0")}s`;
}

// ==========================================
// MONEDA
// ==========================================

function cambiarMoneda(event) {
  monedaActual = event.target.value;

  renderizarProyectos();
  actualizarResumen();
}

function formatearDinero(valor) {
  const simbolos = {
    ARS: "ARS",
    USD: "USD",
    EUR: "EUR",
  };

  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: simbolos[monedaActual],
    minimumFractionDigits: 2,
  }).format(Number(valor) || 0);
}

// ==========================================
// COPIAR RESUMEN
// ==========================================

async function copiarResumen() {
  const lineas = proyectos.map((p) => {
    const segundos = calcularTiempoActual(p);
    const importe = calcularImporte(segundos, p.tarifa_hora);

    return [
      `Proyecto: ${p.nombre}`,
      `Cliente: ${p.cliente}`,
      `Tiempo: ${formatearTiempo(segundos)}`,
      `Tarifa por hora: ${formatearDinero(p.tarifa_hora)}`,
      `Total: ${formatearDinero(importe)}`,
    ].join("\n");
  });

  const totalSegundos = proyectos.reduce(
    (total, p) => total + calcularTiempoActual(p),
    0,
  );

  const totalImporte = proyectos.reduce(
    (total, p) =>
      total + calcularImporte(calcularTiempoActual(p), p.tarifa_hora),
    0,
  );

  const resumen = [
    "RESUMEN DE HORAS POR CLIENTE",
    "",
    ...lineas,
    "",
    `TIEMPO TOTAL: ${formatearTiempo(totalSegundos)}`,
    `TOTAL A COBRAR: ${formatearDinero(totalImporte)}`,
  ].join("\n\n");

  try {
    await navigator.clipboard.writeText(resumen);
    alert("¡Resumen copiado correctamente!");
  } catch (error) {
    alert("No se pudo copiar el resumen. Abrí la aplicación desde localhost.");
  }
}

// ==========================================
// SEGURIDAD: TEXTO HTML
// ==========================================

function escaparHTML(valor) {
  return String(valor ?? "").replace(
    /[&<>"']/g,
    (caracter) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[caracter],
  );
}
