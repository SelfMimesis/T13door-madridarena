# TRH T13 · Madrid Arena

Experiencia táctil construida a resolución maestra `2160 × 1440` (3:2) para la puerta T13 de Madrid Arena.

La pantalla combina el nuevo vídeo y la botonera SVG con una ventana de vídeo abierta. Sobre ella se muestran comandos bilingües de gran formato en Automatron y pictogramas LED que reaccionan a cada pulsación con dirección, color, barridos y partículas, sin barras de progreso. Los cuatro botones superiores animan contorno, icono y rótulo; la pantalla de carga también utiliza Automatron.

## Páginas

- `index.html`: experiencia principal con vídeo, controles táctiles y panel informativo.
- `controller.html`: controlador remoto responsive.

## Arranque local

1. Ejecuta `npm start`.
2. Abre `http://127.0.0.1:4173/` para la pantalla.
3. Abre `http://127.0.0.1:4173/controller.html` para el controlador.

Si ambas páginas están abiertas en el mismo navegador y origen, pueden probarse sin backend mediante `BroadcastChannel`. Deja vacío el campo WebSocket del controlador.

Para abrir la pantalla en modo instalación, haz doble clic en `START_KIOSK.bat`.

## Recursos visuales

- vídeo H.264 a `2160 × 1440`, 24 fps y `10,041667 s`;
- formato `yuv420p` y cabecera MP4 adelantada (`faststart`);
- tamaño optimizado de aproximadamente 7 MB;
- SVG táctil nativo con `viewBox="0 0 2160 1440"`.

El vídeo se sirve desde `assets/station-gate-masterloop.mp4`, también al publicar el proyecto con GitHub Pages.

## Control remoto

El controlador permite:

- mostrar o dejar en reposo el panel de bienvenida;
- ajustar el brillo entre 0 y 100;
- mostrar el aviso `ACCESS TO THE DOOR`;
- activar o desactivar el modo visual dinámico;
- sincronizar el estado de la pantalla.

La sala predeterminada es `t13-gate-03`. Consulta `WEBSOCKET_PROTOCOL.md` para el formato de mensajes.

El blueprint `render.yaml` define el servicio `t13door-madridarena`; la configuración remota usa `wss://t13door-madridarena.onrender.com/ws`.

## Pantalla completa

La zona invisible de la esquina superior derecha activa Fullscreen. El Fullscreen API siempre permite mecanismos de salida por seguridad; para una instalación cerrada utiliza el lanzador kiosco y configura Windows como dispositivo kiosco.
