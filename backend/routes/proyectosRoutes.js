const express = require("express");
const router = express.Router();

const {
  listarProyectos,
  crearProyecto,
  editarProyecto,
  iniciarCronometro,
  pausarCronometro,
  ajustarTiempo,
  eliminarProyecto,
} = require("../controllers/proyectosController");

// Listar proyectos
router.get("/", listarProyectos);

// Crear proyecto
router.post("/", crearProyecto);

// Editar proyecto
router.put("/:id", editarProyecto);

// Iniciar cronómetro
router.patch("/:id/iniciar", iniciarCronometro);

// Pausar cronómetro
router.patch("/:id/pausar", pausarCronometro);

// Sumar o restar minutos
router.patch("/:id/tiempo", ajustarTiempo);

// Eliminar proyecto
router.delete("/:id", eliminarProyecto);

module.exports = router;
