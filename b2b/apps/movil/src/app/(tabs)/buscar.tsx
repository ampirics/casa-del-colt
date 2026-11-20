import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { api, type Categoria } from "@/api";
import { Encabezado, FilaPieza, Pantalla } from "@/componentes/armazon";
import { Boton, Cargando, ErrorCarga, Filtro, Icono, nombreCategoria, Texto, Vacio } from "@/componentes/base";
import { useVehiculo } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { color, esp, fuente, radio } from "@/tema/tema";

export default function Buscar() {
  const params = useLocalSearchParams<{ q?: string; categoria?: string }>();
  return <Resultados key={`${params.q ?? ""}|${params.categoria ?? ""}`} q0={params.q ?? ""} categoria0={(params.categoria || undefined) as Categoria | undefined} />;
}

function Resultados({ q0, categoria0 }: { q0: string; categoria0?: Categoria }) {
  const vehiculo = useVehiculo((s) => s.vehiculo);
  const elegir = useVehiculo((s) => s.elegir);
  const [texto, setTexto] = useState(q0);
  const [q, setQ] = useState(q0);
  const [categoria, setCategoria] = useState<Categoria | undefined>(categoria0);
  const [marca, setMarca] = useState<string | undefined>();
  const [soloDisponibles, setSoloDisponibles] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQ(texto), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.buscarPiezas({ q, categoria, marca, soloDisponibles, vehiculo: vehiculo ?? undefined }), [q, categoria, marca, soloDisponibles, vehiculo?.marca, vehiculo?.modelo, vehiculo?.motor]);
  const hayFiltros = !!(q || categoria || marca || soloDisponibles || vehiculo);
  const limpiar = () => {
    setTexto("");
    setQ("");
    setCategoria(undefined);
    setMarca(undefined);
    setSoloDisponibles(false);
    elegir(null);
    router.setParams({ q: "", categoria: "" });
  };

  return (
    <Pantalla
      alRefrescar={() => recargar(true)}
      encabezado={
        <Encabezado titulo="Buscar">
          <View style={{ paddingHorizontal: esp.m, paddingBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: color.blanco, borderRadius: radio, paddingLeft: 12 }}>
              <Icono nombre="nav-buscar" tam={22} />
              <TextInput value={texto} onChangeText={setTexto} placeholder="Código, referencia o pieza" placeholderTextColor={color.gris3} returnKeyType="search" autoCorrect={false} accessibilityLabel="Buscar por código, referencia o pieza" style={{ flex: 1, minHeight: 48, paddingHorizontal: 10, fontFamily: fuente.regular, fontSize: 16, color: color.tinta }} />
              {texto ? (
                <Pressable onPress={() => setTexto("")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }} accessibilityRole="button" accessibilityLabel="Borrar la búsqueda">
                  <Icono nombre="nav-cerrar" tam={16} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </Encabezado>
      }
    >
      {vehiculo ? (
        <View style={{ backgroundColor: color.negro, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, marginBottom: 12 }}>
          <Icono nombre="nav-buscar-vehiculo" tam={28} claro />
          <View style={{ flex: 1 }}>
            <Texto v="mini" tono="#C8C8C8">
              Tu vehículo
            </Texto>
            <Texto v="boton" tono={color.blanco} numberOfLines={2}>
              {vehiculo.marca} {vehiculo.modelo}
              {vehiculo.motor ? ` · ${vehiculo.motor}` : ""}
            </Texto>
          </View>
          <Pressable onPress={() => router.navigate("/vehiculo")} accessibilityRole="button" style={{ backgroundColor: color.blanco, minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: radio }}>
            <Texto v="boton" style={{ fontSize: 13 }}>
              Cambiar
            </Texto>
          </Pressable>
        </View>
      ) : (
        <Boton titulo="Buscar por vehículo" icono="nav-buscar-vehiculo" tipo="contorno" alTocar={() => router.navigate("/vehiculo")} chico style={{ marginBottom: 12 }} />
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.m }} contentContainerStyle={{ paddingHorizontal: esp.m, gap: esp.s }}>
        <Filtro texto="Disponible" activo={soloDisponibles} alTocar={() => setSoloDisponibles((v) => !v)} />
        {categoria ? <Filtro texto={`${nombreCategoria[categoria]} ×`} activo alTocar={() => setCategoria(undefined)} /> : null}
        {marca ? <Filtro texto={`${marca} ×`} activo alTocar={() => setMarca(undefined)} /> : null}
        {!marca && datos ? datos.marcas.slice(0, 12).map((x) => <Filtro key={x} texto={x} activo={false} alTocar={() => setMarca(x)} />) : null}
      </ScrollView>

      {cargando && !datos ? (
        <Cargando texto="Buscando piezas…" />
      ) : error ? (
        <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="el catálogo" />
      ) : datos && datos.total === 0 ? (
        <Vacio icono="nav-buscar" titulo={q ? `No encontramos «${q}»` : "No hay piezas con esos filtros"} texto="LCDC Autopartes trabaja sobre todo Hyundai, Kia y Mitsubishi. Anotamos tu búsqueda para el equipo de compras.">
          {hayFiltros ? <Boton titulo="Quitar filtros" tipo="negro" alTocar={limpiar} chico /> : null}
          <Boton titulo="Buscar por vehículo" tipo="contorno" alTocar={() => router.navigate("/vehiculo")} chico />
        </Vacio>
      ) : datos ? (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: esp.m }}>
            <Texto v="fuerte">
              {datos.total} pieza{datos.total === 1 ? "" : "s"}
              {vehiculo ? ` para tu ${vehiculo.modelo.split(" ")[0]}` : ""}
            </Texto>
            {hayFiltros ? (
              <Pressable onPress={limpiar} hitSlop={12} accessibilityRole="button">
                <Texto v="chico" tono={color.rojo} style={{ fontFamily: fuente.semi }}>
                  Quitar filtros
                </Texto>
              </Pressable>
            ) : null}
          </View>
          {datos.piezas.map((p, i) => (
            <FilaPieza key={p.codigo} pieza={p} orden={i} />
          ))}
          {datos.total > datos.piezas.length ? (
            <Texto v="chico" tono={color.gris3} style={{ textAlign: "center", marginTop: esp.m }}>
              Mostrando {datos.piezas.length} de {datos.total}. Escribe más para afinar la búsqueda.
            </Texto>
          ) : null}
        </>
      ) : null}
    </Pantalla>
  );
}
