import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, type ClienteCartera } from "@/api";
import { AccionesEncabezado, LogoLCDC, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, Chip, ErrorCarga, estadosPedido, FilaDato, Franjas, Icono, Tarjeta, Texto, TituloSeccion } from "@/componentes/base";
import { Barra, Entrada } from "@/componentes/movimiento";
import { useAviso, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, hora, saludo } from "@/tema/formato";
import { color, esp, fuente, tactil } from "@/tema/tema";

export const estadoCliente: Record<ClienteCartera["estado"], { texto: string; fondo: string; tono: string }> = {
  activa: { texto: "Al día", fondo: color.exitoSuave, tono: color.exito },
  bloqueada: { texto: "Bloqueado · más de 60 días", fondo: color.rojoSuave, tono: color.rojo },
  pendiente: { texto: "Cuenta en revisión", fondo: color.ambarSuave, tono: color.ambar },
};

export default function MiDia() {
  const m = useSafeAreaInsets();
  const sesion = useSesion((s) => s.sesion)!;
  const atender = useSesion((s) => s.atender);
  const aviso = useAviso();
  const v = sesion.vendedor;
  const { datos, cargando, error, recargar, sinConexion } = useCarga(async () => {
    const [resumen, cartera] = await Promise.all([api.resumenVendedor(), api.cartera()]);
    return { resumen, cartera };
  }, [v?.codigo]);

  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );

  if (!v) return null;

  const tomarPedido = async (c: ClienteCartera) => {
    try {
      await atender(c.id);
      router.navigate("/buscar");
    } catch (x) {
      aviso.error(x);
    }
  };
  const visitar = async (c: ClienteCartera) => {
    try {
      await api.registrarVisita(c.id);
      await recargar(true);
      aviso.mostrar(`Visita registrada · ${c.nombre}`);
    } catch (x) {
      aviso.error(x);
    }
  };

  const avance = datos ? Math.min(1, datos.resumen.ventasMes / datos.resumen.meta) : 0;

  return (
    <Pantalla relleno={false} sinFranjaCliente alRefrescar={() => recargar(true)}>
      <View style={{ backgroundColor: color.negro, paddingTop: m.top + esp.s, paddingHorizontal: esp.m, paddingBottom: esp.m, gap: 12, overflow: "hidden" }}>
        <Franjas style={{ top: m.top + 64, opacity: 0.4 }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <LogoLCDC />
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <AccionesEncabezado />
            <Pressable onPress={() => router.navigate("/perfil")} style={{ width: tactil, height: tactil, alignItems: "center", justifyContent: "center" }} accessibilityRole="button" accessibilityLabel="Mi perfil">
              <Icono nombre="nav-cuenta" claro />
            </Pressable>
          </View>
        </View>
        <View>
          <Texto v="chico" tono="#C8C8C8">
            {saludo()}
          </Texto>
          <Texto v="tituloGrande" tono={color.blanco}>
            {v.nombre}
          </Texto>
          <Texto v="chico" tono="#C8C8C8">
            Vendedor · Ruta {v.ruta}
          </Texto>
        </View>
      </View>

      <View style={{ padding: esp.m, gap: esp.m }}>
        {cargando && !datos ? (
          <Cargando texto="Cargando tu día…" />
        ) : error && !datos ? (
          <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tu día" />
        ) : datos ? (
          <>
            <Entrada>
              <Tarjeta style={{ gap: esp.s }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Texto v="fuerte">Meta del mes</Texto>
                  <Texto v="numero" tono={avance >= 1 ? color.exito : color.tinta}>
                    {Math.round(avance * 100)} %
                  </Texto>
                </View>
                <View style={{ flexDirection: "row", alignItems: "flex-end", gap: esp.s, flexWrap: "wrap" }}>
                  <Texto v="numeroGrande">{dinero(datos.resumen.ventasMes)}</Texto>
                  <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular, paddingBottom: 5 }}>
                    de {dinero(datos.resumen.meta)}
                  </Texto>
                </View>
                <View style={{ height: 8, flexDirection: "row", overflow: "hidden", backgroundColor: color.gris2 }}>
                  <Barra fraccion={avance} tono={color.rojo} />
                </View>
                <Texto v="mini" tono={color.gris4}>
                  Ventas de tu cartera este mes, sin ITBIS y después de descuentos.
                </Texto>
              </Tarjeta>
            </Entrada>

            <Entrada orden={1} style={{ flexDirection: "row", gap: esp.s }}>
              <Tarjeta style={{ flex: 1, gap: 2 }}>
                <Texto v="etiqueta" tono={color.gris4}>
                  Comisión estimada
                </Texto>
                <Texto v="numero" style={{ fontSize: 20, lineHeight: 26 }}>
                  {dinero(datos.resumen.comisionMes)}
                </Texto>
                <Texto v="mini" tono={color.gris3}>
                  {v.comisionPct} % de lo vendido
                </Texto>
              </Tarjeta>
              <Tarjeta style={{ flex: 1, gap: 2 }}>
                <Texto v="etiqueta" tono={color.gris4}>
                  Visitas de hoy
                </Texto>
                <Texto v="numero" style={{ fontSize: 20, lineHeight: 26 }}>
                  {datos.resumen.visitasHechas} de {datos.resumen.visitasTotal}
                </Texto>
                <Texto v="mini" tono={color.gris3}>
                  Descuento hasta {v.topeDescuento} %
                </Texto>
              </Tarjeta>
            </Entrada>

            <Entrada orden={2}>
              <TituloSeccion accion={{ etiqueta: "Ver cartera", alTocar: () => router.navigate("/cartera") }}>Ruta de hoy</TituloSeccion>
              <Tarjeta style={{ paddingVertical: 4 }}>
                {datos.cartera.map((c, i) => {
                  const e = estadoCliente[c.estado];
                  return (
                    <View key={c.id} style={{ paddingVertical: 14, gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: color.gris2 }}>
                      <View style={{ flexDirection: "row", gap: 12 }}>
                        <View style={{ width: 28, height: 28, backgroundColor: c.visitaHoy ? color.exito : color.gris1, alignItems: "center", justifyContent: "center" }}>
                          <Texto v="numero" tono={c.visitaHoy ? color.blanco : color.gris4}>
                            {i + 1}
                          </Texto>
                        </View>
                        <View style={{ flex: 1, gap: 3 }}>
                          <Texto v="fuerte" numberOfLines={1}>
                            {c.nombre}
                          </Texto>
                          <Texto v="mini" tono={color.gris3} numberOfLines={1}>
                            {c.direccion}
                          </Texto>
                          <Chip texto={c.visitaHoy ? `Visitado · ${hora(c.visitaHoy)}` : e.texto} fondo={c.visitaHoy ? color.exitoSuave : e.fondo} tono={c.visitaHoy ? color.exito : e.tono} />
                        </View>
                      </View>
                      <View style={{ flexDirection: "row", gap: esp.s }}>
                        <Boton titulo="Tomar pedido" alTocar={() => tomarPedido(c)} chico style={{ flex: 1 }} />
                        <Boton titulo={c.visitaHoy ? "Visitado" : "Registrar visita"} tipo="contorno" alTocar={() => visitar(c)} chico style={{ flex: 1 }} deshabilitado={!!c.visitaHoy} />
                      </View>
                    </View>
                  );
                })}
              </Tarjeta>
            </Entrada>

            <Entrada orden={3}>
              <TituloSeccion>Pedidos que tomaste hoy</TituloSeccion>
              {datos.resumen.pedidosHoy.length === 0 ? (
                <Texto v="chico" tono={color.gris4}>
                  Todavía no has tomado pedidos hoy.
                </Texto>
              ) : (
                <Tarjeta style={{ paddingVertical: 4 }}>
                  {datos.resumen.pedidosHoy.map((p) => (
                    <View key={p.id} style={{ paddingVertical: 8 }}>
                      <FilaDato etiqueta={`${p.id} · ${p.tienda}`} valor={dinero(p.total)} />
                      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                        <Chip texto={estadosPedido[p.estado].texto} fondo={estadosPedido[p.estado].fondo} tono={estadosPedido[p.estado].tono} />
                        {p.descuentoPct ? <Chip texto={p.descuentoPorAprobar ? `Descuento ${p.descuentoPct} % por aprobar` : `Descuento ${p.descuentoPct} %`} fondo={p.descuentoPorAprobar ? color.ambarSuave : color.gris1} tono={p.descuentoPorAprobar ? color.ambar : color.tinta} punto={false} /> : null}
                      </View>
                    </View>
                  ))}
                </Tarjeta>
              )}
            </Entrada>

            {datos.resumen.demanda.length > 0 ? (
              <Entrada orden={4}>
                <TituloSeccion>Te pidieron y no tenemos</TituloSeccion>
                <Tarjeta style={{ paddingVertical: 4 }}>
                  {datos.resumen.demanda.map((x) => (
                    <View key={x.id} style={{ paddingVertical: 8 }}>
                      <Texto v="fuerte">{x.texto}</Texto>
                      <Texto v="mini" tono={color.gris3}>
                        {x.tienda} · {x.cantidad} und. · {hora(x.fecha)}
                      </Texto>
                    </View>
                  ))}
                </Tarjeta>
              </Entrada>
            ) : null}
          </>
        ) : null}
      </View>
    </Pantalla>
  );
}
