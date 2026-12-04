/* Indra Quant Signal Board: video notes - record the screen with a voice-over (owner 05/12/2026: "can we also do a screen recording
   function and a voice over to take video notes?"). A Rec button in every page's top bar: the browser asks which tab / window /
   screen to share (this tab is offered first) and for the microphone; the recording runs until Stop (or the browser's own "Stop
   sharing") and is saved to this computer as an .mp4 video (.webm only where the browser cannot record MP4). The voice-over source is picked first (owner 05/12/2026: "the user will be
   given an option to select the voice over source..i.e. a laptop mic or a bluetooth or another source"): every microphone the computer
   has, or none; the choice is kept in this browser. Nothing leaves the computer: no upload, no server. Without a microphone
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
  @keyframes nrecb { 50% { opacity: .2; } }
  .nrec-pop { position: fixed; z-index: 9500; width: 300px; padding: 12px; border: 1px solid var(--line-strong, #283240); border-radius: 10px;
    background: var(--surface, #0e131a); color: var(--text, #e8eef6); box-shadow: 0 14px 40px rgba(0, 0, 0, .5); font: 13px var(--font-ui, "IBM Plex Sans", sans-serif); }
  .nrec-pop[hidden] { display: none; }
  .nrec-pop h4 { margin: 0 0 8px; font-size: 13px; }
  .nrec-pop label { display: block; color: var(--muted, #8d99ab); font-size: 11px; margin-bottom: 4px; }
  .nrec-pop select { width: 100%; padding: 5px 6px; border: 1px solid var(--line-strong, #283240); border-radius: 7px; background: var(--bg, #0a0d12); color: inherit; font: inherit; }
  .nrec-pop .lvl { height: 5px; margin: 8px 0 4px; border-radius: 3px; background: var(--line, #1c2430); overflow: hidden; }
  .nrec-pop .lvl i { display: block; height: 100%; width: 0; background: #2bb68a; transition: width .08s; }
  .nrec-pop .hint { color: var(--faint, #5c6879); font-size: 11px; min-height: 14px; }
  .nrec-pop .act { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
  .nrec-pop .act button { padding: 5px 12px; border: 1px solid var(--line, #1c2430); border-radius: 8px; background: transparent; color: inherit; cursor: pointer; font: inherit; }
  .nrec-pop .act .go { background: #f0555f; border-color: #f0555f; color: #fff; font-weight: 600; }`;
const MIC_KEY = 'nsb.rec.mic';   // the chosen microphone's deviceId, or 'none'
let pop = null, meter = null, target = null, anchor = null;   // target: one chart's block to record (a chart's own Rec button), or the whole tab
let recName = '', recExt = 'mp4', recType = 'video/mp4';
const chartName = el => { const t = el.querySelector('h1, h2, h3, .pname, .sn, .title, .name, b'); return ((t && t.textContent) || '').trim().replace(/[^A-Za-z0-9]+/g, '_').slice(0, 24); };
let box, rec = null, streams = [], chunks = [], t0 = 0, tick = 0, ctx = null;
const two = n => String(n).padStart(2, '0');
function ui(state, msg) {
  if (!box) return;
  box.classList.toggle('on', state === 'on');
  document.body.classList.toggle('nrec-on', state === 'on');   // (the charts' own Rec dots blink too)
  box.querySelector('button').innerHTML = state === 'on' ? '<i></i>Stop' : '<i></i>Rec';
  box.querySelector('button').title = state === 'on' ? 'Stop and save the video note' : 'Record a video note: the screen and your voice (saved to this computer)';
  box.querySelector('.m').textContent = msg || '';
  box.querySelector('.t').textContent = '';
}
async function start(micId, el) {
  let screen;
  try {
    screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'include' });
  } catch (e) { ui('off', 'Recording not started'); return; }
  let mic = null;
  if (micId !== 'none') try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { ...(micId ? { deviceId: { exact: micId } } : {}), echoCancellation: true, noiseSuppression: true } });
  } catch (e) { /* that microphone is gone or refused: screen only */ }
  streams = [screen, mic].filter(Boolean);
  const tracks = [...screen.getVideoTracks()];
  // one chart (owner 05/12/2026: "add a record button on each chart next to the camera"): Chrome's region capture crops this tab's
  // picture to that chart's block - only when this tab is the one shared; anything else records what was shared, whole
  let cropped = false;
  if (el && window.CropTarget && tracks[0] && tracks[0].cropTo) {
    try { await tracks[0].cropTo(await CropTarget.fromElement(el)); cropped = true; } catch (e) { /* another tab or screen was shared */ }
  }
  recName = el ? chartName(el) : '';
  const audios = [screen, mic].filter(s => s && s.getAudioTracks().length);
  if (audios.length > 1) {   // the tab's sound and the voice together
    ctx = new AudioContext(); const dest = ctx.createMediaStreamDestination();
    for (const s of audios) ctx.createMediaStreamSource(s).connect(dest);
    tracks.push(...dest.stream.getAudioTracks());
  } else if (audios.length) tracks.push(...audios[0].getAudioTracks());
  // MP4 (owner 05/12/2026: "make the recordings mp4 instead of webm"): H.264 + AAC where the browser records it (Chrome 126+),
  // else WebM as before
  const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/mp4',
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  recExt = type.startsWith('video/mp4') ? 'mp4' : 'webm'; recType = type.split(';')[0] || 'video/webm';
  chunks = [];
  rec = new MediaRecorder(new MediaStream(tracks), type ? { mimeType: type, videoBitsPerSecond: 4e6 } : undefined);
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = save;
  screen.getVideoTracks()[0].addEventListener('ended', () => stop());   // the browser's own "Stop sharing"
  rec.start(1000); t0 = Date.now();
  if (el && !cropped) setTimeout(() => { if (rec) box.querySelector('.m').textContent += ' · whole screen (share this tab to record the chart alone)'; }, 50);
  ui('on', mic ? `voice: ${(mic.getAudioTracks()[0] || {}).label || 'microphone'}`.slice(0, 48) : micId === 'none' ? 'no voice-over' : 'no microphone: screen only');
  tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); box.querySelector('.t').textContent = `${two(Math.floor(s / 60))}:${two(s % 60)}`; }, 500);
}
// the voice-over picker: every microphone (names show once the browser has been allowed the microphone), or none; a level bar to
// check the chosen one picks up your voice
async function picker(el, at) {
  target = el || null; anchor = at || null;
  if (!pop) {
    pop = document.createElement('div'); pop.className = 'nrec-pop'; pop.hidden = true;
    pop.innerHTML = '<h4>Video note</h4><label for="nrecMic">Voice-over from</label><select id="nrecMic"></select><div class="lvl"><i></i></div>' +
      '<div class="hint"></div><div class="act"><button type="button" class="x">Cancel</button><button type="button" class="go">Start recording</button></div>';
    document.body.appendChild(pop);
    pop.querySelector('.x').onclick = closePicker;
    pop.querySelector('select').onchange = e => { try { localStorage.setItem(MIC_KEY, e.target.value); } catch (x) {} listen(e.target.value); };
    pop.querySelector('.go').onclick = () => { const id = pop.querySelector('select').value, el = target; closePicker(); start(id, el); };
  }
  const r = (anchor || box).getBoundingClientRect();
  pop.querySelector('h4').textContent = target ? `Video note: ${chartName(target).replace(/_/g, ' ') || 'this chart'}` : 'Video note: the screen';
  pop.style.top = `${Math.min(innerHeight - 220, r.bottom + 6)}px`; pop.style.left = `${Math.max(8, Math.min(innerWidth - 310, r.right - 300))}px`;
  pop.hidden = false;
  const sel = pop.querySelector('select'), hint = pop.querySelector('.hint');
  let devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  if (devs.length && !devs.some(d => d.label)) {   // names are hidden until the microphone is allowed once
    hint.textContent = 'Allow the microphone to see the names…';
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); } catch (e) { /* refused: unnamed list */ }
    devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  }
  let saved = null; try { saved = localStorage.getItem(MIC_KEY); } catch (e) {}
  sel.innerHTML = devs.map((d, k) => `<option value="${d.deviceId}">${(d.label || `Microphone ${k + 1}`).replace(/</g, '&lt;')}</option>`).join('') + '<option value="none">No voice-over (screen only)</option>';
  sel.value = saved && [...sel.options].some(o => o.value === saved) ? saved : (devs[0] ? devs[0].deviceId : 'none');
  hint.textContent = devs.length ? 'Speak: the bar should move. Bluetooth headsets show here once connected.' : 'No microphone found: screen only.';
  listen(sel.value);
}
async function listen(id) {   // the level bar for the chosen microphone
  stopMeter(); const bar = pop.querySelector('.lvl i'); bar.style.width = '0';
  if (!id || id === 'none') return;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id } } }), ac = new AudioContext(), an = ac.createAnalyser();
    ac.createMediaStreamSource(s).connect(an); an.fftSize = 512; const buf = new Uint8Array(an.fftSize);
    const loop = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); bar.style.width = `${Math.min(100, m / 1.28)}%`; meter.raf = requestAnimationFrame(loop); };
    meter = { s, ac, raf: requestAnimationFrame(loop) };
  } catch (e) { pop.querySelector('.hint').textContent = 'That microphone could not be opened.'; }
}
function stopMeter() { if (!meter) return; cancelAnimationFrame(meter.raf); meter.s.getTracks().forEach(t => t.stop()); meter.ac.close(); meter = null; }
function closePicker() { stopMeter(); if (pop) pop.hidden = true; }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop && !pop.hidden) closePicker(); });

function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }
function save() {
  clearInterval(tick);
  for (const s of streams) for (const t of s.getTracks()) t.stop();
  if (ctx) { ctx.close(); ctx = null; }
  const blob = new Blob(chunks, { type: recType }); rec = null; chunks = [];
  if (!blob.size) { ui('off', 'Nothing recorded'); return; }
  const d = new Date(), page = (document.title.split('·')[0] || 'board').trim().replace(/[^A-Za-z0-9]+/g, '_');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `IQ_video_note_${page}${recName ? '_' + recName : ''}_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}.${recExt}`;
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
  box.querySelector('button').addEventListener('click', () => (rec ? stop() : pop && !pop.hidden ? closePicker() : picker()));
  const sp = bar.querySelector(':scope > .spacer');
  if (sp) sp.before(box); else bar.appendChild(box);
  ui('off');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
// a chart's own Rec button: the picker for that chart, or Stop while recording
function toggleFor(el, at) { if (rec) stop(); else picker(el, at); }
const busy = () => !!rec;
window.NsbRec = { start, stop, picker, toggleFor, busy };
})();
