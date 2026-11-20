import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, TextInput, View } from "react-native";
import { api, type LineaRapida } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Chip, Tarjeta, Texto } from "@/componentes/base";
import { useAviso, useCarrito, usePermisos } from "@/estado/almacenes";
import { dinero } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

const ejemplo = "LC101437 x10\nLC104836 4\n344314 6\nLC999999 2";
const chips = { encontrado: { texto: "Encontrado", fondo: color.exitoSuave, tono: color.exito }, sin_existencia: { texto: "Por confirmar", fondo: color.ambarSuave, tono: color.ambar }, no_existe: { texto: "No existe", fondo: color.rojoSuave, tono: color.rojo } };

export default function PedidoRapido() {
  const [texto, setTexto] = useState("");
  const [lineas, setLineas] = useState<LineaRapida[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const recargar = useCarrito((s) => s.recargar);
  const cantidadDe = useCarrito((s) => s.cantidadDe);
  const aviso = useAviso();
  const { puedePedir } = usePermisos();

  const validar = async () => {
    setCargando(true);
    try {
      setLineas(await api.validarRapido(texto));
    } catch (x) {
      aviso.error(x);
    } finally {
      setCargando(false);
    }
  };

  const validas = lineas?.filter((l) => l.pieza) ?? [];
  const total = validas.reduce((a, l) => a + l.pieza!.precio * l.cantidad, 0);
  const cuenta = (r: LineaRapida["resultado"]) => lineas?.filter((l) => l.resultado === r).length ?? 0;

  const agregar = async () => {
    setCargando(true);
    try {
      const sumadas = new Map<string, number>();
      for (const l of validas) sumadas.set(l.pieza!.codigo, (sumadas.get(l.pieza!.codigo) ?? 0) + l.cantidad);
      for (const [codigo, n] of sumadas) await api.ponerEnCarrito(codigo, Math.min(9999, cantidadDe(codigo) + n));
      await recargar();
      setTexto("");
      setLineas(null);
      router.push("/carrito");
    } catch (x) {
      aviso.error(x);
    } finally {
      setCargando(false);
    }
  };

  const pie = !puedePedir ? undefined : lineas ? (
    <View style={{ flexDirection: "row", alignItems: "center", gap: esp.m }}>
      <View style={{ flex: 1 }}>
        <Texto v="mini" tono={color.gris4}>
          {validas.length} línea{validas.length === 1 ? "" : "s"} válida{validas.length === 1 ? "" : "s"}
        </Texto>
        <Texto v="numero" style={{ fontSize: 18 }}>
          {dinero(total)}
        </Texto>
      </View>
      <Boton titulo="Agregar al carrito" alTocar={agregar} cargando={cargando} deshabilitado={validas.length === 0} style={{ flex: 1.3 }} />
    </View>
  ) : (
    <Boton titulo="Validar líneas" alTocar={validar} cargando={cargando} deshabilitado={!texto.trim()} />
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pantalla encabezado={<Encabezado titulo="Pedido rápido" />} pie={pie}>
        {!puedePedir ? (
          <Aviso tono="gris" icono="est-credito-espera" titulo="Disponible cuando aprueben tu cuenta" texto="El pedido rápido se activa junto con los precios y el carrito." />
        ) : !lineas ? (
          <View style={{ gap: 12 }}>
            <Texto v="cuerpo" tono={color.gris4}>
              Escribe o pega varias líneas: código o referencia, y la cantidad.
            </Texto>
            <TextInput value={texto} onChangeText={setTexto} multiline autoCapitalize="characters" autoCorrect={false} placeholder={ejemplo} placeholderTextColor={color.gris3} accessibilityLabel="Líneas del pedido rápido" textAlignVertical="top" style={{ minHeight: 220, borderWidth: 1.5, borderColor: color.negro, borderRadius: radio, padding: esp.m, fontFamily: fuente.numeroRegular, fontSize: 17, lineHeight: 26, color: color.tinta }} />
            <View style={{ flexDirection: "row", gap: esp.s }}>
              <Boton titulo="Usar un ejemplo" tipo="contorno" alTocar={() => setTexto(ejemplo)} chico style={{ flex: 1 }} />
              <Boton titulo="Borrar" tipo="contorno" alTocar={() => setTexto("")} chico style={{ flex: 1 }} deshabilitado={!texto} />
            </View>
            <Texto v="mini" tono={color.gris3}>
              Formatos que entiende: «LC101437 x10», «LC101437 10», «LC101437,10» o solo el código para una unidad. También la referencia de fábrica.
            </Texto>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", gap: esp.s }}>
              {(["encontrado", "sin_existencia", "no_existe"] as const).map((r) => (
                <Tarjeta key={r} style={{ flex: 1, padding: 10 }}>
                  <Texto v="numero" tono={chips[r].tono} style={{ fontSize: 24, lineHeight: 28 }}>
                    {cuenta(r)}
                  </Texto>
                  <Texto v="mini" tono={color.gris4}>
                    {r === "encontrado" ? "encontrados" : r === "sin_existencia" ? "por confirmar" : "con error"}
                  </Texto>
                </Tarjeta>
              ))}
            </View>
            <Tarjeta style={{ paddingVertical: 4, borderColor: color.negro, borderWidth: 1.5 }}>
              {lineas.map((l, i) => (
                <View key={l.linea} style={{ paddingVertical: 10, gap: 3, borderTopWidth: i ? 1 : 0, borderTopColor: color.gris2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: esp.s }}>
                    <Texto v="mini" tono={color.gris3} style={{ width: 16 }}>
                      {l.linea}
                    </Texto>
                    <Texto v="numero" style={{ flex: 1 }} numberOfLines={1}>
                      {l.codigo} <Texto v="chico" tono={color.gris4}>× {l.cantidad}</Texto>
                    </Texto>
                    <Chip texto={chips[l.resultado].texto} fondo={chips[l.resultado].fondo} tono={chips[l.resultado].tono} punto={false} />
                  </View>
                  <Texto v="chico" tono={l.pieza ? color.gris4 : color.rojo} style={{ marginLeft: 24 }} numberOfLines={2}>
                    {l.pieza ? `${l.pieza.nombre} · ${dinero(l.pieza.precio * l.cantidad)}${l.resultado === "sin_existencia" ? ` · hay ${l.pieza.cantidadTotal}` : ""}` : `Código no existe${l.sugerencia ? ` · ¿quisiste decir ${l.sugerencia}?` : ""}`}
                  </Texto>
                </View>
              ))}
            </Tarjeta>
            <Boton titulo="Editar las líneas" tipo="contorno" alTocar={() => setLineas(null)} chico />
          </View>
        )}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
