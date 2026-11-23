"""El canal de WhatsApp. En la demo lo llama el chat simulado de la consola; con WhatsApp real, el webhook de Meta
llegaría a un adaptador que verifica la firma y llama al mismo bot."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, model_validator

from lcdc_api import esquemas, registro, whatsapp
from lcdc_api.auth import Db
from lcdc_api.config import get_settings
from lcdc_api.modelos import Regla

router = APIRouter(prefix="/v1/whatsapp", tags=["whatsapp"])


def _simulado() -> None:
    if not get_settings().CONSOLA_DEMO:  # shortcut: sin la consola no hay chat simulado; el real va por webhook
        raise HTTPException(404, "No existe")


class Mensaje(BaseModel):
    telefono: str
    texto: str | None = None
    boton: str | None = None

    @model_validator(mode="after")
    def _algo(self):
        if not (self.texto or self.boton):
            raise ValueError("Manda texto o boton")
        return self


@router.post("/mensajes", response_model=esquemas.RespuestasWa, response_model_exclude_none=True,
             dependencies=[Depends(_simulado)])
async def mensaje(datos: Mensaje, db: Db):
    telefono = registro.solo_digitos(datos.telefono)[-10:]
    if len(telefono) != 10:
        raise HTTPException(422, "El teléfono tiene que tener 10 dígitos")
    if (await db.get(Regla, "canal_whatsapp")).valor != "on":
        return esquemas.RespuestasWa(respuestas=[esquemas.RespuestaWa(
            texto="Por ahora no tomamos pedidos por WhatsApp. Usa la app o el portal de LCDC Autopartes.")])
    respuestas = await whatsapp.Bot(db, telefono).atender(datos.texto, datos.boton)
    return esquemas.RespuestasWa(respuestas=respuestas)


@router.get("/conversaciones/{telefono}", response_model=list[esquemas.MensajeWa], response_model_exclude_none=True,
            dependencies=[Depends(_simulado)])
async def conversacion(telefono: str, db: Db, desde: int = 0):
    """Para pintar el chat al abrirlo, o seguirlo con desde = el último id."""
    return await whatsapp.conversacion(db, registro.solo_digitos(telefono)[-10:], desde)
