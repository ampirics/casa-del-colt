import { Platform } from "react-native";

export const color = {
  rojo: "#ED1821",
  rojoPresionado: "#B80F17",
  rojoSuave: "#FDE8E9",
  negro: "#000000",
  tinta: "#111111",
  blanco: "#FFFFFF",
  gris1: "#F2F2F2",
  gris2: "#E0E0E0",
  gris3: "#8A8A8A",
  gris4: "#545454",
  exito: "#178A4C",
  exitoSuave: "#E3F2E8",
  ambar: "#8A5300",
  ambarSuave: "#FFF1D6",
  info: "#1F5C99",
  infoSuave: "#E5EEF8",
} as const;

export const esp = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;
export const radio = 4;
export const tactil = 44;

export const fuente = {
  regular: "Barlow_400Regular",
  media: "Barlow_500Medium",
  semi: "Barlow_600SemiBold",
  negrita: "Barlow_700Bold",
  italica: "Barlow_700Bold_Italic",
  titulo: "Barlow_900Black_Italic",
  subtitulo: "Barlow_800ExtraBold_Italic",
  numero: "RobotoCondensed_700Bold",
  numeroItalica: "RobotoCondensed_700Bold_Italic",
  numeroRegular: "RobotoCondensed_400Regular",
} as const;

export const sombra = Platform.select({
  ios: { shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  android: { elevation: 4 },
  default: { boxShadow: "0 2px 8px rgba(0,0,0,0.12)" },
}) as object;

export { ITBIS } from "./negocio";
