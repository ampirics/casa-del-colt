import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, View } from "react-native";
import { api } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Campo, Cargando, Chip, ErrorCarga, estadosPedido, FilaDato, Tarjeta, Texto, TituloSeccion } from "@/componentes/base";
import { Entrada } from "@/componentes/movimiento";
import { useAviso, useSesion } from "@/estado/almacenes";
import { useCarga } from "@/estado/useCarga";
import { dinero, fechaCorta, hora } from "@/tema/formato";
import { color, esp, fuente } from "@/tema/tema";
import { estadoCliente } from "../(tabs)/vendedor";

const roles: Record<string, string> = { "tienda-dueno": "Dueño · pide y paga", "tienda-comprador": "Comprador · solo pide" };

export default function FichaDelCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const atender = useSesion((s) => s.atender);
  const aviso = useAviso();
  const { datos, cargando, error, recargar, sinConexion } = useCarga(() => api.fichaCliente(id), [id]);
  const [editando, setEditando] = useState(false);
  const [contacto, setContacto] = useState("");
  const [telefono, setTelefono] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [pieza, setPieza] = useState("");
  const [cuantas, setCuantas] = useState("1");

  useFocusEffect(
    useCallback(() => {
      recargar(true);
    }, [recargar])
  );

  if (!datos)
    return (
      <Pantalla encabezado={<Encabezado titulo="Cliente" atras derecha={null} />} sinFranjaCliente>
        {cargando ? <Cargando texto="Cargando el cliente…" /> : error ? <ErrorCarga sinConexion={sinConexion} alReintentar={() => recargar()} que="el cliente" /> : null}
      </Pantalla>
    );

  const { cliente: c, tienda: t } = datos;
  const e = estadoCliente[c.estado];
  const tel = (t.telefono ?? "").replace(/\D/g, "");
  const abrir = (url: string) => Linking.openURL(url).catch(() => aviso.mostrar(`${t.contacto || t.nombre}: ${t.telefono}`));

  const ir = async (destino: "/buscar" | "/facturas" | "/pedidos") => {
    try {
      await atender(c.id);
      router.dismissAll();
      router.navigate(destino);
    } catch (x) {
      aviso.error(x);
    }
  };
  const visitar = async () => {
    try {
      await api.registrarVisita(c.id);
      await recargar(true);
      aviso.mostrar(`Visita registrada · ${c.nombre}`);
    } catch (x) {
      aviso.error(x);
    }
  };
  const registrarDemanda = async () => {
    try {
      await api.registrarDemanda({ tiendaId: c.id, texto: pieza, cantidad: Number(cuantas) });
      setPieza("");
      setCuantas("1");
      aviso.mostrar("Registrado. Compras lo verá como demanda no atendida.");
    } catch (x) {
      aviso.error(x);
    }
  };
  const empezarEdicion = () => {
    setContacto(t.contacto ?? "");
    setTelefono(t.telefono ?? "");
    setNota(datos.nota);
    setEditando(true);
  };
  const guardar = async () => {
    setGuardando(true);
    try {
      await api.editarCliente(c.id, { contacto, telefono, nota });
      await recargar(true);
      setEditando(false);
      aviso.mostrar("Datos del cliente guardados");
    } catch (x) {
      aviso.error(x);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla encabezado={<Encabezado titulo="Ficha del cliente" atras derecha={null} />} sinFranjaCliente alRefrescar={() => recargar(true)}>
      <View style={{ gap: esp.m }}>
        <Entrada>
          <Tarjeta style={{ gap: 6 }}>
            <Texto v="titulo">{t.razonSocial}</Texto>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              <Chip texto={e.texto} fondo={e.fondo} tono={e.tono} />
              <Chip texto={c.pideSinVendedor ? "También pide por su cuenta" : "Solo pide con vendedor"} punto={false} />
              {c.visitaHoy ? <Chip texto={`Visitado hoy · ${hora(c.visitaHoy)}`} fondo={color.exitoSuave} tono={color.exito} /> : null}
            </View>
            <View style={{ marginTop: 4 }}>
              <FilaDato etiqueta="RNC" valor={t.rnc} />
              <FilaDato etiqueta="Código de cliente" valor={t.cliente} />
              <FilaDato etiqueta="Ciudad" valor={t.ciudad} />
              <FilaDato etiqueta="Dirección" valor={t.direccion} />
            </View>
          </Tarjeta>
        </Entrada>

        <View style={{ flexDirection: "row", gap: esp.s }}>
          <Boton titulo="Tomar pedido" alTocar={() => ir("/buscar")} style={{ flex: 1.3 }} deshabilitado={c.estado !== "activa"} />
          <Boton titulo={c.visitaHoy ? "Visitado" : "Registrar visita"} tipo="contorno" alTocar={visitar} style={{ flex: 1 }} deshabilitado={!!c.visitaHoy} />
        </View>
        {c.estado === "bloqueada" ? <Aviso icono="est-bloqueado" titulo="No puede pedir hasta que pague" texto="Tiene facturas con más de 60 días. Puedes mostrarle sus facturas vencidas abajo." /> : null}
        {c.estado === "pendiente" ? <Aviso tono="gris" icono="est-credito-espera" titulo="Cuenta en revisión" texto="Crédito está validando su RNC y su límite. Cuando la aprueben podrás tomarle pedidos." /> : null}

        <Entrada orden={1}>
          <Tarjeta style={{ gap: esp.s }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Texto v="fuerte">Contacto</Texto>
              {!editando ? <Boton titulo="Editar" tipo="texto" chico alTocar={empezarEdicion} /> : null}
            </View>
            {editando ? (
              <View style={{ gap: esp.m }}>
                <Campo etiqueta="Persona de contacto" value={contacto} onChangeText={setContacto} autoCapitalize="words" />
                <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" ayuda="10 dígitos" />
                <Campo etiqueta="Nota del vendedor" value={nota} onChangeText={setNota} multiline ayuda="Solo la ves tú y ventas" />
                <View style={{ flexDirection: "row", gap: esp.s }}>
                  <Boton titulo="Cancelar" tipo="contorno" chico alTocar={() => setEditando(false)} style={{ flex: 1 }} />
                  <Boton titulo="Guardar" chico alTocar={guardar} cargando={guardando} style={{ flex: 1 }} />
                </View>
              </View>
            ) : (
              <>
                <FilaDato etiqueta="Persona" valor={t.contacto || "Sin registrar"} />
                <FilaDato etiqueta="Teléfono" valor={t.telefono || "Sin registrar"} />
                {datos.nota ? (
                  <Texto v="chico" tono={color.gris4}>
                    {datos.nota}
                  </Texto>
                ) : null}
                {tel.length === 10 ? (
                  <View style={{ flexDirection: "row", gap: esp.s, marginTop: 4 }}>
                    <Boton titulo="Escribirle" icono="nav-chat" tipo="contorno" chico alTocar={() => abrir(`https://wa.me/1${tel}`)} style={{ flex: 1 }} />
                    <Boton titulo="Llamar" tipo="contorno" chico alTocar={() => abrir(`tel:+1${tel}`)} style={{ flex: 1 }} />
                  </View>
                ) : null}
              </>
            )}
          </Tarjeta>
        </Entrada>

        <Entrada orden={2}>
          <Tarjeta>
            <Texto v="fuerte">Crédito</Texto>
            <FilaDato etiqueta="Límite" valor={c.limite > 0 ? dinero(c.limite) : "Sin crédito · paga antes"} />
            <FilaDato etiqueta="Usado" valor={dinero(datos.credito.usado)} />
            <FilaDato etiqueta="Disponible" valor={dinero(c.disponible)} />
            <FilaDato etiqueta="Vencido" valor={dinero(c.vencido)} tono={c.vencido > 0 ? color.rojo : undefined} />
            <FilaDato etiqueta="Plazo" valor={datos.credito.plazoDias ? `${datos.credito.plazoDias} días` : "Contado"} />
          </Tarjeta>
        </Entrada>

        {datos.vencidas.length > 0 ? (
          <View>
            <TituloSeccion accion={{ etiqueta: "Ver todas", alTocar: () => ir("/facturas") }}>Facturas vencidas</TituloSeccion>
            <Tarjeta style={{ paddingVertical: 4 }}>
              {datos.vencidas.map((f) => (
                <FilaDato key={f.numero} etiqueta={`${f.numero} · venció ${fechaCorta(f.vence)}`} valor={dinero(f.saldo)} tono={color.rojo} />
              ))}
            </Tarjeta>
          </View>
        ) : null}

        <View>
          <TituloSeccion accion={datos.pedidos.length ? { etiqueta: "Ver todos", alTocar: () => ir("/pedidos") } : undefined}>Últimos pedidos</TituloSeccion>
          {datos.pedidos.length === 0 ? (
            <Texto v="chico" tono={color.gris4}>
              Todavía no tiene pedidos.
            </Texto>
          ) : (
            <Tarjeta style={{ paddingVertical: 4 }}>
              {datos.pedidos.map((p) => (
                <View key={p.id} style={{ paddingVertical: 8, gap: 4 }}>
                  <FilaDato etiqueta={`${p.id} · ${fechaCorta(p.recibido)}`} valor={dinero(p.total)} />
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <Chip texto={estadosPedido[p.estado].texto} fondo={estadosPedido[p.estado].fondo} tono={estadosPedido[p.estado].tono} />
                    {p.tomadoPor ? <Chip texto={`Lo tomó ${p.tomadoPor}`} punto={false} /> : null}
                  </View>
                </View>
              ))}
            </Tarjeta>
          )}
        </View>

        {datos.frecuentes.length > 0 ? (
          <View>
            <TituloSeccion>Lo que más pide</TituloSeccion>
            <Tarjeta style={{ paddingVertical: 4 }}>
              {datos.frecuentes.map((f) => (
                <View key={f.pieza.codigo} style={{ paddingVertical: 8 }}>
                  <Texto v="fuerte" numberOfLines={2}>
                    {f.pieza.nombre}
                  </Texto>
                  <Texto v="mini" tono={color.gris3} style={{ fontFamily: fuente.numeroRegular }}>
                    {f.pieza.codigo} · {f.cada} · {f.cantidad} und. · {dinero(f.pieza.precio)}
                  </Texto>
                </View>
              ))}
            </Tarjeta>
          </View>
        ) : null}

        <Tarjeta style={{ gap: esp.m }}>
          <View>
            <Texto v="fuerte">Pidió algo que no tenemos</Texto>
            <Texto v="mini" tono={color.gris4}>
              Queda registrado para compras, como demanda no atendida.
            </Texto>
          </View>
          <Campo etiqueta="Pieza y vehículo" value={pieza} onChangeText={setPieza} placeholder="Ej. bomba de agua Sonata 2015" />
          <Campo etiqueta="Cantidad" value={cuantas} onChangeText={setCuantas} keyboardType="number-pad" />
          <Boton titulo="Registrar" tipo="contorno" chico alTocar={registrarDemanda} deshabilitado={!pieza.trim()} />
        </Tarjeta>

        <View>
          <TituloSeccion>Usuarios de la tienda</TituloSeccion>
          {datos.usuarios.length === 0 ? (
            <Texto v="chico" tono={color.gris4}>
              Todavía no tiene usuarios con acceso.
            </Texto>
          ) : (
            <Tarjeta style={{ paddingVertical: 4 }}>
              {datos.usuarios.map((u) => (
                <View key={u.usuario} style={{ paddingVertical: 8 }}>
                  <Texto v="fuerte">{u.nombre}</Texto>
                  <Texto v="mini" tono={color.gris3}>
                    {roles[u.rol]} · {u.usuario}
                  </Texto>
                </View>
              ))}
            </Tarjeta>
          )}
        </View>
      </View>
    </Pantalla>
  );
}
