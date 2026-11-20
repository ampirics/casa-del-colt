import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { api, type LineaCarrito } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Campo, Cantidad, Cargando, ErrorCarga, FotoPieza, Icono, Opcion, Texto, Vacio } from "@/componentes/base";
import { useAviso } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaCorta } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

const motivos = ["Pieza equivocada", "No es compatible con el vehículo", "Defecto de fábrica", "Llegó dañada"];

export default function NuevaDevolucion() {
  const aviso = useAviso();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(async () => {
    const [facturas, pedidos] = await Promise.all([api.facturas(), api.pedidos()]);
    return facturas.filter((f) => f.tipo === "factura" && f.pedido).map((f) => ({ f, lineas: pedidos.find((p) => p.id === f.pedido)?.lineas ?? [] })).filter((x) => x.lineas.length > 0);
  }, []);
  const [factura, setFactura] = useState<string | null>(null);
  const [linea, setLinea] = useState<LineaCarrito | null>(null);
  const [cantidad, setCantidad] = useState(1);
  const [motivo, setMotivo] = useState<string | null>(null);
  const [comentario, setComentario] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const actual = datos?.find((x) => x.f.numero === factura);
  const elegirFoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!r.canceled && r.assets[0]) setFoto(r.assets[0].uri);
  };
  const enviar = async () => {
    if (!factura || !linea || !motivo) return;
    setEnviando(true);
    try {
      const d = await api.solicitarDevolucion({ factura, codigo: linea.pieza.codigo, cantidad, motivo: comentario.trim() ? `${motivo}. ${comentario.trim()}` : motivo, foto });
      aviso.mostrar(`Solicitud ${d.id} enviada. Te avisamos cuando la revisen.`);
      router.back();
    } catch (x) {
      aviso.error(x);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pantalla encabezado={<Encabezado titulo="Nueva devolución" atras derecha={null} />} pie={datos?.length ? <Boton titulo="Enviar solicitud" alTocar={enviar} cargando={enviando} deshabilitado={!factura || !linea || !motivo} /> : undefined}>
        {!datos ? (
          cargando ? (
            <Cargando texto="Cargando tus facturas…" />
          ) : error ? (
            <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tus facturas" />
          ) : null
        ) : datos.length === 0 ? (
          <Vacio icono="nav-facturas" titulo="No hay facturas para devolver" texto="Las devoluciones se solicitan desde una factura de un pedido entregado." />
        ) : (
          <View style={{ gap: esp.m }}>
            <View style={{ gap: esp.s }}>
              <Texto v="etiqueta" tono={color.gris4}>
                Factura
              </Texto>
              {datos.map(({ f }) => (
                <Opcion key={f.numero} titulo={`${f.numero} · ${dinero(f.monto)}`} detalle={`Emitida ${fechaCorta(f.fecha)} · pedido ${f.pedido}`} activa={factura === f.numero} alTocar={() => (setFactura(f.numero), setLinea(null), setCantidad(1))} />
              ))}
            </View>

            {actual ? (
              <View style={{ gap: esp.s }}>
                <Texto v="etiqueta" tono={color.gris4}>
                  Pieza a devolver
                </Texto>
                {actual.lineas.map((l) => {
                  const sel = linea?.pieza.codigo === l.pieza.codigo;
                  return (
                    <Pressable key={l.pieza.codigo} onPress={() => (setLinea(l), setCantidad(1))} accessibilityRole="radio" accessibilityState={{ selected: sel }} style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 10, borderWidth: sel ? 2 : 1, borderColor: sel ? color.rojo : color.gris2, borderRadius: radio }}>
                      <FotoPieza foto={l.pieza.foto} categoria={l.pieza.categoria} tam={48} />
                      <View style={{ flex: 1 }}>
                        <Texto v="fuerte" numberOfLines={2}>
                          {l.pieza.nombre}
                        </Texto>
                        <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                          {l.pieza.codigo} · compraste {l.cantidad} und.
                        </Texto>
                      </View>
                      <Texto v="numero">{dinero(l.pieza.precio)}</Texto>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {linea ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View>
                    <Texto v="etiqueta" tono={color.gris4}>
                      Cantidad a devolver
                    </Texto>
                    <Texto v="mini" tono={color.gris3}>
                      Hasta {linea.cantidad} de esta factura
                    </Texto>
                  </View>
                  <Cantidad valor={cantidad} alCambiar={(n) => setCantidad(Math.min(linea.cantidad, n))} />
                </View>
                <View style={{ gap: esp.s }}>
                  <Texto v="etiqueta" tono={color.gris4}>
                    Motivo
                  </Texto>
                  {motivos.map((x) => (
                    <Opcion key={x} titulo={x} activa={motivo === x} alTocar={() => setMotivo(x)} />
                  ))}
                </View>
                <View style={{ gap: 6 }}>
                  <Texto v="etiqueta" tono={color.gris4}>
                    Foto (opcional)
                  </Texto>
                  <Pressable onPress={elegirFoto} accessibilityRole="button" accessibilityLabel={foto ? "Cambiar la foto" : "Agregar una foto"} style={{ width: 96, height: 96, borderWidth: 1.5, borderStyle: "dashed", borderColor: color.gris3, borderRadius: radio, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                    {foto ? <Image source={{ uri: foto }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : <Icono nombre="nav-camara" tam={28} />}
                  </Pressable>
                </View>
                <Campo etiqueta="Comentario (opcional)" value={comentario} onChangeText={setComentario} placeholder="Por ejemplo: pedí para Lancer 1.3 y vino para 1.5" multiline maxLength={240} style={{ fontFamily: fuente.regular, fontSize: 15, minHeight: 72, textAlignVertical: "top" }} />
              </>
            ) : null}
          </View>
        )}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
