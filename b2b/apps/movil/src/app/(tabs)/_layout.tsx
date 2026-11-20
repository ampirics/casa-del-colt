import { Tabs } from "expo-router/js-tabs";
import { BarraPestanas } from "@/componentes/armazon";
import { color } from "@/tema/tema";

const padre: Record<string, string> = {
  vehiculo: "buscar",
  "pedido/[id]": "pedidos",
  facturas: "cuenta",
  devoluciones: "cuenta",
  notificaciones: "cuenta",
  perfil: "cuenta",
};

export default function Pestanas() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false, animation: "shift", sceneStyle: { backgroundColor: color.blanco } }}
      tabBar={({ state, navigateToTab }) => {
        const actual = state.routes[state.index].name;
        const ir = (nombre: string) => {
          const ruta = state.routes.find((r) => r.name === nombre);
          if (ruta) navigateToTab(ruta.key);
        };
        return <BarraPestanas activa={padre[actual] ?? actual} alIr={ir} />;
      }}
    >
      <Tabs.Screen name="inicio" />
      <Tabs.Screen name="buscar" />
      <Tabs.Screen name="pedido-rapido" />
      <Tabs.Screen name="pedidos" />
      <Tabs.Screen name="cuenta" />
      <Tabs.Screen name="vehiculo" />
      <Tabs.Screen name="pedido/[id]" />
      <Tabs.Screen name="facturas" />
      <Tabs.Screen name="devoluciones" />
      <Tabs.Screen name="notificaciones" />
      <Tabs.Screen name="perfil" />
    </Tabs>
  );
}
