import Constants from "expo-constants";
import { Platform } from "react-native";

function anfitrion(): string {
  if (Platform.OS === "web") return typeof location === "undefined" ? "localhost" : location.hostname;
  return Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost";
}

export const URL_FOTOS = process.env.EXPO_PUBLIC_FOTOS_URL ?? `http://${anfitrion()}:4180`;
export const URL_API = process.env.EXPO_PUBLIC_API_URL ?? `http://${anfitrion()}:4100`;
