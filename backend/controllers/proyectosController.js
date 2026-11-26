const db = require("../config/database");

// ==========================================
// LISTAR PROYECTOS
// ==========================================

const listarProyectos = async (req, res) => {
  try {
    const resultado = await db.query(`
      
SELECT
  id,
  nombre,
  cliente,
  tarifa_hora,
  tiempo_segundos,
  iniciado_en,
  es_ejemplo,
  CASE
    WHEN iniciado_en IS NOT NULL
    THEN tiempo_segundos +
      FLOOR(EXTRACT(EPOCH FROM (NOW() - iniciado_en)))::BIGINT
    ELSE tiempo_segundos
  END AS tiempo_actual
FROM proyectos
ORDER BY creado_en DESC

    `);

    res.json(resultado.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: "Error al listar proyectos" });
  }
};

// ==========================================
// CREAR PROYECTO
// ==========================================

const crearProyecto = async (req, res) => {
  try {
    const { nombre, cliente, tarifa_hora } = req.body;

    if (!nombre?.trim() || !cliente?.trim()) {
      return res.status(400).json({
        mensaje: "El nombre del proyecto y el cliente son obligatorios",
      });
    }

    const tarifa = Number(tarifa_hora);

    if (!Number.isFinite(tarifa) || tarifa < 0) {
      return res.status(400).json({
        mensaje: "La tarifa debe ser un número válido y positivo",
      });
    }

    const resultado = await db.query(
      `INSERT INTO proyectos (nombre, cliente, tarifa_hora)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [nombre.trim(), cliente.trim(), tarifa],
    );

    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: "Error al crear proyecto" });
  }
};

// ==========================================
// EDITAR PROYECTO
// ==========================================

const editarProyecto = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, cliente, tarifa_hora } = req.body;

    if (!nombre?.trim() || !cliente?.trim()) {
      return res.status(400).json({
        mensaje: "El nombre y el cliente son obligatorios",
      });
    }

    const tarifa = Number(tarifa_hora);

    if (!Number.isFinite(tarifa) || tarifa < 0) {
      return res.status(400).json({
        mensaje: "La tarifa no es válida",
      });
    }

    const resultado = await db.query(
      `UPDATE proyectos
       SET nombre = $1,
           cliente = $2,
           tarifa_hora = $3,
           actualizado_en = NOW()
       WHERE id = $4
       RETURNING *`,
      [nombre.trim(), cliente.trim(), tarifa, id],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ mensaje: "Proyecto no encontrado" });
    }

    res.json(resultado.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: "Error al editar proyecto" });
  }
};

// ==========================================
// INICIAR CRONOMETRO
// ==========================================

const iniciarCronometro = async (req, res) => {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Serializa los inicios simultáneos.
    await client.query("SELECT pg_advisory_xact_lock(784512)");

    const { id } = req.params;

    const proyecto = await client.query(
      "SELECT id FROM proyectos WHERE id = $1 FOR UPDATE",
      [id],
    );

    if (proyecto.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        mensaje: "Proyecto no encontrado",
      });
    }

    // Si otro cronómetro estaba activo, lo pausa.
    await client.query(`
      UPDATE proyectos
      SET tiempo_segundos = tiempo_segundos +
            FLOOR(EXTRACT(EPOCH FROM (NOW() - iniciado_en)))::BIGINT,
          iniciado_en = NULL,
          actualizado_en = NOW()
      WHERE iniciado_en IS NOT NULL
    `);

    // Inicia el cronómetro seleccionado.
    const resultado = await client.query(
      `UPDATE proyectos
       SET iniciado_en = NOW(),
           actualizado_en = NOW()
       WHERE id = $1
       RETURNING *`,
      [id],
    );

    await client.query("COMMIT");

    res.json(resultado.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ mensaje: "Error al iniciar cronómetro" });
  } finally {
    client.release();
  }
};

// ==========================================
// PAUSAR CRONOMETRO
// ==========================================

const pausarCronometro = async (req, res) => {
  try {
    const { id } = req.params;

    const resultado = await db.query(
      `UPDATE proyectos
       SET tiempo_segundos = tiempo_segundos +
             FLOOR(EXTRACT(EPOCH FROM (NOW() - iniciado_en)))::BIGINT,
           iniciado_en = NULL,
           actualizado_en = NOW()
       WHERE id = $1 AND iniciado_en IS NOT NULL
       RETURNING *`,
      [id],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({
        mensaje: "El proyecto no existe o no está en marcha",
      });
    }

    res.json(resultado.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: "Error al pausar cronómetro" });
  }
};

// ==========================================
// SUMAR O RESTAR 15 MINUTOS
// ==========================================

const ajustarTiempo = async (req, res) => {
  try {
    const { id } = req.params;
    const { minutos } = req.body;

    if (![15, -15].includes(Number(minutos))) {
      return res.status(400).json({
        mensaje: "Solo se permiten ajustes de 15 minutos",
      });
    }

    const resultado = await db.query(
      `UPDATE proyectos
       SET tiempo_segundos = GREATEST(
         0,
         tiempo_segundos + ($1 * 60)
       ),
       actualizado_en = NOW()
       WHERE id = $2
       RETURNING *`,
      [Number(minutos), id],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ mensaje: "Proyecto no encontrado" });
    }

    res.json(resultado.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: "Error al ajustar tiempo" });
  }
};

// ==========================================
// ELIMINAR PROYECTO
// ==========================================

const eliminarProyecto = async (req, res) => {
  try {
    const { id } = req.params;

    const resultado = await db.query(
      "DELETE FROM proyectos WHERE id = $1 RETURNING id",
      [id],
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ mensaje: "Proyecto no encontrado" });
    }

    res.json({ mensaje: "Proyecto eliminado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: "Error al eliminar proyecto" });
  }
};

// ==========================================
// EXPORTAR FUNCIONES
// ==========================================

module.exports = {
  listarProyectos,
  crearProyecto,
  editarProyecto,
  iniciarCronometro,
  pausarCronometro,
  ajustarTiempo,
  eliminarProyecto,
};
