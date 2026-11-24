import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Keyboard, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, type Credito, type PiezaResumen } from "@/api";
import type { NombreIcono } from "@/datos/iconos";
import { useAviso, useCarrito, useModoDemo, usePermisos, useSesion } from "@/estado/almacenes";
import { dinero } from "@/tema/formato";
import { color, esp, fuente, radio, sombra, tactil } from "@/tema/tema";
import { BotonAsistente } from "./asistente";
import { Cantidad, FotoPieza, Icono, LineasVelocidad, PuntoExistencia, Texto } from "./base";
import { Barra, Entrada, Latido, movimientoReducido, Tocable } from "./movimiento";

export function LogoLCDC({ grande }: { grande?: boolean }) {
  const t = grande ? 40 : 26;
  return (
    <View accessibilityRole="image" accessibilityLabel="LCDC Autopartes, por La Casa del Colt">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
        <LineasVelocidad ancho={grande ? 30 : 20} />
        <Texto tono={color.blanco} style={{ fontFamily: fuente.titulo, fontSize: t, lineHeight: t + 2, letterSpacing: -0.5 }}>
          LCDC
        </Texto>
      </View>
      <Texto tono={color.rojo} style={{ fontFamily: fuente.titulo, fontSize: grande ? 15 : 10, lineHeight: grande ? 18 : 12, letterSpacing: 2, marginLeft: grande ? 18 : 12 }}>
        AUTOPARTES
      </Texto>
      <Texto tono="#C8C8C8" style={{ fontFamily: fuente.italica, fontSize: grande ? 10 : 8, lineHeight: grande ? 13 : 10, marginLeft: grande ? 18 : 12 }}>
        por La Casa del Colt
      </Texto>
    </View>
  );
}

export function AccionesEncabezado() {
  const unidades = useCarrito((s) => s.carrito?.lineas.length ?? 0);
  const [nuevas, setNuevas] = useState(0);
  const sesion = useSesion((s) => s.sesion);
  useEffect(() => {
    let vivo = true;
    if (sesion)
      api
        .notificaciones()
        .then((n) => vivo && setNuevas(n.filter((x) => !x.leida).length))
        .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sesion, unidades]);
  if (!sesion) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Pressable onPress={() => router.navigate("/notificaciones")} style={e.accion} accessibilityRole="button" accessibilityLabel={`Notificaciones, ${nuevas} sin leer`}>
        <Icono nombre="nav-notificaciones" claro />
        {nuevas > 0 && <View style={e.puntoRojo} />}
      </Pressable>
      <Pressable onPress={() => router.push("/carrito")} style={e.accion} accessibilityRole="button" accessibilityLabel={`Carrito, ${unidades} líneas`}>
        <Icono nombre="nav-carrito" claro />
        {unidades > 0 && (
          <Latido cuando={unidades} style={e.contador}>
            <Texto tono={color.blanco} style={{ fontFamily: fuente.numero, fontSize: 11, lineHeight: 13 }}>
              {unidades > 99 ? "99+" : unidades}
            </Texto>
          </Latido>
        )}
      </Pressable>
    </View>
  );
}

export function Encabezado({ titulo, atras, derecha, children }: { titulo?: string; atras?: boolean | (() => void); derecha?: ReactNode; children?: ReactNode }) {
  const m = useSafeAreaInsets();
  const volver = () => (typeof atras === "function" ? atras() : router.canGoBack() ? router.back() : router.replace("/inicio"));
  return (
    <View style={{ backgroundColor: color.negro, paddingTop: m.top }}>
      <View style={e.barra}>
        {atras ? (
          <Pressable onPress={volver} style={e.atras} accessibilityRole="button" accessibilityLabel="Volver" hitSlop={8}>
            <Icono nombre="nav-atras" tam={22} claro />
          </Pressable>
        ) : null}
        {titulo ? (
          <Texto v="titulo" tono={color.blanco} numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">
            {titulo}
          </Texto>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {derecha === undefined ? <AccionesEncabezado /> : derecha}
      </View>
      {children}
    </View>
  );
}

function AvisoFlotante({ abajo }: { abajo: number }) {
  const aviso = useAviso((s) => s.aviso);
  const cerrar = useAviso((s) => s.cerrar);
  if (!aviso) return null;
  return (
    <Entrada key={aviso.texto} style={[e.avisoFlotante, sombra, { bottom: abajo }]}>
      <Texto v="chico" tono={color.blanco} style={{ flex: 1, fontFamily: fuente.semi }}>
        {aviso.texto}
      </Texto>
      {aviso.accion ? (
        <Pressable
          onPress={() => {
            aviso.accion!.alTocar();
            cerrar();
          }}
          hitSlop={12}
          accessibilityRole="button"
        >
          <Texto v="fuerte" tono={color.rojo}>
            {aviso.accion.etiqueta}
          </Texto>
        </Pressable>
      ) : null}
    </Entrada>
  );
}

export function Pantalla({ encabezado, children, pie, sinAsistente, sinFranjaCliente, alRefrescar, fondo = color.blanco, relleno = true, estilo }: { encabezado?: ReactNode; children: ReactNode; pie?: ReactNode; sinAsistente?: boolean; sinFranjaCliente?: boolean; alRefrescar?: () => Promise<unknown>; fondo?: string; relleno?: boolean; estilo?: StyleProp<ViewStyle> }) {
  const m = useSafeAreaInsets();
  const sesion = useSesion((s) => s.sesion);
  const sinConexion = useModoDemo((s) => s.sinConexion);
  const [refrescando, setRefrescando] = useState(false);
  const [teclado, setTeclado] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const a = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setTeclado(true));
    const b = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setTeclado(false));
    return () => (a.remove(), b.remove());
  }, []);
  const conAsistente = !sinAsistente && !!sesion && !teclado;
  return (
    <View style={{ flex: 1, backgroundColor: fondo }}>
      {encabezado}
      {sesion?.vendedor && !sinFranjaCliente ? (
        <Pressable onPress={() => router.navigate("/cartera")} style={e.franjaCliente} accessibilityRole="button" accessibilityLabel={`Pidiendo para ${sesion.tienda.nombre}. Cambiar de cliente`}>
          <Icono nombre="nav-vendedor" tam={20} />
          <Texto v="chico" numberOfLines={1} style={{ flex: 1 }}>
            Pidiendo para <Texto v="chico" style={{ fontFamily: fuente.negrita }}>{sesion.tienda.nombre}</Texto>
          </Texto>
          <Texto v="chico" tono={color.rojo} style={{ fontFamily: fuente.semi }}>
            Cambiar
          </Texto>
        </Pressable>
      ) : null}
      {sinConexion && (
        <View style={e.sinConexion} accessibilityRole="alert">
          <Icono nombre="nav-sin-conexion" tam={20} claro />
          <Texto v="mini" tono={color.blanco} style={{ flex: 1 }}>
            Sin conexión · mostrando lo guardado en el teléfono
          </Texto>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[relleno && { padding: esp.m }, { paddingBottom: (conAsistente ? 52 + esp.m : 0) + esp.l }, estilo]}
          refreshControl={
            alRefrescar ? (
              <RefreshControl
                refreshing={refrescando}
                tintColor={color.rojo}
                onRefresh={async () => {
                  setRefrescando(true);
                  await alRefrescar().catch(() => {});
                  setRefrescando(false);
                }}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
        <AvisoFlotante abajo={conAsistente ? esp.m + 52 + esp.s : esp.m} />
        {conAsistente && <BotonAsistente />}
      </View>
      {pie ? <View style={[e.pie, { paddingBottom: teclado ? esp.s : Math.max(m.bottom, esp.m) }]}>{pie}</View> : null}
    </View>
  );
}

export function ResumenCredito({ credito, pasa }: { credito: Credito; pasa?: number }) {
  const vencido = credito.vencido ?? 0;
  if (credito.limite <= 0)
    return (
      <View style={e.credito}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: esp.s }}>
          <View>
            <Texto v="etiqueta" tono={credito.usado > 0 ? color.rojo : color.gris4}>
              Debes
            </Texto>
            <Texto v="numeroGrande" tono={credito.usado > 0 ? color.rojo : color.tinta}>
              {dinero(credito.usado)}
            </Texto>
          </View>
          <Texto v="fuerte">Tienda de contado</Texto>
        </View>
        <Texto v="chico" tono={color.gris4}>
          Pagas cada pedido con tarjeta o transferencia antes del despacho.
        </Texto>
      </View>
    );
  const pct = Math.min(100, Math.round((credito.usado / credito.limite) * 100));
  return (
    <View style={e.credito} accessibilityLabel={`Debes ${dinero(credito.usado)}. Crédito disponible ${dinero(credito.disponible)} de ${dinero(credito.limite)}`}>
      <View style={{ flexDirection: "row", gap: esp.m }}>
        <View style={{ flex: 1 }}>
          <Texto v="etiqueta" tono={credito.usado > 0 ? color.rojo : color.gris4}>
            Debes
          </Texto>
          <Texto v="numeroGrande" tono={credito.usado > 0 ? color.rojo : color.tinta} style={{ fontSize: 23, lineHeight: 28 }}>
            {dinero(Math.round(credito.usado))}
          </Texto>
        </View>
        <View style={{ width: 1, backgroundColor: color.gris2 }} />
        <View style={{ flex: 1 }}>
          <Texto v="etiqueta" tono={color.gris4}>
            Disponible
          </Texto>
          <Texto v="numeroGrande" style={{ fontSize: 23, lineHeight: 28 }}>
            {dinero(Math.round(credito.disponible))}
          </Texto>
        </View>
      </View>
      <View style={e.barraCredito}>
        <Barra fraccion={pct / 100} tono={color.rojo} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.s, flexWrap: "wrap" }}>
        <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
          Límite {dinero(credito.limite)} · usado {pct} % · plazo {credito.plazoDias} días
        </Texto>
      </View>
      {vencido > 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, backgroundColor: color.rojo }} />
          <Texto v="chico" tono={color.rojo} style={{ fontFamily: fuente.semi }}>
            De lo que debes, {dinero(vencido)} está vencido
          </Texto>
        </View>
      ) : null}
      {pasa && pasa > 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, backgroundColor: color.rojo }} />
          <Texto v="mini" tono={color.rojo} style={{ fontFamily: fuente.semi }}>
            Tu carrito pasa el disponible
          </Texto>
        </View>
      ) : null}
    </View>
  );
}

export function useAgregar() {
  const poner = useCarrito((s) => s.poner);
  const quitar = useCarrito((s) => s.quitar);
  const mostrar = useAviso((s) => s.mostrar);
  const error = useAviso((s) => s.error);
  return {
    async agregar(p: PiezaResumen, cantidad = 1, avisar = true) {
      try {
        await poner(p.codigo, cantidad);
        if (avisar) mostrar(`Agregado al carrito · ${p.nombre} × ${cantidad}`, { etiqueta: "Ver", alTocar: () => router.push("/carrito") });
      } catch (x) {
        error(x);
      }
    },
    async cambiar(codigo: string, cantidad: number) {
      try {
        await poner(codigo, cantidad);
      } catch (x) {
        error(x);
      }
    },
    async quitar(codigo: string) {
      try {
        await quitar(codigo);
      } catch (x) {
        error(x);
      }
    },
  };
}

export function ControlAgregar({ pieza, compacto }: { pieza: PiezaResumen; compacto?: boolean }) {
  const enCarrito = useCarrito((s) => s.carrito?.lineas.find((l) => l.pieza.codigo === pieza.codigo)?.cantidad ?? 0);
  const { agregar, cambiar, quitar } = useAgregar();
  const { puedePedir } = usePermisos();
  if (!puedePedir) return null;
  if (enCarrito > 0) return <Cantidad valor={enCarrito} alCambiar={(n) => cambiar(pieza.codigo, n)} alQuitar={() => quitar(pieza.codigo)} compacto={compacto} />;
  return (
    <Tocable onPress={() => agregar(pieza)} accessibilityRole="button" accessibilityLabel={`Agregar ${pieza.nombre}`} style={[e.agregar, { backgroundColor: color.rojo, minHeight: compacto ? 40 : tactil }]} estiloPresionado={{ backgroundColor: color.rojoPresionado }}>
      <Texto v="boton" tono={color.blanco} numberOfLines={1} style={{ fontSize: 14, alignSelf: "stretch", textAlign: "center" }}>
        {pieza.existencia === "sin" ? "+\u00A0Pedir" : "+\u00A0Agregar"}
      </Texto>
    </Tocable>
  );
}

export function Precio({ valor, tam = 16 }: { valor: number; tam?: number }) {
  const { verPrecios, preciosOcultos } = usePermisos();
  if (!verPrecios)
    return (
      <Texto v="mini" tono={color.gris3}>
        {preciosOcultos ? "Precio al facturar" : "Precio al aprobar tu cuenta"}
      </Texto>
    );
  return (
    <Texto v="numero" style={{ fontSize: tam, lineHeight: tam + 5 }}>
      {dinero(valor)}
    </Texto>
  );
}

export function FilaPieza({ pieza, orden = 0 }: { pieza: PiezaResumen; orden?: number }) {
  const ir = () => router.push(`/pieza/${pieza.codigo}`);
  return (
    <Entrada orden={orden} style={e.filaPieza}>
      <Pressable onPress={ir} accessibilityRole="button" accessibilityLabel={`Ver ${pieza.nombre}`}>
        <FotoPieza foto={pieza.foto} categoria={pieza.categoria} tam={64} />
      </Pressable>
      <View style={{ flex: 1, gap: 3 }}>
        <Pressable onPress={ir}>
          <Texto v="fuerte" numberOfLines={2}>
            {pieza.nombre}
          </Texto>
          <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }} numberOfLines={1}>
            {pieza.codigo}
            {pieza.referencia ? ` · Ref. ${pieza.referencia}` : ""}
          </Texto>
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {pieza.marca ? (
            <View style={{ backgroundColor: color.gris1, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Texto v="mini" style={{ fontFamily: fuente.semi }}>
                {pieza.marca}
              </Texto>
            </View>
          ) : null}
          {pieza.alternativas > 0 ? (
            <Texto v="mini" tono={color.gris4}>
              +{pieza.alternativas} marca{pieza.alternativas > 1 ? "s" : ""}
            </Texto>
          ) : null}
        </View>
        <PuntoExistencia existencia={pieza.existencia} cantidad={pieza.cantidadTotal} />
      </View>
      <View style={{ alignItems: "flex-end", justifyContent: "space-between", gap: esp.s }}>
        <Precio valor={pieza.precio} />
        <ControlAgregar pieza={pieza} compacto />
      </View>
    </Entrada>
  );
}

export function TarjetaPieza({ pieza, ancho = 156 }: { pieza: PiezaResumen; ancho?: number }) {
  return (
    <View style={[e.tarjetaPieza, { width: ancho }]}>
      <Pressable onPress={() => router.push(`/pieza/${pieza.codigo}`)} accessibilityRole="button" accessibilityLabel={`Ver ${pieza.nombre}`} style={{ gap: 4 }}>
        <FotoPieza foto={pieza.foto} categoria={pieza.categoria} tam={ancho - 18} style={{ height: 96, borderWidth: 0 }} />
        <Texto v="fuerte" numberOfLines={2} style={{ minHeight: 40, marginTop: 4 }}>
          {pieza.nombre}
        </Texto>
        <Texto v="mini" tono={color.gris3} numberOfLines={1} style={{ fontFamily: fuente.numeroRegular }}>
          {[pieza.marca, pieza.referencia].filter(Boolean).join(" · ") || pieza.codigo}
        </Texto>
        <Precio valor={pieza.precio} />
      </Pressable>
      <View style={{ marginTop: 6 }}>
        <ControlAgregar pieza={pieza} />
      </View>
    </View>
  );
}

export const pestanas: { ruta: string; titulo: string; icono: NombreIcono }[] = [
  { ruta: "inicio", titulo: "Inicio", icono: "nav-inicio" },
  { ruta: "buscar", titulo: "Buscar", icono: "nav-buscar" },
  { ruta: "pedido-rapido", titulo: "Pedido rápido", icono: "nav-pedido-rapido" },
  { ruta: "pedidos", titulo: "Pedidos", icono: "nav-pedidos" },
  { ruta: "cuenta", titulo: "Cuenta", icono: "nav-cuenta" },
];

function Pestana({ titulo, icono, sel, alTocar }: { titulo: string; icono: NombreIcono; sel: boolean; alTocar: () => void }) {
  const v = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (!sel || movimientoReducido()) return;
    v.setValue(0.72);
    Animated.spring(v, { toValue: 1, speed: 16, bounciness: 14, useNativeDriver: true }).start();
  }, [sel, v]);
  return (
    <Pressable onPress={alTocar} style={e.pestana} accessibilityRole="tab" accessibilityState={{ selected: sel }} accessibilityLabel={titulo}>
      <Animated.View style={[e.pestanaIcono, { transform: [{ scale: v }, { translateY: v.interpolate({ inputRange: [0.72, 1], outputRange: [3, 0] }) }] }]}>
        <Icono nombre={icono} tam={26} tono={sel ? color.rojo : color.gris4} />
      </Animated.View>
      <Texto numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} tono={sel ? color.rojo : color.gris4} style={{ fontFamily: sel ? fuente.negrita : fuente.media, fontSize: 11.5, lineHeight: 14 }}>
        {titulo}
      </Texto>
    </Pressable>
  );
}

export const pestanasVendedor: typeof pestanas = [
  { ruta: "vendedor", titulo: "Mi día", icono: "nav-inicio" },
  { ruta: "cartera", titulo: "Cartera", icono: "nav-vendedor" },
  { ruta: "buscar", titulo: "Catálogo", icono: "nav-buscar" },
  { ruta: "pedido-rapido", titulo: "Pedido rápido", icono: "nav-pedido-rapido" },
  { ruta: "pedidos", titulo: "Pedidos", icono: "nav-pedidos" },
];

export function BarraPestanas({ activa, alIr, lista = pestanas }: { activa: string; alIr: (ruta: string) => void; lista?: typeof pestanas }) {
  const m = useSafeAreaInsets();
  const [ancho, setAncho] = useState(0);
  const x = useState(() => new Animated.Value(0))[0];
  const indice = Math.max(
    0,
    lista.findIndex((p) => p.ruta === activa)
  );
  const paso = ancho / lista.length;
  useEffect(() => {
    if (!paso) return;
    if (movimientoReducido()) return x.setValue(indice * paso);
    Animated.spring(x, { toValue: indice * paso, speed: 18, bounciness: 6, useNativeDriver: true }).start();
  }, [indice, paso, x]);
  return (
    <View style={[e.pestanas, { paddingBottom: Math.max(m.bottom, 8) }]} accessibilityRole="tablist" onLayout={(ev) => {
        const w = ev.nativeEvent.layout.width;
        x.setValue((indice * w) / lista.length);
        setAncho(w);
      }}>
      {paso > 0 ? (
        <Animated.View pointerEvents="none" style={{ position: "absolute", top: -1, left: 0, width: paso, alignItems: "center", transform: [{ translateX: x }] }}>
          <View style={{ width: 36, height: 3, backgroundColor: color.rojo }} />
        </Animated.View>
      ) : null}
      {lista.map((p) => (
        <Pestana key={p.ruta} titulo={p.titulo} icono={p.icono} sel={p.ruta === activa} alTocar={() => alIr(p.ruta)} />
      ))}
    </View>
  );
}

const e = StyleSheet.create({
  barra: { minHeight: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: esp.m, gap: esp.s },
  atras: { width: tactil, height: tactil, marginLeft: -12, alignItems: "center", justifyContent: "center" },
  accion: { width: tactil, height: tactil, alignItems: "center", justifyContent: "center" },
  puntoRojo: { position: "absolute", top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: color.rojo },
  contador: { position: "absolute", top: 3, right: 1, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: color.rojo, alignItems: "center", justifyContent: "center" },
  avisoFlotante: { position: "absolute", left: esp.m, right: esp.m, minHeight: 48, flexDirection: "row", alignItems: "center", gap: esp.m, backgroundColor: color.tinta, paddingVertical: 12, paddingHorizontal: esp.m, borderLeftWidth: 4, borderLeftColor: color.rojo },
  franjaCliente: { flexDirection: "row", alignItems: "center", gap: esp.s, minHeight: tactil, paddingHorizontal: esp.m, backgroundColor: color.rojoSuave, borderBottomWidth: 1, borderBottomColor: color.gris2 },
  sinConexion: { flexDirection: "row", alignItems: "center", gap: esp.s, backgroundColor: color.gris4, paddingHorizontal: esp.m, paddingVertical: 8 },
  pie: { borderTopWidth: 1, borderTopColor: color.gris2, backgroundColor: color.blanco, paddingHorizontal: esp.m, paddingTop: esp.m, gap: esp.s },
  credito: { borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: esp.m, gap: esp.s, backgroundColor: color.blanco },
  barraCredito: { height: 8, flexDirection: "row", overflow: "hidden", backgroundColor: color.gris2 },
  agregar: { minWidth: 96, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderRadius: radio },
  filaPieza: { flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.gris2 },
  tarjetaPieza: { borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: 8, backgroundColor: color.blanco },
  pestanas: { flexDirection: "row", borderTopWidth: 1, borderTopColor: color.gris2, backgroundColor: color.blanco },
  pestana: { flex: 1, alignItems: "center", gap: 2, paddingTop: 8, paddingBottom: 2, minHeight: 56 },
  pestanaIcono: { width: 40, height: 30, alignItems: "center", justifyContent: "center" },
});
