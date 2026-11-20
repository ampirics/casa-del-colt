import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { api, type Vehiculo } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, ErrorCarga, Opcion, Texto } from "@/componentes/base";
import { useVehiculo } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { color, esp, fuente, radio, tactil } from "@/tema/tema";

export default function BuscarPorVehiculo() {
  const elegir = useVehiculo((s) => s.elegir);
  const actual = useVehiculo((s) => s.vehiculo);
  const [v, setV] = useState<Partial<Vehiculo>>(actual ?? {});
  const paso = !v.marca ? 1 : !v.modelo ? 2 : 3;
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.opcionesVehiculo(v), [v.marca, v.modelo]);
  const titulos = ["1. Marca", "2. Modelo", "3. Motor"];
  const quitar = (campo: "marca" | "modelo") => setV(campo === "marca" ? {} : { marca: v.marca });

  const ver = () => {
    elegir({ marca: v.marca!, modelo: v.modelo!, motor: v.motor ?? "" });
    router.navigate({ pathname: "/buscar", params: { q: "" } });
  };

  return (
    <Pantalla encabezado={<Encabezado titulo="Buscar por vehículo" atras />} pie={<Boton titulo={v.modelo ? `Ver piezas para ${v.marca} ${v.modelo}` : "Elige marca y modelo"} alTocar={ver} deshabilitado={!v.modelo} />}>
      <View style={{ flexDirection: "row", gap: 6, marginBottom: esp.m }}>
        {titulos.map((t, i) => (
          <View key={t} style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 4, backgroundColor: i + 1 < paso ? color.negro : i + 1 === paso ? color.rojo : color.gris2 }} />
            <Texto v="mini" tono={i + 1 <= paso ? color.tinta : color.gris3} style={{ fontFamily: i + 1 === paso ? fuente.negrita : fuente.media }}>
              {t}
            </Texto>
          </View>
        ))}
      </View>

      {v.marca ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: esp.s, marginBottom: esp.m }}>
          {(["marca", "modelo"] as const).map((c) =>
            v[c] ? (
              <Pressable key={c} onPress={() => quitar(c)} accessibilityRole="button" accessibilityLabel={`Quitar ${v[c]}`} style={{ minHeight: tactil, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: color.negro, paddingHorizontal: 12, borderRadius: radio }}>
                <Texto v="chico" tono={color.blanco} style={{ fontFamily: fuente.semi }}>
                  {v[c]}
                </Texto>
                <Texto tono={color.blanco} style={{ fontSize: 16 }}>
                  ×
                </Texto>
              </Pressable>
            ) : null
          )}
        </View>
      ) : null}

      <Texto v="titulo" style={{ marginBottom: esp.m }}>
        {paso === 1 ? "¿De qué marca es?" : paso === 2 ? "¿Qué modelo y años?" : "¿Qué motor tiene?"}
      </Texto>

      {cargando && !datos ? (
        <Cargando texto="Cargando vehículos…" />
      ) : error ? (
        <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="los vehículos" />
      ) : datos ? (
        paso === 1 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: esp.s }}>
            {datos.marcas.map((x) => (
              <Pressable key={x} onPress={() => setV({ marca: x })} accessibilityRole="button" style={{ width: "48%", flexGrow: 1, minHeight: 64, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.gris2, borderRadius: radio }}>
                <Texto v="titulo" style={{ fontSize: 18 }}>
                  {x}
                </Texto>
              </Pressable>
            ))}
          </View>
        ) : paso === 2 ? (
          <View style={{ gap: esp.s }}>
            {datos.modelos.map((x) => (
              <Pressable key={x} onPress={() => setV({ marca: v.marca, modelo: x })} accessibilityRole="button" style={{ minHeight: 52, paddingHorizontal: esp.m, justifyContent: "center", borderWidth: 1, borderColor: color.gris2, borderRadius: radio }}>
                <Texto v="fuerte">{x}</Texto>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ gap: esp.s }}>
            <Opcion titulo="Todos los motores" detalle="Muestra las piezas de todas las versiones" activa={!v.motor} alTocar={() => setV({ ...v, motor: undefined })} />
            {datos.motores.map((x) => (
              <Opcion key={x} titulo={x} activa={v.motor === x} alTocar={() => setV({ ...v, motor: x })} />
            ))}
          </View>
        )
      ) : null}
    </Pantalla>
  );
}
