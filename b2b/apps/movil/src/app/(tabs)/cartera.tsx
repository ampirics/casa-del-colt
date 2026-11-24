import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import { api, type ClienteCartera } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, Chip, ErrorCarga, FilaDato, Tarjeta, Texto } from "@/componentes/base";
import { Entrada } from "@/componentes/movimiento";
import { useAviso, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaCorta } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";
import { estadoCliente } from "./vendedor";

export default function Cartera() {
  const sesion = useSesion((s) => s.sesion)!;
  const atender = useSesion((s) => s.atender);
  const aviso = useAviso();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.cartera(), [sesion.vendedor?.codigo]);

  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );

  const ir = async (c: ClienteCartera, destino: "/buscar" | "/facturas" | "/pedidos" | "/carrito") => {
    try {
      await atender(c.id);
      if (destino === "/carrito") router.push(destino);
      else router.navigate(destino);
    } catch (x) {
      aviso.error(x);
    }
  };

  return (
    <Pantalla encabezado={<Encabezado titulo="Mi cartera" />} sinFranjaCliente alRefrescar={() => recargar(true)}>
      {cargando && !datos ? (
        <Cargando texto="Cargando tu cartera…" />
      ) : error && !datos ? (
        <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tu cartera" />
      ) : (
        <View style={{ gap: esp.m }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: esp.s }}>
            <Texto v="chico" tono={color.gris4} style={{ flex: 1 }}>
              {datos?.length ?? 0} clientes asignados. Los datos de cada cliente vienen de SAP.
            </Texto>
            <Boton titulo="+ Cliente" chico alTocar={() => router.push("/cliente-nuevo")} />
          </View>
          {datos?.map((c, i) => {
            const e = estadoCliente[c.estado];
            const actual = c.id === sesion.tienda.id;
            return (
              <Entrada key={c.id} orden={i}>
                <Tarjeta style={[{ gap: 6 }, actual && { borderColor: color.rojo, borderWidth: 2 }]}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.s }}>
                    <Texto v="titulo" style={{ fontSize: 18, flex: 1 }} numberOfLines={2}>
                      {c.nombre}
                    </Texto>
                    {actual ? (
                      <Texto v="mini" tono={color.rojo} style={{ fontFamily: fuente.negrita }}>
                        ATENDIENDO
                      </Texto>
                    ) : null}
                  </View>
                  <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                    {c.cliente} · {c.direccion}
                  </Texto>
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <Chip texto={e.texto} fondo={e.fondo} tono={e.tono} />
                    <Chip texto={c.pideSinVendedor ? "También pide por su cuenta" : "Solo pide con vendedor"} punto={false} />
                    {c.enCarrito > 0 ? <Chip texto={`${c.enCarrito} en el carrito`} fondo={color.rojoSuave} tono={color.rojo} punto={false} /> : null}
                  </View>
                  <View style={{ marginTop: 4 }}>
                    <FilaDato etiqueta="Crédito disponible" valor={c.limite > 0 ? dinero(c.disponible) : "Sin crédito"} />
                    <FilaDato etiqueta="Saldo vencido" valor={dinero(c.vencido)} tono={c.vencido > 0 ? color.rojo : undefined} />
                    <FilaDato etiqueta="Último pedido" valor={c.ultimoPedido ? `${fechaCorta(c.ultimoPedido.fecha)} · ${dinero(c.ultimoPedido.total)}` : "Sin pedidos"} />
                  </View>
                  <Boton titulo={c.enCarrito > 0 ? "Seguir pedido" : "Tomar pedido"} alTocar={() => ir(c, c.enCarrito > 0 ? "/carrito" : "/buscar")} chico deshabilitado={c.estado === "pendiente"} style={{ marginTop: 4 }} />
                  <View style={{ flexDirection: "row", gap: esp.s }}>
                    <Boton titulo="Ver ficha" tipo="contorno" alTocar={() => router.push(`/cliente/${c.id}`)} chico style={{ flex: 1 }} />
                    <Boton titulo="Facturas" tipo="contorno" alTocar={() => ir(c, "/facturas")} chico style={{ flex: 1 }} />
                    <Boton titulo="Pedidos" tipo="contorno" alTocar={() => ir(c, "/pedidos")} chico style={{ flex: 1 }} />
                  </View>
                </Tarjeta>
              </Entrada>
            );
          })}
        </View>
      )}
    </Pantalla>
  );
}
