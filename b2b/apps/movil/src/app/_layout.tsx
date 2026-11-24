import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, Barlow_700Bold_Italic, Barlow_800ExtraBold_Italic, Barlow_900Black_Italic, useFonts } from "@expo-google-fonts/barlow";
import { RobotoCondensed_400Regular, RobotoCondensed_700Bold, RobotoCondensed_700Bold_Italic } from "@expo-google-fonts/roboto-condensed";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LineasCarga } from "@/componentes/movimiento";
import { PanelAsistente } from "@/componentes/asistente";
import { useCarrito, useSesion } from "@/estado/almacenes";
import { color } from "@/tema/tema";

export default function Raiz() {
  const [fuentes] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, Barlow_700Bold_Italic, Barlow_800ExtraBold_Italic, Barlow_900Black_Italic, RobotoCondensed_400Regular, RobotoCondensed_700Bold, RobotoCondensed_700Bold_Italic });
  const lista = useSesion((s) => s.lista);
  const sesion = useSesion((s) => s.sesion);
  const cargar = useSesion((s) => s.cargar);
  const recargar = useCarrito((s) => s.recargar);

  useEffect(() => {
    cargar();
  }, [cargar]);
  useEffect(() => {
    if (sesion) recargar();
  }, [sesion, recargar]);

  if (!fuentes || !lista)
    return (
      <View style={{ flex: 1, backgroundColor: color.negro, alignItems: "center", justifyContent: "center" }}>
        <LineasCarga ancho={96} />
      </View>
    );

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.blanco }, animation: "slide_from_right", animationDuration: 280 }}>
        <Stack.Protected guard={!sesion}>
          <Stack.Screen name="bienvenida" options={{ animation: "fade" }} />
          <Stack.Screen name="registro" />
        </Stack.Protected>
        <Stack.Protected guard={!!sesion}>
          <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
          <Stack.Screen name="pieza/[codigo]" />
          <Stack.Screen name="carrito" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="confirmacion/[id]" options={{ gestureEnabled: false, animation: "fade_from_bottom" }} />
          <Stack.Screen name="pagar" />
          <Stack.Screen name="pago/[id]" options={{ gestureEnabled: false, animation: "fade_from_bottom" }} />
          <Stack.Screen name="devolucion-nueva" />
          <Stack.Screen name="cliente/[id]" />
          <Stack.Screen name="cliente-nuevo" options={{ animation: "slide_from_bottom" }} />
        </Stack.Protected>
      </Stack>
      {sesion ? <PanelAsistente /> : null}
    </SafeAreaProvider>
  );
}
