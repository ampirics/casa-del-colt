import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { api } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Cargando, ErrorCarga, FilaDato, Franjas, Icono, Tarjeta, Texto } from "@/componentes/base";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaHora } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";

export default function ResultadoPago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(async () => ({ pago: await api.pago(id), credito: await api.credito() }), [id]);
  const salir = (ruta: "/inicio" | "/facturas") => (router.dismissAll(), router.navigate(ruta));

  if (!datos)
    return (
      <Pantalla encabezado={<Encabezado titulo="Pago" derecha={null} />}>
        {cargando ? <Cargando texto="Consultando el pago…" /> : error ? <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="el pago" /> : null}
      </Pantalla>
    );

  const { pago, credito } = datos;
  const aprobado = pago.estado === "aprobado";
  const rechazado = pago.estado === "rechazado";
  const fondo = aprobado ? color.exito : rechazado ? color.rojo : color.negro;
  const titulo = aprobado ? "¡Pago aprobado!" : rechazado ? "Pago rechazado" : "Comprobante recibido";

  return (
    <Pantalla encabezado={<Encabezado titulo="Pago" derecha={null} />}>
      <View style={{ gap: esp.m }}>
        <View style={{ backgroundColor: fondo, padding: esp.m, gap: 6, overflow: "hidden" }} accessibilityRole="alert">
          <Franjas tono="rgba(255,255,255,0.22)" />
          <Icono nombre={aprobado ? "est-aprobado" : rechazado ? "est-bloqueado" : "est-credito-espera"} tam={40} claro />
          <Texto v="tituloGrande" tono={color.blanco}>
            {titulo}
          </Texto>
          <Texto tono={color.blanco} style={{ fontFamily: fuente.numero, fontSize: 22, lineHeight: 26 }}>
            {dinero(pago.monto, true)}
          </Texto>
          <Texto v="cuerpo" tono={color.blanco}>
            {aprobado ? (credito.limite > 0 ? `Tu crédito disponible ahora es ${dinero(credito.disponible)}.` : "El pago quedó aplicado a tus facturas.") : rechazado ? "No se cobró nada a tu tarjeta." : "Cobros lo valida en horario laboral. Te avisamos cuando se aplique."}
          </Texto>
        </View>

        <Tarjeta style={{ borderColor: color.negro, borderWidth: 1.5 }}>
          <Texto v="titulo" style={{ fontSize: 17, marginBottom: 4 }}>
            {rechazado ? "Motivo" : "Recibo de pago"}
          </Texto>
          {rechazado ? (
            <Texto v="fuerte" style={{ marginBottom: 6 }}>
              {pago.motivo}
            </Texto>
          ) : null}
          <FilaDato etiqueta="Referencia" valor={pago.id} />
          <FilaDato etiqueta="Fecha" valor={fechaHora(pago.fecha)} />
          <FilaDato etiqueta="Método" valor={pago.metodo === "tarjeta" ? "Tarjeta · Azul" : "Transferencia"} />
          <View style={{ height: 1, backgroundColor: color.gris2, marginVertical: 6 }} />
          <Texto v="mini" tono={color.gris4} style={{ fontFamily: fuente.negrita }}>
            {aprobado ? "Aplicado a" : "Facturas"}
          </Texto>
          {pago.facturas.map((f) => (
            <FilaDato key={f} etiqueta={`${aprobado ? "✓ " : ""}Factura ${f}`} valor="" />
          ))}
        </Tarjeta>

        {aprobado && !credito.bloqueada && credito.facturasVencidas === 0 ? <Aviso tono="verde" icono="est-aprobado" titulo="Tu cuenta ya no tiene facturas vencidas" texto="Te enviamos el recibo por correo." /> : null}
        {aprobado && credito.bloqueada ? <Aviso icono="est-bloqueado" titulo="Todavía quedan facturas de más de 60 días" texto="Págalas para quitar el bloqueo." /> : null}
        {pago.estado === "por_validar" ? <Aviso tono="gris" icono="est-credito-espera" titulo="Tus facturas siguen con saldo" texto="El saldo baja cuando cobros confirme la transferencia." /> : null}

        {rechazado ? (
          <View style={{ gap: esp.s }}>
            <Boton titulo="Intentar con otro método" alTocar={() => router.replace("/pagar")} />
            <Boton titulo="Volver al inicio" tipo="contorno" alTocar={() => salir("/inicio")} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: esp.s }}>
            <Boton titulo="Ver estado de cuenta" tipo="contorno" alTocar={() => salir("/facturas")} style={{ flex: 1 }} />
            <Boton titulo="Volver al inicio" tipo="negro" alTocar={() => salir("/inicio")} style={{ flex: 1 }} />
          </View>
        )}
      </View>
    </Pantalla>
  );
}
