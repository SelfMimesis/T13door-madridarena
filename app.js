import RemoteBridge from "./remote-bridge.js";
import { resolveRemoteConfig, resolveVideoUrl, TRH_CONFIG } from "./remote-config.js";

const stage = document.querySelector("#stage");
const video = document.querySelector("#background-video");
const svgMount = document.querySelector("#svg-mount");
const informationPanel = document.querySelector("#information-panel");
const panelState = document.querySelector("#panel-state span");
const panelClock = document.querySelector("#panel-clock");
const welcomeMessage = document.querySelector("#welcome-message");
const messageFeed = document.querySelector("#message-feed");
const ledParticleLayer = document.querySelector("#led-particle-layer");
const effectsLayer = document.querySelector("#effects-layer");
const fullscreenZone = document.querySelector("#fullscreen-zone");
const fullscreenRecovery = document.querySelector("#fullscreen-recovery");
const loadingCover = document.querySelector("#loading-cover");
const loadingLabel = document.querySelector("#loading-label");
const brightnessOverlay = document.querySelector("#brightness-overlay");
const doorAccessPopup = document.querySelector("#door-access-popup");

video.src = resolveVideoUrl();
video.addEventListener(
  "error",
  () => {
    const localVideoUrl = new URL(TRH_CONFIG.videoUrl, window.location.href).href;
    if (video.src !== localVideoUrl) video.src = localVideoUrl;
  },
  { once: true },
);

const CONTROL_NAMES = [
  "NORTE",
  "ESTE",
  "SUR",
  "OESTE",
  "CONFIRMAR",
  "VOLVER",
  "RUTA A",
  "RUTA B",
  "PUNTO NORTE",
  "PUNTO ESTE",
  "PUNTO SUR",
  "PUNTO OESTE",
  "SERVICIO NORTE",
  "SERVICIO ESTE",
  "SERVICIO SUR",
  "SERVICIO OESTE",
  "ACCESO NORTE",
  "ACCESO ESTE",
  "ACCESO SUR",
  "ACCESO OESTE",
  "AYUDA NORTE",
  "AYUDA SUR",
  "AYUDA OESTE",
];

const PANEL_NAMES = ["EXPLORE", "CONNECT", "DISCOVER", "CONTINUE"];
const HUES = [188, 194, 202, 214, 176, 224];

const MOVING_COMMANDS = [
  "AVANZA · MOVE FORWARD",
  "RUTA LISTA · ROUTE READY",
  "ENTRAR · ENTER",
  "CONTINUAR · CONTINUE",
  "SELECCION CONFIRMADA · CONFIRMED",
];

const FRIENDLY_DETAILS = [
  "SIGUE LAS LUCES · FOLLOW THE LIGHTS",
  "INFORMACION EN DIRECTO · LIVE INFORMATION",
  "TU RUTA ESTA DISPONIBLE · YOUR ROUTE IS READY",
  "AYUDA DISPONIBLE · HELP IS AVAILABLE",
  "PUERTA T13 ABIERTA · GATE T13 OPEN",
];

let interactionCount = 0;
let panelOpen = true;
let pulseTimer = 0;
let impactTimer = 0;
let pulseFrame = 0;
let ledReactionTimer = 0;
const upperPanelTimers = new Map();
let accessFrame = 0;
let audioContext;
let auraGroup;
let extremeMode = false;
let currentBrightness = 100;
let accessVisible = false;
let accessTimer = 0;
let accessHideTimer = 0;
let statePublishTimer = 0;
let remoteBridge;

const clock = () =>
  new Date().toLocaleTimeString("es-ES", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

function setFriendlyMessage(message) {
  const line = document.createElement("p");
  line.textContent = message;
  messageFeed.replaceChildren(line);
}

function getDisplayState() {
  return {
    panelOpen,
    brightness: currentBrightness,
    extreme: extremeMode,
    accessVisible,
    videoPlaybackRate: video.playbackRate,
    timestamp: Date.now(),
  };
}

function publishState(immediate = false) {
  if (!remoteBridge) return;
  window.clearTimeout(statePublishTimer);
  const send = () => {
    remoteBridge.send("state.update", getDisplayState(), { target: "controller" });
  };
  if (immediate) {
    send();
  } else {
    statePublishTimer = window.setTimeout(send, 90);
  }
}

function setInformationPanelOpen(open, options = {}) {
  const { announce = true, publish = true } = options;
  const nextState = Boolean(open);
  const changed = panelOpen !== nextState;
  panelOpen = nextState;

  informationPanel.classList.toggle("is-awake", panelOpen);
  informationPanel.classList.toggle("is-closed", !panelOpen);
  panelState.textContent = panelOpen ? "READY TO HELP" : "PANEL RESTING";

  if (announce && changed) {
    welcomeMessage.textContent = panelOpen ? "ELIGE UNA RUTA · CHOOSE A ROUTE" : "PANEL EN PAUSA · PANEL RESTING";
    setFriendlyMessage(
      panelOpen
        ? "TOCA UN CONTROL ILUMINADO · TOUCH AN ILLUMINATED CONTROL"
        : "ACTIVA EL PANEL DESDE EL CONTROL REMOTO · USE THE REMOTE CONTROL",
    );
  }

  if (changed && publish) publishState();
}

function setDisplayBrightness(level, options = {}) {
  const { publish = true } = options;
  const normalized = Math.max(0, Math.min(100, Number(level) || 0));
  const changed = Math.abs(currentBrightness - normalized) > 0.01;
  currentBrightness = normalized;
  const blackLayerOpacity = (1 - normalized / 100) * 0.88;
  brightnessOverlay.style.opacity = blackLayerOpacity.toFixed(3);
  if (changed && publish) publishState();
}

function setExtremeMode(enabled, options = {}) {
  const { publish = true, announce = true } = options;
  const nextState = Boolean(enabled);
  const changed = extremeMode !== nextState;
  extremeMode = nextState;
  stage.classList.toggle("extreme-mode", extremeMode);
  video.playbackRate = extremeMode ? 1.22 : 1;

  if (announce && changed) {
    welcomeMessage.textContent = extremeMode ? "MODO DINAMICO · DYNAMIC MODE" : "MODO ESTANDAR · STANDARD MODE";
    setFriendlyMessage(
      extremeMode
        ? "MAS COLOR Y MOVIMIENTO · MORE COLOUR AND MOTION"
        : "MOVIMIENTO SUAVE · GENTLE MOTION",
    );
  }

  if (changed && publish) publishState();
}

function hideAccessPopup(options = {}) {
  const { publish = true } = options;
  window.clearTimeout(accessTimer);
  window.clearTimeout(accessHideTimer);
  window.cancelAnimationFrame(accessFrame);
  if (!accessVisible) return;
  accessVisible = false;
  doorAccessPopup.classList.add("is-hiding");
  doorAccessPopup.setAttribute("aria-hidden", "true");
  accessHideTimer = window.setTimeout(() => {
    doorAccessPopup.classList.remove("is-visible", "is-hiding");
  }, 360);
  if (publish) publishState();
}

function showAccessPopup(value = {}, options = {}) {
  const { publish = true } = options;
  const duration = Math.max(1200, Math.min(15000, Number(value.duration) || 4600));
  const title = String(value.title || "ACCESS TO THE DOOR").slice(0, 64);
  doorAccessPopup.querySelector(".access-copy strong").textContent = title;
  doorAccessPopup.style.setProperty("--access-duration", `${duration}ms`);

  window.clearTimeout(accessTimer);
  window.clearTimeout(accessHideTimer);
  window.cancelAnimationFrame(accessFrame);
  doorAccessPopup.classList.remove("is-visible", "is-hiding");
  accessFrame = window.requestAnimationFrame(() => {
    doorAccessPopup.classList.add("is-visible");
  });
  doorAccessPopup.setAttribute("aria-hidden", "false");
  accessVisible = true;
  pulseInterface(188);
  triggerLedReaction(4, 188, "CONFIRMAR");
  accessTimer = window.setTimeout(() => hideAccessPopup(), duration);
  if (publish) publishState();
}

function createFriendlySequence(label, index) {
  welcomeMessage.textContent = `${label} · ${MOVING_COMMANDS[index % MOVING_COMMANDS.length]}`;
  welcomeMessage.classList.remove("is-updating");
  void welcomeMessage.offsetWidth;
  welcomeMessage.classList.add("is-updating");
  setFriendlyMessage(`${label} · ${FRIENDLY_DETAILS[index % FRIENDLY_DETAILS.length]}`);
}

function createLedParticleBurst(hue, reverse = false) {
  const particleCount = extremeMode ? 22 : 14;

  for (let index = 0; index < particleCount; index += 1) {
    const particle = document.createElement("span");
    const fromLeft = (index % 2 === 0) !== reverse;
    const distance = 7 + Math.random() * (extremeMode ? 30 : 22);
    const verticalDrift = -2.2 + Math.random() * 4.4;
    particle.className = "led-particle";
    particle.style.left = fromLeft ? "6.2%" : "93.8%";
    particle.style.top = `${34 + Math.random() * 34}%`;
    particle.style.setProperty("--particle-hue", hue);
    particle.style.setProperty("--particle-dx", `${fromLeft ? distance : -distance}cqw`);
    particle.style.setProperty("--particle-dy", `${verticalDrift.toFixed(2)}cqw`);
    particle.style.setProperty("--particle-delay", `${index * 18}ms`);
    particle.style.setProperty("--particle-size", `${(0.11 + Math.random() * 0.18).toFixed(2)}cqw`);
    ledParticleLayer.append(particle);
    particle.addEventListener("animationend", () => particle.remove(), { once: true });
    window.setTimeout(() => particle.remove(), 1500);
  }

  while (ledParticleLayer.childElementCount > 32) {
    ledParticleLayer.firstElementChild?.remove();
  }
}

function triggerLedReaction(index, hue, label = "") {
  const reverse = /OESTE|WEST|VOLVER|BACK/i.test(label) || index % 8 === 3;
  window.clearTimeout(ledReactionTimer);
  informationPanel.classList.remove("is-reacting", "is-reverse");
  void informationPanel.offsetWidth;
  informationPanel.style.setProperty("--reaction-hue", hue);
  informationPanel.classList.toggle("is-reverse", reverse);
  informationPanel.classList.add("is-reacting");
  createLedParticleBurst(hue, reverse);
  ledReactionTimer = window.setTimeout(() => {
    informationPanel.classList.remove("is-reacting", "is-reverse");
  }, extremeMode ? 1280 : 980);
}

function createRipple(clientX, clientY, hue) {
  const rect = stage.getBoundingClientRect();
  const ripple = document.createElement("span");
  ripple.className = "soft-ripple";
  ripple.style.left = `${clientX - rect.left}px`;
  ripple.style.top = `${clientY - rect.top}px`;
  ripple.style.setProperty("--ripple-hue", hue);
  effectsLayer.append(ripple);
  ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
}

function createKeyAura(control, hue) {
  if (!auraGroup) return;

  const aura = control.cloneNode(false);
  aura.setAttribute("class", "key-aura");
  aura.removeAttribute("id");
  aura.removeAttribute("role");
  aura.removeAttribute("tabindex");
  aura.removeAttribute("aria-label");
  aura.removeAttribute("data-control");
  aura.style.setProperty("--aura-hue", hue);
  auraGroup.append(aura);

  while (auraGroup.childElementCount > 20) {
    auraGroup.firstElementChild?.remove();
  }

  aura.addEventListener("animationend", () => aura.remove(), { once: true });
  window.setTimeout(() => aura.remove(), 1100);
}

function pulseInterface(hue) {
  document.documentElement.style.setProperty("--pulse-hue", hue);
  window.cancelAnimationFrame(pulseFrame);
  window.clearTimeout(pulseTimer);
  window.clearTimeout(impactTimer);
  informationPanel.classList.remove("is-pulsing");
  stage.classList.remove("is-impacting");
  pulseFrame = window.requestAnimationFrame(() => {
    informationPanel.classList.add("is-pulsing");
    stage.classList.add("is-impacting");
    pulseTimer = window.setTimeout(() => informationPanel.classList.remove("is-pulsing"), 720);
    impactTimer = window.setTimeout(() => stage.classList.remove("is-impacting"), 360);
  });
}

function playFriendlyChime(index, hue) {
  try {
    audioContext ??= new AudioContext();
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = index % 2 ? "sine" : "triangle";
    oscillator.frequency.setValueAtTime(330 + (index % 6) * 36 + (hue % 7), now);
    oscillator.frequency.exponentialRampToValueAtTime(470 + (index % 4) * 42, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(extremeMode ? 0.045 : 0.026, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.18);
  } catch {
    // The visual interface remains fully functional if audio is unavailable.
  }
}

function animateUpperPanel(control, hue) {
  const panelIndex = Number(control.dataset.upperPanel);
  if (!Number.isInteger(panelIndex)) return;

  window.clearTimeout(upperPanelTimers.get(panelIndex));
  const panelVisuals = Array.from(
    svgMount.querySelectorAll(
      `.upper-panel-outline[data-upper-panel="${panelIndex}"], .upper-panel-copy[data-upper-panel="${panelIndex}"]`,
    ),
  );

  panelVisuals.forEach((element) => {
    element.classList.remove("is-upper-active");
    element.style.setProperty("--button-hue", hue);
  });
  void svgMount.offsetWidth;
  panelVisuals.forEach((element) => element.classList.add("is-upper-active"));

  const timer = window.setTimeout(() => {
    panelVisuals.forEach((element) => element.classList.remove("is-upper-active"));
    upperPanelTimers.delete(panelIndex);
  }, extremeMode ? 1180 : 880);
  upperPanelTimers.set(panelIndex, timer);
}

function activateControl(control, event, label, index) {
  const hue = HUES[index % HUES.length];
  interactionCount += 1;
  setInformationPanelOpen(true);
  pulseInterface(hue);
  triggerLedReaction(index, hue, label);
  createFriendlySequence(label, index);
  playFriendlyChime(index, hue);
  video.play().catch(() => {});

  const rect = control.getBoundingClientRect();
  const clientX = event?.clientX || rect.left + rect.width / 2;
  const clientY = event?.clientY || rect.top + rect.height / 2;
  createKeyAura(control, hue);
  createRipple(clientX, clientY, hue);
  if (extremeMode) {
    createRipple(clientX + rect.width * 0.08, clientY - rect.height * 0.06, (hue + 28) % 360);
  }

  control.classList.add("is-active");
  animateUpperPanel(control, hue);
  window.setTimeout(
    () => control.classList.remove("is-active"),
    control.classList.contains("hot-panel") ? 880 : 360,
  );
}

function configureControl(control, label, index) {
  const hue = HUES[index % HUES.length];
  control.dataset.control = label;
  control.style.setProperty("--button-hue", hue);
  control.setAttribute("role", "button");
  control.setAttribute("tabindex", "0");
  control.setAttribute("aria-label", `Control ${label}`);

  control.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    control.setPointerCapture?.(event.pointerId);
    activateControl(control, event, label, index);
  });

  control.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activateControl(control, null, label, index);
  });
}

function addLargePanelHitAreas(svg) {
  const sourcePanels = Array.from(svg.querySelectorAll("#UI_Line > path")).slice(0, 4);
  const panelGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  panelGroup.id = "LARGE_PANEL_BUTTONS";

  sourcePanels.forEach((source, index) => {
    const hue = HUES[(CONTROL_NAMES.length + index) % HUES.length];
    source.classList.add("upper-panel-outline");
    source.dataset.upperPanel = String(index);
    source.style.setProperty("--button-hue", hue);
    source.style.setProperty("--upper-delay", `${index * -0.72}s`);

    const hitArea = source.cloneNode(false);
    hitArea.removeAttribute("class");
    hitArea.classList.add("hot-panel");
    hitArea.dataset.upperPanel = String(index);
    hitArea.style.setProperty("--upper-delay", `${index * -0.72}s`);
    configureControl(hitArea, PANEL_NAMES[index], CONTROL_NAMES.length + index);
    panelGroup.append(hitArea);
  });

  svg.append(panelGroup);
}

function tagUpperPanelCopy(svg) {
  const panelOutlines = Array.from(svg.querySelectorAll(".upper-panel-outline"));
  const panelBounds = panelOutlines.map((outline) => outline.getBBox());
  const copyGroup = svg.querySelector("#UI_Text");
  if (!copyGroup) return;

  Array.from(copyGroup.children).forEach((element) => {
    const bounds = element.getBBox();
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    const panelIndex = panelBounds.findIndex(
      (panel) =>
        centerX >= panel.x &&
        centerX <= panel.x + panel.width &&
        centerY >= panel.y &&
        centerY <= panel.y + panel.height,
    );
    if (panelIndex < 0) return;

    const hue = HUES[(CONTROL_NAMES.length + panelIndex) % HUES.length];
    element.classList.add("upper-panel-copy");
    element.dataset.upperPanel = String(panelIndex);
    element.style.setProperty("--button-hue", hue);
    element.style.setProperty("--upper-delay", `${panelIndex * -0.72}s`);
  });
}

async function mountSvgControls() {
  const response = await fetch("./assets/station-gate-controls.svg");
  if (!response.ok) throw new Error(`SVG ${response.status}`);

  const source = await response.text();
  const documentFragment = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = documentFragment.documentElement;
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.setAttribute("aria-label", "Botonera vectorial");

  auraGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  auraGroup.id = "KEY_AURAS";
  auraGroup.setAttribute("aria-hidden", "true");
  svg.insertBefore(auraGroup, svg.querySelector("#BUTTONS"));

  const controls = Array.from(svg.querySelectorAll("#BUTTONS path"));
  controls.forEach((control, index) => {
    configureControl(control, CONTROL_NAMES[index] ?? `OPCIÓN ${index + 1}`, index);
  });

  addLargePanelHitAreas(svg);
  svgMount.replaceChildren(svg);
  tagUpperPanelCopy(svg);
  return controls.length + PANEL_NAMES.length;
}

async function enterFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    }
    if (screen.orientation?.lock) {
      await screen.orientation.lock("landscape").catch(() => {});
    }
    await video.play().catch(() => {});
    fullscreenRecovery.classList.remove("is-visible");
  } catch {
    fullscreenRecovery.classList.add("is-visible");
    window.setTimeout(() => fullscreenRecovery.classList.remove("is-visible"), 3600);
  }
}

fullscreenZone.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  enterFullscreen();
});

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) {
    fullscreenRecovery.classList.remove("is-visible");
    return;
  }

  fullscreenRecovery.classList.add("is-visible");
  window.setTimeout(() => fullscreenRecovery.classList.remove("is-visible"), 4800);
});

document.addEventListener("contextmenu", (event) => event.preventDefault());
document.addEventListener("dragstart", (event) => event.preventDefault());

function updateClock() {
  const value = clock();
  panelClock.textContent = value;
  panelClock.dateTime = new Date().toISOString();
}

function valueAsBoolean(value, fallback = false) {
  if (typeof value === "boolean") return value;
  if (value && typeof value === "object" && "enabled" in value) return Boolean(value.enabled);
  if (value && typeof value === "object" && "open" in value) return Boolean(value.open);
  if (typeof value === "string") return ["true", "1", "on", "open", "enabled"].includes(value.toLowerCase());
  return fallback;
}

function initializeRemoteBridge() {
  remoteBridge = new RemoteBridge(resolveRemoteConfig("display"));

  remoteBridge.addEventListener("status", (event) => {
    const { status } = event.detail;
    if (status === "connected") {
      setFriendlyMessage("CONTROL REMOTO CONECTADO · REMOTE CONTROL CONNECTED");
      publishState(true);
    } else if (status === "local") {
      publishState(true);
    } else if (status === "error") {
      setFriendlyMessage("CONEXION REMOTA EN PAUSA · REMOTE CONNECTION PAUSED");
    }
  });

  remoteBridge.addEventListener("message", (event) => {
    const { message, value } = event.detail;

    switch (message) {
      case "panel.open":
        setInformationPanelOpen(true);
        break;
      case "panel.close":
        setInformationPanelOpen(false);
        break;
      case "panel.set":
        setInformationPanelOpen(valueAsBoolean(value, panelOpen));
        break;
      case "display.brightness": {
        const level = typeof value === "object" ? value?.level : value;
        setDisplayBrightness(level);
        break;
      }
      case "door.access":
        if (value?.visible === false) {
          hideAccessPopup();
        } else {
          showAccessPopup(value);
        }
        break;
      case "door.access.hide":
        hideAccessPopup();
        break;
      case "extreme.set":
        setExtremeMode(valueAsBoolean(value, extremeMode));
        break;
      case "extreme.toggle":
        setExtremeMode(!extremeMode);
        break;
      case "state.request":
        publishState(true);
        break;
      default:
        break;
    }
  });

  remoteBridge.connect();
}

async function initialize() {
  try {
    loadingLabel.textContent = "PREPARANDO CONTROLES · PREPARING CONTROLS";
    const controlCount = await mountSvgControls();
    loadingLabel.textContent = `${controlCount} CONTROLES LISTOS · CONTROLS READY`;

    if (video.readyState < 2) {
      await new Promise((resolve) => {
        video.addEventListener("loadeddata", resolve, { once: true });
        window.setTimeout(resolve, 3500);
      });
    }

    await document.fonts.ready;
    updateClock();
    publishState(true);
    window.setTimeout(() => loadingCover.classList.add("is-hidden"), 420);

    const parameters = new URLSearchParams(window.location.search);
    if (parameters.has("demo")) {
      window.setTimeout(() => {
        const control = svgMount.querySelector("#BUTTONS path");
        if (!control) return;
        const rect = control.getBoundingClientRect();
        activateControl(
          control,
          { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
          control.dataset.control,
          0,
        );
      }, 900);
    }

    if (parameters.has("upperDemo")) {
      window.setTimeout(() => {
        const control = svgMount.querySelector(".hot-panel");
        if (!control) return;
        const rect = control.getBoundingClientRect();
        activateControl(
          control,
          { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
          control.dataset.control,
          CONTROL_NAMES.length,
        );
      }, 900);
    }

    if (parameters.has("remoteDemo")) {
      window.setTimeout(() => {
        setInformationPanelOpen(true);
        setDisplayBrightness(72);
        setExtremeMode(true);
        showAccessPopup({ duration: 9000 });
      }, 780);
    }

    if (parameters.has("extremeDemo")) {
      window.setTimeout(() => {
        setInformationPanelOpen(true);
        setExtremeMode(true);
        createFriendlySequence("DYNAMIC", 4);
      }, 780);
    }
  } catch (error) {
    loadingLabel.textContent = "EXPERIENCIA DISPONIBLE CON FUNCIONES LIMITADAS";
    console.error(error);
    window.setTimeout(() => loadingCover.classList.add("is-hidden"), 1800);
  }
}

window.setInterval(updateClock, 1000);
initializeRemoteBridge();
initialize();
