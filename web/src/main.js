import './styles.css';

const BIT_VALUES = [8, 4, 2, 1];
const UNITS = ["hours", "minutes", "seconds"];
const STORAGE_KEY = "binary-bloom-clock-state";

const PREFERS_DARK = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;

const state = {
  format: "24",
  position: null,
  size: null,
  theme: PREFERS_DARK ? "dark" : "light",
  nightMode: false,
  forceRotate: false
};

const widgetShell = document.getElementById("widgetShell");
const clockContent = document.getElementById("clockContent");
const widgetBar = document.getElementById("widgetBar");
const periodLabel = document.querySelector("[data-period-label]");
const formatButtons = document.querySelectorAll("[data-format-toggle]");
const fitToScreenButton = document.getElementById("fitToScreenButton");
const themeToggleButton = document.getElementById("themeToggleButton");
const nightModeButton = document.getElementById("nightModeButton");
const rotateButton = document.getElementById("rotateButton");
const nightClockReadout = document.getElementById("nightClockReadout");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
// The Android app serves this page from its own assets under this reserved hostname (see MainActivity.kt).
const isEmbeddedAndroidApp = window.location.hostname === "appassets.androidplatform.net";

const THEME_COLORS = {
  light: "#4a2954",
  dark: "#15101c",
  night: "#060302"
};

const SCREEN_MARGIN = 20;
const MIN_WIDGET_WIDTH = 360;
const MIN_WIDGET_HEIGHT = 620;
const MAX_WIDGET_WIDTH = 1080;
const MAX_WIDGET_HEIGHT = 860;
const COMPACT_BREAKPOINT = 860;

let dragState = null;

function isCompactViewport() {
  return Math.min(window.innerWidth, window.innerHeight) <= COMPACT_BREAKPOINT;
}

if (isEmbeddedAndroidApp) {
  document.body.classList.add("android-app");
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!saved) {
      return;
    }

    if (saved.format === "12" || saved.format === "24") {
      state.format = saved.format;
    }

    if (saved.position) {
      state.position = saved.position;
    }

    if (saved.size) {
      state.size = saved.size;
    }

    if (saved.theme === "light" || saved.theme === "dark") {
      state.theme = saved.theme;
    }

    if (typeof saved.nightMode === "boolean") {
      state.nightMode = saved.nightMode;
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function saveState() {
  const nextState = {
    format: state.format,
    position: state.position,
    size: state.size,
    theme: state.theme,
    nightMode: state.nightMode
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

function updateThemeColorMeta() {
  const color = state.nightMode ? THEME_COLORS.night : THEME_COLORS[state.theme];
  themeColorMeta.setAttribute("content", color);
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  themeToggleButton.textContent = state.theme === "dark" ? "Light" : "Dark";
  themeToggleButton.setAttribute("aria-pressed", String(state.theme === "dark"));
  themeToggleButton.classList.toggle("is-active", state.theme === "dark");
  updateThemeColorMeta();
}

function applyNightMode() {
  document.body.classList.toggle("night-mode", state.nightMode);
  nightModeButton.textContent = state.nightMode ? "Day" : "Night";
  nightModeButton.setAttribute("aria-pressed", String(state.nightMode));
  nightModeButton.classList.toggle("is-active", state.nightMode);
  updateThemeColorMeta();
}

function applyForceRotate() {
  document.documentElement.classList.toggle("force-rotate", state.forceRotate);
  document.body.classList.toggle("force-rotate", state.forceRotate);
  rotateButton.setAttribute("aria-pressed", String(state.forceRotate));
  rotateButton.classList.toggle("is-active", state.forceRotate);
}

function createBitTiles() {
  UNITS.forEach((unit) => {
    ["tens", "ones"].forEach((digitPosition) => {
      const stack = document.querySelector(`[data-bits="${unit}-${digitPosition}"]`);

      BIT_VALUES.forEach((value) => {
        const tile = document.createElement("div");
        tile.className = "bit-tile inactive";
        tile.dataset.value = value;
        tile.dataset.digitPosition = digitPosition;
        tile.setAttribute("role", "presentation");
        stack.appendChild(tile);
      });
    });
  });
}

function applyFormatButtons() {
  document.documentElement.dataset.format = state.format;

  formatButtons.forEach((button) => {
    const isActive = button.dataset.formatToggle === state.format;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function updateDigitStack(unit, digitPosition, digitValue) {
  const stack = document.querySelector(`[data-bits="${unit}-${digitPosition}"]`);
  const tiles = stack.querySelectorAll(".bit-tile");
  const binary = digitValue.toString(2).padStart(BIT_VALUES.length, "0");

  tiles.forEach((tile, index) => {
    const isActive = binary[index] === "1";
    tile.classList.toggle("active", isActive);
    tile.classList.toggle("inactive", !isActive);
    tile.setAttribute("aria-label", `${unit} ${digitPosition} digit value ${tile.dataset.value} ${isActive ? "on" : "off"}`);
  });

  return binary;
}

function updateUnit(unit, value) {
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  const tensBinary = updateDigitStack(unit, "tens", tens);
  const onesBinary = updateDigitStack(unit, "ones", ones);

  document.querySelector(`[data-binary-label="${unit}"]`).textContent = `${tensBinary} ${onesBinary}`;
  document.querySelector(`[data-decimal-label="${unit}"]`).textContent = String(value).padStart(2, "0");
}

function getHourValue(hours24) {
  if (state.format === "24") {
    return {
      display: hours24,
      period: "24H"
    };
  }

  const period = hours24 >= 12 ? "PM" : "AM";
  const displayHour = hours24 % 12 || 12;

  return {
    display: displayHour,
    period
  };
}

function updateClock() {
  const now = new Date();
  const hourValue = getHourValue(now.getHours());

  updateUnit("hours", hourValue.display);
  updateUnit("minutes", now.getMinutes());
  updateUnit("seconds", now.getSeconds());
  periodLabel.textContent = hourValue.period;

  const hourText = String(hourValue.display).padStart(2, "0");
  const minuteText = String(now.getMinutes()).padStart(2, "0");
  const secondText = String(now.getSeconds()).padStart(2, "0");
  nightClockReadout.textContent = state.format === "12"
    ? `${hourText}:${minuteText}:${secondText} ${hourValue.period}`
    : `${hourText}:${minuteText}:${secondText}`;
}

function getViewportSize() {
  return {
    width: window.innerWidth,
    height: window.innerHeight
  };
}

function getAvailableSize() {
  const viewport = getViewportSize();

  return {
    width: Math.max(MIN_WIDGET_WIDTH, viewport.width - SCREEN_MARGIN * 2),
    height: Math.max(MIN_WIDGET_HEIGHT, viewport.height - SCREEN_MARGIN * 2)
  };
}

function getShellInnerSize() {
  const shellStyles = window.getComputedStyle(widgetShell);
  const horizontalPadding = parseFloat(shellStyles.paddingLeft) + parseFloat(shellStyles.paddingRight);
  const verticalPadding = parseFloat(shellStyles.paddingTop) + parseFloat(shellStyles.paddingBottom);

  return {
    width: Math.max(0, widgetShell.clientWidth - horizontalPadding),
    height: Math.max(0, widgetShell.clientHeight - verticalPadding)
  };
}

function getFittedSize(preferredSize = {}) {
  const available = getAvailableSize();

  const width = Math.min(MAX_WIDGET_WIDTH, available.width, preferredSize.width ?? available.width);
  const height = Math.min(MAX_WIDGET_HEIGHT, available.height, preferredSize.height ?? available.height);

  return {
    width: Math.max(Math.min(width, available.width), Math.min(MIN_WIDGET_WIDTH, available.width)),
    height: Math.max(Math.min(height, available.height), Math.min(MIN_WIDGET_HEIGHT, available.height))
  };
}

function centerWidget(preferredSize) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const fittedSize = getFittedSize(preferredSize);
  const left = Math.max(SCREEN_MARGIN, (viewportWidth - fittedSize.width) / 2);
  const top = Math.max(SCREEN_MARGIN, (viewportHeight - fittedSize.height) / 2);

  widgetShell.style.width = `${fittedSize.width}px`;
  widgetShell.style.height = `${fittedSize.height}px`;
  widgetShell.style.left = `${left}px`;
  widgetShell.style.top = `${top}px`;

  state.position = { left, top };
  state.size = fittedSize;
}

function clampWidgetPosition(left, top) {
  const maxLeft = Math.max(SCREEN_MARGIN, window.innerWidth - widgetShell.offsetWidth - SCREEN_MARGIN);
  const maxTop = Math.max(SCREEN_MARGIN, window.innerHeight - widgetShell.offsetHeight - SCREEN_MARGIN);

  return {
    left: Math.min(Math.max(SCREEN_MARGIN, left), maxLeft),
    top: Math.min(Math.max(SCREEN_MARGIN, top), maxTop)
  };
}

function applySavedLayout() {
  if (isEmbeddedAndroidApp) {
    widgetShell.style.left = "0px";
    widgetShell.style.top = "0px";
    widgetShell.style.width = "100vw";
    widgetShell.style.height = "100dvh";
    return;
  }

  if (isCompactViewport()) {
    widgetShell.style.left = "0px";
    widgetShell.style.top = "0px";
    widgetShell.style.height = "auto";
    widgetShell.style.width = "100%";
    return;
  }

  if (!state.position || !state.size) {
    centerWidget();
    saveState();
    return;
  }

  const fittedSize = getFittedSize(state.size);
  widgetShell.style.width = `${fittedSize.width}px`;
  widgetShell.style.height = `${fittedSize.height}px`;
  state.size = fittedSize;

  const clamped = clampWidgetPosition(state.position.left, state.position.top);
  widgetShell.style.left = `${clamped.left}px`;
  widgetShell.style.top = `${clamped.top}px`;
  state.position = clamped;
}

function fitWidgetToScreen() {
  if (isEmbeddedAndroidApp) {
    return;
  }

  if (isCompactViewport()) {
    return;
  }

  centerWidget(getAvailableSize());
  fitContentToShell();
  saveState();
}

function fitContentToShell() {
  if (isEmbeddedAndroidApp) {
    clockContent.style.transform = "scale(1)";
    clockContent.style.width = "100%";
    return;
  }

  if (isCompactViewport()) {
    clockContent.style.transform = "scale(1)";
    return;
  }

  const shellInnerSize = getShellInnerSize();

  if (!shellInnerSize.width || !shellInnerSize.height) {
    return;
  }

  clockContent.style.transform = "scale(1)";
  clockContent.style.width = `${shellInnerSize.width}px`;

  const contentWidth = clockContent.scrollWidth;
  const contentHeight = clockContent.scrollHeight;
  const scale = Math.min(1, shellInnerSize.width / contentWidth, shellInnerSize.height / contentHeight);

  clockContent.style.transform = `scale(${scale})`;
}

function handlePointerDown(event) {
  if (isEmbeddedAndroidApp || isCompactViewport() || event.target.closest("button")) {
    return;
  }

  dragState = {
    offsetX: event.clientX - widgetShell.offsetLeft,
    offsetY: event.clientY - widgetShell.offsetTop
  };

  widgetShell.classList.add("is-dragging");
}

function handlePointerMove(event) {
  if (!dragState) {
    return;
  }

  const nextPosition = clampWidgetPosition(event.clientX - dragState.offsetX, event.clientY - dragState.offsetY);
  widgetShell.style.left = `${nextPosition.left}px`;
  widgetShell.style.top = `${nextPosition.top}px`;
  state.position = nextPosition;
}

function handlePointerUp() {
  if (!dragState) {
    return;
  }

  dragState = null;
  widgetShell.classList.remove("is-dragging");
  saveState();
}

function trackResize() {
  if (isEmbeddedAndroidApp) {
    return;
  }

  if (isCompactViewport()) {
    return;
  }

  const resizeObserver = new ResizeObserver(() => {
    state.size = {
      width: Math.round(widgetShell.offsetWidth),
      height: Math.round(widgetShell.offsetHeight)
    };

    if (!dragState) {
      const clamped = clampWidgetPosition(widgetShell.offsetLeft, widgetShell.offsetTop);
      widgetShell.style.left = `${clamped.left}px`;
      widgetShell.style.top = `${clamped.top}px`;
      state.position = clamped;
    }

    fitContentToShell();
    saveState();
  });

  resizeObserver.observe(widgetShell);
}

function setupEvents() {
  formatButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.format = button.dataset.formatToggle;
      applyFormatButtons();
      updateClock();
      saveState();
    });
  });

  themeToggleButton.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    saveState();
  });

  nightModeButton.addEventListener("click", () => {
    state.nightMode = !state.nightMode;
    applyNightMode();
    saveState();
  });

  rotateButton.addEventListener("click", () => {
    state.forceRotate = !state.forceRotate;
    applyForceRotate();
  });

  if (!isEmbeddedAndroidApp) {
    fitToScreenButton.addEventListener("click", fitWidgetToScreen);
    widgetBar.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  }

  window.addEventListener("resize", () => {
    if (state.forceRotate && !isCompactViewport()) {
      state.forceRotate = false;
      applyForceRotate();
    }

    applySavedLayout();
    fitContentToShell();
    saveState();
  });
}

loadState();

const modeParam = new URLSearchParams(window.location.search).get("mode");
if (modeParam === "12" || modeParam === "24") {
  state.format = modeParam;
}

createBitTiles();
applyFormatButtons();
applyTheme();
applyNightMode();
applyForceRotate();
applySavedLayout();
trackResize();
setupEvents();
updateClock();
fitContentToShell();
setInterval(updateClock, 1000);