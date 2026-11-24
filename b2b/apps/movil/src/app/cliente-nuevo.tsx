import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import { Encabezado, Pantalla } from "@/componentes/armazon";
import { Aviso, Boton, Campo, Texto } from "@/componentes/base";
import { useAviso } from "@/estado/almacenes";
import { color, esp } from "@/tema/tema";

export default function ClienteNuevo() {
  const aviso = useAviso();
  const [rnc, setRnc] = useState("");
  const [nombre, setNombre] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [direccion, setDireccion] = useState("");
  const [contacto, setContacto] = useState("");
  const [telefono, setTelefono] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listo = rnc.trim() && nombre.trim() && ciudad.trim() && direccion.trim() && contacto.trim() && telefono.trim();

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const c = await api.registrarCliente({ rnc, nombre, ciudad, direccion, contacto, telefono });
      aviso.mostrar(`${c.nombre} quedó en tu cartera, en revisión`);
      router.replace(`/cliente/${c.id}`);
    } catch (x) {
      setError(x instanceof Error ? x.message : "No se pudo registrar. Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla encabezado={<Encabezado titulo="Registrar cliente" atras derecha={null} />} sinFranjaCliente sinAsistente pie={<Boton titulo="Registrar cliente" alTocar={guardar} cargando={guardando} deshabilitado={!listo} />}>
      <View style={{ gap: esp.m }}>
        <Texto v="chico" tono={color.gris4}>
          El cliente entra a tu cartera en revisión. Crédito valida el RNC y le asigna su límite; después podrás tomarle pedidos.
        </Texto>
        <Campo etiqueta="RNC o cédula" value={rnc} onChangeText={setRnc} keyboardType="number-pad" ayuda="9 dígitos el RNC, 11 la cédula" />
        <Campo etiqueta="Nombre de la tienda" value={nombre} onChangeText={setNombre} autoCapitalize="words" />
        <Campo etiqueta="Ciudad" value={ciudad} onChangeText={setCiudad} autoCapitalize="words" />
        <Campo etiqueta="Dirección" value={direccion} onChangeText={setDireccion} />
        <Campo etiqueta="Persona de contacto" value={contacto} onChangeText={setContacto} autoCapitalize="words" />
        <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" ayuda="10 dígitos" />
        {error ? <Aviso icono="est-bloqueado" titulo={error} /> : null}
      </View>
    </Pantalla>
  );
}
