# Ganado Santa Martha

App de Android para llevar el control del ganado bovino **sin internet**: inventario, edades, salud, pesos y engorda, reproducción, potreros, botiquín, entradas y salidas. Saca todo en PDF y Excel. El APK no pide ningún permiso, ni el de internet: los datos no salen del teléfono hasta que tú compartes un archivo.

## Cómo está hecha
- `web/src/dominio.js`: reglas del rancho (categorías, ganancia diaria, retiro, preñez, plan de salud). Sin interfaz.
- `web/src/reportes.js` → `exportar.js`: tablas → PDF (jsPDF) y Excel (ExcelJS).
- `web/src/iconos.js`: dibujos propios de ganadería, trazados para esta app. No se usa ninguna librería de íconos.
- `web/src/apariencia.js`: temas, colores propios (se ajustan solos para que se lean) y aretes.
- `web/src/catalogo.js` + `personalizar.jsx`: lo que se puede ordenar, renombrar, ocultar o agregar. Se guarda en la configuración y viaja en el respaldo.
- `web/src/*.jsx`: pantallas (Preact). `comun.jsx` tiene el arete, los campos y los selectores.
- `android/`: una actividad con WebView, SQLite, fotos, cámara, compartir y respaldo. Se compila sin Android Studio.
- `marca/`: logo oficial de Santa Martha (no se redibuja) y el fierro de la app (`fierro.svg`: SA, 9.8 × 8.7 cm), quemado en cuero con Blender (`fierro/`, con la plantilla para el herrero). `node marca/imagenes.js` hace los íconos.

```bash
npm install
npm run prueba                                            # reglas
npm run web && NODE_PATH=$(npm root -g) node pruebas/recorrido.js   # recorrido con Playwright
LLAVE=llave.jks CLAVE=... npm run apk                     # APK firmado en android/salida/
```
La llave de firma **no está en el repositorio**. Sin la misma llave, Android no deja actualizar la app instalada.

## De dónde sale el plan de salud
Es una guía editable (Ajustes → Plan de salud), no una receta. Lo revisa el médico veterinario.

| Regla | Fuente |
|---|---|
| Derriengue desde los 3 meses, cada año | Etiquetas de vacunas con registro en México: [Derri A Plus](https://www.gob.mx/cms/uploads/attachment/file/465458/Derri_A_Plus.pdf), [Derrienfine](https://tornel.com/derrienfine/). Un artículo más viejo del [INIFAP](https://cienciaspecuarias.inifap.gob.mx/index.php/Pecuarias/article/download/2704/2268) dice 6 meses |
| Pierna negra y pasterela antes de lluvias | [Medicina preventiva CEIEGT, FMVZ-UNAM](https://fmvz.unam.mx/prototipo/fmvz/s_medicina/archivos/medicina_preventiva/CEIEGT.pdf). El refuerzo a 21 días y la repetición a 180 son práctica común, sin fuente revisada: confirmar en la etiqueta |
| Brucelosis, becerras de 3 a 6 meses | [NOM-041-ZOO-1995](https://www.gob.mx/cms/uploads/attachment/file/229951/14._ACLARACION_NOM_041_ZOO_1995__1997.pdf) |
| Desparasitar: crías cada 2 o 3 meses, vaquillas cada 3, vacas 2 veces al año | [Guía de manejo sanitario, doble propósito](https://www.fps.org.mx/portal/index.php/component/phocadownload/category/32-pecuaria?download=139%3Amanejo-sanitario-de-ganado-bovino-de-doble-proposito) |
| Revisar ombligo del recién nacido | El ombligo es el sitio con más casos de gusano barrenador: [Senasica, marzo 2026](https://dj.senasica.gob.mx/Contenido/files/2026/marzo/AVANCE11-10032026_e40d8928-69c4-4650-9db5-5b1570c17d78.pdf) |
| Baño de garrapata, vitaminas ADE y tuberculosis | Apagadas: sin fuente revisada para la frecuencia |

Reporte de gusano barrenador y derriengue: Senasica, [800 751 2100](https://www.gob.mx/agricultura/articulos/no-te-dejes-enganar-reportar-casos-de-gbg-no-implica-sanciones).

## Apps que se compararon (diciembre 2026)
Leído en resultados de búsqueda de sus páginas; no se probaron instaladas.

| App | Lo que hace bien | Límite | Qué se tomó |
|---|---|---|---|
| [Control Ganadero](https://play.google.com/store/apps/details?id=com.grupoarve.cganadero) | Alertas de parto, secado e inseminación; sin conexión | Gratis hasta 20 o 30 animales | Pendientes en la pantalla de inicio |
| [Identigan](https://www.identigan.com/productos/app) | Inventario, pesajes, salud y reproducción; sin conexión | Gratis hasta 50 animales | Pesaje en serie, uno tras otro |
| [GanApp](https://www.ganapp.net/) | Potreros y movimientos con fecha | Desde 29 USD al mes | Cambio de potrero por grupo y cabezas por hectárea |
| [Software Ganadero SG](http://web2.softwareganadero.com/) | Estadística reproductiva | Precio no publicado | Días abiertos y días entre partos |
| [Ganadero (HorDev)](https://play.google.com/store/apps/details?id=com.hordev.ganadero) | Base interna sin conexión, reportes en PDF | Enfocada en gastos y ganancias | Reportes en PDF para compartir |
