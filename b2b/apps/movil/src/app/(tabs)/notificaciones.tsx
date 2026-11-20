import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Pressable, View } from "react-native";
import { api, type Notificacion } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Cargando, ErrorCarga, Icono, Texto, Vacio } from "@/componentes/base";
import type { NombreIcono } from "@/datos/iconos";
import { useCarga } from "@/estado/useCarga";
import { fechaHora } from "@/tema/formato";
import { Entrada } from "@/componentes/movimiento";
import { color, esp, fuente } from "@/tema/tema";

const iconos: Record<Notificacion["tipo"], NombreIcono> = { factura: "nav-facturas", despacho: "est-despachado", nota_credito: "est-aprobado", credito: "est-credito-espera", pago: "nav-pagar" };

export default function Notificaciones() {
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.notificaciones(), []);
  useFocusEffect(
    useCallback(() => {
      recargar(true);
      return () => {
        api.marcarLeidas().catch(() => {});
      };
    }, [recargar])
  );

  return (
    <Pantalla encabezado={<Encabezado titulo="Notificaciones" atras />} relleno={false} alRefrescar={() => recargar(true)}>
      {!datos ? (
        cargando ? (
          <Cargando texto="Cargando notificaciones…" />
        ) : error ? (
          <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="las notificaciones" />
        ) : null
      ) : datos.length === 0 ? (
        <Vacio icono="nav-notificaciones" titulo="No tienes notificaciones" texto="Aquí te avisamos de facturas, despachos, notas de crédito y aprobaciones." />
      ) : (
        datos.map((n, i) => (
          <Entrada key={n.id} orden={i}>
          <Pressable onPress={() => n.destino && router.navigate(n.destino as never)} accessibilityRole="button" accessibilityLabel={`${n.leida ? "" : "Sin leer. "}${n.titulo}. ${n.texto}`} style={{ flexDirection: "row", gap: 12, paddingHorizontal: esp.m, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: color.gris2, borderLeftWidth: 4, borderLeftColor: n.leida ? color.blanco : color.rojo, backgroundColor: n.leida ? color.blanco : color.rojoSuave }}>
            <Icono nombre={iconos[n.tipo]} tam={28} />
            <View style={{ flex: 1, gap: 2 }}>
              <Texto v="fuerte" style={n.leida ? { fontFamily: fuente.media } : undefined}>{n.titulo}</Texto>
              <Texto v="chico" tono={color.gris4}>
                {n.texto}
              </Texto>
              <Texto v="mini" tono={color.gris3}>
                {fechaHora(n.fecha)}
              </Texto>
            </View>
            {!n.leida ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.rojo, marginTop: 6 }} /> : null}
          </Pressable>
          </Entrada>
        ))
      )}
    </Pantalla>
  );
}
