import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { api, type Pedido } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, Chip, ErrorCarga, estadosPedido, Filtro, Icono, Texto, Vacio } from "@/componentes/base";
import { Entrada } from "@/componentes/movimiento";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaHora } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";

const canal = { app: "App", web: "Web", whatsapp: "WhatsApp" };
const filtros = [
  { id: "todos", texto: "Todos", pasa: (_: Pedido) => true },
  { id: "curso", texto: "En curso", pasa: (p: Pedido) => !["entregado", "rechazado"].includes(p.estado) },
  { id: "entregados", texto: "Entregados", pasa: (p: Pedido) => p.estado === "entregado" },
  { id: "rechazados", texto: "Rechazados", pasa: (p: Pedido) => p.estado === "rechazado" },
];

export default function MisPedidos() {
  const [filtro, setFiltro] = useState("todos");
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.pedidos(), []);
  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );
  const lista = datos?.filter(filtros.find((f) => f.id === filtro)!.pasa) ?? [];

  return (
    <Pantalla encabezado={<Encabezado titulo="Mis pedidos" />} alRefrescar={() => recargar(true)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.m }} contentContainerStyle={{ paddingHorizontal: esp.m, gap: esp.s }}>
        {filtros.map((f) => (
          <Filtro key={f.id} texto={f.texto} activo={filtro === f.id} alTocar={() => setFiltro(f.id)} />
        ))}
      </ScrollView>
      {cargando && !datos ? (
        <Cargando texto="Cargando tus pedidos…" />
      ) : error && !datos ? (
        <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="tus pedidos" />
      ) : lista.length === 0 ? (
        <Vacio icono="nav-pedidos" titulo={datos?.length ? "No hay pedidos con ese filtro" : "Todavía no tienes pedidos"} texto="Cuando envíes un pedido lo sigues desde aquí, paso a paso.">
          <Boton titulo="Hacer un pedido rápido" alTocar={() => router.navigate("/pedido-rapido")} />
        </Vacio>
      ) : (
        lista.map((p, i) => {
          const e = estadosPedido[p.estado];
          return (
            <Entrada key={p.id} orden={i}>
            <Pressable onPress={() => router.navigate(`/pedido/${p.id}`)} accessibilityRole="button" accessibilityLabel={`Pedido ${p.id}, ${e.texto}, ${dinero(p.total)}`} style={{ flexDirection: "row", gap: 12, paddingVertical: esp.m, borderBottomWidth: 1, borderBottomColor: color.gris2 }}>
              <Icono nombre={e.icono} tam={32} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.s }}>
                  <Texto v="numero" style={{ fontSize: 16 }}>
                    {p.id}
                  </Texto>
                  <Texto v="numero" style={{ fontSize: 16 }}>
                    {dinero(p.total)}
                  </Texto>
                </View>
                <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
                  {fechaHora(p.recibido)} · {canal[p.canal]} · {p.lineas.length} líneas
                </Texto>
                <Chip texto={e.texto} fondo={e.fondo} tono={e.tono} />
              </View>
            </Pressable>
            </Entrada>
          );
        })
      )}
    </Pantalla>
  );
}
