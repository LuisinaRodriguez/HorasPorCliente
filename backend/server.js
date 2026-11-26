const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();

const proyectosRoutes = require("./routes/proyectosRoutes");
const configuracionRoutes = require("./routes/configuracionRoutes");

app.use(cors());
app.use(express.json());

// Rutas de la API
app.use("/api/proyectos", proyectosRoutes);
app.use("/api/configuracion", configuracionRoutes);

// Servir el frontend
app.use(express.static(path.join(__dirname, "../frontend")));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor funcionando en puerto ${PORT}`);
});
