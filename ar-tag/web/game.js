"use strict";

const byId = id => document.getElementById(id);
const ui = Object.fromEntries([
  "view", "video", "scene", "view-mode", "view-hint", "view-message", "reticle", "counter",
  "status-title", "status-detail", "status-dot", "attempts", "practice", "camera", "trigger",
  "show-card", "close-card", "save-card", "use-camera", "card-dialog", "card", "card-feedback"
].map(id => [id, byId(id)]));

const scene = ui.scene.getContext("2d");
const sample = document.createElement("canvas");
const sampleContext = sample.getContext("2d", { willReadFrequently: true });
const cyan = "#00c5ba";
const violet = "#d836f2";
const state = { mode: "practice", started: performance.now(), attempts: 0, round: 1, won: false,
  target: null, stream: null, cameraError: "", request: 0, lastScan: 0, missUntil: 0, flashUntil: 0 };

function drawCard(ctx, x, y, width, height) {
  ctx.fillStyle = "#f8f8f0";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = "#151f1b";
  ctx.fillRect(x + width * .04, y + height * .064, width * .92, height * .872);
  ctx.fillStyle = cyan;
  ctx.fillRect(x + width * .10, y + height * .16, width * .36, height * .68);
  ctx.fillStyle = violet;
  ctx.fillRect(x + width * .54, y + height * .16, width * .36, height * .68);
}

drawCard(ui.card.getContext("2d"), 0, 0, ui.card.width, ui.card.height);

function practiceScene(width, height, now) {
  const horizon = height * .69;
  const vanishing = width * .5;
  const ceiling = scene.createLinearGradient(0, 0, 0, horizon);
  ceiling.addColorStop(0, "#182923");
  ceiling.addColorStop(1, "#34483e");
  scene.fillStyle = ceiling;
  scene.fillRect(0, 0, width, horizon);
  const ground = scene.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, "#34483e");
  ground.addColorStop(1, "#101c18");
  scene.fillStyle = ground;
  scene.fillRect(0, horizon, width, height - horizon);

  scene.fillStyle = "#42594d";
  scene.fillRect(width * .18, height * .13, width * .64, horizon - height * .13);
  scene.fillStyle = "#2c3e35";
  scene.fillRect(width * .22, height * .19, width * .56, horizon - height * .19);
  scene.fillStyle = "#263a31";
  scene.fillRect(width * .25, height * .23, width * .50, horizon - height * .23);

  scene.lineWidth = 1;
  scene.strokeStyle = "#7699843a";
  scene.beginPath();
  for (let index = -7; index <= 7; index++) {
    scene.moveTo(vanishing + index * width * .045, horizon);
    scene.lineTo(vanishing + index * width * .18, height);
  }
  for (const fraction of [0, .06, .15, .28, .47, .72]) {
    const y = horizon + (height - horizon) * fraction;
    scene.moveTo(0, y);
    scene.lineTo(width, y);
  }
  scene.stroke();
  scene.fillStyle = "#759584";
  scene.fillRect(width * .275, height * .235, width * .45, 2);
  scene.fillStyle = "#c9f0a3a0";
  scene.fillRect(width * .40, height * .235, width * .20, 2);

  const elapsed = (now - state.started) / 1000;
  const size = Math.max(66, Math.min(104, width * .18));
  const x = width * (.5 + .29 * Math.cos(elapsed * 1.25));
  const y = height * .50 + Math.sin(elapsed * 1.25) * Math.min(11, height * .035);
  const box = state.won ? state.target : { x: x - size / 2, y: y - size * .30, w: size, h: size * .60 };
  if (!box) return null;
  scene.fillStyle = "#141f1b";
  scene.fillRect(box.x + box.w * .44, box.y + box.h * .75, box.w * .12, height * .69 - box.y - box.h * .75);
  drawCard(scene, box.x, box.y, box.w, box.h);
  return { ...box, time: now };
}

function colorMask(pixels, count) {
  const mask = new Uint8Array(count);
  for (let index = 0; index < count; index++) {
    const position = index * 4;
    const r = pixels[position], g = pixels[position + 1], b = pixels[position + 2];
    if (g > 90 && b > 70 && g - r > 42 && b - r > 29 && g > b * .65) mask[index] = 1;
    if (b > 85 && r > 75 && r - g > 34 && b - g > 50 && b > r * .74) mask[index] = 2;
  }
  return mask;
}

function components(mask, width, height) {
  const groups = [[], [], []];
  const queue = new Int32Array(mask.length);
  for (let first = 0; first < mask.length; first++) {
    const color = mask[first];
    if (!color) continue;
    let head = 0, count = 1;
    let left = width, top = height, right = 0, bottom = 0;
    queue[0] = first;
    mask[first] = 0;
    while (head < count) {
      const index = queue[head++];
      const x = index % width, y = Math.floor(index / width);
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
      const neighbors = [x > 0 ? index - 1 : -1, x + 1 < width ? index + 1 : -1, index - width, index + width];
      for (const next of neighbors) {
        if (mask[next] !== color) continue;
        mask[next] = 0;
        queue[count++] = next;
      }
    }
    const w = right - left + 1, h = bottom - top + 1;
    if (count >= 14 && w >= 3 && h >= 4 && count / (w * h) > .54 && w / h > .4 && w / h < 1.7) {
      groups[color].push({ left, top, right, bottom, w, h, count });
    }
  }
  for (const group of groups) group.sort((a, b) => b.count - a.count);
  return groups;
}

function findMarker(pixels, width, height) {
  const groups = components(colorMask(pixels, width * height), width, height);
  let best = null;
  let bestScore = 0;
  for (const first of groups[1].slice(0, 8)) {
    for (const second of groups[2].slice(0, 8)) {
      const averageWidth = (first.w + second.w) / 2;
      const gap = second.left - first.right - 1;
      if (gap < -1 || gap > averageWidth * .75 || Math.abs(first.w - second.w) > averageWidth * .65) continue;
      const averageHeight = (first.h + second.h) / 2;
      if (Math.abs(first.top - second.top) > averageHeight * .36 || Math.abs(first.bottom - second.bottom) > averageHeight * .36) continue;
      const score = Math.min(first.count, second.count);
      if (score <= bestScore) continue;
      const top = Math.min(first.top, second.top), bottom = Math.max(first.bottom, second.bottom);
      bestScore = score;
      best = { x: first.left, y: top, w: second.right - first.left + 1, h: bottom - top + 1 };
    }
  }
  return best;
}

function cameraTarget(width, height, now) {
  const video = ui.video;
  if (video.readyState < 2 || !video.videoWidth) return null;
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const sourceW = width / scale, sourceH = height / scale;
  const factor = 180 / Math.max(width, height);
  const w = Math.max(1, Math.round(width * factor)), h = Math.max(1, Math.round(height * factor));
  if (sample.width !== w || sample.height !== h) { sample.width = w; sample.height = h; }
  sampleContext.drawImage(video, (video.videoWidth - sourceW) / 2, (video.videoHeight - sourceH) / 2, sourceW, sourceH, 0, 0, w, h);
  const hit = findMarker(sampleContext.getImageData(0, 0, w, h).data, w, h);
  return hit && { x: hit.x * width / w, y: hit.y * height / h, w: hit.w * width / w, h: hit.h * height / h, time: now };
}

function aligned(target, width, height, now) {
  return Boolean(target && now - target.time < 230 && width / 2 >= target.x && width / 2 <= target.x + target.w
    && height / 2 >= target.y && height / 2 <= target.y + target.h);
}

function status(title, detail, type = "") {
  ui["status-title"].textContent = title;
  ui["status-detail"].textContent = detail;
  ui["status-dot"].className = `dot ${type}`;
}

function refresh(now) {
  const width = ui.view.clientWidth, height = ui.view.clientHeight;
  const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
  if (ui.scene.width !== Math.round(width * pixelRatio) || ui.scene.height !== Math.round(height * pixelRatio)) {
    ui.scene.width = Math.round(width * pixelRatio);
    ui.scene.height = Math.round(height * pixelRatio);
    state.target = null;
  }
  scene.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  scene.clearRect(0, 0, width, height);
  if (state.mode === "practice") state.target = practiceScene(width, height, now);
  if (state.mode === "camera" && !state.won && now - state.lastScan > 75) {
    state.lastScan = now;
    state.target = cameraTarget(width, height, now);
  }
  const inSight = !state.won && aligned(state.target, width, height, now);
  if (state.mode === "camera" && state.target && !state.won) {
    const { x, y, w, h } = state.target;
    scene.strokeStyle = inSight ? "#ddfa96" : "#e3fff4";
    scene.lineWidth = 2;
    scene.strokeRect(x - 4, y - 4, w + 8, h + 8);
  }
  ui.reticle.classList.toggle("aligned", inSight);
  ui.view.classList.toggle("flash", now < state.flashUntil);
  if (!state.won && !state.cameraError && now >= state.missUntil) {
    if (inSight) status("已对准", "现在按下触发键", "ready");
    else if (state.mode === "camera" && !state.stream) status("正在打开摄像头", "请允许访问后置摄像头");
    else if (state.mode === "camera" && !state.target) status("寻找玩家标记", "请将两色标记放进画面");
    else status("等待瞄准", "按键才会判定命中");
  }
  requestAnimationFrame(refresh);
}

function message(text, won = false) {
  ui["view-message"].textContent = text;
  ui["view-message"].hidden = !text;
  ui["view-message"].classList.toggle("win", won);
}

function resetRound() {
  state.won = false;
  state.target = null;
  state.attempts = 0;
  state.missUntil = 0;
  state.started = performance.now();
  ui.attempts.textContent = "0 次触发";
  ui.counter.textContent = `第 ${String(state.round).padStart(2, "0")} 局`;
  ui.trigger.innerHTML = '<span aria-hidden="true">⊙</span> 触发';
  message(state.cameraError);
}

function trigger(canRestart = false) {
  if (ui["card-dialog"].open || ui.trigger.disabled) return;
  if (state.won) {
    if (canRestart) { state.round++; resetRound(); }
    return;
  }
  const now = performance.now();
  state.attempts++;
  state.flashUntil = now + 160;
  ui.attempts.textContent = `${state.attempts} 次触发`;
  if (aligned(state.target, ui.view.clientWidth, ui.view.clientHeight, now)) {
    state.won = true;
    status("本局结束", "已命中玩家标记", "ready");
    message("胜利", true);
    ui.trigger.textContent = "再来一局";
    return;
  }
  state.missUntil = now + 630;
  status("未命中", "对准标记后再试一次", "miss");
}

async function mode(next) {
  const request = ++state.request;
  state.mode = next;
  state.stream?.getTracks().forEach(track => track.stop());
  state.stream = null;
  state.cameraError = "";
  ui.video.srcObject = null;
  ui.video.hidden = true;
  state.round = 1;
  resetRound();
  ui.practice.setAttribute("aria-pressed", String(next === "practice"));
  ui.camera.setAttribute("aria-pressed", String(next === "camera"));
  ui["view-mode"].textContent = next === "practice" ? "练习场" : "实时取景";
  ui["view-hint"].textContent = next === "practice" ? "等标记经过准星，再按触发键" : "对准青色和紫色玩家标记";
  ui.trigger.disabled = next === "camera";
  if (next === "practice") return;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    if (request !== state.request) { stream.getTracks().forEach(track => track.stop()); return; }
    state.stream = stream;
    ui.video.srcObject = stream;
    ui.video.hidden = false;
    await ui.video.play();
    if (request === state.request) ui.trigger.disabled = false;
  } catch (error) {
    if (request !== state.request) return;
    state.stream?.getTracks().forEach(track => track.stop());
    state.stream = null;
    state.cameraError = error.message === "unsupported" ? "请使用安卓 App 打开摄像头" : "摄像头未开启。请授权后，再点一次摄像头。";
    message(state.cameraError);
    status("摄像头不可用", "也可以回练习场体验按键判定");
  }
}

ui.practice.addEventListener("click", () => mode("practice"));
ui.camera.addEventListener("click", () => mode("camera"));
ui.trigger.addEventListener("click", () => trigger(true));
ui["show-card"].addEventListener("click", () => {
  ui["card-feedback"].hidden = true;
  ui["card-dialog"].showModal();
});
ui["close-card"].addEventListener("click", () => ui["card-dialog"].close());
ui["use-camera"].addEventListener("click", () => { ui["card-dialog"].close(); mode("camera"); });
ui["save-card"].addEventListener("click", () => {
  const image = ui.card.toDataURL("image/png");
  if (window.ArTagAndroid) {
    window.ArTagAndroid.saveMarker(image);
    return;
  }
  const link = document.createElement("a");
  link.href = image;
  link.download = "光点-玩家标记.png";
  link.click();
});
window.arTagMarkerSaved = text => {
  ui["card-feedback"].textContent = text;
  ui["card-feedback"].hidden = false;
};
window.arTagTrigger = () => trigger();
document.addEventListener("keydown", event => {
  if (event.code !== "Space" && event.code !== "KeyK") return;
  if (ui["card-dialog"].open) return;
  event.preventDefault();
  if (!event.repeat) trigger();
});

resetRound();
requestAnimationFrame(refresh);
