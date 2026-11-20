import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, type Credito, type PiezaResumen, type PreguntaAsistente, type RespuestaAsistente } from "@/api";
import type { NombreIcono } from "@/datos/iconos";
import { useAsistente, useAviso, useCarrito, useModoDemo, usePermisos, useSesion } from "@/estado/almacenes";
import { dinero } from "@/tema/formato";
import { color, esp, fuente, radio, sombra, tactil } from "@/tema/tema";
import { Boton, Cantidad, FilaDato, FotoPieza, Icono, LineasVelocidad, PuntoExistencia, Texto } from "./base";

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
          <View style={e.contador}>
            <Texto tono={color.blanco} style={{ fontFamily: fuente.numero, fontSize: 11, lineHeight: 13 }}>
              {unidades > 99 ? "99+" : unidades}
            </Texto>
          </View>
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
    <View style={[e.avisoFlotante, sombra, { bottom: abajo, borderLeftColor: aviso.tono === "error" ? color.rojo : color.rojo }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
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
    </View>
  );
}

export function Pantalla({ encabezado, children, pie, sinAsistente, alRefrescar, fondo = color.blanco, relleno = true, estilo }: { encabezado?: ReactNode; children: ReactNode; pie?: ReactNode; sinAsistente?: boolean; alRefrescar?: () => Promise<unknown>; fondo?: string; relleno?: boolean; estilo?: StyleProp<ViewStyle> }) {
  const m = useSafeAreaInsets();
  const abrir = useAsistente((s) => s.abrir);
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
          contentContainerStyle={[relleno && { padding: esp.m }, { paddingBottom: (conAsistente ? 48 + esp.m : 0) + esp.l }, estilo]}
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
        <AvisoFlotante abajo={conAsistente ? esp.m + 48 + esp.s : esp.m} />
        {conAsistente && (
          <Pressable onPress={abrir} style={[e.botonAsistente, sombra]} accessibilityRole="button" accessibilityLabel="Abrir el asistente">
            <Icono nombre="nav-asistente" tam={28} />
          </Pressable>
        )}
      </View>
      {pie ? <View style={[e.pie, { paddingBottom: teclado ? esp.s : Math.max(m.bottom, esp.m) }]}>{pie}</View> : null}
    </View>
  );
}

export function ResumenCredito({ credito, pasa }: { credito: Credito; pasa?: number }) {
  if (credito.limite <= 0)
    return (
      <View style={e.credito}>
        <Texto v="fuerte">Sin crédito</Texto>
        <Texto v="chico" tono={color.gris4}>
          Pagas cada pedido con tarjeta o transferencia antes del despacho.
        </Texto>
      </View>
    );
  const pct = Math.min(100, Math.round((credito.usado / credito.limite) * 100));
  return (
    <View style={e.credito} accessibilityLabel={`Crédito disponible ${dinero(credito.disponible)} de ${dinero(credito.limite)}`}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Texto v="fuerte">Crédito disponible</Texto>
        <Texto v="chico" tono={color.gris4}>
          Plazo {credito.plazoDias} días
        </Texto>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: esp.s, flexWrap: "wrap" }}>
        <Texto v="numeroGrande">{dinero(credito.disponible)}</Texto>
        <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular, paddingBottom: 5 }}>
          de {dinero(credito.limite)}
        </Texto>
      </View>
      <View style={e.barraCredito}>
        <View style={{ width: `${pct}%`, backgroundColor: color.negro, borderRadius: 4 }} />
        <View style={{ flex: 1, backgroundColor: "#F2A0A4" }} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.s, flexWrap: "wrap" }}>
        <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
          Usado {dinero(credito.usado)} · {pct}%
        </Texto>
        {pasa && pasa > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 8, height: 8, backgroundColor: color.rojo }} />
            <Texto v="mini" tono={color.rojo} style={{ fontFamily: fuente.semi }}>
              Tu carrito pasa el disponible
            </Texto>
          </View>
        ) : null}
      </View>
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
    <Pressable onPress={() => agregar(pieza)} accessibilityRole="button" accessibilityLabel={`Agregar ${pieza.nombre}`} style={({ pressed }) => [e.agregar, { backgroundColor: pressed ? color.rojoPresionado : color.rojo, minHeight: compacto ? 40 : tactil }]}>
      <Texto v="boton" tono={color.blanco} numberOfLines={1} style={{ fontSize: 14, alignSelf: "stretch", textAlign: "center" }}>
        {pieza.existencia === "sin" ? "+\u00A0Pedir" : "+\u00A0Agregar"}
      </Texto>
    </Pressable>
  );
}

export function Precio({ valor, tam = 16 }: { valor: number; tam?: number }) {
  const { verPrecios } = usePermisos();
  if (!verPrecios)
    return (
      <Texto v="mini" tono={color.gris3}>
        Precio al aprobar tu cuenta
      </Texto>
    );
  return (
    <Texto v="numero" style={{ fontSize: tam, lineHeight: tam + 5 }}>
      {dinero(valor)}
    </Texto>
  );
}

export function FilaPieza({ pieza }: { pieza: PiezaResumen }) {
  const ir = () => router.push(`/pieza/${pieza.codigo}`);
  return (
    <View style={e.filaPieza}>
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
    </View>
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

export function PanelAsistente() {
  const { abierto, cerrar } = useAsistente();
  return (
    <Modal visible={abierto} transparent animationType="slide" onRequestClose={cerrar} statusBarTranslucent>
      {abierto ? <ContenidoAsistente /> : null}
    </Modal>
  );
}

function ContenidoAsistente() {
  const cerrar = useAsistente((s) => s.cerrar);
  const sesion = useSesion((s) => s.sesion);
  const recargar = useCarrito((s) => s.recargar);
  const mostrar = useAviso((s) => s.mostrar);
  const m = useSafeAreaInsets();
  const [preguntas, setPreguntas] = useState<PreguntaAsistente[]>([]);
  const [activa, setActiva] = useState<PreguntaAsistente | null>(null);
  const [respuesta, setRespuesta] = useState<RespuestaAsistente | null>(null);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    api
      .preguntasAsistente()
      .then(setPreguntas)
      .catch(() => setFallo(true));
  }, []);

  const preguntar = async (p: PreguntaAsistente) => {
    setActiva(p);
    setRespuesta(null);
    setCargando(true);
    setFallo(false);
    try {
      const r = await api.responderAsistente(p.id);
      setRespuesta(r);
      setCantidades(Object.fromEntries(r.piezas.map((x) => [x.pieza.codigo, x.cantidad])));
    } catch {
      setFallo(true);
    } finally {
      setCargando(false);
    }
  };

  const ejecutar = async () => {
    if (!respuesta?.accion) return;
    if (respuesta.accion.tipo === "ir" && respuesta.accion.destino) {
      cerrar();
      router.push(respuesta.accion.destino as never);
      return;
    }
    setCargando(true);
    try {
      for (const x of respuesta.piezas) await api.ponerEnCarrito(x.pieza.codigo, cantidades[x.pieza.codigo] ?? x.cantidad);
      await recargar();
      cerrar();
      mostrar(`Agregadas ${respuesta.piezas.length} piezas al carrito`, { etiqueta: "Ver", alTocar: () => router.push("/carrito") });
    } catch {
      setFallo(true);
    } finally {
      setCargando(false);
    }
  };

  const totalSugerido = respuesta ? respuesta.piezas.reduce((a, x) => a + x.pieza.precio * (cantidades[x.pieza.codigo] ?? x.cantidad), 0) : 0;

  return (
    <>
      <Pressable style={e.fondoModal} onPress={cerrar} accessibilityLabel="Cerrar el asistente" />
      <View style={[e.hoja, { paddingBottom: Math.max(m.bottom, esp.m) }]} accessibilityViewIsModal>
        <View style={e.hojaCabeza}>
          <Icono nombre="nav-asistente" tam={26} claro />
          <View style={{ flex: 1 }}>
            <Texto v="titulo" tono={color.blanco} style={{ fontSize: 17 }}>
              Asistente LCDC
            </Texto>
            <Texto v="mini" tono="#C8C8C8">
              Respuestas con tus datos · sin IA en esta demo
            </Texto>
          </View>
          <Pressable onPress={cerrar} style={e.accion} accessibilityRole="button" accessibilityLabel="Cerrar">
            <Icono nombre="nav-cerrar" tam={20} claro />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: esp.m, gap: esp.s }} keyboardShouldPersistTaps="handled">
          {!activa ? (
            <>
              <Texto v="fuerte" style={{ fontSize: 16, marginBottom: 4 }}>
                Hola, {sesion?.tienda.nombre}. ¿En qué te ayudo?
              </Texto>
              {preguntas.map((p) => (
                <Pressable key={p.id} onPress={() => preguntar(p)} style={e.pregunta} accessibilityRole="button">
                  <LineasVelocidad ancho={18} tono={color.gris3} />
                  <Texto v="fuerte" style={{ flex: 1 }}>
                    {p.texto}
                  </Texto>
                  <Icono nombre="nav-flecha" tam={16} />
                </Pressable>
              ))}
              {fallo && (
                <Texto v="chico" tono={color.rojo}>
                  No pude cargar las preguntas. Revisa tu conexión.
                </Texto>
              )}
              <Texto v="mini" tono={color.gris3} style={{ marginTop: esp.s }}>
                Para algo más, escríbele a {sesion?.tienda.vendedor.nombre}.
              </Texto>
            </>
          ) : (
            <>
              <View style={e.burbuja}>
                <Texto v="fuerte" tono={color.blanco}>
                  {activa.texto}
                </Texto>
              </View>
              {cargando && !respuesta ? (
                <View style={{ alignItems: "center", padding: esp.l }}>
                  <LineasVelocidad ancho={56} />
                </View>
              ) : null}
              {fallo ? (
                <Texto v="chico" tono={color.rojo}>
                  No pude responder ahora. Inténtalo de nuevo.
                </Texto>
              ) : null}
              {respuesta ? (
                <>
                  <View style={{ backgroundColor: color.gris1, padding: 12 }}>
                    <Texto v="cuerpo">{respuesta.texto}</Texto>
                  </View>
                  {respuesta.filas.length > 0 && (
                    <View style={e.cajaFilas}>
                      {respuesta.filas.map((f) => (
                        <FilaDato key={f.etiqueta} etiqueta={f.etiqueta} valor={f.valor} />
                      ))}
                    </View>
                  )}
                  {respuesta.piezas.map((x) => (
                    <View key={x.pieza.codigo} style={e.sugerida}>
                      <FotoPieza foto={x.pieza.foto} categoria={x.pieza.categoria} tam={48} />
                      <View style={{ flex: 1 }}>
                        <Texto v="fuerte" numberOfLines={2}>
                          {x.pieza.nombre}
                        </Texto>
                        <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                          {x.pieza.marca} · {dinero(x.pieza.precio)}
                        </Texto>
                        <PuntoExistencia existencia={x.pieza.existencia} cantidad={x.pieza.cantidadTotal} />
                      </View>
                      <Cantidad compacto valor={cantidades[x.pieza.codigo] ?? x.cantidad} alCambiar={(n) => setCantidades((c) => ({ ...c, [x.pieza.codigo]: n }))} />
                    </View>
                  ))}
                  {respuesta.piezas.length > 0 && <FilaDato etiqueta={`${respuesta.piezas.length} líneas`} valor={dinero(totalSugerido)} />}
                  {respuesta.accion ? <Boton titulo={respuesta.accion.etiqueta} alTocar={ejecutar} cargando={cargando} icono={respuesta.accion.tipo === "agregar_todo" ? "nav-carrito" : undefined} /> : null}
                </>
              ) : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: esp.s, marginTop: esp.s }}>
                {preguntas
                  .filter((p) => p.id !== activa.id)
                  .map((p) => (
                    <Pressable key={p.id} onPress={() => preguntar(p)} style={e.otra} accessibilityRole="button">
                      <Texto v="chico" style={{ fontFamily: fuente.semi }}>
                        {p.texto}
                      </Texto>
                    </Pressable>
                  ))}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </>
  );
}

export const pestanas: { ruta: string; titulo: string; icono: NombreIcono }[] = [
  { ruta: "inicio", titulo: "Inicio", icono: "nav-inicio" },
  { ruta: "buscar", titulo: "Buscar", icono: "nav-buscar" },
  { ruta: "pedido-rapido", titulo: "Pedido rápido", icono: "nav-pedido-rapido" },
  { ruta: "pedidos", titulo: "Pedidos", icono: "nav-pedidos" },
  { ruta: "cuenta", titulo: "Cuenta", icono: "nav-cuenta" },
];

export function BarraPestanas({ activa, alIr }: { activa: string; alIr: (ruta: string) => void }) {
  const m = useSafeAreaInsets();
  return (
    <View style={[e.pestanas, { paddingBottom: Math.max(m.bottom, 8) }]} accessibilityRole="tablist">
      {pestanas.map((p) => {
        const sel = p.ruta === activa;
        const rapido = p.ruta === "pedido-rapido";
        return (
          <Pressable key={p.ruta} onPress={() => alIr(p.ruta)} style={e.pestana} accessibilityRole="tab" accessibilityState={{ selected: sel }} accessibilityLabel={p.titulo}>
            <View style={[e.marca, sel && { backgroundColor: color.rojo }]} />
            <View style={[e.pestanaIcono, rapido && { backgroundColor: color.negro }]}>
              <Icono nombre={p.icono} tam={24} claro={rapido} />
            </View>
            <Texto numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} tono={sel ? color.rojo : color.gris4} style={{ fontFamily: sel ? fuente.negrita : fuente.media, fontSize: 11.5, lineHeight: 14 }}>
              {p.titulo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const e = StyleSheet.create({
  barra: { minHeight: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: esp.m, gap: esp.s },
  atras: { width: tactil, height: tactil, marginLeft: -12, alignItems: "center", justifyContent: "center" },
  accion: { width: tactil, height: tactil, alignItems: "center", justifyContent: "center" },
  puntoRojo: { position: "absolute", top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: color.rojo },
  contador: { position: "absolute", top: 3, right: 1, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: color.rojo, alignItems: "center", justifyContent: "center" },
  avisoFlotante: { position: "absolute", left: esp.m, right: esp.m, minHeight: 48, flexDirection: "row", alignItems: "center", gap: esp.m, backgroundColor: color.negro, paddingVertical: 12, paddingHorizontal: esp.m, borderLeftWidth: 4 },
  sinConexion: { flexDirection: "row", alignItems: "center", gap: esp.s, backgroundColor: color.gris4, paddingHorizontal: esp.m, paddingVertical: 8 },
  botonAsistente: { position: "absolute", right: esp.m, bottom: esp.m, width: 48, height: 48, backgroundColor: color.blanco, borderWidth: 1, borderColor: color.gris2, alignItems: "center", justifyContent: "center" },
  pie: { borderTopWidth: 1, borderTopColor: color.gris2, backgroundColor: color.blanco, paddingHorizontal: esp.m, paddingTop: esp.m, gap: esp.s },
  credito: { borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: esp.m, gap: esp.s, backgroundColor: color.blanco },
  barraCredito: { height: 8, flexDirection: "row", borderRadius: 4, overflow: "hidden", backgroundColor: color.gris1 },
  agregar: { minWidth: 96, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderRadius: radio },
  filaPieza: { flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.gris2 },
  tarjetaPieza: { borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: 8, backgroundColor: color.blanco },
  fondoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)" },
  hoja: { maxHeight: "82%", backgroundColor: color.blanco },
  hojaCabeza: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: color.negro, paddingLeft: esp.m, paddingRight: 4, paddingVertical: 8 },
  pregunta: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: esp.m, borderWidth: 1, borderColor: color.gris2, borderRadius: radio },
  burbuja: { alignSelf: "flex-end", backgroundColor: color.negro, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "88%" },
  cajaFilas: { borderWidth: 1, borderColor: color.gris2, borderRadius: radio, paddingHorizontal: esp.m, paddingVertical: 6 },
  sugerida: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: 10 },
  otra: { minHeight: tactil, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1.5, borderColor: color.negro },
  pestanas: { flexDirection: "row", borderTopWidth: 1, borderTopColor: color.gris2, backgroundColor: color.blanco },
  pestana: { flex: 1, alignItems: "center", gap: 3, paddingBottom: 2, minHeight: 56 },
  marca: { height: 3, width: 32, backgroundColor: "transparent", marginBottom: 5 },
  pestanaIcono: { width: 40, height: 30, alignItems: "center", justifyContent: "center" },
});
