# FRAGA — experiencia web 3D

## Ejecutar

Requiere Node.js 18 o superior.

```
npm install
npm run dev
```

Abrir la dirección que muestra la terminal. Para la tablet en la misma red, usar la dirección "Network".

## Publicar

```
npm run build
```

La carpeta `dist/` es la página final. Se sube tal cual a Netlify, Vercel, GitHub Pages o cualquier hosting estático. La URL resultante es la que va en el código QR.

## Parámetros de URL

- `?modo=kiosco` — exposición: vuelve a la pantalla inicial por inactividad, pantalla completa al primer toque, pantalla siempre encendida.
- `?inactividad=90` — segundos de inactividad antes de volver al inicio (kiosco).
- `?calidad=low|medium|high` — fuerza la calidad gráfica. Por defecto se detecta según el dispositivo.
- `?seccion=func&sub=combustion` — abre directo en una sección.

## Modelo

- `master/fraga_master.glb` — copia maestra (no se modifica). Copiar acá el GLB original.
- `public/models/fraga_hq.glb` — versión web completa (sin simplificar geometría).
- `public/models/fraga_lite.glb` — versión para celulares (simplificación con error máximo ~0,035 % del tamaño de cada pieza).
- `npm run optimizar` regenera ambas desde la maestra.

## Agregar videos, imágenes y textos

- Videos e imágenes: copiar los archivos en `public/media/` y completar las rutas en `src/config/media.js` (ej. `video: '/media/tapa.mp4'`).
- Imágenes del proceso de diseño: claves `proceso-01` a `proceso-05` en `src/config/media.js`.
- Galería del prototipo: lista `GALLERY` en `src/config/media.js`.
- Textos de secciones, pasos de ensamble y situaciones de uso: `src/config/content.js`.
- Piezas (nombre, nodos del GLB, material, cámara, despiece): `src/config/parts.js`.
- `SHOW_PENDING` en `media.js` muestra u oculta los botones de video que todavía no tienen archivo.
