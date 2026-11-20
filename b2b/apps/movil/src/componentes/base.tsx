import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Path, SvgXml } from "react-native-svg";
import { URL_FOTOS, type Categoria, type EstadoPedido, type Existencia } from "@/api";
import { iconos, type NombreIcono } from "@/datos/iconos";
import { color, esp, fuente, radio, tactil } from "@/tema/tema";
import { Entrada, Hueso, Latido, LineasCarga, Tocable } from "./movimiento";

type Variante = "cuerpo" | "chico" | "mini" | "etiqueta" | "fuerte" | "titulo" | "tituloGrande" | "seccion" | "numero" | "numeroGrande" | "boton";

const variantes: Record<Variante, TextStyle> = {
  cuerpo: { fontFamily: fuente.regular, fontSize: 15, lineHeight: 21 },
  chico: { fontFamily: fuente.regular, fontSize: 13, lineHeight: 18 },
  mini: { fontFamily: fuente.media, fontSize: 11.5, lineHeight: 15 },
  etiqueta: { fontFamily: fuente.semi, fontSize: 11.5, lineHeight: 15, letterSpacing: 0.6, textTransform: "uppercase" },
  fuerte: { fontFamily: fuente.semi, fontSize: 15, lineHeight: 20 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, lineHeight: 24 },
  tituloGrande: { fontFamily: fuente.titulo, fontSize: 28, lineHeight: 32 },
  seccion: { fontFamily: fuente.titulo, fontSize: 18, lineHeight: 22 },
  numero: { fontFamily: fuente.numero, fontSize: 15, lineHeight: 20, fontVariant: ["tabular-nums"] },
  numeroGrande: { fontFamily: fuente.numeroItalica, fontSize: 30, lineHeight: 34, fontVariant: ["tabular-nums"] },
  boton: { fontFamily: fuente.italica, fontSize: 15, lineHeight: 20 },
};

export function Texto({ v = "cuerpo", tono = color.tinta, style, ...p }: TextProps & { v?: Variante; tono?: string }) {
  return <Text {...p} style={[variantes[v], { color: tono }, style]} />;
}

export function Icono({ nombre, tam = 24, claro = false, tono }: { nombre: NombreIcono; tam?: number; claro?: boolean; tono?: string }) {
  const xml = tono ? iconos[nombre].replaceAll("#111111", tono).replaceAll("#ED1821", tono) : claro ? iconos[nombre].replaceAll("#111111", "#FFFFFF") : iconos[nombre];
  return <SvgXml xml={xml} width={tam} height={tam} />;
}

export const iconoCategoria: Record<Categoria, NombreIcono> = {
  amortiguador: "cat-amortiguador",
  frenos: "cat-frenos",
  filtro: "cat-filtro",
  bujia: "cat-bujia",
  bateria: "cat-bateria",
  correa: "cat-correa",
  suspension: "cat-suspension",
  motor: "cat-motor",
  electrico: "cat-electrico",
  aceite: "cat-aceite",
  carroceria: "cat-carroceria",
  enfriamiento: "cat-enfriamiento",
};

export const nombreCategoria: Record<Categoria, string> = {
  amortiguador: "Amortiguadores",
  frenos: "Frenos",
  filtro: "Filtros",
  bujia: "Bujías",
  bateria: "Baterías",
  correa: "Correas",
  suspension: "Suspensión",
  motor: "Motor",
  electrico: "Eléctrico",
  aceite: "Aceites",
  carroceria: "Carrocería",
  enfriamiento: "Enfriamiento",
};

export function LineasVelocidad({ ancho = 28, tono = color.rojo }: { ancho?: number; tono?: string }) {
  return (
    <Svg width={ancho} height={(ancho * 14) / 28} viewBox="0 0 28 14">
      <Path d="M6 2h22M2 7h18M0 12h12" stroke={tono} strokeWidth={2.6} strokeLinecap="butt" transform="skewX(-12) translate(3 0)" />
    </Svg>
  );
}

export function Franjas({ tono = color.rojo, style }: { tono?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute", right: 0, top: 0 }, style]}>
      <Svg width={190} height={84} viewBox="0 0 190 84">
        <Path d="M60 6h140M96 22h110M38 38h170M120 54h90M76 70h130" stroke={tono} strokeWidth={5} transform="skewX(-14) translate(10 0)" />
      </Svg>
    </View>
  );
}

export function TituloSeccion({ children, accion }: { children: string; accion?: { etiqueta: string; alTocar: () => void } }) {
  return (
    <View style={e.tituloSeccion}>
      <LineasVelocidad />
      <Texto v="seccion" style={{ flex: 1 }} numberOfLines={1}>
        {children}
      </Texto>
      {accion && (
        <Pressable onPress={accion.alTocar} hitSlop={12} accessibilityRole="button">
          <Texto v="fuerte" tono={color.rojo}>
            {accion.etiqueta}
          </Texto>
        </Pressable>
      )}
    </View>
  );
}

type TipoBoton = "primario" | "negro" | "contorno" | "texto";

export function Boton({ titulo, alTocar, tipo = "primario", icono, cargando, deshabilitado, style, chico }: { titulo: string; alTocar: () => void; tipo?: TipoBoton; icono?: NombreIcono; cargando?: boolean; deshabilitado?: boolean; style?: StyleProp<ViewStyle>; chico?: boolean }) {
  const inactivo = deshabilitado || cargando;
  const fondo = tipo === "primario" ? color.rojo : tipo === "negro" ? color.negro : tipo === "contorno" ? color.blanco : "transparent";
  const tono = tipo === "primario" || tipo === "negro" ? color.blanco : tipo === "texto" ? color.rojo : color.tinta;
  return (
    <Tocable
      onPress={alTocar}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      style={[e.boton, { backgroundColor: fondo, minHeight: chico ? tactil : 52 }, tipo === "contorno" && { borderWidth: 1, borderColor: color.gris2 }, style]}
      estiloPresionado={tipo === "primario" ? { backgroundColor: color.rojoPresionado } : { opacity: 0.75 }}
    >
      {cargando ? <ActivityIndicator color={tono} /> : icono ? <Icono nombre={icono} tam={22} claro={tipo === "primario" || tipo === "negro"} /> : null}
      <Texto v="boton" tono={tono} numberOfLines={1} style={{ flexShrink: 1 }}>
        {titulo}
      </Texto>
    </Tocable>
  );
}

export function Cantidad({ valor, alCambiar, alQuitar, min = 1, compacto }: { valor: number; alCambiar: (n: number) => void; alQuitar?: () => void; min?: number; compacto?: boolean }) {
  const lado = compacto ? 40 : tactil;
  const menos = () => (valor <= min ? alQuitar?.() : alCambiar(valor - 1));
  return (
    <View style={[e.cantidad, { height: lado }]} accessibilityRole="adjustable" accessibilityValue={{ now: valor }}>
      <Pressable onPress={menos} style={[e.cantidadBoton, { width: lado }]} hitSlop={4} accessibilityLabel={valor <= min && alQuitar ? "Eliminar" : "Quitar una unidad"} disabled={valor <= min && !alQuitar}>
        <Icono nombre={valor <= min && alQuitar ? "nav-papelera" : "nav-menos"} tam={18} />
      </Pressable>
      <View style={e.cantidadValor}>
        <Latido cuando={valor}>
          <Texto v="numero">{valor}</Texto>
        </Latido>
      </View>
      <Pressable onPress={() => valor < 9999 && alCambiar(valor + 1)} style={[e.cantidadBoton, { width: lado }]} hitSlop={4} accessibilityLabel="Agregar una unidad">
        <Svg width={16} height={16} viewBox="0 0 16 16">
          <Path d="M8 2v12M2 8h12" stroke={color.rojo} strokeWidth={2} />
        </Svg>
      </Pressable>
    </View>
  );
}

export function FotoPieza({ foto, categoria, tam = 64, style }: { foto: string | null; categoria: Categoria; tam?: number; style?: StyleProp<ViewStyle> }) {
  const [fallo, setFallo] = useState(false);
  return (
    <View style={[{ width: tam, height: tam, backgroundColor: color.gris1, borderRadius: radio, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: color.gris2 }, style]}>
      {foto && !fallo ? <Image source={{ uri: `${URL_FOTOS}/${foto}` }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={150} onError={() => setFallo(true)} accessibilityIgnoresInvertColors /> : <Icono nombre={iconoCategoria[categoria]} tam={Math.min(40, tam * 0.5)} />}
    </View>
  );
}

const existencias: Record<Existencia, { texto: string; tono: string }> = {
  disponible: { texto: "Disponible", tono: color.exito },
  pocas: { texto: "Pocas unidades", tono: color.rojo },
  sin: { texto: "Sin existencia", tono: color.gris3 },
};

export function PuntoExistencia({ existencia, cantidad }: { existencia: Existencia; cantidad?: number }) {
  const x = existencias[existencia];
  const texto = existencia === "pocas" && cantidad ? `Solo quedan ${cantidad}` : x.texto;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: x.tono }} />
      <Texto v="mini" tono={x.tono} style={{ fontFamily: fuente.semi }}>
        {texto}
      </Texto>
    </View>
  );
}

export const estadosPedido: Record<EstadoPedido, { texto: string; fondo: string; tono: string; icono: NombreIcono }> = {
  recibido: { texto: "Recibido", fondo: color.gris1, tono: color.tinta, icono: "est-recibido" },
  en_espera_de_credito: { texto: "En espera de crédito", fondo: color.rojoSuave, tono: color.rojo, icono: "est-credito-espera" },
  aprobado: { texto: "Aprobado", fondo: color.gris1, tono: color.tinta, icono: "est-aprobado" },
  en_preparacion: { texto: "En preparación", fondo: color.negro, tono: color.blanco, icono: "est-en-preparacion" },
  despachado: { texto: "Despachado", fondo: color.infoSuave, tono: color.info, icono: "est-despachado" },
  entregado: { texto: "Entregado", fondo: color.exitoSuave, tono: color.exito, icono: "est-entregado" },
  rechazado: { texto: "Rechazado", fondo: color.rojoSuave, tono: color.rojo, icono: "est-bloqueado" },
};

export function Chip({ texto, fondo = color.gris1, tono = color.tinta, punto = true }: { texto: string; fondo?: string; tono?: string; punto?: boolean }) {
  return (
    <View style={[e.chip, { backgroundColor: fondo }]}>
      {punto && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tono }} />}
      <Texto v="mini" tono={tono} style={{ fontFamily: fuente.negrita }} numberOfLines={1}>
        {texto}
      </Texto>
    </View>
  );
}

export function Tarjeta({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[e.tarjeta, style]}>{children}</View>;
}

export function FilaDato({ etiqueta, valor, fuerte, tono }: { etiqueta: string; valor: string; fuerte?: boolean; tono?: string }) {
  return (
    <View style={e.filaDato}>
      <Texto v={fuerte ? "titulo" : "chico"} tono={fuerte ? color.tinta : color.gris4} style={{ flexShrink: 0 }}>
        {etiqueta}
      </Texto>
      <Texto v="numero" tono={tono} style={[{ flex: 1, textAlign: "right" }, fuerte && { fontSize: 22, lineHeight: 26 }]}>
        {valor}
      </Texto>
    </View>
  );
}

export function Aviso({ titulo, texto, tono = "rojo", icono, children }: { titulo: string; texto?: string; tono?: "rojo" | "negro" | "gris" | "verde"; icono?: NombreIcono; children?: ReactNode }) {
  const p = { rojo: { fondo: color.rojoSuave, borde: color.rojo, t: color.rojo, cuerpo: color.gris4 }, negro: { fondo: color.negro, borde: color.rojo, t: color.blanco, cuerpo: "#D0D0D0" }, gris: { fondo: color.gris1, borde: color.negro, t: color.tinta, cuerpo: color.gris4 }, verde: { fondo: color.exitoSuave, borde: color.exito, t: color.exito, cuerpo: color.gris4 } }[tono];
  return (
    <Entrada style={[e.aviso, { backgroundColor: p.fondo, borderLeftColor: p.borde }]}>
      {icono && <Icono nombre={icono} tam={28} claro={tono === "negro"} />}
      <View style={{ flex: 1, gap: 4 }}>
        <Texto v="fuerte" tono={p.t}>
          {titulo}
        </Texto>
        {texto ? (
          <Texto v="chico" tono={p.cuerpo}>
            {texto}
          </Texto>
        ) : null}
        {children}
      </View>
    </Entrada>
  );
}

export function Campo({ etiqueta, error, ayuda, prefijo, ...p }: TextInputProps & { etiqueta: string; error?: string | null; ayuda?: string; prefijo?: string }) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Texto v="etiqueta" tono={color.gris4}>
        {etiqueta}
      </Texto>
      <View style={[e.campo, foco && { borderColor: color.rojo, borderWidth: 2 }, !!error && { borderColor: color.rojo }]}>
        {prefijo ? (
          <Texto v="numero" tono={color.gris3}>
            {prefijo}
          </Texto>
        ) : null}
        <TextInput {...p} accessibilityLabel={etiqueta} placeholderTextColor={color.gris3} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)} style={[e.campoTexto, p.style]} />
      </View>
      {error ? (
        <Texto v="mini" tono={color.rojo}>
          {error}
        </Texto>
      ) : ayuda ? (
        <Texto v="mini" tono={color.gris3}>
          {ayuda}
        </Texto>
      ) : null}
    </View>
  );
}

export function Opcion({ titulo, detalle, activa, alTocar, deshabilitada, etiqueta }: { titulo: string; detalle?: string; activa: boolean; alTocar: () => void; deshabilitada?: boolean; etiqueta?: string }) {
  return (
    <Pressable onPress={alTocar} disabled={deshabilitada} accessibilityRole="radio" accessibilityState={{ selected: activa, disabled: !!deshabilitada }} style={[e.opcion, activa && { borderColor: color.rojo, borderWidth: 2 }, deshabilitada && { opacity: 0.5 }]}>
      <View style={[e.radio, activa && { borderColor: color.rojo, borderWidth: 6 }]} />
      <View style={{ flex: 1 }}>
        <Texto v="fuerte">{titulo}</Texto>
        {detalle ? (
          <Texto v="mini" tono={color.gris3}>
            {detalle}
          </Texto>
        ) : null}
      </View>
      {etiqueta ? <Chip texto={etiqueta} fondo={color.gris4} tono={color.blanco} punto={false} /> : null}
    </Pressable>
  );
}

export function Casilla({ marcada }: { marcada: boolean }) {
  return (
    <View style={[e.casilla, marcada && { backgroundColor: color.negro, borderColor: color.negro }]}>
      {marcada && (
        <Svg width={14} height={14} viewBox="0 0 14 14">
          <Path d="M2.5 7.5l3 3 6-7" stroke={color.blanco} strokeWidth={2} fill="none" />
        </Svg>
      )}
    </View>
  );
}

export function Filtro({ texto, activo, alTocar }: { texto: string; activo: boolean; alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} accessibilityRole="button" accessibilityState={{ selected: activo }} style={[e.filtro, activo && { backgroundColor: color.negro, borderColor: color.negro }]}>
      <Texto v="chico" tono={activo ? color.blanco : color.tinta} style={{ fontFamily: fuente.semi }} numberOfLines={1}>
        {texto}
      </Texto>
    </Pressable>
  );
}

export function Vacio({ icono, titulo, texto, children, tono = "gris" }: { icono: NombreIcono; titulo: string; texto?: string; children?: ReactNode; tono?: "gris" | "rojo" }) {
  return (
    <View style={e.vacio}>
      <Entrada desde={0} style={{ alignItems: "center", gap: esp.s }}>
        <Latido cuando={icono} style={[e.vacioIcono, { backgroundColor: tono === "rojo" ? color.rojoSuave : color.gris1 }]}>
          <Icono nombre={icono} tam={40} />
        </Latido>
      </Entrada>
      <Entrada orden={1} style={{ alignItems: "center", gap: esp.s }}>
        <Texto v="titulo" style={{ textAlign: "center" }}>
          {titulo}
        </Texto>
        {texto ? (
          <Texto v="cuerpo" tono={color.gris4} style={{ textAlign: "center", maxWidth: 300 }}>
            {texto}
          </Texto>
        ) : null}
      </Entrada>
      {children ? (
        <Entrada orden={2} style={{ gap: esp.s, alignSelf: "stretch", marginTop: esp.m }}>
          {children}
        </Entrada>
      ) : null}
    </View>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <View style={{ padding: esp.m, gap: esp.m }} accessibilityRole="progressbar" accessibilityLabel={texto}>
      <View style={{ alignItems: "center", paddingVertical: esp.s, gap: esp.s }}>
        <LineasCarga ancho={72} />
        <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.semi }}>
          {texto}
        </Texto>
      </View>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ flexDirection: "row", gap: esp.m }}>
          <Hueso style={{ width: 56, height: 56, borderRadius: radio }} />
          <View style={{ flex: 1, gap: 8, justifyContent: "center" }}>
            <Hueso style={{ height: 12, width: "80%" }} />
            <Hueso style={{ height: 10, width: "50%" }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ErrorCarga({ sinConexion, alReintentar, que = "los datos" }: { sinConexion: boolean; alReintentar: () => void; que?: string }) {
  return (
    <Vacio icono={sinConexion ? "nav-sin-conexion" : "est-bloqueado"} tono="rojo" titulo={sinConexion ? "Sin conexión" : `No pudimos cargar ${que}`} texto={sinConexion ? "Revisa tu señal. Tu carrito se guarda en el teléfono." : "Inténtalo de nuevo en un momento."}>
      <Boton titulo="Reintentar" alTocar={alReintentar} style={{ alignSelf: "center", paddingHorizontal: esp.l }} chico />
    </Vacio>
  );
}

const e = StyleSheet.create({
  tituloSeccion: { flexDirection: "row", alignItems: "center", gap: esp.s, marginTop: esp.l, marginBottom: esp.m },
  boton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: esp.s, paddingHorizontal: esp.m, borderRadius: radio },
  cantidad: { flexDirection: "row", borderWidth: 1, borderColor: color.gris2, borderRadius: radio, backgroundColor: color.blanco, alignSelf: "flex-start" },
  cantidadBoton: { alignItems: "center", justifyContent: "center" },
  cantidadValor: { minWidth: 40, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderRightWidth: 1, borderColor: color.gris2 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 2, alignSelf: "flex-start" },
  tarjeta: { backgroundColor: color.blanco, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: esp.m },
  filaDato: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: esp.m, paddingVertical: 6 },
  aviso: { flexDirection: "row", gap: 12, padding: esp.m, borderLeftWidth: 4 },
  campo: { flexDirection: "row", alignItems: "center", gap: esp.s, minHeight: 52, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, paddingHorizontal: esp.m, backgroundColor: color.blanco },
  campoTexto: { flex: 1, fontFamily: fuente.numeroRegular, fontSize: 17, color: color.tinta, paddingVertical: 12 },
  opcion: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, padding: esp.m, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, backgroundColor: color.blanco },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.gris2, backgroundColor: color.blanco },
  casilla: { width: 22, height: 22, borderWidth: 1.5, borderColor: color.gris3, alignItems: "center", justifyContent: "center", backgroundColor: color.blanco },
  filtro: { minHeight: tactil, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: color.gris2, borderRadius: radio, backgroundColor: color.blanco },
  vacio: { alignItems: "center", gap: esp.m, paddingTop: 56, paddingBottom: esp.xl, paddingHorizontal: esp.l },
  vacioIcono: { width: 88, height: 88, borderRadius: radio, alignItems: "center", justifyContent: "center" },
});
