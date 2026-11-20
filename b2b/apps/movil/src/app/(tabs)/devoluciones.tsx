import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import { api, type Devolucion } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, Chip, ErrorCarga, Icono, Texto, Vacio } from "@/componentes/base";
import { usePermisos } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { fechaCorta } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";

const estados: Record<Devolucion["estado"], { texto: string; fondo: string; tono: string }> = {
  recibida: { texto: "Recibida", fondo: color.gris1, tono: color.tinta },
  en_revision: { texto: "En revisión", fondo: color.infoSuave, tono: color.info },
  nota_emitida: { texto: "Aceptada", fondo: color.exitoSuave, tono: color.exito },
  rechazada: { texto: "Rechazada", fondo: color.rojoSuave, tono: color.rojo },
};

export default function Devoluciones() {
  const { puedePedir } = usePermisos();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.devoluciones(), []);
  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );

  return (
    <Pantalla encabezado={<Encabezado titulo="Devoluciones" atras={() => router.navigate("/cuenta")} />} alRefrescar={() => recargar(true)}>
      <View style={{ gap: esp.s }}>
        {puedePedir ? <Boton titulo="+ Nueva devolución" tipo="negro" alTocar={() => router.push("/devolucion-nueva")} /> : null}
        {!datos ? (
          cargando ? (
            <Cargando texto="Cargando tus devoluciones…" />
          ) : error ? (
            <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tus devoluciones" />
          ) : null
        ) : datos.length === 0 ? (
          <Vacio icono="nav-devolucion" titulo="No tienes devoluciones" texto="Si una pieza no corresponde, solicita la devolución desde su factura y la sigues aquí." />
        ) : (
          datos.map((d) => {
            const e = estados[d.estado];
            return (
              <View key={d.id} style={{ flexDirection: "row", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: color.gris2 }} accessibilityLabel={`Devolución ${d.id}, ${e.texto}`}>
                <Icono nombre="nav-devolucion" tam={28} />
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: esp.s }}>
                    <Texto v="numero">{d.id}</Texto>
                    <Chip texto={e.texto} fondo={e.fondo} tono={e.tono} />
                  </View>
                  <Texto v="fuerte" numberOfLines={2}>
                    {d.nombre} × {d.cantidad}
                  </Texto>
                  <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                    Factura {d.factura} · {fechaCorta(d.fecha)}
                  </Texto>
                  <Texto v="mini" tono={color.gris4}>
                    {d.notaCredito ? `Nota de crédito ${d.notaCredito}` : `Motivo: ${d.motivo}`}
                  </Texto>
                </View>
              </View>
            );
          })
        )}
      </View>
    </Pantalla>
  );
}
