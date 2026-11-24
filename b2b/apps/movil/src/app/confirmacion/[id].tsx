import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { api } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Cargando, ErrorCarga, FilaDato, Franjas, Icono, Tarjeta, Texto } from "@/componentes/base";
import { usePermisos } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, hora } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";

export default function Confirmacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { puedePagar, esVendedor } = usePermisos();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(async () => ({ p: await api.pedido(id), credito: await api.credito() }), [id]);
  const p = datos?.p;
  const sinCredito = datos ? datos.credito.limite <= 0 : false;
  const porConfirmar = p?.lineas.filter((l) => l.porConfirmar).length ?? 0;

  return (
    <Pantalla encabezado={<Encabezado titulo="Pedido enviado" />}>
      {!p ? (
        cargando ? (
          <Cargando texto="Confirmando tu pedido…" />
        ) : error ? (
          <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="el pedido" />
        ) : null
      ) : (
        <View style={{ gap: esp.m }}>
          <View style={{ backgroundColor: color.negro, padding: esp.m, gap: 6, overflow: "hidden" }}>
            <Franjas />
            <Icono nombre="est-recibido" tam={40} claro />
            <Texto v="tituloGrande" tono={color.blanco}>
              ¡Pedido recibido!
            </Texto>
            <Texto tono={color.blanco} style={{ fontFamily: fuente.numero, fontSize: 22, lineHeight: 26 }}>
              {p.id}
            </Texto>
            <Texto v="cuerpo" tono="#D0D0D0">
              Recibido a las {hora(p.recibido)} {p.fueraDeHorario ? "El almacén lo procesa a primera hora." : "El almacén ya lo tiene en su bandeja."}
            </Texto>
          </View>

          {p.estado === "en_espera_de_credito" ? <Aviso icono="est-credito-espera" titulo="En espera de aprobación de crédito" texto="Pasa tu disponible. Crédito lo revisa en horario laboral y te avisamos." /> : null}
          {sinCredito ? (
            <Aviso icono="nav-pagar" titulo="Paga este pedido para que se despache" texto={esVendedor ? "Este cliente es de contado. Paga desde su app, con tarjeta o transferencia, y el pedido pasa al almacén." : puedePagar ? "Tu tienda es de contado. Paga con tarjeta o transferencia y el pedido pasa al almacén." : "Tu tienda es de contado. El dueño de la tienda lo paga desde su cuenta."}>
              {puedePagar ? <Boton titulo={`Pagar ${dinero(p.total, true)}`} icono="nav-pagar" chico alTocar={() => router.push("/pagar")} style={{ marginTop: 8 }} /> : null}
            </Aviso>
          ) : null}

          <Tarjeta>
            <FilaDato etiqueta="Líneas" valor={`${p.lineas.length}${porConfirmar ? ` · ${porConfirmar} por confirmar` : ""}`} />
            <FilaDato etiqueta="Despacho" valor={`Almacén ${p.almacen}`} />
            {p.tomadoPor ? <FilaDato etiqueta="Tomado por" valor={p.tomadoPor} /> : null}
            <FilaDato etiqueta="Subtotal" valor={dinero(p.subtotal, true)} />
            {p.descuento ? <FilaDato etiqueta={`Descuento del vendedor ${p.descuentoPct} %${p.descuentoPorAprobar ? " · por aprobar" : ""}`} valor={`- ${dinero(p.descuento, true)}`} tono={color.rojo} /> : null}
            <FilaDato etiqueta="ITBIS 18 %" valor={dinero(p.itbis, true)} />
            <View style={{ height: 1, backgroundColor: color.gris2, marginVertical: 6 }} />
            <FilaDato etiqueta="Total" valor={dinero(p.total, true)} fuerte />
          </Tarjeta>

          <View style={{ flexDirection: "row", gap: esp.s }}>
            <Boton titulo="Ver el pedido" alTocar={() => (router.dismissAll(), router.navigate(`/pedido/${p.id}`))} style={{ flex: 1 }} />
            <Boton titulo="Seguir comprando" tipo="contorno" alTocar={() => (router.dismissAll(), router.navigate("/inicio"))} style={{ flex: 1 }} />
          </View>
          {puedePagar && !sinCredito && datos!.credito.facturasVencidas > 0 ? <Boton titulo="Pagar facturas vencidas" tipo="texto" alTocar={() => router.push("/pagar")} /> : null}
        </View>
      )}
    </Pantalla>
  );
}
