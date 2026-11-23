import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fuenteDeDatos } from "@/api";
import { LogoLCDC } from "@/componentes/armazon";
import { Boton, Campo, Franjas, Texto } from "@/componentes/base";
import { useSesion } from "@/estado/almacenes";
import { color, esp, fuente, radio, tactil } from "@/tema/tema";

const cuentas = [
  { usuario: "dueno@rap.demo", titulo: "Repuestos Rap · dueño", detalle: "Crédito con poco disponible" },
  { usuario: "compras@rap.demo", titulo: "Repuestos Rap · comprador", detalle: "Pide, pero no paga" },
  { usuario: "dueno@santiago.demo", titulo: "Rep. y Accesorios Santiago", detalle: "Bloqueada por atraso" },
  { usuario: "dueno@kyp.demo", titulo: "Repuestos KyP", detalle: "Sin crédito: paga antes" },
  { usuario: "nuevo@nortenos.demo", titulo: "Repuestos Norteños", detalle: "Cuenta en revisión" },
  { usuario: "vendedor@lcdc.demo", titulo: "Vendedor · Luis Almonte", detalle: "Cartera, ruta, metas y comisión" },
];

export default function Bienvenida() {
  const m = useSafeAreaInsets();
  const entrar = useSesion((s) => s.entrar);
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const enviar = async (u = usuario, c = clave) => {
    if (!u.trim() || !c) return setError("Escribe tu correo y tu contraseña.");
    setCargando(true);
    setError(null);
    try {
      await entrar(u, c);
    } catch (x) {
      setError(x instanceof Error ? x.message : "No pudimos entrar. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.negro }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ paddingTop: m.top + esp.xl, paddingHorizontal: esp.l, paddingBottom: esp.xl, overflow: "hidden" }}>
          <Franjas style={{ top: m.top + 24 }} />
          <LogoLCDC grande />
          <Texto v="tituloGrande" tono={color.blanco} style={{ marginTop: esp.l }}>
            Pide tus repuestos a cualquier hora.
          </Texto>
          <Texto v="cuerpo" tono="#C8C8C8" style={{ marginTop: esp.s }}>
            Hyundai, Kia y Mitsubishi al por mayor. Tu pedido llega al almacén aunque sea de madrugada.
          </Texto>
        </View>
        <View style={{ flex: 1, backgroundColor: color.blanco, padding: esp.l, gap: esp.m, paddingBottom: m.bottom + esp.l }}>
          <Campo etiqueta="Correo" value={usuario} onChangeText={setUsuario} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="tu@tienda.com" textContentType="username" style={{ fontFamily: fuente.regular }} />
          <View>
            <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry={!ver} placeholder="Tu contraseña" textContentType="password" onSubmitEditing={() => enviar()} style={{ fontFamily: fuente.regular, paddingRight: 48 }} />
            <Pressable onPress={() => setVer((v) => !v)} style={{ position: "absolute", right: 4, bottom: 4, minWidth: tactil, height: tactil, alignItems: "center", justifyContent: "center" }} accessibilityRole="button" accessibilityLabel={ver ? "Ocultar contraseña" : "Ver contraseña"}>
              <Texto v="chico" tono={color.gris4}>
                {ver ? "Ocultar" : "Ver"}
              </Texto>
            </Pressable>
          </View>
          {error ? (
            <Texto v="chico" tono={color.rojo} accessibilityRole="alert">
              {error}
            </Texto>
          ) : null}
          <Boton titulo="Entrar" alTocar={() => enviar()} cargando={cargando} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Texto v="chico" tono={color.gris4}>
              ¿Tu tienda no tiene acceso?
            </Texto>
            <Pressable onPress={() => router.push("/registro")} hitSlop={12} accessibilityRole="button">
              <Texto v="fuerte" tono={color.rojo}>
                Registrar mi tienda
              </Texto>
            </Pressable>
          </View>
          {fuenteDeDatos === "local" ? (
            <View style={{ gap: esp.s, marginTop: esp.s }}>
              <Texto v="etiqueta" tono={color.gris4}>
                Cuentas de prueba de la demo
              </Texto>
              {cuentas.map((c) => (
                <Pressable key={c.usuario} onPress={() => enviar(c.usuario, "Pista2026")} disabled={cargando} accessibilityRole="button" accessibilityLabel={`Entrar como ${c.titulo}`} style={({ pressed }) => ({ minHeight: 52, paddingHorizontal: esp.m, paddingVertical: 8, borderWidth: 1, borderColor: color.gris2, borderRadius: radio, justifyContent: "center", backgroundColor: pressed ? color.gris1 : color.blanco })}>
                  <Texto v="fuerte">{c.titulo}</Texto>
                  <Texto v="mini" tono={color.gris3}>
                    {c.detalle}
                  </Texto>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
