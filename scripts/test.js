const { GlobalExport } = require("./globalexport");
const { GlobalImport } = require("./globalimport");

// 1. C++ xotirasiga ma'lumot otamiz
GlobalExport("framework_info", { name: "Ultimatum Engine", version: "1.0.0" });

// 2. Oradan 1 soniya o'tib uni xotiradan qaytarib o'qiymiz
setTimeout(async () => {
  const data = await GlobalImport("framework_info");
  console.log("C++ xotirasidan jonli qaytib kelgan ma'lumot:", data);
}, 1000);
