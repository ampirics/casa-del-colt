import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { api, URL_FOTOS, type PiezaResumen } from "@/api";
import { Encabezado, Pantalla, Precio, TarjetaPieza, useAgregar } from "@/componentes/armazon";
import { Boton, Cantidad, Cargando, ErrorCarga, FotoPieza, Icono, iconoCategoria, PuntoExistencia, Tarjeta, Texto, TituloSeccion } from "@/componentes/base";
import { useCarrito, usePermisos, useVehiculo } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero } from "@/tema/formato";
import { color, esp, fuente, radio } from "@/tema/tema";

export default function DetallePieza() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const { width } = useWindowDimensions();
  const vehiculo = useVehiculo((s) => s.vehiculo);
  const enCarrito = useCarrito((s) => s.carrito?.lineas.find((l) => l.pieza.codigo === codigo)?.cantidad ?? 0);
  const { agregar } = useAgregar();
  const { puedePedir, verPrecios } = usePermisos();
  const { datos: p, cargando, error, recargar, sinConexion } = useCarga(() => api.pieza(codigo), [codigo]);
  const [fotoElegida, setFotoElegida] = useState<{ codigo: string; i: number } | null>(null);
  const [cantidadElegida, setCantidadElegida] = useState<{ codigo: string; base: number; n: number } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const foto = fotoElegida?.codigo === codigo ? fotoElegida.i : 0;
  const cantidad = cantidadElegida?.codigo === codigo && cantidadElegida.base === enCarrito ? cantidadElegida.n : enCarrito || 1;
  const setFoto = (i: number) => setFotoElegida({ codigo, i });
  const setCantidad = (n: number) => setCantidadElegida({ codigo, base: enCarrito, n });

  if (!p)
    return (
      <Pantalla encabezado={<Encabezado titulo="Pieza" atras />}>
        {cargando ? <Cargando texto="Cargando la pieza…" /> : error ? <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="la pieza" /> : null}
      </Pantalla>
    );

  const confirmada = !!vehiculo && !!p.vehiculo && p.vehiculo.marca === vehiculo.marca && p.vehiculo.modelo === vehiculo.modelo;
  const maximo = Math.max(1, ...p.almacenes.map((a) => a.cantidad));
  const porConfirmar = cantidad > p.cantidadTotal;
  const opciones: PiezaResumen[] = [p, ...p.alternativasDetalle];
  const poner = async () => {
    setEnviando(true);
    await agregar(p, cantidad);
    setEnviando(false);
  };

  return (
    <Pantalla
      relleno={false}
      encabezado={<Encabezado titulo={p.codigo} atras />}
      pie={
        puedePedir ? (
          <View style={{ gap: esp.s }}>
            {porConfirmar ? (
              <Texto v="mini" tono={color.ambar} style={{ fontFamily: fuente.semi }}>
                {p.cantidadTotal === 0 ? "Sin existencia hoy: la línea entra «por confirmar»." : `Hay ${p.cantidadTotal}. Lo que falte entra «por confirmar».`}
              </Texto>
            ) : null}
            <View style={{ flexDirection: "row", gap: esp.s, alignItems: "center" }}>
              <Cantidad valor={cantidad} alCambiar={setCantidad} />
              <Boton titulo={`${enCarrito ? "Actualizar" : p.cantidadTotal === 0 ? "Pedir" : "Agregar"}${verPrecios ? ` · ${dinero(p.precio * cantidad)}` : ""}`} icono="nav-carrito" alTocar={poner} cargando={enviando} style={{ flex: 1 }} />
            </View>
          </View>
        ) : undefined
      }
    >
      {confirmada ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: color.exitoSuave, paddingHorizontal: esp.m, paddingVertical: 10 }}>
          <Icono nombre="est-aprobado" tam={24} />
          <View style={{ flex: 1 }}>
            <Texto v="chico" tono={color.exito} style={{ fontFamily: fuente.negrita }}>
              Confirmado para tu vehículo
            </Texto>
            <Texto v="mini" tono={color.gris4}>
              {vehiculo!.marca} {vehiculo!.modelo}
            </Texto>
          </View>
          <Pressable onPress={() => router.navigate("/vehiculo")} hitSlop={12} accessibilityRole="button">
            <Texto v="chico" tono={color.rojo} style={{ fontFamily: fuente.negrita }}>
              Cambiar
            </Texto>
          </Pressable>
        </View>
      ) : null}

      <View style={{ padding: esp.m, gap: 12 }}>
        <View style={{ height: Math.min(300, width * 0.7), backgroundColor: color.gris1, borderRadius: radio, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
          {p.fotos.length ? <Image source={{ uri: `${URL_FOTOS}/${p.fotos[foto]}` }} style={{ width: "100%", height: "100%" }} contentFit="contain" transition={150} accessibilityLabel={`Foto ${foto + 1} de ${p.fotos.length} de ${p.nombre}`} /> : <Icono nombre={iconoCategoria[p.categoria]} tam={96} />}
          {p.fotos.length > 1 ? (
            <View style={{ position: "absolute", top: 12, right: 12, backgroundColor: color.negro, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Texto v="mini" tono={color.blanco} style={{ fontFamily: fuente.numero }}>
                {foto + 1} / {p.fotos.length}
              </Texto>
            </View>
          ) : null}
        </View>
        {p.fotos.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: esp.s }}>
            {p.fotos.map((f, i) => (
              <Pressable key={f} onPress={() => setFoto(i)} accessibilityRole="button" accessibilityLabel={`Ver foto ${i + 1}`} style={{ borderWidth: 2, borderColor: i === foto ? color.rojo : "transparent", borderRadius: radio }}>
                <FotoPieza foto={f} categoria={p.categoria} tam={64} />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={{ gap: 6 }}>
          <Texto v="tituloGrande" style={{ fontSize: 24, lineHeight: 28 }}>
            {p.nombre}
          </Texto>
          {p.vehiculo ? (
            <Texto v="chico" tono={color.gris4}>
              {p.vehiculo.marca} {p.vehiculo.modelo}
              {p.vehiculo.motor ? ` · ${p.vehiculo.motor}` : ""}
            </Texto>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: esp.s, flexWrap: "wrap" }}>
            <View style={{ backgroundColor: color.gris1, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Texto v="numero" style={{ fontSize: 13 }}>
                {p.codigo}
              </Texto>
            </View>
            {p.referencia ? (
              <Texto v="chico" tono={color.gris4} style={{ fontFamily: fuente.numeroRegular }}>
                Ref. {p.marca} {p.referencia}
              </Texto>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
            <Precio valor={p.precio} tam={26} />
            <PuntoExistencia existencia={p.existencia} cantidad={p.cantidadTotal} />
          </View>
        </View>

        {opciones.length > 1 ? (
          <View>
            <TituloSeccion>Elige la marca</TituloSeccion>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.m }} contentContainerStyle={{ paddingHorizontal: esp.m, gap: esp.s }}>
              {opciones.map((o) => {
                const sel = o.codigo === p.codigo;
                return (
                  <Pressable key={o.codigo} onPress={() => !sel && router.replace(`/pieza/${o.codigo}`)} accessibilityRole="button" accessibilityState={{ selected: sel }} accessibilityLabel={`${o.marca}, ${verPrecios ? dinero(o.precio) : ""}`} style={{ width: 132, padding: 8, gap: 4, borderWidth: sel ? 2 : 1, borderColor: sel ? color.rojo : color.gris2, borderRadius: radio }}>
                    <FotoPieza foto={o.foto} categoria={o.categoria} tam={112} style={{ height: 72, borderWidth: 0 }} />
                    <Texto v="fuerte" numberOfLines={1}>
                      {o.marca || "Genérica"}
                    </Texto>
                    <Precio valor={o.precio} />
                    <PuntoExistencia existencia={o.existencia} cantidad={o.cantidadTotal} />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <Tarjeta style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: esp.s }}>
            <Texto v="fuerte" style={{ flex: 1 }}>
              Existencia por almacén
            </Texto>
            <PuntoExistencia existencia={p.existencia} cantidad={p.cantidadTotal} />
          </View>
          {p.almacenes.map((a, i) => (
            <View key={a.almacen} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Texto v="fuerte">{a.almacen}</Texto>
                <Texto v="mini" tono={color.gris3}>
                  {i === 0 ? "Punto de despacho" : "Transferencia 1 día"}
                </Texto>
              </View>
              <View style={{ width: 72, height: 6, backgroundColor: color.gris1 }}>
                <View style={{ width: `${Math.round((a.cantidad / maximo) * 100)}%`, height: 6, backgroundColor: a.cantidad > 5 ? color.negro : color.rojo }} />
              </View>
              <Texto v="numero" style={{ width: 64, textAlign: "right" }}>
                {a.cantidad} und.
              </Texto>
            </View>
          ))}
        </Tarjeta>

        <Tarjeta style={{ gap: esp.s }}>
          <Texto v="fuerte">Compatibilidad</Texto>
          {p.compatibilidad.map((c) => (
            <View key={c} style={{ flexDirection: "row", gap: esp.s, alignItems: "flex-start" }}>
              <Texto tono={color.exito} style={{ fontFamily: fuente.negrita }}>
                ✓
              </Texto>
              <Texto v="chico" style={{ flex: 1 }}>
                {c}
              </Texto>
            </View>
          ))}
          <Texto v="mini" tono={color.gris3}>
            Si tienes dudas con la versión del vehículo, confírmalo con tu vendedor antes de pedir.
          </Texto>
        </Tarjeta>

        {p.seCompraCon.length > 0 ? (
          <View>
            <TituloSeccion>Se compra junto con</TituloSeccion>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -esp.m }} contentContainerStyle={{ paddingHorizontal: esp.m, gap: esp.s }}>
              {p.seCompraCon.map((x) => (
                <TarjetaPieza key={x.codigo} pieza={x} ancho={148} />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Pantalla>
  );
}
