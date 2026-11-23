import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, View } from "react-native";
import { api, type EstadoPedido } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Cargando, Chip, ErrorCarga, estadosPedido, FilaDato, FotoPieza, Tarjeta, Texto } from "@/componentes/base";
import { useAviso, useCarrito, usePermisos, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaHora } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";

const pasos: EstadoPedido[] = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"];

export default function DetallePedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sesion = useSesion((s) => s.sesion)!;
  const recargarCarrito = useCarrito((s) => s.recargar);
  const aviso = useAviso();
  const { puedePedir } = usePermisos();
  const [repitiendo, setRepitiendo] = useState(false);
  const { datos: p, cargando, error, recargar, sinConexion } = useCarga(() => api.pedido(id), [id]);

  const repetir = async () => {
    setRepitiendo(true);
    try {
      await api.repetirPedido(id);
      await recargarCarrito();
      router.push("/carrito");
    } catch (x) {
      aviso.error(x);
    } finally {
      setRepitiendo(false);
    }
  };

  if (!p)
    return (
      <Pantalla encabezado={<Encabezado titulo={id} atras={() => router.navigate("/pedidos")} />}>
        {cargando ? <Cargando texto="Cargando el pedido…" /> : error ? <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="el pedido" /> : null}
      </Pantalla>
    );

  const e = estadosPedido[p.estado];
  const hasta = pasos.indexOf(p.estado);
  const fechaDe = (x: EstadoPedido) => p.historial.find((h) => h.estado === x)?.fecha;

  return (
    <Pantalla encabezado={<Encabezado titulo={p.id} atras={() => router.navigate("/pedidos")} />} alRefrescar={() => recargar(true)}>
      <View style={{ gap: esp.m }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: esp.s }}>
          <Chip texto={e.texto} fondo={e.fondo} tono={e.tono} />
          <Texto v="numero" tono={p.ordenSap ? color.tinta : color.gris3}>
            {p.ordenSap ? `Orden SAP ${p.ordenSap}` : "Aún sin orden en SAP"}
          </Texto>
        </View>

        {p.estado === "en_espera_de_credito" ? <Aviso icono="est-credito-espera" titulo="En espera de aprobación de crédito" texto="El pedido pasa tu disponible. Crédito lo revisa en horario laboral." /> : null}
        {p.estado === "rechazado" ? <Aviso icono="est-bloqueado" titulo="Pedido rechazado" texto="Crédito no aprobó este pedido. Habla con tu vendedor para revisarlo." /> : null}

        {hasta >= 0 ? (
          <View>
            {pasos.map((x, i) => {
              const hecho = i < hasta;
              const actual = i === hasta;
              const f = fechaDe(x);
              return (
                <View key={x} style={{ flexDirection: "row", gap: 12, minHeight: 52 }}>
                  <View style={{ alignItems: "center", width: 24 }}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: actual ? 6 : 2, borderColor: actual ? color.rojo : hecho ? color.negro : color.gris2, backgroundColor: hecho ? color.negro : color.blanco }} />
                    {i < pasos.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: hecho ? color.negro : color.gris2 }} /> : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: 12 }}>
                    <Texto v="fuerte" tono={hecho || actual ? color.tinta : color.gris3} style={actual ? { fontFamily: fuente.italica } : undefined}>
                      {estadosPedido[x].texto}
                    </Texto>
                    <Texto v="mini" tono={actual ? color.rojo : color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                      {f ? fechaHora(f) : i === hasta + 1 ? "Próximo paso" : "Pendiente"}
                      {x === "en_preparacion" && f ? ` · ${p.almacen}` : ""}
                    </Texto>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        <Tarjeta style={{ paddingVertical: 4 }}>
          {p.lineas.map((l, i) => (
            <View key={l.pieza.codigo} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: color.gris2 }}>
              <FotoPieza foto={l.pieza.foto} categoria={l.pieza.categoria} tam={44} />
              <View style={{ flex: 1 }}>
                <Texto v="fuerte" numberOfLines={2}>
                  {l.pieza.nombre} × {l.cantidad}
                </Texto>
                <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }} numberOfLines={1}>
                  {[l.pieza.codigo, l.pieza.marca, l.pieza.referencia].filter(Boolean).join(" · ")}
                </Texto>
                {l.porConfirmar ? (
                  <Texto v="mini" tono={color.ambar} style={{ fontFamily: fuente.semi }}>
                    Por confirmar
                  </Texto>
                ) : null}
              </View>
              <Texto v="numero">{dinero(l.subtotal)}</Texto>
            </View>
          ))}
        </Tarjeta>

        <Tarjeta>
          {p.tomadoPor ? <FilaDato etiqueta="Tomado por" valor={p.tomadoPor} /> : null}
          <FilaDato etiqueta="Subtotal" valor={dinero(p.subtotal, true)} />
          {p.descuento ? <FilaDato etiqueta={`Descuento del vendedor ${p.descuentoPct} %${p.descuentoPorAprobar ? " · por aprobar" : ""}`} valor={`- ${dinero(p.descuento, true)}`} tono={color.rojo} /> : null}
          <FilaDato etiqueta="ITBIS 18 %" valor={dinero(p.itbis, true)} />
          <View style={{ height: 1, backgroundColor: color.gris2, marginVertical: 6 }} />
          <FilaDato etiqueta="Total" valor={dinero(p.total, true)} fuerte />
        </Tarjeta>

        <Aviso tono="gris" icono="nav-facturas" titulo={p.factura ? `Factura ${p.factura}` : "Factura"} texto={p.factura ? "Te la enviamos al correo. También está en tu estado de cuenta." : "Se genera cuando el pedido sale del almacén."}>
          {p.factura ? <Boton titulo="Ver en estado de cuenta" tipo="texto" alTocar={() => router.navigate("/facturas")} chico style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} /> : null}
        </Aviso>

        <View style={{ flexDirection: "row", gap: esp.s }}>
          {puedePedir ? <Boton titulo="Repetir este pedido" tipo="negro" alTocar={repetir} cargando={repitiendo} style={{ flex: 1 }} /> : null}
          <Boton titulo="Hablar con mi vendedor" tipo="contorno" alTocar={() => Linking.openURL(`https://wa.me/1${sesion.tienda.vendedor.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola, te escribo por el pedido ${p.id}`)}`).catch(() => aviso.mostrar(`Llama a ${sesion.tienda.vendedor.nombre}: ${sesion.tienda.vendedor.telefono}`))} style={{ flex: 1 }} />
        </View>
      </View>
    </Pantalla>
  );
}
