/* Indra Quant Signal Board: video notes - record the screen with a voice-over (owner 05/12/2026: "can we also do a screen recording
   function and a voice over to take video notes?"). A Rec button in every page's top bar: the browser asks which tab / window /
   screen to share (this tab is offered first) and for the microphone; the recording runs until Stop (or the browser's own "Stop
   sharing") and is saved to this computer as a .webm video. Nothing leaves the computer: no upload, no server. Without a microphone
   (or if it is refused) it records the screen alone and says so. */
(() => {
'use strict';
if (window.NsbRec) return;
const css = `
  .nrec { display: inline-flex; align-items: center; gap: 6px; padding-left: 8px; border-left: 1px solid var(--line, #1c2430); white-space: nowrap; }
  .nrec button { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border: 1px solid var(--line-strong, #283240); border-radius: 7px;
    background: var(--bg, #0a0d12); color: var(--text, #e8eef6); cursor: pointer; font: 600 12px var(--font-ui, "IBM Plex Sans", sans-serif); }
  .nrec button:hover { border-color: #f0555f; }
  .nrec i { width: 9px; height: 9px; border-radius: 50%; background: #f0555f; display: inline-block; }
  .nrec.on button { background: rgba(240, 85, 95, .16); border-color: #f0555f; }
  .nrec.on i { animation: nrecb 1s steps(2) infinite; }
  .nrec .t { font: 600 12px "IBM Plex Mono", monospace; color: #f0555f; }
  .nrec .m { font-size: 11px; color: var(--muted, #8d99ab); }
  @keyframes nrecb { 50% { opacity: .2; } }`;
let box, rec = null, streams = [], chunks = [], t0 = 0, tick = 0, ctx = null;
const two = n => String(n).padStart(2, '0');
function ui(state, msg) {
  if (!box) return;
  box.classList.toggle('on', state === 'on');
  box.querySelector('button').innerHTML = state === 'on' ? '<i></i>Stop' : '<i></i>Rec';
  box.querySelector('button').title = state === 'on' ? 'Stop and save the video note' : 'Record a video note: the screen and your voice (saved to this computer)';
  box.querySelector('.m').textContent = msg || '';
  box.querySelector('.t').textContent = '';
}
async function start() {
  let screen;
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'include' });
  } catch (e) { ui('off', 'Recording not started'); return; }
  let mic = null;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { /* screen only */ }
  streams = [screen, mic].filter(Boolean);
  const tracks = [...screen.getVideoTracks()];
  const audios = [screen, mic].filter(s => s && s.getAudioTracks().length);
  if (audios.length > 1) {   // the tab's sound and the voice together
    ctx = new AudioContext(); const dest = ctx.createMediaStreamDestination();
    for (const s of audios) ctx.createMediaStreamSource(s).connect(dest);
    tracks.push(...dest.stream.getAudioTracks());
  } else if (audios.length) tracks.push(...audios[0].getAudioTracks());
  const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  chunks = [];
  rec = new MediaRecorder(new MediaStream(tracks), type ? { mimeType: type, videoBitsPerSecond: 4e6 } : undefined);
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = save;
  screen.getVideoTracks()[0].addEventListener('ended', () => stop());   // the browser's own "Stop sharing"
  rec.start(1000); t0 = Date.now();
  ui('on', mic ? 'with voice' : 'no microphone: screen only');
  tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); box.querySelector('.t').textContent = `${two(Math.floor(s / 60))}:${two(s % 60)}`; }, 500);
}
function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }
function save() {
  clearInterval(tick);
  for (const s of streams) for (const t of s.getTracks()) t.stop();
  if (ctx) { ctx.close(); ctx = null; }
  const blob = new Blob(chunks, { type: 'video/webm' }); rec = null; chunks = [];
  if (!blob.size) { ui('off', 'Nothing recorded'); return; }
  const d = new Date(), page = (document.title.split('·')[0] || 'board').trim().replace(/[^A-Za-z0-9]+/g, '_');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `IQ_video_note_${page}_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}.webm`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  ui('off', 'Saved to Downloads');
  setTimeout(() => { if (!rec) ui('off', ''); }, 6000);
}
function mount() {
  const bar = document.querySelector('.topbar');
  if (!bar || box || !navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) return;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  box = document.createElement('div'); box.className = 'nrec';
  box.innerHTML = '<button type="button"></button><span class="t"></span><span class="m"></span>';
  box.querySelector('button').addEventListener('click', () => (rec ? stop() : start()));
  const sp = bar.querySelector(':scope > .spacer');
  if (sp) sp.before(box); else bar.appendChild(box);
  ui('off');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
window.NsbRec = { start, stop };
})();
