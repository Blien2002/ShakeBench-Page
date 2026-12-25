"use strict";
const el = id => document.getElementById(id);
const main = el("main"), wrist = el("wrist"), views = [main, wrist];
const nav = document.querySelector("nav"), trials = el("trials");
const position = el("position"), play = el("play");
let selected, trial, playing = false, revision = 0;
const fps = 20;
function button(container, label, onClick) {
  const item = document.createElement("button");
  item.textContent = label;
  item.onclick = onClick;
  container.append(item);
  return item;
}
function go(task, index) {
  const hash = task.id + "/" + (index + 1);
  if (location.hash.slice(1) !== hash) location.hash = hash;
}
function stop() {
  playing = false;
  views.forEach(video => video.pause());
  play.textContent = "Play";
}
function time(seconds) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}
function showTime() {
  if (!Number.isFinite(main.duration)) return;
  position.value = Math.min(+position.max, Math.floor(main.currentTime * fps + 0.01));
  el("clock").textContent = time(main.currentTime) + " / " + time(main.duration);
}
function ready() {
  if (!views.every(v => v.readyState >= 2)) return;
  position.max = Math.round(main.duration * fps) - 1;
  [play, position, el("back"), el("forward")].forEach(control => control.disabled = false);
  showTime();
}
function select() {
  const [id, number] = location.hash.slice(1).split("/");
  selected = tasks.find(task => task.id === id) || tasks[0];
  trial = Number(number) - 1;
  if (!Number.isInteger(trial) || trial < 0 || trial >= selected.episodes.length) trial = 0;
  revision++;
  stop();
  nav.querySelectorAll("button").forEach((item, i) => item.setAttribute("aria-pressed", tasks[i] === selected));
  el("task").textContent = selected.name;
  trials.replaceChildren();
  selected.episodes.forEach((episode, i) => {
    const item = button(trials, String(i+1).padStart(2,"0"), () => go(selected, i));
    item.setAttribute("aria-pressed", i === trial);
    item.title = episode;
  });
  const idText = selected.episodes[trial];
  el("id").textContent = idText;
  el("error").hidden = true;
  [play, position, el("back"), el("forward")].forEach(control => control.disabled = true);
  el("clock").textContent = "0:00 / 0:00";
  position.value = 0;
  for (const video of views) {
    const path = "videos/" + selected.id + "/" + idText + "/" + video.id + ".mp4";
    el(video.id + "Link").href = path;
    video.src = path;
    video.playbackRate = Number(el("rate").value);
    video.load();
  }
}
function seek(index) {
  if (position.disabled) return;
  stop();
  const frame = Math.min(+position.max, Math.max(0, index));
  position.value = frame;
  for (const video of views) video.currentTime = frame / fps;
}
function reportError() {
  stop();
  el("error").textContent = "Unable to play this pair. Try the MP4 links below.";
  el("error").hidden = false;
}
function toggle() {
  if (play.disabled) return;
  if (playing) return stop();
  if (main.ended) seek(0);
  wrist.currentTime = main.currentTime;
  const current = revision;
  playing = true;
  play.textContent = "Pause";
  Promise.all(views.map(video => video.play())).catch(error => {
    if (revision === current && error.name !== "AbortError") reportError();
  });
}
for (const task of tasks) button(nav, task.name, () => go(task, 0));
for (const video of views) {
  video.addEventListener("loadeddata", ready);
  video.addEventListener("error", reportError);
  video.addEventListener("click", toggle);
  video.addEventListener("ended", stop);
}
main.addEventListener("timeupdate", () => {
  if (playing && Math.abs(wrist.currentTime - main.currentTime) > 0.08 && !wrist.seeking) {
    wrist.currentTime = main.currentTime;
  }
  showTime();
});
el("rate").onchange = () => views.forEach(v => v.playbackRate = Number(el("rate").value));
play.onclick = toggle;
position.oninput = () => seek(+position.value);
el("back").onclick = () => seek(+position.value - 1);
el("forward").onclick = () => seek(+position.value + 1);
window.addEventListener("hashchange", select);
select();
