import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, Barlow_700Bold_Italic, Barlow_800ExtraBold_Italic, Barlow_900Black_Italic, useFonts } from "@expo-google-fonts/barlow";
import { RobotoCondensed_400Regular, RobotoCondensed_700Bold, RobotoCondensed_700Bold_Italic } from "@expo-google-fonts/roboto-condensed";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LineasVelocidad } from "@/componentes/base";
import { PanelAsistente } from "@/componentes/armazon";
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
        <LineasVelocidad ancho={96} />
      </View>
    );

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.blanco } }}>
        <Stack.Protected guard={!sesion}>
          <Stack.Screen name="bienvenida" />
          <Stack.Screen name="registro" />
        </Stack.Protected>
        <Stack.Protected guard={!!sesion}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="pieza/[codigo]" />
          <Stack.Screen name="carrito" />
          <Stack.Screen name="confirmacion/[id]" options={{ gestureEnabled: false }} />
          <Stack.Screen name="pagar" />
          <Stack.Screen name="pago/[id]" options={{ gestureEnabled: false }} />
          <Stack.Screen name="devolucion-nueva" />
        </Stack.Protected>
      </Stack>
      {sesion ? <PanelAsistente /> : null}
    </SafeAreaProvider>
  );
}
