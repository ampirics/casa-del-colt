import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { api, type Factura } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, Chip, ErrorCarga, Filtro, Icono, Texto, Vacio } from "@/componentes/base";
import { useAviso, usePermisos, useSesion } from "@/estado/almacenes";
import { imprimirEstadoDeCuenta, imprimirFactura } from "@/componentes/documento";
import { useCarga } from "@/estado/useCarga";
import { diasDesde, dinero, fechaCorta } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

const filtros = [
  { id: "todas", texto: "Todas", pasa: (_: Factura) => true },
  { id: "pendientes", texto: "Con saldo", pasa: (f: Factura) => f.saldo > 0 },
  { id: "vencidas", texto: "Vencidas", pasa: (f: Factura) => f.estado === "vencida" && f.saldo > 0 },
  { id: "notas", texto: "Notas de crédito", pasa: (f: Factura) => f.tipo === "nota_credito" },
];

export default function EstadoDeCuenta() {
  const [filtro, setFiltro] = useState("todas");
  const aviso = useAviso();
  const { puedePagar } = usePermisos();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.facturas(), []);
  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );
  const saldo = datos?.reduce((a, f) => a + f.saldo, 0) ?? 0;
  const lista = datos?.filter(filtros.find((f) => f.id === filtro)!.pasa) ?? [];
  const tienda = useSesion((s) => s.sesion)!.tienda;
  const documento = (f: () => Promise<void>) => f().catch(() => aviso.mostrar("No se pudo abrir el documento."));

  return (
    <Pantalla encabezado={<Encabezado titulo="Estado de cuenta" atras={() => router.navigate("/cuenta")} />} alRefrescar={() => recargar(true)}>
      {!datos ? (
        cargando ? (
          <Cargando texto="Cargando tus facturas…" />
        ) : error ? (
          <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tus facturas" />
        ) : null
      ) : (
        <View style={{ gap: esp.m }}>
          <View style={{ backgroundColor: saldo > 0 ? color.rojoSuave : color.gris1, borderLeftWidth: 4, borderLeftColor: saldo > 0 ? color.rojo : color.gris2, padding: esp.m, gap: esp.s }}>
            <Texto v="mini" tono={color.gris4}>
              Debes al {fechaCorta(new Date().toISOString())}
            </Texto>
            <Texto tono={saldo > 0 ? color.rojo : color.tinta} style={{ fontFamily: fuente.numero, fontSize: 28, lineHeight: 32 }}>
              {dinero(saldo)}
            </Texto>
            <View style={{ flexDirection: "row", gap: esp.s }}>
              {puedePagar && saldo > 0 ? <Boton titulo="Pagar" alTocar={() => router.push("/pagar")} chico style={{ flex: 1 }} /> : null}
              <Boton titulo="Estado de cuenta en PDF" tipo="contorno" alTocar={() => documento(() => imprimirEstadoDeCuenta(datos, tienda))} chico style={{ flex: 1.4 }} />
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.m }} contentContainerStyle={{ paddingHorizontal: esp.m, gap: esp.s }}>
            {filtros.map((f) => (
              <Filtro key={f.id} texto={f.texto} activo={filtro === f.id} alTocar={() => setFiltro(f.id)} />
            ))}
          </ScrollView>
          {lista.length === 0 ? (
            <Vacio icono="nav-facturas" titulo={datos.length ? "No hay documentos con ese filtro" : "Todavía no tienes facturas"} texto="Cada factura y nota de crédito te llega al correo y queda guardada aquí." />
          ) : (
            <View>
              {lista.map((f) => {
                const nota = f.tipo === "nota_credito";
                const diasVencida = diasDesde(f.vence);
                const chip = nota ? { texto: "Nota de crédito", fondo: color.exitoSuave, tono: color.exito } : f.saldo === 0 ? { texto: "Pagada", fondo: color.exitoSuave, tono: color.exito } : f.estado === "vencida" ? { texto: `Vencida · ${diasVencida} días`, fondo: color.rojoSuave, tono: color.rojo } : { texto: "Al día", fondo: color.gris1, tono: color.gris4 };
                return (
                  <View key={f.numero} style={{ flexDirection: "row", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: color.gris2 }}>
                    <Icono nombre="nav-facturas" tam={28} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Texto v="fuerte" style={{ fontFamily: fuente.numero }}>
                        {nota ? "Nota de crédito" : "Factura"} {f.numero}
                      </Texto>
                      <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                        Emitida {fechaCorta(f.fecha)}
                        {nota ? "" : ` · vence ${fechaCorta(f.vence)}`}
                      </Texto>
                      <Chip texto={chip.texto} fondo={chip.fondo} tono={chip.tono} />
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <Texto v="numero" tono={nota ? color.exito : color.tinta} style={{ fontSize: 16 }}>
                        {dinero(f.monto)}
                      </Texto>
                      <Boton titulo="PDF" tipo="contorno" alTocar={() => documento(() => imprimirFactura(f, tienda))} chico style={{ minHeight: 44, borderRadius: radio }} />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}
    </Pantalla>
  );
}
