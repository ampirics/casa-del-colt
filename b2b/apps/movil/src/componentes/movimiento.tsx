import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color } from "@/tema/tema";

const nativo = true;
const salida = Easing.out(Easing.cubic);

let reducido = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (reducido = v))
  .catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => (reducido = v));

export const movimientoReducido = () => reducido;

function useValor(inicial: number) {
  return useState(() => new Animated.Value(inicial))[0];
}

export function Entrada({ children, orden = 0, desde = 14, style }: { children: ReactNode; orden?: number; desde?: number; style?: StyleProp<ViewStyle> }) {
  const v = useValor(0);
  useEffect(() => {
    if (reducido) return v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 320, delay: Math.min(orden, 8) * 55, easing: salida, useNativeDriver: nativo });
    a.start();
    return () => a.stop();
  }, [v, orden]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [desde, 0] }) }] }]}>{children}</Animated.View>;
}

const Presionable = Animated.createAnimatedComponent(Pressable);

export function Tocable({ children, style, estiloPresionado, escala = 0.97, ...p }: Omit<PressableProps, "style" | "children"> & { children: ReactNode; style?: StyleProp<ViewStyle>; estiloPresionado?: StyleProp<ViewStyle>; escala?: number }) {
  const v = useValor(1);
  const [presionado, setPresionado] = useState(false);
  const a = (dentro: boolean) => {
    setPresionado(dentro);
    Animated.spring(v, { toValue: dentro && !reducido ? escala : 1, speed: 40, bounciness: dentro ? 0 : 8, useNativeDriver: nativo }).start();
  };
  return (
    <Presionable {...p} onPressIn={() => a(true)} onPressOut={() => a(false)} style={[style, presionado && estiloPresionado, p.disabled ? { opacity: 0.45 } : null, { transform: [{ scale: v }] }]}>
      {children}
    </Presionable>
  );
}

export function Latido({ children, cuando, style }: { children: ReactNode; cuando: unknown; style?: StyleProp<ViewStyle> }) {
  const v = useValor(1);
  useEffect(() => {
    if (reducido) return;
    v.setValue(1.35);
    Animated.spring(v, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: nativo }).start();
  }, [v, cuando]);
  return <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}

function useCiclo(duracion: number, activo = true) {
  const v = useValor(0);
  useEffect(() => {
    if (!activo || reducido) return;
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: duracion, easing: Easing.linear, useNativeDriver: nativo }));
    a.start();
    return () => a.stop();
  }, [v, duracion, activo]);
  return v;
}

export function Hueso({ style }: { style?: StyleProp<ViewStyle> }) {
  const v = useCiclo(1100);
  return <Animated.View style={[{ backgroundColor: color.gris1 }, style, { opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.45, 1] }) }]} />;
}

export function LineasCarga({ ancho = 72, tono = color.rojo }: { ancho?: number; tono?: string }) {
  const v = useCiclo(900);
  const alto = (ancho * 14) / 28;
  const linea = (d: string, fase: number) => {
    const x = v.interpolate({ inputRange: [0, fase, Math.min(1, fase + 0.5), 1], outputRange: [-ancho * 0.25, -ancho * 0.25, ancho * 0.2, ancho * 0.2] });
    const o = v.interpolate({ inputRange: [0, fase, Math.min(0.99, fase + 0.25), Math.min(1, fase + 0.5), 1], outputRange: [0, 0, 1, 0, 0] });
    return (
      <Animated.View key={d} style={{ position: "absolute", left: 0, top: 0, opacity: reducido ? 1 : o, transform: [{ translateX: reducido ? 0 : x }] }}>
        <Svg width={ancho} height={alto} viewBox="0 0 28 14">
          <Path d={d} stroke={tono} strokeWidth={2.6} transform="skewX(-12) translate(3 0)" />
        </Svg>
      </Animated.View>
    );
  };
  return (
    <View style={{ width: ancho, height: alto }}>
      {linea("M6 2h22", 0)}
      {linea("M2 7h18", 0.18)}
      {linea("M0 12h12", 0.36)}
    </View>
  );
}

export function Escribiendo() {
  const v = useCiclo(1000);
  return (
    <View style={{ flexDirection: "row", gap: 5, alignItems: "center", height: 20 }} accessibilityLabel="El asistente está escribiendo">
      {[0, 1, 2].map((i) => {
        const a = i * 0.18;
        return <Animated.View key={i} style={{ width: 7, height: 7, backgroundColor: color.rojo, opacity: v.interpolate({ inputRange: [0, a, a + 0.2, a + 0.45, 1], outputRange: [0.3, 0.3, 1, 0.3, 0.3] }), transform: [{ translateY: v.interpolate({ inputRange: [0, a, a + 0.2, a + 0.45, 1], outputRange: [0, 0, -4, 0, 0] }) }, { skewX: "-12deg" }] }} />;
      })}
    </View>
  );
}

export function Destello({ tam = 28, tono = color.rojo, activo = true }: { tam?: number; tono?: string; activo?: boolean }) {
  const v = useCiclo(2600, activo);
  const estrella = (escala: number[], giro: string[], d: string, ancho: number) => (
    <Animated.View style={{ position: "absolute", transform: [{ scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: escala }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: giro }) }] }}>
      <Svg width={tam} height={tam} viewBox="0 0 32 32">
        <Path d={d} stroke={tono} strokeWidth={ancho} strokeLinejoin="round" strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
  return (
    <View style={{ width: tam, height: tam, alignItems: "center", justifyContent: "center" }}>
      {estrella([1, 1.12, 1], ["0deg", "0deg"], "M14 4c1 7.5 3 9.5 10.5 10.5-7.5 1-9.5 3-10.5 10.5-1-7.5-3-9.5-10.5-10.5 7.5-1 9.5-3 10.5-10.5z", 2)}
      {estrella([1, 0.55, 1], ["0deg", "90deg"], "M25 19.5v7M21.5 23h7", 2)}
      {estrella([0.6, 1, 0.6], ["0deg", "-90deg"], "M25.5 4v5M23 6.5h5", 1.6)}
    </View>
  );
}

export function Onda({ tam, tono = color.rojo }: { tam: number; tono?: string }) {
  const v = useCiclo(2200);
  if (reducido) return null;
  return <Animated.View pointerEvents="none" style={{ position: "absolute", width: tam, height: tam, borderWidth: 2, borderColor: tono, opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.55, 0, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1.45, 1.45] }) }] }} />;
}

export function TextoEscrito({ texto, animar = true, children }: { texto: string; animar?: boolean; children: (visible: string, listo: boolean) => ReactNode }) {
  const palabras = texto.split(" ");
  const [n, setN] = useState(animar && !reducido ? 0 : palabras.length);
  const listo = n >= palabras.length;
  useEffect(() => {
    if (listo) return;
    const t = setTimeout(() => setN((x) => x + 1), 38);
    return () => clearTimeout(t);
  }, [n, listo]);
  return <>{children(palabras.slice(0, n).join(" "), listo)}</>;
}

export function Barra({ fraccion, tono, style }: { fraccion: number; tono: string; style?: StyleProp<ViewStyle> }) {
  const v = useValor(0);
  useEffect(() => {
    Animated.timing(v, { toValue: Math.max(0, Math.min(1, fraccion)), duration: reducido ? 0 : 700, easing: salida, useNativeDriver: false }).start();
  }, [v, fraccion]);
  return <Animated.View style={[{ backgroundColor: tono, width: v.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }, style]} />;
}
