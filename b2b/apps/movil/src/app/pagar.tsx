import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { api } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Campo, Cargando, Casilla, ErrorCarga, Icono, Opcion, Tarjeta, Texto, Vacio } from "@/componentes/base";
import { useAviso, usePermisos } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { diasDesde, dinero } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

type Metodo = "tarjeta" | "transferencia";

function luhn(n: string) {
  let suma = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    suma += d;
  }
  return n.length >= 13 && suma % 10 === 0;
}

export default function Pagar() {
  const aviso = useAviso();
  const { puedePagar } = usePermisos();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.facturas(), []);
  const [elegidas, setElegidas] = useState<string[] | null>(null);
  const [metodo, setMetodo] = useState<Metodo>("tarjeta");
  const [tarjeta, setTarjeta] = useState("");
  const [vence, setVence] = useState("");
  const [cvv, setCvv] = useState("");
  const [nombre, setNombre] = useState("");
  const [banco, setBanco] = useState("");
  const [referencia, setReferencia] = useState("");
  const [foto, setFoto] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const conSaldo = datos?.filter((f) => f.tipo === "factura" && f.saldo > 0) ?? [];
  const sel = elegidas ?? conSaldo.filter((f) => f.estado === "vencida").map((f) => f.numero);
  const monto = conSaldo.filter((f) => sel.includes(f.numero)).reduce((a, f) => a + f.saldo, 0);
  const alternar = (n: string) => setElegidas(sel.includes(n) ? sel.filter((x) => x !== n) : [...sel, n]);

  const elegirFoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!r.canceled && r.assets[0]) setFoto(r.assets[0].uri);
  };

  const validar = () => {
    const e: Record<string, string> = {};
    if (metodo === "tarjeta") {
      const n = tarjeta.replace(/\D/g, "");
      if (!luhn(n)) e.tarjeta = "Revisa el número de la tarjeta.";
      const m = vence.match(/^(\d{2})\/(\d{2})$/);
      const ahora = new Date();
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || Number(m[2]) + 2000 < ahora.getFullYear() || (Number(m[2]) + 2000 === ahora.getFullYear() && Number(m[1]) < ahora.getMonth() + 1)) e.vence = "Fecha vencida o incompleta.";
      if (!/^\d{3,4}$/.test(cvv)) e.cvv = "3 o 4 dígitos.";
      if (nombre.trim().length < 3) e.nombre = "Como aparece en la tarjeta.";
    } else {
      if (banco.trim().length < 3) e.banco = "Escribe el banco desde el que transferiste.";
      if (referencia.trim().length < 4) e.referencia = "Está en el comprobante de la transferencia.";
      if (!foto) e.foto = "Sube la foto del comprobante.";
    }
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const pagar = async () => {
    if (!validar()) return;
    setEnviando(true);
    try {
      const p = await api.pagar({ metodo, facturas: sel, monto, tarjeta, comprobante: foto });
      router.replace(`/pago/${p.id}`);
    } catch (x) {
      aviso.error(x);
    } finally {
      setEnviando(false);
    }
  };

  const cuerpo = !puedePagar ? (
    <Vacio icono="est-bloqueado" tono="rojo" titulo="Solo el dueño puede pagar" texto="Tu usuario puede hacer pedidos. Los pagos los hace el dueño de la tienda." />
  ) : !datos ? (
    cargando ? (
      <Cargando texto="Cargando tus facturas…" />
    ) : error ? (
      <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tus facturas" />
    ) : null
  ) : conSaldo.length === 0 ? (
    <Vacio icono="est-aprobado" titulo="No tienes facturas por pagar" texto="Cuando tengas saldo pendiente, lo pagas desde aquí con tarjeta o transferencia." />
  ) : (
    <View style={{ gap: esp.m }}>
      <Texto v="fuerte">Elige las facturas</Texto>
      <Tarjeta style={{ paddingVertical: 4 }}>
        {conSaldo.map((f, i) => {
          const dias = diasDesde(f.vence);
          return (
            <Pressable key={f.numero} onPress={() => alternar(f.numero)} accessibilityRole="checkbox" accessibilityState={{ checked: sel.includes(f.numero) }} accessibilityLabel={`Factura ${f.numero}, ${dinero(f.saldo)}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: color.gris2 }}>
              <Casilla marcada={sel.includes(f.numero)} />
              <View style={{ flex: 1 }}>
                <Texto v="numero">{f.numero}</Texto>
                <Texto v="mini" tono={f.estado === "vencida" ? color.rojo : color.gris3}>
                  {f.estado === "vencida" ? `Vencida · ${dias} días` : "Al día"}
                </Texto>
              </View>
              <Texto v="numero">{dinero(f.saldo)}</Texto>
            </Pressable>
          );
        })}
      </Tarjeta>

      <Texto v="fuerte">¿Cómo quieres pagar?</Texto>
      <View style={{ gap: esp.s }}>
        <Opcion titulo="Tarjeta de crédito o débito" detalle="Pasarela Azul (simulada en la demo) · se aplica al instante" activa={metodo === "tarjeta"} alTocar={() => (setMetodo("tarjeta"), setErrores({}))} />
        <Opcion titulo="Transferencia bancaria" detalle="Sube la foto del comprobante · se valida en horario laboral" activa={metodo === "transferencia"} alTocar={() => (setMetodo("transferencia"), setErrores({}))} />
        <Opcion titulo="Apple Pay" detalle="Todavía no disponible" activa={false} alTocar={() => {}} deshabilitada etiqueta="PRÓXIMAMENTE" />
      </View>

      {metodo === "tarjeta" ? (
        <View style={{ gap: 12 }}>
          <Campo
            etiqueta="Número de tarjeta"
            value={tarjeta}
            onChangeText={(t) =>
              setTarjeta(
                t
                  .replace(/\D/g, "")
                  .slice(0, 16)
                  .replace(/(\d{4})(?=\d)/g, "$1 ")
              )
            }
            keyboardType="number-pad"
            placeholder="4242 4242 4242 4242"
            textContentType="creditCardNumber"
            error={errores.tarjeta}
          />
          <View style={{ flexDirection: "row", gap: esp.s }}>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Vence" value={vence} onChangeText={(t) => setVence(t.replace(/\D/g, "").slice(0, 4).replace(/^(\d{2})(\d)/, "$1/$2"))} keyboardType="number-pad" placeholder="08/29" error={errores.vence} />
            </View>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="CVV" value={cvv} onChangeText={(t) => setCvv(t.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" placeholder="123" secureTextEntry error={errores.cvv} />
            </View>
          </View>
          <Campo etiqueta="Nombre en la tarjeta" value={nombre} onChangeText={setNombre} autoCapitalize="characters" placeholder="RAMON RODRIGUEZ" error={errores.nombre} style={{ fontFamily: fuente.regular }} />
          <Texto v="mini" tono={color.gris3}>
            Demo: 4242 4242 4242 4242 se aprueba y 4242 4242 4242 0000 se rechaza. No se guarda el número.
          </Texto>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Aviso tono="gris" icono="nav-pagar" titulo="Transfiere a la cuenta de La Casa del Colt" texto="Los datos de la cuenta te los da tu vendedor. En la demo no se muestran cuentas reales." />
          <Campo etiqueta="Banco de origen" value={banco} onChangeText={setBanco} placeholder="Banreservas" error={errores.banco} style={{ fontFamily: fuente.regular }} />
          <Campo etiqueta="Número de referencia" value={referencia} onChangeText={setReferencia} autoCapitalize="characters" placeholder="TRF-000000" error={errores.referencia} />
          <View style={{ gap: 6 }}>
            <Texto v="etiqueta" tono={color.gris4}>
              Foto del comprobante
            </Texto>
            <Pressable onPress={elegirFoto} accessibilityRole="button" accessibilityLabel={foto ? "Cambiar la foto del comprobante" : "Subir la foto del comprobante"} style={{ height: 140, borderWidth: 1.5, borderStyle: "dashed", borderColor: errores.foto ? color.rojo : color.gris3, borderRadius: radio, alignItems: "center", justifyContent: "center", gap: 6, overflow: "hidden" }}>
              {foto ? (
                <Image source={{ uri: foto }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              ) : (
                <>
                  <Icono nombre="nav-camara" tam={32} />
                  <Texto v="chico" tono={color.gris4}>
                    Toca para elegir la foto
                  </Texto>
                </>
              )}
            </Pressable>
            {errores.foto ? (
              <Texto v="mini" tono={color.rojo}>
                {errores.foto}
              </Texto>
            ) : null}
          </View>
          <Texto v="mini" tono={color.gris3}>
            Cobros la valida en horario laboral. Mientras tanto, el pago aparece como «por validar» y las facturas siguen con saldo.
          </Texto>
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pantalla
        encabezado={<Encabezado titulo="Pagar" atras derecha={null} />}
        pie={
          puedePagar && conSaldo.length > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: esp.m }}>
              <View style={{ flex: 1 }}>
                <Texto v="mini" tono={color.gris4}>
                  {sel.length} factura{sel.length === 1 ? "" : "s"}
                </Texto>
                <Texto v="numero" style={{ fontSize: 18 }}>
                  {dinero(monto)}
                </Texto>
              </View>
              <Boton titulo={metodo === "tarjeta" ? `Pagar ${dinero(monto)}` : "Enviar comprobante"} alTocar={pagar} cargando={enviando} deshabilitado={sel.length === 0} style={{ flex: 1.4 }} />
            </View>
          ) : undefined
        }
      >
        {cuerpo}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
