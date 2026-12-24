# Trimestre al día (demo)

Demo web para asesorías y gestorías. «Legaxo» es una asesoría ficticia y todos los clientes, NIF y facturas son inventados. Los datos se guardan solo en el navegador y no se envía nada solo.

- **Papeles**: qué falta de cada cliente en el trimestre y la reclamación ya escrita, con un tono que sube en cada aviso.
- **Facturas**: lee el texto de la factura, propone cliente y cuenta contable, y señala lo que falta o no cuadra. El texto pegado se lee con reglas. Las fotos y los PDF se leen con Gemini.
- **Consultas**: prepara la respuesta a preguntas que se repiten con los datos del cliente. Las notificaciones de Hacienda no llevan respuesta automática. Las respuestas nuevas se pueden guardar.

Los plazos salen de la regla general (día 20, o 30 de enero en el cuarto trimestre) y pasan al lunes si caen en fin de semana. No tienen en cuenta festivos. Clientes, facturas y respuestas están en `datos.js`; las respuestas las debe revisar un asesor antes de usarlas. Última revisión: 24 de diciembre de 2026.

Tipografía Familjen Grotesk, licencia SIL OFL 1.1.

## Lectura con Gemini

Quien usa la demo pega su clave en Ajustes. Se guarda en `localStorage` y se envía solo a `generativelanguage.googleapis.com`. **No pongas nunca una clave en este repositorio**: es público. Una versión para clientes necesita un servidor que guarde la clave, y el plan de pago: las condiciones de Google lo exigen para ofrecerla a usuarios del Espacio Económico Europeo.

El modelo solo copia los datos; las comprobaciones (NIF, sumas, fechas, repetidas) las hacen las reglas de `logica.js`. Los modelos y las instrucciones están en `ia.js`.

En `ejemplos/` hay cinco documentos inventados del 4.º trimestre de 2026. Sin clave, la demo enseña datos ya preparados y lo indica.
