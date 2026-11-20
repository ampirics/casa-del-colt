import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { api, ErrorApi } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Campo, FilaDato, Icono, Tarjeta, Texto, Vacio } from "@/componentes/base";
import { hora } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

type Encontrada = NonNullable<Awaited<ReturnType<typeof api.buscarTiendaPorRnc>>>;

export default function Registro() {
  const [paso, setPaso] = useState(1);
  const [rnc, setRnc] = useState("");
  const [tienda, setTienda] = useState<Encontrada | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [codigo, setCodigo] = useState("");
  const [segundos, setSegundos] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [solicitud, setSolicitud] = useState<{ solicitud: string; recibida: string } | null>(null);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (paso !== 3 || segundos <= 0) return;
    const t = setTimeout(() => setSegundos((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [paso, segundos]);

  const intentar = async (f: () => Promise<void>) => {
    setCargando(true);
    setError(null);
    try {
      await f();
    } catch (x) {
      setError(x instanceof ErrorApi ? (x.codigo === "sin_conexion" ? "Sin conexión. Inténtalo de nuevo." : x.message) : "Algo salió mal. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  };

  const buscar = () =>
    intentar(async () => {
      const t = await api.buscarTiendaPorRnc(rnc);
      if (!t) return setError("No encontramos ese RNC. Revísalo o escríbele a tu vendedor.");
      setTienda(t);
      setPaso(2);
    });

  const confirmar = () => {
    const digitos = telefono.replace(/\D/g, "");
    if (nombre.trim().length < 3) return setError("Escribe tu nombre completo.");
    if (digitos.length !== 10) return setError("El teléfono tiene 10 dígitos, por ejemplo 809 555 0142.");
    setError(null);
    setSegundos(60);
    setCodigo("");
    setPaso(3);
  };

  const verificar = () =>
    intentar(async () => {
      if (codigo.length !== 6) return setError("El código tiene 6 dígitos.");
      if (codigo === "000000") return setError("Ese código no es correcto. Revisa el mensaje de WhatsApp.");
      setSolicitud(await api.solicitarRegistro({ rnc, nombre, telefono }));
      setPaso(4);
    });

  const atras = () => (paso === 1 || paso === 4 ? router.back() : (setError(null), setPaso(paso - 1)));
  const boton = paso === 1 ? <Boton titulo="Continuar" alTocar={buscar} cargando={cargando} deshabilitado={rnc.replace(/\D/g, "").length < 9} /> : paso === 2 ? <Boton titulo="Sí, es mi tienda" alTocar={confirmar} /> : paso === 3 ? <Boton titulo="Verificar" alTocar={verificar} cargando={cargando} deshabilitado={codigo.length !== 6} /> : <Boton titulo="Entendido" alTocar={() => router.replace("/bienvenida")} tipo="contorno" />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pantalla encabezado={<Encabezado titulo="Registrar mi tienda" atras={atras} derecha={null} />} pie={boton} sinAsistente>
        <View style={{ flexDirection: "row", gap: 6, marginBottom: esp.m }} accessibilityLabel={`Paso ${paso} de 4`}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={{ flex: 1, height: 4, backgroundColor: i <= paso ? color.rojo : color.gris2 }} />
          ))}
        </View>
        {paso < 4 ? (
          <Texto v="mini" tono={color.gris3} style={{ marginBottom: esp.s }}>
            Paso {paso} de 4
          </Texto>
        ) : null}

        {paso === 1 && (
          <View style={{ gap: esp.m }}>
            <Texto v="tituloGrande" style={{ fontSize: 24, lineHeight: 28 }}>
              ¿Cuál es el RNC de tu tienda?
            </Texto>
            <Texto v="chico" tono={color.gris4}>
              Lo usamos para encontrar tu negocio en el sistema de La Casa del Colt.
            </Texto>
            <Campo etiqueta="RNC" value={rnc} onChangeText={(t) => setRnc(t.replace(/[^\d-]/g, "").slice(0, 13))} keyboardType="number-pad" placeholder="1-31-48207-5" autoFocus error={error} ayuda="9 u 11 dígitos. Sin guiones también funciona." onSubmitEditing={buscar} />
          </View>
        )}

        {paso === 2 && tienda && (
          <View style={{ gap: esp.m }}>
            <Texto v="tituloGrande" style={{ fontSize: 24, lineHeight: 28 }}>
              ¿Es esta tu tienda?
            </Texto>
            <Tarjeta>
              <Texto v="titulo" style={{ fontSize: 18 }}>
                {tienda.razonSocial}
              </Texto>
              <Texto v="mini" tono={color.exito} style={{ fontFamily: fuente.semi, marginBottom: esp.s }}>
                RNC {tienda.rnc} · Activo en DGII
              </Texto>
              <FilaDato etiqueta="Dirección" valor={tienda.direccion} />
              <FilaDato etiqueta="Cliente LCDC" valor={tienda.cliente} />
              <FilaDato etiqueta="Vendedor" valor={tienda.vendedor} />
            </Tarjeta>
            <Campo etiqueta="Tu nombre" value={nombre} onChangeText={setNombre} placeholder="Nombre y apellido" autoCapitalize="words" textContentType="name" style={{ fontFamily: fuente.regular }} />
            <Campo etiqueta="Tu teléfono (WhatsApp)" value={telefono} onChangeText={(t) => setTelefono(t.replace(/[^\d ]/g, "").slice(0, 12))} keyboardType="phone-pad" prefijo="+1" placeholder="809 555 0142" error={error} />
            <Pressable onPress={() => (setTienda(null), setPaso(1))} hitSlop={12} accessibilityRole="button">
              <Texto v="fuerte">No es mi tienda</Texto>
            </Pressable>
          </View>
        )}

        {paso === 3 && (
          <View style={{ gap: esp.m }}>
            <Texto v="tituloGrande" style={{ fontSize: 24, lineHeight: 28 }}>
              Te enviamos un código por WhatsApp
            </Texto>
            <Texto v="chico" tono={color.gris4}>
              Al +1 {telefono}. En esta demo cualquier código de 6 dígitos funciona, menos 000000.
            </Texto>
            <Pressable onPress={() => entrada.current?.focus()} style={{ flexDirection: "row", gap: 6 }} accessibilityLabel="Código de 6 dígitos">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} style={{ flex: 1, height: 56, borderWidth: codigo.length === i ? 2 : 1.5, borderColor: codigo.length === i ? color.rojo : i < codigo.length ? color.negro : color.gris2, borderRadius: radio, alignItems: "center", justifyContent: "center" }}>
                  <Texto v="numero" style={{ fontSize: 24, lineHeight: 28 }}>
                    {codigo[i] ?? ""}
                  </Texto>
                </View>
              ))}
            </Pressable>
            <TextInput ref={entrada} value={codigo} onChangeText={(t) => setCodigo(t.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" textContentType="oneTimeCode" autoFocus style={{ position: "absolute", opacity: 0, height: 1, width: 1 }} accessibilityLabel="Código" />
            {error ? (
              <Texto v="chico" tono={color.rojo} accessibilityRole="alert">
                {error}
              </Texto>
            ) : null}
            {segundos > 0 ? (
              <Texto v="chico" tono={color.gris3}>
                ¿No llegó? Reenviar en 0:{String(segundos).padStart(2, "0")}
              </Texto>
            ) : (
              <Pressable onPress={() => setSegundos(60)} hitSlop={12} accessibilityRole="button">
                <Texto v="fuerte" tono={color.rojo}>
                  Reenviar código
                </Texto>
              </Pressable>
            )}
            <Aviso tono="gris" icono="nav-chat" titulo="El código llega desde el número de LCDC Autopartes" texto="Guárdalo: por ahí también puedes pedir y consultar tu estado de cuenta." />
          </View>
        )}

        {paso === 4 && solicitud && (
          <View style={{ gap: esp.m }}>
            <Vacio icono="est-aprobado" titulo="Solicitud enviada" texto="LCDC Autopartes revisará tus datos y te dará acceso. Te avisamos por WhatsApp, normalmente el mismo día hábil." />
            <Tarjeta>
              <FilaDato etiqueta="Tienda" valor={tienda?.razonSocial ?? ""} />
              <FilaDato etiqueta="Solicitud" valor={solicitud.solicitud} />
              <FilaDato etiqueta="Recibida" valor={`Hoy ${hora(solicitud.recibida)}`} />
              <FilaDato etiqueta="Vendedor" valor={tienda?.vendedor ?? ""} />
            </Tarjeta>
            <View style={{ flexDirection: "row", gap: esp.s, alignItems: "center" }}>
              <Icono nombre="nav-chat" tam={22} />
              <Texto v="chico" tono={color.gris4} style={{ flex: 1 }}>
                Mientras tanto, tu vendedor puede tomarte el pedido.
              </Texto>
            </View>
          </View>
        )}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
