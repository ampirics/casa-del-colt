import { apiLocal } from "./local";
import { apiRemota } from "./remoto";
import type { Api } from "./tipos";

export const fuenteDeDatos = process.env.EXPO_PUBLIC_FUENTE_DATOS === "api" ? "api" : "local";
export const api: Api = fuenteDeDatos === "api" ? apiRemota : apiLocal;
export { URL_API, URL_FOTOS } from "./red";
export { ErrorApi, demo } from "./local";
export * from "./tipos";
