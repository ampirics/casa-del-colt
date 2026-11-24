import { router } from "expo-router";
import { useState } from "react";
import { Linking, Switch, View } from "react-native";
import { api, demo, fuenteDeDatos } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, Campo, FilaDato, Icono, Opcion, Tarjeta, Texto } from "@/componentes/base";
import { useAviso, useModoDemo, usePermisos, usePrecios, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { color, esp, fuente } from "@/tema/tema";

const detalleRol: Record<string, string> = { "tienda-dueno": "Dueño · pide y paga", "tienda-comprador": "Comprador · solo pide", "lcdc-vendedor": "Vendedor" };

export default function PerfilDeLaTienda() {
  const sesion = useSesion((s) => s.sesion)!;
  const salir = useSesion((s) => s.salir);
  const aviso = useAviso();
  const { esDueno } = usePermisos();
  const { sinConexion, poner } = useModoDemo();
  const t = sesion.tienda;
  const { datos: usuarios, recargar: recargarUsuarios } = useCarga(() => api.usuariosTienda(), [t.id]);
  const [agregando, setAgregando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [rol, setRol] = useState<"tienda-dueno" | "tienda-comprador">("tienda-comprador");
  const [guardando, setGuardando] = useState(false);
  const { ocultos, ocultar } = usePrecios();

  const agregar = async () => {
    setGuardando(true);
    try {
      await api.agregarUsuario({ nombre, usuario: correo, rol });
      await recargarUsuarios(true);
      setAgregando(false);
      setNombre("");
      setCorreo("");
      aviso.mostrar("Usuario agregado. Entra con su correo y la clave que le des.");
    } catch (x) {
      aviso.error(x);
    } finally {
      setGuardando(false);
    }
  };
  const quitar = async (usuario: string) => {
    try {
      await api.quitarUsuario(usuario);
      await recargarUsuarios(true);
      aviso.mostrar("Usuario quitado. Ya no puede entrar.");
    } catch (x) {
      aviso.error(x);
    }
  };
  const tel = t.vendedor.telefono.replace(/\D/g, "");
  const abrir = (url: string) => Linking.openURL(url).catch(() => aviso.mostrar(`${t.vendedor.nombre}: ${t.vendedor.telefono}`));

  const reiniciar = async () => {
    await salir();
    demo.reiniciar();
  };

  return (
    <Pantalla encabezado={<Encabezado titulo="Perfil de la tienda" atras={() => router.navigate("/cuenta")} />}>
      <View style={{ gap: esp.m }}>
        <Tarjeta>
          <Texto v="titulo" style={{ marginBottom: 4 }}>
            {t.razonSocial}
          </Texto>
          <FilaDato etiqueta="RNC" valor={t.rnc} />
          <FilaDato etiqueta="Cliente" valor={t.cliente} />
          <FilaDato etiqueta="Dirección" valor={t.direccion} />
          <FilaDato etiqueta="Tu usuario" valor={sesion.usuario.usuario} />
        </Tarjeta>

        <View style={{ gap: esp.s }}>
          <Texto v="fuerte">Usuarios de la tienda</Texto>
          {(usuarios ?? []).map((u) => (
            <View key={u.usuario} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: u.usuario === sesion.usuario.usuario ? color.rojoSuave : color.gris1, alignItems: "center", justifyContent: "center" }}>
                <Texto tono={u.usuario === sesion.usuario.usuario ? color.rojo : color.tinta} style={{ fontFamily: fuente.negrita, fontSize: 13 }}>
                  {u.nombre
                    .split(" ")
                    .map((x) => x[0])
                    .slice(0, 2)
                    .join("")}
                </Texto>
              </View>
              <View style={{ flex: 1 }}>
                <Texto v="fuerte">{u.nombre}</Texto>
                <Texto v="mini" tono={color.gris3}>
                  {detalleRol[u.rol]} · {u.usuario}
                </Texto>
              </View>
              {esDueno && u.usuario !== sesion.usuario.usuario ? <Boton titulo="Quitar" tipo="texto" chico alTocar={() => quitar(u.usuario)} /> : null}
            </View>
          ))}
          {esDueno && !agregando ? <Boton titulo="+ Agregar usuario" tipo="contorno" chico alTocar={() => setAgregando(true)} /> : null}
          {esDueno && agregando ? (
            <Tarjeta style={{ gap: esp.m }}>
              <Campo etiqueta="Nombre completo" value={nombre} onChangeText={setNombre} autoCapitalize="words" />
              <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
              <View style={{ gap: esp.s }}>
                <Opcion titulo="Comprador" detalle="Pide y ve facturas. No paga." activa={rol === "tienda-comprador"} alTocar={() => setRol("tienda-comprador")} />
                <Opcion titulo="Dueño" detalle="Pide, paga y maneja los usuarios." activa={rol === "tienda-dueno"} alTocar={() => setRol("tienda-dueno")} />
              </View>
              <View style={{ flexDirection: "row", gap: esp.s }}>
                <Boton titulo="Cancelar" tipo="contorno" chico alTocar={() => setAgregando(false)} style={{ flex: 1 }} />
                <Boton titulo="Agregar" chico alTocar={agregar} cargando={guardando} deshabilitado={!nombre.trim() || !correo.trim()} style={{ flex: 1 }} />
              </View>
            </Tarjeta>
          ) : null}
        </View>

        <Tarjeta style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Icono nombre="nav-vendedor" tam={36} />
            <View style={{ flex: 1 }}>
              <Texto v="mini" tono={color.gris4}>
                Tu vendedor de calle
              </Texto>
              <Texto v="titulo" style={{ fontSize: 18 }}>
                {t.vendedor.nombre}
              </Texto>
              <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                {t.vendedor.telefono}
              </Texto>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: esp.s }}>
            <Boton titulo="Escribirle" icono="nav-chat" tipo="negro" alTocar={() => abrir(`https://wa.me/1${tel}`)} style={{ flex: 1 }} chico />
            <Boton titulo="Llamar" tipo="contorno" alTocar={() => abrir(`tel:+1${tel}`)} style={{ flex: 1 }} chico />
          </View>
        </Tarjeta>

        {fuenteDeDatos === "local" ? (
          <Tarjeta style={{ gap: esp.s, backgroundColor: color.gris1 }}>
            <Texto v="etiqueta" tono={color.gris4}>
              Controles de la demo
            </Texto>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Texto v="fuerte">Simular sin conexión</Texto>
                <Texto v="mini" tono={color.gris4}>
                  Las consultas fallan y cada pantalla muestra su estado de error.
                </Texto>
              </View>
              <Switch value={sinConexion} onValueChange={poner} trackColor={{ true: color.rojo, false: color.gris3 }} accessibilityLabel="Simular sin conexión" />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Texto v="fuerte">Ocultar precios</Texto>
                <Texto v="mini" tono={color.gris4}>
                  Regla de LCDC: la tienda busca y pide, pero no ve precios.
                </Texto>
              </View>
              <Switch value={ocultos} onValueChange={ocultar} trackColor={{ true: color.rojo, false: color.gris3 }} accessibilityLabel="Ocultar precios" />
            </View>
            <Boton titulo="Reiniciar datos de la demo" tipo="contorno" chico alTocar={reiniciar} />
          </Tarjeta>
        ) : null}

        <Boton titulo="Cerrar sesión" tipo="contorno" alTocar={salir} />
        <Texto v="mini" tono={color.gris3} style={{ textAlign: "center" }}>
          LCDC Autopartes · por La Casa del Colt · demo {fuenteDeDatos === "local" ? "con datos locales" : "conectada a la API"}
        </Texto>
      </View>
    </Pantalla>
  );
}
