# Trimestre al día (demo)

Demo web para asesorías y gestorías. «Legaxo» es una asesoría ficticia y todos los clientes, NIF y facturas son inventados. Los datos se guardan solo en el navegador y no se envía nada solo.

- **Papeles**: qué falta de cada cliente en el trimestre y la reclamación ya escrita, con un tono que sube en cada aviso.
- **Facturas**: lee el texto de la factura, propone cliente y cuenta contable, y señala lo que falta o no cuadra. Son reglas de texto, sin servicio de IA. Leer fotos o PDF necesitaría un servicio aparte.
- **Consultas**: prepara la respuesta a preguntas que se repiten con los datos del cliente. Las notificaciones de Hacienda no llevan respuesta automática. Las respuestas nuevas se pueden guardar.

Los plazos salen de la regla general (día 20, o 30 de enero en el cuarto trimestre) y pasan al lunes si caen en fin de semana. No tienen en cuenta festivos. Clientes, facturas y respuestas están en `datos.js`; las respuestas las debe revisar un asesor antes de usarlas. Última revisión: 24 de diciembre de 2026.

Tipografía Familjen Grotesk, licencia SIL OFL 1.1.
