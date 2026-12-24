# Encargos y mudanzas (demo)

Demo web para empresas de mensajería, recados y mudanzas. «Fardel» es una empresa ficticia y todos los datos son inventados. Se guardan solo en el navegador.

- **Apuntar**: rellena la ficha a partir de un mensaje pegado o dictado, con reglas de texto (sin servicio de IA).
- **Reparto**: ordena recogidas y entregas respetando las horas límite. Las distancias son en línea recta más un 35 %.
- **Mudanzas**: calcula volumen, equipo y precio desde el inventario. `?cliente` abre el formulario del cliente.
- **Agenda**: reserva furgón y equipo para cada mudanza aceptada y propone el primer hueco libre.
- **Dinero**: cierre por cliente, cobros con recordatorios y gastos para la gestoría. No emite facturas.
- **Enlaces**: el seguimiento (`#s=`) y la solicitud de mudanza (`#m=`) llevan los datos dentro del propio enlace, sin servidor. Quien tenga el enlace puede leerlos.
- **Documento de transporte**: reúne los datos del DeCA en un borrador. No genera el PDF con QR válido.
- **Ahorro**: calculadora con supuestos editables.

Clientes, zonas y tarifas están en `datos.js`. Tipografía Archivo, licencia SIL OFL 1.1.
