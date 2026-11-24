import { router } from "expo-router";
import { Linking, Switch, View } from "react-native";
import { demo, fuenteDeDatos } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Boton, FilaDato, Icono, Tarjeta, Texto } from "@/componentes/base";
import { useAviso, useModoDemo, usePermisos, useSesion } from "@/estado/almacenes";
import { color, esp, fuente } from "@/tema/tema";

const usuariosPorTienda: Record<string, { nombre: string; detalle: string }[]> = {
  rap: [
    { nombre: "Ramón Rodríguez", detalle: "Dueño · puede pagar y aprobar" },
    { nombre: "Yokasta Pérez", detalle: "Compradora · solo pedidos" },
  ],
};

export default function PerfilDeLaTienda() {
  const sesion = useSesion((s) => s.sesion)!;
  const salir = useSesion((s) => s.salir);
  const aviso = useAviso();
  const { esDueno } = usePermisos();
  const { sinConexion, poner } = useModoDemo();
  const t = sesion.tienda;
  const usuarios = usuariosPorTienda[t.id] ?? [{ nombre: sesion.usuario.nombre, detalle: "Dueño · puede pagar y aprobar" }];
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
          {usuarios.map((u) => (
            <View key={u.nombre} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: u.nombre === sesion.usuario.nombre ? color.negro : color.gris1, alignItems: "center", justifyContent: "center" }}>
                <Texto tono={u.nombre === sesion.usuario.nombre ? color.blanco : color.tinta} style={{ fontFamily: fuente.negrita, fontSize: 13 }}>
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
                  {u.detalle}
                </Texto>
              </View>
            </View>
          ))}
          {esDueno ? <Boton titulo="+ Invitar usuario" tipo="contorno" chico alTocar={() => aviso.mostrar("Las invitaciones las activa LCDC Autopartes. Pídesela a tu vendedor.")} /> : null}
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
