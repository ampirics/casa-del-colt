# API y simuladores

Dueño: Emmanuel.

API (4100, reemplaza al servidor falso), simulador de SAP con su puente (4140), simulador de Azul (4150), cola de pedidos, bot de preguntas predefinidas y envío de correo a la bandeja simulada (SMTP 4161). Base de datos en el 4170. Las 7 pantallas del simulador de SAP llevan el prefijo SIM-SAP.

Tecnología: Python 3.12 con FastAPI, SQLAlchemy y Alembic sobre PostgreSQL 16.

Detalle funcional en `docs/documento-360.md`; pantallas en `diseno/`.
