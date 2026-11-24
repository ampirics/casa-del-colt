import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, type Categoria, type Pedido } from "@/api";
import { AccionesEncabezado, ControlAgregar, LogoLCDC, Pantalla, Precio, ResumenCredito, TarjetaPieza } from "@/componentes/armazon";
import { Aviso, Boton, Cargando, ErrorCarga, estadosPedido, FilaDato, FotoPieza, Franjas, Icono, iconoCategoria, nombreCategoria, Tarjeta, Texto, TituloSeccion, Vacio } from "@/componentes/base";
import type { NombreIcono } from "@/datos/iconos";
import { useAviso, useCarrito, usePermisos, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaCorta, hora, saludo } from "@/tema/formato";
import { Entrada, Tocable } from "@/componentes/movimiento";
import { color, esp, fuente, radio, tactil } from "@/tema/tema";

const pasos: Pedido["estado"][] = ["recibido", "aprobado", "en_preparacion", "despachado", "entregado"];

function UltimoPedido({ p }: { p: Pedido }) {
  const hasta = pasos.indexOf(p.estado);
  const info = estadosPedido[p.estado];
  return (
    <Pressable onPress={() => router.navigate(`/pedido/${p.id}`)} accessibilityRole="button" accessibilityLabel={`Último pedido ${p.id}, ${info.texto}`}>
      <Tarjeta style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Icono nombre={info.icono} tam={36} />
          <View style={{ flex: 1 }}>
            <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
              Último pedido · {p.id}
            </Texto>
            <Texto v="fuerte" style={{ fontSize: 17 }}>
              {info.texto} · almacén {p.almacen}
            </Texto>
            <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
              {p.lineas.length} líneas · {dinero(p.total)} · {fechaCorta(p.recibido)} {hora(p.recibido)}
            </Texto>
          </View>
        </View>
        {hasta >= 0 ? (
          <View style={{ flexDirection: "row", gap: 4 }}>
            {pasos.map((x, i) => (
              <View key={x} style={{ flex: 1, gap: 6 }}>
                <View style={{ height: 4, backgroundColor: i <= hasta ? color.rojo : color.gris2 }} />
                <Texto numberOfLines={2} tono={i <= hasta ? color.tinta : color.gris3} style={{ fontFamily: i === hasta ? fuente.negrita : fuente.media, fontSize: 10, lineHeight: 12 }}>
                  {estadosPedido[x].texto}
                </Texto>
              </View>
            ))}
          </View>
        ) : null}
      </Tarjeta>
    </Pressable>
  );
}

function Acceso({ icono, titulo, alTocar, destacado }: { icono: NombreIcono; titulo: string; alTocar: () => void; destacado?: boolean }) {
  return (
    <Tocable onPress={alTocar} escala={0.94} accessibilityRole="button" accessibilityLabel={titulo} style={{ flex: 1, minHeight: 96, paddingHorizontal: 4, paddingVertical: 10, gap: 8, alignItems: "center", justifyContent: "center", borderRadius: radio, backgroundColor: destacado ? color.rojoSuave : color.gris1, borderBottomWidth: 3, borderBottomColor: destacado ? color.rojo : color.gris1 }}>
      <Icono nombre={icono} tam={28} tono={destacado ? color.rojo : undefined} />
      <Texto tono={destacado ? color.rojo : color.tinta} style={{ fontFamily: destacado ? fuente.negrita : fuente.semi, fontSize: 12, lineHeight: 14, textAlign: "center" }} numberOfLines={2}>
        {titulo}
      </Texto>
    </Tocable>
  );
}

export default function Inicio() {
  const esVendedor = useSesion((s) => !!s.sesion?.vendedor);
  return esVendedor ? <Redirect href="/vendedor" /> : <InicioTienda />;
}

function InicioTienda() {
  const m = useSafeAreaInsets();
  const sesion = useSesion((s) => s.sesion)!;
  const carrito = useCarrito((s) => s.carrito);
  const recargarCarrito = useCarrito((s) => s.recargar);
  const aviso = useAviso();
  const { puedePedir, puedePagar } = usePermisos();
  const [q, setQ] = useState("");
  const [repitiendo, setRepitiendo] = useState(false);
  const { datos, cargando, error, recargar, sinConexion } = useCarga(async () => {
    const [credito, pedidos, comprar, frecuentes, facturas] = await Promise.all([api.credito(), api.pedidos(), api.comprarDeNuevo(), api.frecuentes(), api.facturas()]);
    return { credito, pedidos, comprar, frecuentes, facturas };
  }, [sesion.tienda.id]);

  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );

  const buscar = () => router.navigate({ pathname: "/buscar", params: { q: q.trim() } });
  const repetir = async () => {
    const ultimo = datos?.pedidos.find((p) => p.estado !== "rechazado");
    if (!ultimo) return aviso.mostrar("Todavía no tienes pedidos para repetir.");
    setRepitiendo(true);
    try {
      await api.repetirPedido(ultimo.id);
      await recargarCarrito();
      router.push("/carrito");
    } catch (x) {
      aviso.error(x);
    } finally {
      setRepitiendo(false);
    }
  };

  const pendiente = sesion.tienda.estadoCuenta === "pendiente";
  const vencida = datos?.facturas.filter((f) => f.estado === "vencida" && f.saldo > 0).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const categorias = Object.keys(nombreCategoria) as Categoria[];

  return (
    <Pantalla
      relleno={false}
      alRefrescar={() => recargar(true)}
    >
        <View style={{ backgroundColor: color.negro, paddingTop: m.top + esp.s, paddingHorizontal: esp.m, paddingBottom: esp.m, gap: 12, overflow: "hidden" }}>
          <Franjas style={{ top: m.top + 64, opacity: 0.4 }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <LogoLCDC />
            <AccionesEncabezado />
          </View>
          <View>
            <Texto v="chico" tono="#C8C8C8">
              {saludo()}
            </Texto>
            <Texto v="tituloGrande" tono={color.blanco} numberOfLines={2} style={sesion.tienda.nombre.length > 18 ? { fontSize: 22, lineHeight: 26 } : undefined}>
              {sesion.tienda.nombre}
            </Texto>
            <Texto v="chico" tono="#C8C8C8">
              {sesion.tienda.ciudad} · Cliente {sesion.tienda.cliente}
            </Texto>
          </View>
          <View style={{ flexDirection: "row", backgroundColor: color.blanco, borderRadius: radio, alignItems: "center", paddingLeft: 12 }}>
            <Icono nombre="nav-buscar" tam={22} />
            <TextInput value={q} onChangeText={setQ} onSubmitEditing={buscar} returnKeyType="search" placeholder="Código, referencia o pieza" placeholderTextColor={color.gris3} accessibilityLabel="Buscar por código, referencia o pieza" style={{ flex: 1, minHeight: 52, paddingHorizontal: 10, fontFamily: fuente.regular, fontSize: 16, color: color.tinta }} />
            <Pressable onPress={buscar} accessibilityRole="button" accessibilityLabel="Buscar" style={{ backgroundColor: color.rojo, minHeight: tactil, margin: 4, paddingHorizontal: esp.m, justifyContent: "center", borderRadius: 2 }}>
              <Texto v="boton" tono={color.blanco}>
                Buscar
              </Texto>
            </Pressable>
          </View>
          <Boton titulo="Buscar por vehículo" icono="nav-buscar-vehiculo" tipo="contorno" alTocar={() => router.navigate("/vehiculo")} chico />
        </View>
      <View style={{ padding: esp.m, gap: esp.m }}>
        {cargando && !datos ? (
          <Cargando texto="Cargando tu cuenta…" />
        ) : error && !datos ? (
          <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tu cuenta" />
        ) : datos ? (
          <>
            {pendiente ? (
              <>
                <Vacio icono="est-credito-espera" titulo="Tu cuenta está en revisión" texto="LCDC Autopartes está validando tu RNC y tu crédito. Normalmente toma un día hábil." />
                <Aviso tono="gris" icono="nav-chat" titulo="Mientras tanto puedes ver el catálogo" texto="Los precios y el carrito se activan cuando aprueben tu cuenta." />
                <Boton titulo="Ver catálogo sin precios" tipo="negro" alTocar={() => router.navigate("/buscar")} />
              </>
            ) : datos.credito.bloqueada ? (
              <>
                <Aviso icono="est-bloqueado" titulo="Tu cuenta está bloqueada" texto="Tienes facturas con más de 60 días. Paga para volver a hacer pedidos." />
                {vencida ? (
                  <Tarjeta>
                    <Texto v="fuerte" style={{ fontFamily: fuente.numero }}>
                      Factura {vencida.numero}
                    </Texto>
                    <FilaDato etiqueta="Emitida" valor={fechaCorta(vencida.fecha)} />
                    <FilaDato etiqueta="Venció" valor={fechaCorta(vencida.vence)} />
                    <FilaDato etiqueta="Saldo" valor={dinero(vencida.saldo)} />
                  </Tarjeta>
                ) : null}
                {puedePagar ? <Boton titulo="Pagar facturas vencidas" icono="nav-pagar" alTocar={() => router.push("/pagar")} /> : <Aviso tono="gris" titulo="Solo el dueño de la tienda puede pagar" />}
                <ResumenCredito credito={datos.credito} />
              </>
            ) : (
              <Entrada style={{ gap: esp.s }}>
                <ResumenCredito credito={datos.credito} pasa={carrito?.pasaDelDisponiblePor} />
                {puedePagar && datos.credito.usado > 0 ? <Boton titulo={(datos.credito.vencido ?? 0) > 0 ? "Pagar lo vencido" : "Pagar facturas"} icono="nav-pagar" tipo={(datos.credito.vencido ?? 0) > 0 ? "primario" : "contorno"} chico alTocar={() => router.push("/pagar")} /> : null}
              </Entrada>
            )}

            {!pendiente ? (
              <Entrada orden={1} style={{ flexDirection: "row", gap: esp.s }}>
                <Acceso icono="nav-pedido-rapido" titulo="Pedido rápido" alTocar={() => router.navigate("/pedido-rapido")} />
                <Acceso icono="nav-pedidos" titulo={repitiendo ? "Agregando…" : "Repetir pedido"} alTocar={repetir} destacado />
                <Acceso icono="nav-facturas" titulo="Mis facturas" alTocar={() => router.navigate("/facturas")} />
                {puedePagar ? <Acceso icono="nav-pagar" titulo="Pagar" alTocar={() => router.push("/pagar")} /> : <Acceso icono="nav-devolucion" titulo="Devoluciones" alTocar={() => router.navigate("/devoluciones")} />}
              </Entrada>
            ) : null}

            {datos.pedidos[0] ? (
              <Entrada orden={2}>
                <UltimoPedido p={datos.pedidos[0]} />
              </Entrada>
            ) : null}

            {datos.comprar.length > 0 && puedePedir ? (
              <Entrada orden={3}>
                <TituloSeccion accion={{ etiqueta: "Ver todo", alTocar: () => router.navigate("/pedidos") }}>Comprar de nuevo</TituloSeccion>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.m }} contentContainerStyle={{ paddingHorizontal: esp.m, gap: esp.s }}>
                  {datos.comprar.map((p) => (
                    <TarjetaPieza key={p.codigo} pieza={p} />
                  ))}
                </ScrollView>
              </Entrada>
            ) : null}

            {datos.frecuentes.length > 0 && puedePedir ? (
              <Entrada orden={4}>
                <TituloSeccion>Tus compras frecuentes</TituloSeccion>
                <Tarjeta style={{ paddingVertical: 4 }}>
                  {datos.frecuentes.map((f, i) => (
                    <View key={f.pieza.codigo} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: color.gris2 }}>
                      <Pressable onPress={() => router.push(`/pieza/${f.pieza.codigo}`)} accessibilityRole="button" accessibilityLabel={`Ver ${f.pieza.nombre}`}>
                        <FotoPieza foto={f.pieza.foto} categoria={f.pieza.categoria} tam={52} />
                      </Pressable>
                      <View style={{ flex: 1 }}>
                        <Texto v="fuerte" numberOfLines={2}>
                          {f.pieza.nombre}
                        </Texto>
                        <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }} numberOfLines={1}>
                          {f.pieza.marca} · {f.pieza.referencia}
                        </Texto>
                        <Texto v="mini" tono={color.gris4}>
                          {f.cada} · {f.cantidad} und.
                        </Texto>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 6 }}>
                        <Precio valor={f.pieza.precio} tam={15} />
                        <ControlAgregar pieza={f.pieza} compacto />
                      </View>
                    </View>
                  ))}
                </Tarjeta>
              </Entrada>
            ) : null}

            <Entrada orden={5}>
              <TituloSeccion>Categorías</TituloSeccion>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: esp.s }}>
                {categorias.map((c) => (
                  <Pressable key={c} onPress={() => router.navigate({ pathname: "/buscar", params: { categoria: c } })} accessibilityRole="button" accessibilityLabel={nombreCategoria[c]} style={{ width: "23%", flexGrow: 1, alignItems: "center", gap: 6 }}>
                    <View style={{ alignSelf: "stretch", height: 64, backgroundColor: color.gris1, borderRadius: radio, alignItems: "center", justifyContent: "center" }}>
                      <Icono nombre={iconoCategoria[c]} tam={32} />
                    </View>
                    <Texto numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: fuente.semi, fontSize: 11, lineHeight: 14, letterSpacing: -0.2 }}>
                      {nombreCategoria[c]}
                    </Texto>
                  </Pressable>
                ))}
              </View>
            </Entrada>
          </>
        ) : null}
      </View>
    </Pantalla>
  );
}
