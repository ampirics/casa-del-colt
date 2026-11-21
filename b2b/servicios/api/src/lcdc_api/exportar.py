"""Exportar a Excel: CSV con separador ";" y BOM, que Excel en español abre con acentos y columnas bien."""

import csv
import io
from collections.abc import Iterable

from fastapi import Response


def csv_respuesta(nombre: str, columnas: list[str], filas: Iterable[Iterable]) -> Response:
    salida = io.StringIO()
    escritor = csv.writer(salida, delimiter=";", lineterminator="\r\n")
    escritor.writerow(columnas)
    for fila in filas:
        escritor.writerow(["" if v is None else v for v in fila])
    return Response(("﻿" + salida.getvalue()).encode("utf-8"), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{nombre}.csv"'})
