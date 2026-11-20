export function descargarCSV(nombre: string, filas: (string | number)[][]) {
  const texto = filas
    .map((fila) =>
      fila
        .map((celda) => {
          const valor = String(celda);
          return /[",\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([`﻿${texto}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}
