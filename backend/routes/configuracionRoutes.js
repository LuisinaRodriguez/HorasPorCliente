const express = require("express");
const router = express.Router();

const {
  obtenerConfiguracion,
  actualizarMoneda,
} = require("../controllers/configuracionController");

// Consultar configuración
router.get("/", obtenerConfiguracion);

// Cambiar moneda
router.patch("/", actualizarMoneda);

module.exports = router;
