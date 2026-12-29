
// Evitar menú contextual al dejar presionado en APK (excepto en campos de texto)
document.addEventListener("contextmenu", (e) => {
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
  if (tag !== "input" && tag !== "textarea") {
    e.preventDefault();
  }
});

const STORAGE_KEY = "bitacora_hotel_tasks_v1";
const LOGO_KEY = "bitacora_hotel_logo_v1";
const BANNER_KEY = "bitacora_hotel_banner_v1";

// Áreas exactas del hotel
const AREAS_COMUNES = [
  "pasillo lobby",
  "lobby",
  "restaurante",
  "cocina",
  "bar",
  "area de burritos",
  "área de burritos",
  "yacuzzi 1",
  "jacuzzi 1",
  "yacuzzi 2",
  "jacuzzi 2",
  "snack",
  "area de alberca",
  "área de alberca",
  "alberca",
  "baños de personal",
  "banos de personal",
  "baños lobby",
  "banos lobby",
  "baños alberca",
  "banos alberca",
  "estacionamiento",
  "azotea",
  "boilers lado mar",
  "elevador restaurante",
  "elevador lobby",
  "cuarto de bombas alberca",
  "cuarto de cisterna principal",
  "oficinas de contabilidad",
  "oficinas de marketing",
  "area de playa",
  "área de playa",
  "playa",
  "pasillo 1", "pasillo 2", "pasillo 3", "pasillo 4", "pasillo 5", "pasillo 6"
];

// Diccionario de oficios
const OFICIOS = {
  "Plomería": ["fuga", "gotera", "lavabo", "llave", "mezcladora", "tubería", "tuberia", "tubo", "drenaje", "coladera", "tapado", "destapar", "taza", "wc", "sanitario", "sapo", "herraje", "regadera", "bomba", "presión", "presion", "agua caliente", "boiler", "calentador", "válvula", "valvula", "flotador", "cisterna"],
  "Electricidad": ["foco", "lámpara", "lampara", "balastro", "led", "apagador", "contacto", "enchufe", "pastilla", "breaker", "tablero", "corto", "cable", "falso", "sin luz", "voltaje", "fotocelda", "reflector", "timbre", "elevador"],
  "Clima": ["minisplit", "clima", "aire", "condensadora", "evaporadora", "no enfría", "no enfria", "filtro", "gas", "refrigerante", "compresor", "capacitor", "control", "termostato", "frigobar", "hielera", "congelador"],
  "Tablaroca": ["plafón", "plafon", "tablaroca", "muro", "pared", "yeso", "resane", "grieta", "humedad", "salitre", "pintura", "retocar", "loseta", "piso", "zoclo", "boquilla", "azulejo", "silicón", "silicon", "sellar", "impermeabilizar"],
  "Cerrajería": ["chapa", "cerradura", "bisagra", "puerta", "closet", "cajón", "cajon", "corredera", "cama", "cabecera", "cortina", "persiana", "vidrio", "ventana", "espejo", "mosquitero"]
};

const URGENTE_WORDS = [
  "urgente", "urge", "rápido", "rapido", "ahorita", "inundado", "tirando agua",
  "sin agua", "sin luz", "corto", "humo", "quemado", "huésped esperando",
  "huesped esperando", "bloqueado", "no cierra"
];

// Datos iniciales de ejemplo (solo si está vacío)
const DEFAULT_TASKS = [
  {
    id: "demo-1",
    lugar: "CUARTO 202 • LADO MAR",
    categoria: "mar",
    texto: "Fuga en lavabo (revisar rápido)",
    oficio: "Plomería",
    prioridad: "Urgente",
    estado: "pendiente",
    ts: Date.now() - 15 * 60000
  },
  {
    id: "demo-2",
    lugar: "CUARTO 202 • LADO MAR",
    categoria: "mar",
    texto: "Foco fundido en baño",
    oficio: "Electricidad",
    prioridad: "Normal",
    estado: "pendiente",
    ts: Date.now() - 30 * 60000
  },
  {
    id: "demo-3",
    lugar: "CUARTO 303 • LADO MONTAÑA",
    categoria: "montana",
    texto: "Plafón dañado por humedad",
    oficio: "Tablaroca",
    prioridad: "Normal",
    estado: "pendiente",
    ts: Date.now() - 60 * 60000
  },
  {
    id: "demo-4",
    lugar: "YACUZZI 1 (SNACK)",
    categoria: "comunes",
    texto: "Fuga en tubería de retorno",
    oficio: "Plomería",
    prioridad: "Urgente",
    estado: "pendiente",
    ts: Date.now() - 120 * 60000
  }
];

let tasks = loadTasks();

// =========================================================
// SISTEMA DE RECORDATORIOS Y ALARMA HABLADA (100% OFFLINE)
// =========================================================
const REMINDERS_KEY = "bitacora_hotel_reminders_v1";
let reminders = loadReminders();

function loadReminders() {
  try {
    const saved = localStorage.getItem(REMINDERS_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function saveReminders() {
  localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
}

// Reproducir tono de alarma sin archivos externos (Web Audio API)
function playAlarmBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now + i * 0.35);
      gain.gain.setValueAtTime(0.25, now + i * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.35 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.35);
      osc.stop(now + i * 0.35 + 0.28);
    }
  } catch {}
}

// Extraer la hora de frases como: "recuérdame a las 3 de la tarde", "recuérdame a las 15:30", "a las 10 de la mañana"
function parseReminderTime(rawText) {
  const lower = rawText.toLowerCase();
  const match = lower.match(/recu[eé]rdame\s+(?:a\s+las?|al)?\s*(\d{1,2})(?::(\d{2}))?\s*(de la tarde|de la noche|de la mañana|de la manana|am|pm)?/i);
  if (!match) return null;

  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const period = (match[3] || "").toLowerCase();

  if (period.includes("tarde") || period.includes("noche") || period === "pm") {
    if (hour < 12) hour += 12;
  } else if (period.includes("mañana") || period.includes("manana") || period === "am") {
    if (hour === 12) hour = 0;
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const target = new Date();
  target.setHours(hour, minute, 0, 0);
  // Si la hora ya pasó hoy, lo programa para mañana
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }

  const labelHora = target.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  return { timestamp: target.getTime(), labelHora };
}

function scheduleReminder(text, timeInfo, lugar) {
  const r = {
    id: String(Date.now()) + Math.floor(Math.random() * 1000),
    texto: text,
    lugar: lugar || "ÁREA GENERAL",
    timestamp: timeInfo.timestamp,
    labelHora: timeInfo.labelHora,
    notificado: false
  };
  reminders.push(r);
  saveReminders();
  return r;
}

// Revisar cada 5 segundos si hay algún recordatorio vencido
setInterval(() => {
  const now = Date.now();
  let changed = false;
  reminders.forEach(r => {
    if (!r.notificado && now >= r.timestamp) {
      r.notificado = true;
      changed = true;
      playAlarmBeep();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 300]);
      speak(`Recordatorio de las ${r.labelHora}: ${r.texto}`);
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("⏰ Recordatorio - Bitácora Hotel", {
          body: `${r.lugar}: ${r.texto}`
        });
      }
    }
  });
  if (changed) saveReminders();
}, 5000);

let currentFilter = "mar";
let recognition = null;
let voiceState = "standby"; // "standby" | "recording" | "off"
let capturedBuffer = "";
let noteTargetPlace = null;

// Elementos DOM
const taskFeed = document.getElementById("taskFeed");
const logoBtn = document.getElementById("logoBtn");
const logoInput = document.getElementById("logoInput");
const logoImg = document.getElementById("logoImg");
const logoPlaceholder = document.getElementById("logoPlaceholder");
const bannerBtn = document.getElementById("bannerBtn");
const bannerInput = document.getElementById("bannerInput");
const heroBanner = document.getElementById("heroBanner");
const micMainBtn = document.getElementById("micMainBtn");
const micRingOuter = document.getElementById("micRingOuter");
const micActionTitle = document.getElementById("micActionTitle");
const micActionSub = document.getElementById("micActionSub");
const voiceStatusText = document.getElementById("voiceStatusText");
const liveTranscript = document.getElementById("liveTranscript");

const summaryModal = document.getElementById("summaryModal");
const summaryText = document.getElementById("summaryText");
const noteModal = document.getElementById("noteModal");
const manualNoteInput = document.getElementById("manualNoteInput");

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [...DEFAULT_TASKS];
  } catch {
    return [...DEFAULT_TASKS];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function formatAgo(ts) {
  const mins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  return `Hace ${hrs} h`;
}

// Clasificación automática de cuarto (Lado Mar / Lado Montaña) y Áreas Comunes
function parseLocation(rawText) {
  const lower = rawText.toLowerCase();

  // Buscar número de 3 dígitos (101-610 / 111-522)
  const roomMatch = lower.match(/\b([1-6]\d{2})\b/);
  if (roomMatch) {
    const num = parseInt(roomMatch[1], 10);
    const lastTwo = num % 100;
    const floor = Math.floor(num / 100);

    if (floor >= 1 && floor <= 6 && lastTwo >= 1 && lastTwo <= 10) {
      return { lugar: `CUARTO ${num} • LADO MAR`, categoria: "mar" };
    }
    if (floor >= 1 && floor <= 5 && lastTwo >= 11 && lastTwo <= 22) {
      return { lugar: `CUARTO ${num} • LADO MONTAÑA`, categoria: "montana" };
    }
    return { lugar: `CUARTO ${num}`, categoria: "comunes" };
  }

  for (const area of AREAS_COMUNES) {
    if (lower.includes(area)) {
      if (area.includes("yacuzzi 1") || area.includes("jacuzzi 1")) {
        return { lugar: "YACUZZI 1 (SNACK)", categoria: "comunes" };
      }
      if (area.includes("yacuzzi 2") || area.includes("jacuzzi 2")) {
        return { lugar: "YACUZZI 2 (BAR)", categoria: "comunes" };
      }
      return { lugar: area.toUpperCase(), categoria: "comunes" };
    }
  }

  return { lugar: "ÁREA GENERAL", categoria: "comunes" };
}

function detectOficio(rawText) {
  const lower = rawText.toLowerCase();
  for (const [oficio, words] of Object.entries(OFICIOS)) {
    if (words.some(w => lower.includes(w))) return oficio;
  }
  return "General";
}

function detectPrioridad(rawText) {
  const lower = rawText.toLowerCase();
  return URGENTE_WORDS.some(w => lower.includes(w)) ? "Urgente" : "Normal";
}

function addPendingFromText(text, forcedPlace = null) {
  const clean = text.trim();
  if (!clean) return;

  const loc = forcedPlace
    ? { lugar: forcedPlace.lugar, categoria: forcedPlace.categoria }
    : parseLocation(clean);

  const newTask = {
    id: String(Date.now()) + Math.floor(Math.random() * 1000),
    lugar: loc.lugar,
    categoria: loc.categoria,
    texto: clean.charAt(0).toUpperCase() + clean.slice(1),
    oficio: detectOficio(clean),
    prioridad: detectPrioridad(clean),
    estado: "pendiente",
    ts: Date.now()
  };

  const timeInfo = parseReminderTime(clean);
  if (timeInfo) {
    newTask.texto = clean.replace(/recu[eé]rdame\s+(?:a\s+las?|al)?\s*\d{1,2}(?::\d{2})?\s*(?:de la tarde|de la noche|de la mañana|de la manana|am|pm)?/gi, "").trim() || clean;
    newTask.texto = newTask.texto.charAt(0).toUpperCase() + newTask.texto.slice(1);
    scheduleReminder(newTask.texto, timeInfo, loc.lugar);
  }

  tasks.unshift(newTask);
  saveTasks();
  render();
  if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
  if (timeInfo) {
    speak(`Guardado en ${loc.lugar}. Te recordaré a las ${timeInfo.labelHora}.`);
  } else {
    speak(`Guardado en ${loc.lugar}`);
  }
}

function updateCounts() {
  const open = tasks.filter(t => t.estado === "pendiente");
  document.getElementById("countMar").textContent = open.filter(t => t.categoria === "mar").length;
  document.getElementById("countMontana").textContent = open.filter(t => t.categoria === "montana").length;
  document.getElementById("countComunes").textContent = open.filter(t => t.categoria === "comunes").length;
  const urgCount = open.filter(t => t.prioridad === "Urgente").length;
  document.getElementById("countUrgentes").textContent = urgCount;
  document.getElementById("urgentCountLabel").textContent = `${urgCount} pendientes urgentes`;
}

function render() {
  updateCounts();
  const open = tasks.filter(t => t.estado === "pendiente");
  let filtered = open;

  if (currentFilter === "urgentes") {
    filtered = open.filter(t => t.prioridad === "Urgente");
  } else {
    filtered = open.filter(t => t.categoria === currentFilter);
  }

  if (filtered.length === 0) {
    taskFeed.innerHTML = `<div class="empty-state">No hay pendientes en esta sección.<br><small>Di <strong>"empezar pendientes"</strong> o toca el micrófono.</small></div>`;
    return;
  }

  // Agrupar por lugar/cuarto
  const groups = {};
  for (const t of filtered) {
    if (!groups[t.lugar]) groups[t.lugar] = [];
    groups[t.lugar].push(t);
  }

  taskFeed.innerHTML = Object.entries(groups).map(([lugar, items]) => {
    const itemsHtml = items.map(item => `
      <div class="task-item">
        <div class="task-row">
          <div>
            <div class="task-text">${escapeHtml(item.texto)}</div>
            <div class="task-time">${formatAgo(item.ts)}</div>
          </div>
          <div class="badges">
            <span class="badge ${item.prioridad === "Urgente" ? "badge-urgente" : "badge-normal"}">${item.prioridad.toUpperCase()}</span>
            <span class="badge badge-oficio">${escapeHtml(item.oficio)}</span>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-chip done" data-done="${item.id}">✓ Listo</button>
          <button class="btn-chip" data-note-lugar="${escapeHtml(lugar)}" data-note-cat="${item.categoria}">📝 Nota</button>
        </div>
      </div>
    `).join("");

    return `
      <article class="room-card">
        <div class="room-card-header">${escapeHtml(lugar)}</div>
        ${itemsHtml}
      </article>
    `;
  }).join("");

  // Eventos de botones dentro de tarjetas
  document.querySelectorAll("[data-done]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-done");
      const found = tasks.find(t => t.id === id);
      if (found) {
        found.estado = "listo";
        saveTasks();
        render();
      }
    });
  });

  document.querySelectorAll("[data-note-lugar]").forEach(btn => {
    btn.addEventListener("click", () => {
      noteTargetPlace = {
        lugar: btn.getAttribute("data-note-lugar"),
        categoria: btn.getAttribute("data-note-cat")
      };
      document.getElementById("noteModalTitle").textContent = `Nota para ${noteTargetPlace.lugar}`;
      manualNoteInput.value = "";
      noteModal.hidden = false;
      manualNoteInput.focus();
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

// Generar Resumen del Día 100% sin IA
function buildOfflineSummary() {
  const open = tasks.filter(t => t.estado === "pendiente");
  const fecha = new Date().toLocaleDateString("es-MX", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  if (open.length === 0) {
    return `📋 *REPORTE DE MANTENIMIENTO - HOTEL*\n📅 ${fecha}\n\n✅ Sin pendientes abiertos en este turno.`;
  }

  const urgentes = open.filter(t => t.prioridad === "Urgente");
  const normales = open.filter(t => t.prioridad !== "Urgente");

  let msg = `📋 *REPORTE DE MANTENIMIENTO - BITÁCORA HOTEL*\n`;
  msg += `📅 ${fecha}\n`;
  msg += `📊 Total pendientes: *${open.length}* (Urgentes: *${urgentes.length}*)\n\n`;

  if (urgentes.length > 0) {
    msg += `🚨 *URGENTES:*\n`;
    urgentes.forEach(t => {
      msg += `• *${t.lugar}* [${t.oficio}]: ${t.texto}\n`;
    });
    msg += `\n`;
  }

  if (normales.length > 0) {
    msg += `🔧 *PENDIENTES NORMALES:*\n`;
    normales.forEach(t => {
      msg += `• *${t.lugar}* [${t.oficio}]: ${t.texto}\n`;
    });
  }

  return msg.trim();
}


// Responder por voz cuando el usuario pregunta por un cuarto o pendientes urgentes
function handleVoiceQuery(lowerText) {
  const open = tasks.filter(t => t.estado === "pendiente");

  // Pregunta por urgentes
  if (lowerText.includes("urgente") || lowerText.includes("urge")) {
    const urgentes = open.filter(t => t.prioridad === "Urgente");
    if (urgentes.length === 0) {
      speak("No hay pendientes urgentes en este momento.");
      return true;
    }
    const lista = urgentes.slice(0, 4).map(t => `${t.lugar}: ${t.texto}`).join(". ");
    speak(`Tienes ${urgentes.length} pendientes urgentes. ${lista}`);
    return true;
  }

  // Pregunta por un número de cuarto (ej. "¿qué hay en el 202?")
  const roomMatch = lowerText.match(/\b([1-6]\d{2})\b/);
  if (roomMatch) {
    const num = roomMatch[1];
    const encontrados = open.filter(t => t.lugar.includes(`CUARTO ${num}`));
    if (encontrados.length === 0) {
      speak(`No hay pendientes en el cuarto ${num}.`);
    } else {
      const detalles = encontrados.map(t => `${t.texto}${t.prioridad === "Urgente" ? ", urgente" : ""}`).join(". ");
      speak(`En el cuarto ${num} hay ${encontrados.length} pendiente${encontrados.length > 1 ? "s" : ""}. ${detalles}`);
    }
    return true;
  }

  // Pregunta por área común
  for (const area of AREAS_COMUNES) {
    if (lowerText.includes(area)) {
      const key = area.toUpperCase();
      const encontrados = open.filter(t => t.lugar.includes(key) || (area.includes("yacuzzi 1") && t.lugar.includes("YACUZZI 1")) || (area.includes("yacuzzi 2") && t.lugar.includes("YACUZZI 2")));
      if (encontrados.length === 0) {
        speak(`No hay pendientes en ${area}.`);
      } else {
        const detalles = encontrados.map(t => `${t.texto}${t.prioridad === "Urgente" ? ", urgente" : ""}`).join(". ");
        speak(`En ${area} hay ${encontrados.length} pendiente${encontrados.length > 1 ? "s" : ""}. ${detalles}`);
      }
      return true;
    }
  }

  return false;
}

// Síntesis de voz (TTS)
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "es-MX";
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch {}
}

// Reconocimiento de voz manos libres ("empezar pendientes" / "ya listo" / "resumir el día")
function initSpeech() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    voiceStatusText.textContent = "Voz no soportada en este navegador";
    return;
  }

  recognition = new SpeechRec();
  recognition.lang = "es-MX";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event) => {
    let chunk = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      chunk += event.results[i][0].transcript + " ";
    }
    const lower = chunk.toLowerCase().trim();

    if (voiceState === "standby") {
      if (lower.includes("resumir el día") || lower.includes("resumir el dia")) {
        openSummaryModal();
        return;
      }
      if (lower.includes("empezar pendientes")) {
        startRecordingMode();
        return;
      }
      if (
        lower.includes("qué hay") ||
        lower.includes("que hay") ||
        lower.includes("pendientes en") ||
        lower.includes("pendiente en") ||
        lower.includes("cómo está") ||
        lower.includes("como esta") ||
        lower.includes("dime") ||
        lower.includes("cuántos") ||
        lower.includes("cuantos")
      ) {
        if (handleVoiceQuery(lower)) {
          return;
        }
      }
    } else if (voiceState === "recording") {
      liveTranscript.textContent = chunk.trim();
      if (lower.includes("ya listo")) {
        const finalClean = chunk.replace(/ya listo/gi, "").replace(/empezar pendientes/gi, "").trim();
        if (finalClean) {
          addPendingFromText(finalClean);
        } else if (capturedBuffer.trim()) {
          addPendingFromText(capturedBuffer.trim());
        }
        capturedBuffer = "";
        stopRecordingToStandby();
        return;
      }
      // Acumular resultado final
      const last = event.results[event.results.length - 1];
      if (last && last.isFinal) {
        capturedBuffer += " " + last[0].transcript;
      }
    }
  };

  recognition.onend = () => {
    // Mantener escucha solo si la app está visible
    if (!document.hidden && voiceState !== "off") {
      try { recognition.start(); } catch {}
    }
  };

  recognition.onerror = () => {
    // Evitar bucles agresivos
  };
}

function startRecordingMode() {
  voiceState = "recording";
  capturedBuffer = "";
  micRingOuter.classList.add("recording");
  micActionTitle.textContent = "ESCUCHANDO...";
  micActionSub.textContent = 'Di "ya listo" para guardar';
  voiceStatusText.textContent = "Grabando pendiente...";
  liveTranscript.textContent = "";
  if (navigator.vibrate) navigator.vibrate(60);
}

function stopRecordingToStandby() {
  voiceState = "standby";
  micRingOuter.classList.remove("recording");
  micActionTitle.textContent = "EMPEZAR PENDIENTES";
  micActionSub.textContent = 'Di "ya listo" para guardar';
  voiceStatusText.textContent = 'Esperando: "empezar pendientes"';
  liveTranscript.textContent = "";
}

micMainBtn.addEventListener("click", () => {
  if (!recognition) initSpeech();
  try { recognition.start(); } catch {}

  if (voiceState === "recording") {
    if (capturedBuffer.trim()) {
      addPendingFromText(capturedBuffer.trim());
      capturedBuffer = "";
    }
    stopRecordingToStandby();
  } else {
    startRecordingMode();
  }
});

// Pausar micrófono si sales de la app (ahorro de batería)
document.addEventListener("visibilitychange", () => {
  if (document.hidden && recognition) {
    try { recognition.stop(); } catch {}
  } else if (!document.hidden && recognition && voiceState !== "off") {
    try { recognition.start(); } catch {}
  }
});

// Filtros
document.querySelectorAll(".filter-pill").forEach(pill => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    currentFilter = pill.getAttribute("data-filter");
    render();
  });
});

// Logo editable y foto del hotel editable
function loadMedia() {
  const savedLogo = localStorage.getItem(LOGO_KEY);
  if (savedLogo) {
    logoImg.src = savedLogo;
    logoImg.style.display = "block";
    logoPlaceholder.style.display = "none";
  }
  const savedBanner = localStorage.getItem(BANNER_KEY);
  if (savedBanner) {
    heroBanner.style.backgroundImage = `url('${savedBanner}')`;
  }
}

logoBtn.addEventListener("click", () => logoInput.click());
logoInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    localStorage.setItem(LOGO_KEY, reader.result);
    loadMedia();
  };
  reader.readAsDataURL(file);
});

bannerBtn.addEventListener("click", () => bannerInput.click());
bannerInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    localStorage.setItem(BANNER_KEY, reader.result);
    loadMedia();
  };
  reader.readAsDataURL(file);
});

// Resumen y WhatsApp
function openSummaryModal() {
  summaryText.value = buildOfflineSummary();
  summaryModal.hidden = false;
}

document.getElementById("summaryBtn").addEventListener("click", openSummaryModal);
document.getElementById("closeSummaryBtn").addEventListener("click", () => summaryModal.hidden = true);

document.getElementById("whatsappBtn").addEventListener("click", () => {
  const msg = encodeURIComponent(buildOfflineSummary());
  window.open(`https://wa.me/?text=${msg}`, "_blank");
});

document.getElementById("shareSummaryWaBtn").addEventListener("click", () => {
  const msg = encodeURIComponent(summaryText.value);
  window.open(`https://wa.me/?text=${msg}`, "_blank");
});

document.getElementById("copySummaryBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(summaryText.value);
    alert("Resumen copiado al portapapeles.");
  } catch {
    summaryText.select();
    document.execCommand("copy");
    alert("Resumen copiado.");
  }
});

// Opción IA local Termux (puerto 8090) solo bajo demanda
document.getElementById("aiSummaryBtn").addEventListener("click", async () => {
  const btn = document.getElementById("aiSummaryBtn");
  btn.textContent = "Conectando...";
  try {
    const res = await fetch("http://127.0.0.1:8090/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "qwen",
        messages: [
          { role: "system", content: "Eres un supervisor de mantenimiento de hotel. Resume y redacta de forma profesional y breve para WhatsApp los siguientes pendientes, separando Urgentes y Normales." },
          { role: "user", content: summaryText.value }
        ],
        temperature: 0.2
      })
    });
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (content) summaryText.value = content;
    btn.textContent = "✨ Mejorar con IA (8090)";
  } catch {
    alert("IA local en Termux (puerto 8090) no está activa. Se mantiene el resumen offline.");
    btn.textContent = "✨ Mejorar con IA (8090)";
  }
});

// Modal de nota manual
document.getElementById("closeNoteBtn").addEventListener("click", () => noteModal.hidden = true);
document.getElementById("saveManualNoteBtn").addEventListener("click", () => {
  const txt = manualNoteInput.value.trim();
  if (txt) {
    addPendingFromText(txt, noteTargetPlace);
  }
  noteModal.hidden = true;
});

// Turno automático según la hora
const hr = new Date().getHours();
const turno = hr < 15 ? "Matutino" : hr < 22 ? "Vespertino" : "Nocturno";
document.getElementById("shiftLabel").textContent = `Turno: ${turno}`;

// Registrar Service Worker para modo offline
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

loadMedia();
render();
