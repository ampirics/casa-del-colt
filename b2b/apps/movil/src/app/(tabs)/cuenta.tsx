import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/api";
import { Encabezado, Pantalla, ResumenCredito } from "@/componentes/armazon";
import { Aviso, Boton, Cargando, ErrorCarga, Icono, Texto } from "@/componentes/base";
import type { NombreIcono } from "@/datos/iconos";
import { useCarrito, usePermisos, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { diasDesde, dinero } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

function Fila({ icono, titulo, detalle, alTocar, tonoDetalle, contador }: { icono: NombreIcono; titulo: string; detalle: string; alTocar: () => void; tonoDetalle?: string; contador?: number }) {
  return (
    <Pressable onPress={alTocar} accessibilityRole="button" accessibilityLabel={`${titulo}. ${detalle}`} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.gris2, backgroundColor: pressed ? color.gris1 : color.blanco })}>
      <Icono nombre={icono} tam={28} />
      <View style={{ flex: 1 }}>
        <Texto v="fuerte">{titulo}</Texto>
        <Texto v="mini" tono={tonoDetalle ?? color.gris3}>
          {detalle}
        </Texto>
      </View>
      {contador ? (
        <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: color.rojo, alignItems: "center", justifyContent: "center" }}>
          <Texto tono={color.blanco} style={{ fontFamily: fuente.numero, fontSize: 12, lineHeight: 14 }}>
            {contador}
          </Texto>
        </View>
      ) : null}
      <Icono nombre="nav-flecha" tam={16} />
    </Pressable>
  );
}

export default function MiCuenta() {
  const sesion = useSesion((s) => s.sesion)!;
  const pasa = useCarrito((s) => s.carrito?.pasaDelDisponiblePor);
  const { puedePagar } = usePermisos();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(async () => {
    const [credito, facturas, devoluciones, notificaciones] = await Promise.all([api.credito(), api.facturas(), api.devoluciones(), api.notificaciones()]);
    return { credito, facturas, devoluciones, notificaciones };
  }, [sesion.tienda.id]);
  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );

  if (!datos)
    return (
      <Pantalla encabezado={<Encabezado titulo="Mi cuenta" />}>
        {cargando ? <Cargando texto="Cargando tu cuenta…" /> : error ? <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tu cuenta" /> : null}
      </Pantalla>
    );

  const conSaldo = datos.facturas.filter((f) => f.tipo === "factura" && f.saldo > 0);
  const vencidas = conSaldo.filter((f) => f.estado === "vencida");
  const vencido = vencidas.reduce((a, f) => a + f.saldo, 0);
  const cerca = conSaldo.map((f) => ({ f, dias: diasDesde(f.fecha) })).filter((x) => x.dias >= 50 && x.dias < 60).sort((a, b) => b.dias - a.dias)[0];
  const enRevision = datos.devoluciones.filter((d) => d.estado === "recibida" || d.estado === "en_revision").length;
  const nuevas = datos.notificaciones.filter((n) => !n.leida).length;

  return (
    <Pantalla encabezado={<Encabezado titulo="Mi cuenta" />} alRefrescar={() => recargar(true)}>
      <View style={{ gap: esp.m }}>
        <ResumenCredito credito={datos.credito} pasa={pasa} />
        {datos.credito.limite > 0 ? (
          <View style={{ flexDirection: "row", gap: esp.s }}>
            <View style={{ flex: 1, backgroundColor: color.gris1, padding: 12, borderRadius: radio }}>
              <Texto v="mini" tono={color.gris4}>
                Saldo
              </Texto>
              <Texto v="numero" style={{ fontSize: 20, lineHeight: 24 }}>
                {dinero(datos.credito.usado)}
              </Texto>
            </View>
            <View style={{ flex: 1, backgroundColor: vencido > 0 ? color.rojoSuave : color.gris1, padding: 12, borderRadius: radio }}>
              <Texto v="mini" tono={color.gris4}>
                Vencido
              </Texto>
              <Texto v="numero" tono={vencido > 0 ? color.rojo : color.tinta} style={{ fontSize: 20, lineHeight: 24 }}>
                {dinero(vencido)}
              </Texto>
            </View>
          </View>
        ) : null}

        {datos.credito.bloqueada ? (
          <Aviso tono="negro" icono="est-bloqueado" titulo="Tu cuenta está bloqueada" texto="Tienes facturas con más de 60 días. Paga para volver a hacer pedidos.">
            {puedePagar ? <Boton titulo="Pagar ahora" alTocar={() => router.push("/pagar")} chico style={{ alignSelf: "flex-start", marginTop: 6 }} /> : null}
          </Aviso>
        ) : cerca ? (
          <Aviso icono="est-credito-espera" titulo={`La factura ${cerca.f.numero} cumple 60 días en ${60 - cerca.dias} día${60 - cerca.dias === 1 ? "" : "s"}`} texto="Si no se paga, tu cuenta se bloquea y no podrás hacer pedidos nuevos.">
            {puedePagar ? <Boton titulo="Pagar" tipo="negro" alTocar={() => router.push("/pagar")} chico style={{ alignSelf: "flex-start", marginTop: 6 }} /> : null}
          </Aviso>
        ) : null}

        <View>
          <Fila icono="nav-facturas" titulo="Estado de cuenta y facturas" detalle={`${datos.facturas.length} documentos${vencidas.length ? ` · ${vencidas.length} vencida${vencidas.length === 1 ? "" : "s"}` : ""}`} tonoDetalle={vencidas.length ? color.rojo : undefined} alTocar={() => router.navigate("/facturas")} />
          {puedePagar ? <Fila icono="nav-pagar" titulo="Pagar" detalle="Tarjeta o transferencia" alTocar={() => router.push("/pagar")} /> : null}
          <Fila icono="nav-devolucion" titulo="Devoluciones" detalle={enRevision ? `${enRevision} en revisión` : "Solicita una desde tu factura"} alTocar={() => router.navigate("/devoluciones")} />
          <Fila icono="nav-notificaciones" titulo="Notificaciones" detalle={nuevas ? `${nuevas} sin leer` : "Al día"} contador={nuevas} alTocar={() => router.navigate("/notificaciones")} />
          <Fila icono="nav-cuenta" titulo="Perfil de la tienda" detalle={sesion.tienda.razonSocial} alTocar={() => router.navigate("/perfil")} />
          <Fila icono="nav-vendedor" titulo="Mi vendedor" detalle={sesion.tienda.vendedor.nombre} alTocar={() => router.navigate("/perfil")} />
        </View>
      </View>
    </Pantalla>
  );
}
