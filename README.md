# TRH T13 · Madrid Arena

Touch experience built at a native `2160 × 1440` (3:2) resolution for Gate T13 at Madrid Arena.

The display combines the new video and SVG controls with an open video window. Large Automatron commands sit above the video alongside animated LED pictograms. The four large upper panels trigger directional flashes, while the lower keys use a gentle code-typing response without flashes or progress bars. The loading screen also uses Automatron.

## Pages

- `index.html`: main experience with video, touch controls, and information panel.
- `controller.html`: responsive remote controller.

## Local start

1. Run `npm start`.
2. Open `http://127.0.0.1:4173/` for the display.
3. Open `http://127.0.0.1:4173/controller.html` for the controller.

If both pages are open in the same browser and origin, they can be tested without a backend through `BroadcastChannel`. Leave the controller WebSocket field empty.

To open the display in installation mode, double-click `START_KIOSK.bat`.

## Visual assets

- H.264 video at `2160 × 1440`, 24 fps, and `10.041667 s`;
- `yuv420p` format with an optimized MP4 header (`faststart`);
- optimized file size of approximately 7 MB;
- native touch SVG with `viewBox="0 0 2160 1440"`.

The video is served from `assets/station-gate-masterloop.mp4`, including GitHub Pages deployments.

## Remote control

The controller can:

- wake or rest the welcome panel;
- adjust brightness from 0 to 100;
- show the `ACCESS TO THE DOOR` notice;
- enable or disable dynamic visual mode;
- synchronize the display state.

The default room is `t13-gate-03`. See `WEBSOCKET_PROTOCOL.md` for the message format.

The `render.yaml` blueprint defines the `t13door-madridarena` service; the remote configuration uses `wss://t13door-madridarena.onrender.com/ws`.

## Fullscreen

The invisible area in the top-right corner activates fullscreen. The Fullscreen API always provides an exit mechanism for safety. For a closed installation, use the kiosk launcher and configure Windows as a kiosk device.
