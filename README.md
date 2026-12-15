# FRAGA — experiencia web 3D

## Ejecutar

Requiere Node.js 18 o superior.

```
npm install
npm run dev
```

Abrir la dirección que muestra la terminal. Para la tablet en la misma red, usar la dirección "Network".

## Publicar en Vercel

1. En vercel.com → Add New → Project → importar el repo `fraga-web`.
2. Vercel toma la configuración de `vercel.json` (Vite, `npm run build`, carpeta `dist`). No hay que cambiar nada.
3. Cada push a `main` publica automáticamente. La URL del proyecto es la que va en el código QR.

Para compilar a mano: `npm run build` genera `dist/`, que sirve en cualquier hosting estático.

## iPad para la exposición

1. Abrir la URL de Vercel en Safari y esperar a que termine la carga (la primera vez descarga todo para funcionar sin conexión).
2. Compartir → "Agregar a pantalla de inicio". El ícono abre FRAGA a pantalla completa y en modo kiosco.
3. Para que nadie salga de la app: Ajustes → Accesibilidad → Acceso guiado → activarlo. Abrir FRAGA y hacer triple clic en el botón superior para bloquear.
4. Ajustes → Pantalla y brillo → Bloqueo automático → Nunca, y dejar el iPad conectado al cargador.

## Parámetros de URL

- `?modo=kiosco` — exposición: vuelve a la pantalla inicial por inactividad, pantalla completa al primer toque, pantalla siempre encendida.
- `?inactividad=90` — segundos de inactividad antes de volver al inicio (kiosco).
- `?calidad=low|medium|high` — fuerza la calidad gráfica. Por defecto se detecta según el dispositivo.
- `?seccion=func&sub=combustion` — abre directo en una sección.
- `?sincalibrar` — omite el ajuste automático de calidad al cargar.
- `?bloom` — activa el resplandor por posprocesado (más pesado).

## Modelo

- `master/fraga_master.glb` — copia maestra (no se modifica, no se sube a GitHub por su tamaño). Copiar acá el GLB original, actualmente "Estufa fraga definitivo varillas y techo 2.glb".
- `public/models/fraga_hq.glb` — versión web completa (sin simplificar geometría).
- `public/models/fraga_lite.glb` — versión para celulares (simplificación con error máximo ~0,035 % del tamaño de cada pieza).
- `npm run optimizar` regenera ambas desde la maestra. `tools/oidmap_v2.json` conserva la identificación de las piezas que no cambiaron entre versiones del GLB; las piezas nuevas reciben ids desde 1000.

## Agregar videos, imágenes y textos

- Videos e imágenes: copiar los archivos en `public/media/` y completar las rutas en `src/config/media.js` (ej. `video: '/media/tapa.mp4'`).
- Imágenes del proceso de diseño: claves `proceso-01` a `proceso-05` en `src/config/media.js`.
- Galería del prototipo: lista `GALLERY` en `src/config/media.js`.
- Textos de secciones, pasos de ensamble y situaciones de uso: `src/config/content.js`.
- Piezas (nombre, nodos del GLB, material, cámara, despiece): `src/config/parts.js`.
- `SHOW_PENDING` en `media.js` muestra u oculta los botones de video que todavía no tienen archivo.
