const db = require("../config/database");

// Obtener la moneda guardada
const obtenerConfiguracion = async (req, res) => {
  try {
    const resultado = await db.query(
      "SELECT moneda FROM configuracion WHERE id = 1",
    );

    res.json(resultado.rows[0] || { moneda: "ARS" });
  } catch (error) {
    console.error("Error al obtener configuración:", error);
    res.status(500).json({ error: "Error al obtener configuración" });
  }
};

// Actualizar moneda
const actualizarMoneda = async (req, res) => {
  try {
    const { moneda } = req.body;

    if (!["ARS", "USD", "EUR"].includes(moneda)) {
      return res.status(400).json({ error: "Moneda no válida" });
    }

    const resultado = await db.query(
      `UPDATE configuracion
       SET moneda = $1
       WHERE id = 1
       RETURNING moneda`,
      [moneda],
    );

    res.json(resultado.rows[0]);
  } catch (error) {
    console.error("Error al actualizar moneda:", error);
    res.status(500).json({ error: "Error al actualizar moneda" });
  }
};

module.exports = {
  obtenerConfiguracion,
  actualizarMoneda,
};
