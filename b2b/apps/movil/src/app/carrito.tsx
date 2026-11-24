import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, View } from "react-native";
import { api, ErrorApi } from "@/api";
import { Encabezado, Pantalla, useAgregar } from "@/componentes/armazon";
import { Aviso, Boton, Cantidad, Cargando, Chip, FilaDato, FotoPieza, PuntoExistencia, Tarjeta, Texto, Vacio } from "@/componentes/base";
import { useAviso, useCarrito, usePermisos } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";

export default function Carrito() {
  const carrito = useCarrito((s) => s.carrito);
  const recargar = useCarrito((s) => s.recargar);
  const { cambiar, quitar } = useAgregar();
  const aviso = useAviso();
  const descontar = useCarrito((s) => s.descontar);
  const { vendedor, preciosOcultos } = usePermisos();
  const monto = (n: number, decimales?: boolean) => (preciosOcultos ? "Al facturar" : dinero(n, decimales));
  const [enviando, setEnviando] = useState(false);
  const { datos: cuenta, recargar: recargarCuenta } = useCarga(async () => ({ credito: await api.credito(), pedidos: await api.pedidos() }), []);

  useFocusEffect(
    useCallback(() => {
      recargar();
      recargarCuenta(true);
    }, [recargar, recargarCuenta])
  );

  const enviar = async () => {
    setEnviando(true);
    try {
      const p = await api.enviarPedido();
      await recargar();
      router.replace(`/confirmacion/${p.id}`);
    } catch (x) {
      if (x instanceof ErrorApi && x.codigo === "bloqueada") router.replace("/inicio");
      aviso.error(x);
    } finally {
      setEnviando(false);
    }
  };

  const confirmarQuitar = (codigo: string, nombre: string) => {
    if (Platform.OS === "web") return quitar(codigo);
    Alert.alert("Eliminar del carrito", nombre, [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: () => quitar(codigo) },
    ]);
  };

  const repetir = async () => {
    const ultimo = cuenta?.pedidos.find((p) => p.estado !== "rechazado");
    if (!ultimo) return aviso.mostrar("Todavía no tienes pedidos para repetir.");
    try {
      await api.repetirPedido(ultimo.id);
      await recargar();
    } catch (x) {
      aviso.error(x);
    }
  };

  if (!carrito)
    return (
      <Pantalla encabezado={<Encabezado titulo="Carrito" atras derecha={null} />}>
        <Cargando texto="Cargando tu carrito…" />
      </Pantalla>
    );

  if (carrito.lineas.length === 0)
    return (
      <Pantalla encabezado={<Encabezado titulo="Carrito" atras derecha={null} />}>
        <Vacio icono="nav-carrito" titulo="Tu carrito está vacío" texto="Busca por código o por vehículo, o repite tu último pedido en un toque.">
          <Boton titulo="Repetir pedido" alTocar={repetir} />
          <Boton titulo="Ir al pedido rápido" tipo="contorno" alTocar={() => router.navigate("/pedido-rapido")} />
        </Vacio>
      </Pantalla>
    );

  const credito = cuenta?.credito;
  const conCredito = !!credito && credito.limite > 0;
  const uso = conCredito ? Math.round(((credito.usado + carrito.total) / credito.limite) * 100) : 0;
  const porConfirmar = carrito.lineas.filter((l) => l.porConfirmar).length;

  return (
    <Pantalla
      encabezado={
        <Encabezado
          titulo="Carrito"
          atras
          derecha={
            <View style={{ backgroundColor: color.rojo, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
              <Texto v="mini" tono={color.blanco} style={{ fontFamily: fuente.negrita }}>
                {carrito.lineas.length} línea{carrito.lineas.length === 1 ? "" : "s"}
              </Texto>
            </View>
          }
        />
      }
      pie={
        <View style={{ gap: esp.s }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Texto v="chico" tono={color.gris4}>
              Total con ITBIS
            </Texto>
            <Texto v="numero" style={{ fontSize: 18 }}>
              {monto(carrito.total, true)}
            </Texto>
          </View>
          <Boton titulo="Enviar pedido" icono="nav-pedidos" alTocar={enviar} cargando={enviando} deshabilitado={!!credito?.bloqueada} />
        </View>
      }
    >
      <View style={{ gap: esp.m }}>
        {credito?.bloqueada ? (
          <Aviso icono="est-bloqueado" titulo="Tu cuenta está bloqueada" texto="Paga las facturas de más de 60 días para poder enviar este pedido. El carrito se queda guardado." />
        ) : carrito.pasaDelDisponiblePor > 0 ? (
          <Aviso icono="est-credito-espera" titulo={`Este pedido pasa tu disponible por ${monto(carrito.pasaDelDisponiblePor, true)}`} texto="Quedará en espera de aprobación de crédito. Te avisamos cuando lo aprueben." />
        ) : !conCredito && credito ? (
          <Aviso tono="gris" icono="nav-pagar" titulo="Tu tienda paga antes del despacho" texto="Al enviar el pedido te decimos cómo pagar con tarjeta o transferencia." />
        ) : null}
        {porConfirmar > 0 ? <Aviso tono="gris" icono="est-por-confirmar" titulo={`${porConfirmar} línea${porConfirmar === 1 ? "" : "s"} por confirmar`} texto="No hay existencia suficiente hoy. El almacén te confirma cuánto puede despachar." /> : null}

        <Tarjeta style={{ paddingVertical: 4 }}>
          {carrito.lineas.map((l, i) => (
            <View key={l.pieza.codigo} style={{ paddingVertical: 14, gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: color.gris2 }}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Pressable onPress={() => router.push(`/pieza/${l.pieza.codigo}`)} accessibilityRole="button" accessibilityLabel={`Ver ${l.pieza.nombre}`}>
                  <FotoPieza foto={l.pieza.foto} categoria={l.pieza.categoria} tam={60} />
                </Pressable>
                <View style={{ flex: 1, gap: 3 }}>
                  <Texto v="fuerte" numberOfLines={2}>
                    {l.pieza.nombre}
                  </Texto>
                  <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }} numberOfLines={1}>
                    {[l.pieza.codigo, l.pieza.marca, l.pieza.referencia].filter(Boolean).join(" · ")}
                  </Texto>
                  {l.porConfirmar ? <Chip texto={l.pieza.cantidadTotal === 0 ? "Por confirmar · sin existencia hoy" : `Por confirmar · hay ${l.pieza.cantidadTotal}`} fondo={color.ambarSuave} tono={color.ambar} punto={false} /> : <PuntoExistencia existencia={l.pieza.existencia} cantidad={l.pieza.cantidadTotal} />}
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: esp.s }}>
                <Cantidad valor={l.cantidad} alCambiar={(n) => cambiar(l.pieza.codigo, n)} alQuitar={() => confirmarQuitar(l.pieza.codigo, l.pieza.nombre)} />
                <View style={{ alignItems: "flex-end" }}>
                  <Texto v="numero" style={{ fontSize: 16 }}>
                    {monto(l.subtotal)}
                  </Texto>
                  <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                    {monto(l.pieza.precio)} c/u
                  </Texto>
                </View>
              </View>
              <Pressable onPress={() => confirmarQuitar(l.pieza.codigo, l.pieza.nombre)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Eliminar ${l.pieza.nombre}`} style={{ alignSelf: "flex-start" }}>
                <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.semi }}>
                  Eliminar
                </Texto>
              </Pressable>
            </View>
          ))}
        </Tarjeta>

        <Tarjeta>
          <FilaDato etiqueta={`Subtotal (${carrito.lineas.length} líneas · ${carrito.unidades} und.)`} valor={monto(carrito.subtotal, true)} />
          {carrito.descuento ? <FilaDato etiqueta={`Descuento del vendedor ${carrito.descuentoPct} %`} valor={`- ${monto(carrito.descuento, true)}`} tono={color.rojo} /> : null}
          <FilaDato etiqueta="ITBIS 18 %" valor={monto(carrito.itbis, true)} />
          <View style={{ height: 1, backgroundColor: color.gris2, marginVertical: 6 }} />
          <FilaDato etiqueta="Total" valor={monto(carrito.total, true)} fuerte />
        </Tarjeta>

        {vendedor ? (
          <Tarjeta style={{ gap: esp.s }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: esp.s }}>
              <View style={{ flex: 1 }}>
                <Texto v="fuerte">Descuento del vendedor</Texto>
                <Texto v="mini" tono={color.gris4}>
                  Tu tope es {vendedor.topeDescuento} %. Por encima lo aprueba ventas.
                </Texto>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: esp.s }}>
                <Boton titulo="−" tipo="contorno" chico alTocar={() => descontar((carrito.descuentoPct ?? 0) - 1).catch(aviso.error)} deshabilitado={!carrito.descuentoPct} style={{ width: 44, paddingHorizontal: 0 }} />
                <Texto v="numero" style={{ fontSize: 18, minWidth: 44, textAlign: "center" }}>
                  {carrito.descuentoPct ?? 0} %
                </Texto>
                <Boton titulo="+" tipo="contorno" chico alTocar={() => descontar((carrito.descuentoPct ?? 0) + 1).catch(aviso.error)} style={{ width: 44, paddingHorizontal: 0 }} />
              </View>
            </View>
            {carrito.pasaTopeDescuento ? <Aviso tono="gris" icono="est-credito-espera" titulo="Este descuento pasa tu tope" texto="El pedido se envía, pero el descuento queda por aprobar en ventas." /> : null}
          </Tarjeta>
        ) : null}

        {conCredito ? (
          <Tarjeta style={{ gap: esp.s }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Texto v="fuerte">Uso de tu límite</Texto>
              <Texto v="numero" tono={uso > 100 ? color.rojo : color.tinta}>
                {uso} %
              </Texto>
            </View>
            <View style={{ height: 10, flexDirection: "row", backgroundColor: color.gris1, overflow: "hidden" }}>
              <View style={{ width: `${Math.min(100, (credito.usado / credito.limite) * 100)}%`, backgroundColor: color.negro }} />
              <View style={{ width: `${Math.min(100 - Math.min(100, (credito.usado / credito.limite) * 100), (carrito.total / credito.limite) * 100)}%`, backgroundColor: color.rojo }} />
            </View>
            <Texto v="mini" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
              Usado {dinero(credito.usado)} · este pedido {monto(carrito.total, true)} · límite {dinero(credito.limite)}
            </Texto>
          </Tarjeta>
        ) : null}
        <Texto v="chico" tono={color.gris4}>
          Despacho desde el almacén Duarte.
        </Texto>
      </View>
    </Pantalla>
  );
}
