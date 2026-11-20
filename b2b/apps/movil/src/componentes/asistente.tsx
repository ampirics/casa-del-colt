import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, type PreguntaAsistente, type RespuestaAsistente } from "@/api";
import { useAsistente, useAviso, useCarrito, usePermisos, useSesion, type MensajeAsistente } from "@/estado/almacenes";
import { dinero } from "@/tema/formato";
import { color, esp, fuente, radio, sombra, tactil } from "@/tema/tema";
import { Boton, Cantidad, FilaDato, FotoPieza, Icono, PuntoExistencia, Texto } from "./base";
import { Destello, Entrada, Escribiendo, Onda, TextoEscrito, Tocable } from "./movimiento";

export function BotonAsistente() {
  const abrir = useAsistente((s) => s.abrir);
  return (
    <View style={e.flotante} pointerEvents="box-none">
      <Onda tam={52} />
      <Tocable onPress={abrir} escala={0.9} style={[e.boton, sombra]} accessibilityRole="button" accessibilityLabel="Abrir el asistente">
        <Destello tam={30} />
      </Tocable>
    </View>
  );
}

export function PanelAsistente() {
  const abierto = useAsistente((s) => s.abierto);
  const cerrar = useAsistente((s) => s.cerrar);
  return (
    <Modal visible={abierto} transparent animationType="slide" onRequestClose={cerrar} statusBarTranslucent>
      {abierto ? <Chat /> : null}
    </Modal>
  );
}

function Adjuntos({ r, alCerrar }: { r: RespuestaAsistente; alCerrar: () => void }) {
  const recargar = useCarrito((s) => s.recargar);
  const mostrar = useAviso((s) => s.mostrar);
  const { puedePedir, verPrecios } = usePermisos();
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [estado, setEstado] = useState<"" | "agregando" | "agregado" | "fallo">("");
  const cant = (codigo: string, base: number) => cantidades[codigo] ?? base;
  const total = r.piezas.reduce((a, x) => a + x.pieza.precio * cant(x.pieza.codigo, x.cantidad), 0);
  const todo = r.accion?.tipo === "agregar_todo";

  const agregar = async (piezas: RespuestaAsistente["piezas"]) => {
    setEstado("agregando");
    try {
      for (const x of piezas) await api.ponerEnCarrito(x.pieza.codigo, cant(x.pieza.codigo, x.cantidad));
      await recargar();
      setEstado("agregado");
      mostrar(piezas.length === 1 ? `Agregado al carrito · ${piezas[0].pieza.nombre}` : `Agregadas ${piezas.length} piezas al carrito`, {
        etiqueta: "Ver",
        alTocar: () => {
          alCerrar();
          router.push("/carrito");
        },
      });
    } catch {
      setEstado("fallo");
    }
  };

  const ir = (destino: string) => {
    alCerrar();
    router.push(destino as never);
  };

  return (
    <View style={{ gap: esp.s, marginTop: esp.s }}>
      {r.filas.length > 0 ? (
        <Entrada style={e.caja}>
          {r.filas.map((f) => (
            <FilaDato key={f.etiqueta} etiqueta={f.etiqueta} valor={f.valor} />
          ))}
        </Entrada>
      ) : null}
      {r.piezas.map((x, i) => (
        <Entrada key={x.pieza.codigo} orden={i} style={e.pieza}>
          <Pressable onPress={() => ir(`/pieza/${x.pieza.codigo}`)} accessibilityRole="button" accessibilityLabel={`Ver ${x.pieza.nombre}`}>
            <FotoPieza foto={x.pieza.foto} categoria={x.pieza.categoria} tam={52} />
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Texto v="fuerte" numberOfLines={2} style={{ fontSize: 14, lineHeight: 18 }}>
              {x.pieza.nombre}
            </Texto>
            <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }} numberOfLines={1}>
              {[x.pieza.marca, verPrecios ? dinero(x.pieza.precio) : null].filter(Boolean).join(" · ") || x.pieza.codigo}
            </Texto>
            <PuntoExistencia existencia={x.pieza.existencia} cantidad={x.pieza.cantidadTotal} />
          </View>
          {!puedePedir ? null : todo ? (
            <Cantidad compacto valor={cant(x.pieza.codigo, x.cantidad)} alCambiar={(n) => setCantidades((c) => ({ ...c, [x.pieza.codigo]: n }))} />
          ) : (
            <Tocable onPress={() => agregar([x])} style={e.mas} accessibilityRole="button" accessibilityLabel={`Agregar ${x.pieza.nombre} al carrito`}>
              <Icono nombre="nav-mas" tam={18} tono={color.blanco} />
            </Tocable>
          )}
        </Entrada>
      ))}
      {todo && r.piezas.length > 0 && verPrecios ? <FilaDato etiqueta={`${r.piezas.length} líneas`} valor={dinero(total)} /> : null}
      {estado === "fallo" ? (
        <Texto v="chico" tono={color.rojo}>
          No pude agregarlo al carrito. Inténtalo de nuevo.
        </Texto>
      ) : null}
      {r.accion && (r.accion.tipo === "ir" || puedePedir) ? (
        <Entrada orden={r.piezas.length}>
          {todo ? (
            <Boton titulo={estado === "agregado" ? "Agregado · ver el carrito" : r.accion.etiqueta} tipo={estado === "agregado" ? "contorno" : "primario"} icono="nav-carrito" cargando={estado === "agregando"} alTocar={() => (estado === "agregado" ? ir("/carrito") : agregar(r.piezas))} chico />
          ) : (
            <Boton titulo={r.accion.etiqueta} tipo="contorno" alTocar={() => ir(r.accion!.destino ?? "/inicio")} chico />
          )}
        </Entrada>
      ) : null}
    </View>
  );
}

function Mensaje({ m, alCerrar }: { m: MensajeAsistente; alCerrar: () => void }) {
  const visto = useAsistente((s) => s.visto);
  const [animar] = useState(m.nuevo);
  useEffect(() => {
    if (!m.pendiente && m.nuevo) visto(m.id);
  }, [m.pendiente, m.nuevo, m.id, visto]);

  if (m.de === "yo")
    return (
      <Entrada style={e.mia} desde={8}>
        <Texto v="cuerpo" tono={color.blanco} style={{ fontFamily: fuente.media }}>
          {m.texto}
        </Texto>
      </Entrada>
    );

  return (
    <Entrada style={e.suya} desde={8}>
      <View style={e.avatar}>
        <Destello tam={18} activo={m.pendiente} />
      </View>
      <View style={{ flex: 1 }}>
        {m.pendiente ? (
          <View style={e.burbuja}>
            <Escribiendo />
          </View>
        ) : (
          <TextoEscrito key={m.id} texto={m.texto} animar={animar}>
            {(visible, listo) => (
              <>
                <View style={e.burbuja} accessibilityLabel={m.texto}>
                  <Texto v="cuerpo">
                    {visible}
                    {listo ? "" : " ▍"}
                  </Texto>
                </View>
                {listo && m.respuesta ? <Adjuntos r={m.respuesta} alCerrar={alCerrar} /> : null}
              </>
            )}
          </TextoEscrito>
        )}
      </View>
    </Entrada>
  );
}

function Chat() {
  const { cerrar, mensajes, ocupado, enviar, limpiar } = useAsistente();
  const sesion = useSesion((s) => s.sesion);
  const m = useSafeAreaInsets();
  const lista = useRef<ComponentRef<typeof ScrollView>>(null);
  const [texto, setTexto] = useState("");
  const [preguntas, setPreguntas] = useState<PreguntaAsistente[]>([]);
  const nombre = sesion?.usuario.nombre.split(" ")[0] ?? "";

  useEffect(() => {
    api
      .preguntasAsistente()
      .then(setPreguntas)
      .catch(() => {});
  }, []);

  const mandar = (t: string) => {
    enviar(t);
    setTexto("");
  };
  const bajar = () => lista.current?.scrollToEnd({ animated: true });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Pressable style={e.fondo} onPress={cerrar} accessibilityLabel="Cerrar el asistente" />
      <View style={e.hoja} accessibilityViewIsModal>
        <View style={e.cabeza}>
          <View style={e.cabezaIcono}>
            <Destello tam={24} activo={ocupado} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto v="titulo" style={{ fontSize: 17, lineHeight: 21 }}>
              Asistente LCDC
            </Texto>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: ocupado ? color.rojo : color.exito }} />
              <Texto v="mini" tono={color.gris4}>
                {ocupado ? "Escribiendo…" : "En línea"}
              </Texto>
            </View>
          </View>
          {mensajes.length > 0 ? (
            <Pressable onPress={limpiar} hitSlop={8} style={{ minHeight: tactil, justifyContent: "center", paddingHorizontal: 6 }} accessibilityRole="button" accessibilityLabel="Empezar una conversación nueva">
              <Texto v="chico" tono={color.rojo} style={{ fontFamily: fuente.semi }}>
                Nueva
              </Texto>
            </Pressable>
          ) : null}
          <Pressable onPress={cerrar} style={e.cerrar} accessibilityRole="button" accessibilityLabel="Cerrar">
            <Icono nombre="nav-cerrar" tam={20} />
          </Pressable>
        </View>

        <ScrollView ref={lista} style={{ flex: 1 }} contentContainerStyle={{ padding: esp.m, gap: 12 }} keyboardShouldPersistTaps="handled" onContentSizeChange={bajar}>
          <Entrada style={e.suya}>
            <View style={e.avatar}>
              <Destello tam={18} activo={false} />
            </View>
            <View style={[e.burbuja, { flexShrink: 1 }]}>
              <Texto v="cuerpo">Hola{nombre ? `, ${nombre}` : ""}. Soy el asistente de LCDC Autopartes. Escríbeme la pieza que buscas o pregúntame por tu pedido o tu cuenta.</Texto>
            </View>
          </Entrada>
          {mensajes.map((x) => (
            <Mensaje key={x.id} m={x} alCerrar={cerrar} />
          ))}
        </ScrollView>

        <View style={{ borderTopWidth: 1, borderTopColor: color.gris2, paddingBottom: Math.max(m.bottom, esp.s) }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: esp.m, paddingTop: esp.s, gap: esp.s }}>
            {[...preguntas, { id: "repetir", texto: "Repetir mi último pedido" }].map((p) => (
              <Tocable key={p.id} onPress={() => mandar(p.texto)} disabled={ocupado} style={e.sugerencia} accessibilityRole="button">
                <Texto v="chico" style={{ fontFamily: fuente.semi }}>
                  {p.texto}
                </Texto>
              </Tocable>
            ))}
          </ScrollView>
          <View style={e.entrada}>
            <TextInput value={texto} onChangeText={setTexto} onSubmitEditing={() => mandar(texto)} returnKeyType="send" submitBehavior="submit" placeholder="Escribe una pieza o una pregunta" placeholderTextColor={color.gris3} accessibilityLabel="Mensaje para el asistente" style={e.campo} />
            <Tocable onPress={() => mandar(texto)} disabled={!texto.trim() || ocupado} escala={0.9} style={e.enviar} accessibilityRole="button" accessibilityLabel="Enviar">
              <Icono nombre="nav-flecha" tam={20} tono={color.blanco} />
            </Tocable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const e = StyleSheet.create({
  flotante: { position: "absolute", right: esp.m, bottom: esp.m, width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  boton: { width: 52, height: 52, backgroundColor: color.blanco, borderWidth: 1.5, borderColor: color.rojo, alignItems: "center", justifyContent: "center" },
  fondo: { flex: 1, minHeight: 56, backgroundColor: "rgba(0,0,0,0.55)" },
  hoja: { height: "88%", backgroundColor: color.blanco },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: esp.m, paddingRight: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.gris2, borderTopWidth: 3, borderTopColor: color.rojo },
  cabezaIcono: { width: 40, height: 40, backgroundColor: color.rojoSuave, alignItems: "center", justifyContent: "center" },
  cerrar: { width: tactil, height: tactil, alignItems: "center", justifyContent: "center" },
  mia: { alignSelf: "flex-end", maxWidth: "84%", backgroundColor: color.rojo, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radio },
  suya: { flexDirection: "row", gap: esp.s, alignItems: "flex-start", paddingRight: esp.l },
  avatar: { width: 28, height: 28, backgroundColor: color.rojoSuave, alignItems: "center", justifyContent: "center", marginTop: 4 },
  burbuja: { alignSelf: "flex-start", backgroundColor: color.gris1, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radio },
  caja: { borderWidth: 1, borderColor: color.gris2, borderRadius: radio, paddingHorizontal: 12, paddingVertical: 4 },
  pieza: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, padding: 8, backgroundColor: color.blanco },
  mas: { width: 40, height: 40, backgroundColor: color.rojo, borderRadius: radio, alignItems: "center", justifyContent: "center" },
  sugerencia: { minHeight: 40, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, backgroundColor: color.blanco },
  entrada: { flexDirection: "row", alignItems: "center", gap: esp.s, paddingHorizontal: esp.m, paddingTop: esp.s },
  campo: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, paddingHorizontal: 14, fontFamily: fuente.regular, fontSize: 16, color: color.tinta, backgroundColor: color.blanco },
  enviar: { width: 48, height: 48, backgroundColor: color.rojo, borderRadius: radio, alignItems: "center", justifyContent: "center" },
});
