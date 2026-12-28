// The caller owns the returned Blobs. No object URLs, storage, network or speaker output.
const RED = '#e6321d', INK = '#161513', PAPER = '#fff9ed'
const W = 720, H = 1280, FPS = 30
const error = (message, name = 'NotSupportedError') => new DOMException(message, name)
const release = stream => stream?.getTracks().forEach(track => track.stop())

function session(stream, video = false) {
  const types = video
    ? ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2',
      'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm', '']
    : ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus', '']
  let rec, lastError
  for (const mimeType of types) {
    try {
      if (mimeType && MediaRecorder.isTypeSupported && !MediaRecorder.isTypeSupported(mimeType)) continue
      const opts = video ? { videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 } : {}
      if (mimeType) opts.mimeType = mimeType
      rec = new MediaRecorder(stream, opts)
      break
    } catch (e) { lastError = e }
  }
  if (!rec) throw lastError || error('이 브라우저에서 녹음 형식을 사용할 수 없어요.')

  const chunks = []
  let resolve, reject, finished = false, stopping = false, timeout
  const done = new Promise((yes, no) => { resolve = yes; reject = no })
  // Device removal can happen before the UI calls stop().
  done.catch(() => {})
  function abort(reason = error('녹음을 취소했어요.', 'AbortError')) {
    if (finished) return
    finished = true
    clearTimeout(timeout)
    chunks.length = 0
    try { if (rec.state !== 'inactive') rec.stop() } catch {}
    reject(reason)
  }
  rec.ondataavailable = e => {
    if (!finished && e.data?.size) chunks.push(e.data)
  }
  rec.onerror = e => abort(e.error || error('녹음이 중단됐어요.', 'AbortError'))
  rec.onstop = () => {
    if (finished) return
    if (!stopping || !chunks.length) return abort(error('녹음 내용이 없거나 중단됐어요.', 'NotReadableError'))
    clearTimeout(timeout)
    finished = true
    resolve(new Blob(chunks, { type: chunks[0].type || rec.mimeType }))
    chunks.length = 0
  }
  function start() {
    if (finished) throw error('녹음이 종료됐어요.', 'InvalidStateError')
    try { rec.start() } catch (e) { abort(e); throw e }
  }
  function stop() {
    if (!stopping && !finished) {
      stopping = true
      timeout = setTimeout(() => abort(error('녹음 마무리 시간이 초과됐어요.', 'TimeoutError')), 8000)
      try { rec.stop() } catch (e) { abort(e) }
    }
    return done
  }
  return { start, stop, abort, done }
}

// Call only after the speaker explicitly opts in. The countdown itself is not recorded.
export async function openMic() {
  if (!globalThis.MediaRecorder || !globalThis.navigator?.mediaDevices?.getUserMedia)
    throw error('이 브라우저에서 마이크를 사용할 수 없어요.')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
  let recording, started = false, released = false
  function cleanup() {
    if (released) return
    released = true
    globalThis.removeEventListener?.('pagehide', close)
    release(stream)
  }
  function close() {
    recording?.abort()
    cleanup()
  }
  try {
    recording = session(stream)
    recording.done.then(cleanup, cleanup)
    globalThis.addEventListener?.('pagehide', close, { once: true })
    return {
      start() {
        if (started || released) throw error('새 녹음을 열어 주세요.', 'InvalidStateError')
        started = true
        try { recording.start() } catch (e) { cleanup(); throw e }
      },
      async stop() {
        if (!started) {
          close()
          throw error('아직 녹음을 시작하지 않았어요.', 'InvalidStateError')
        }
        // Release the microphone synchronously, before waiting on the final encoded chunk.
        const blob = recording.stop()
        cleanup()
        return blob
      },
      close
    }
  } catch (e) { cleanup(); throw e }
}

function waveform(buffer) {
  const samples = buffer.getChannelData(0)
  const width = 82, peaks = new Float32Array(width)
  for (let i = 0; i < samples.length; i++) {
    const k = Math.floor(i * width / samples.length)
    peaks[k] = Math.max(peaks[k], Math.abs(samples[i]))
  }
  const scale = Math.max(0.025, ...peaks)
  return peaks.map(v => Math.sqrt(v / scale))
}

function poster(ctx, { lines, label, seconds, ok, week }, peaks) {
  const box = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const txt = (value, x, y, size, color, max, align = 'left', font = 'Heavy') => {
    ctx.font = '400 ' + size + 'px ' + font + ', Sans, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.fillText(value, x, y, max)
  }
  const dot = (x, y, r, color) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  // Pre-render the receipt so the live pass only updates the stopwatch and waveform.
  const sheet = document.createElement('canvas')
  sheet.width = W
  sheet.height = H
  const live = ctx
  ctx = sheet.getContext('2d')
  box(0, 0, W, H, INK)
  box(0, 0, W, 375, RED)
  txt('안 씹고 6초', 38, 68, 54, PAPER, 386)
  box(470, 38, 212, 58, INK)
  txt(label + ' 편', 576, 69, 30, PAPER, 185, 'center')
  box(40, 121, 640, 3, PAPER)

  box(36, 339, 648, 618, PAPER)
  for (const [y, dy] of [[339, -10], [957, 10]]) {
    ctx.beginPath()
    ctx.moveTo(36, y - dy)
    for (let x = 36; x < 684; x += 24) {
      ctx.lineTo(x, y)
      ctx.lineTo(x + 12, y + dy)
    }
    ctx.lineTo(684, y)
    ctx.lineTo(684, y - dy)
    ctx.closePath()
    ctx.fillStyle = PAPER
    ctx.fill()
  }
  txt('주문서', 64, 395, 39, INK, 200)
  for (let i = 0, x = 484; x < 650; i++) {
    const w = [3, 6, 2, 5, 2, 2, 7][i % 7]
    box(x, 374, w, 40, INK)
    x += w + 3
  }
  box(64, 441, 592, 4, INK)
  lines.forEach((line, i) => {
    const y = 505 + i * 118
    dot(88, y, 24, RED)
    txt(String(i + 1), 88, y + 2, 27, PAPER, 32, 'center')
    txt(line, 132, y + 3, 66, INK, 524)
    if (i < 3) {
      for (let x = 64; x < 656; x += 20) box(x, y + 57, 10, 2, '#c9beb1')
    }
  })
  box(64, 916, 592, 4, INK)
  txt('내 기록에 도전해 봐', 360, 1138, 56, PAPER, 635, 'center')
  txt('GenRank.com API  ·  ' + week + ' 측정 주', 360, 1220, 26, PAPER, 636, 'center', 'Sans')
  ctx = live

  return (ratio, end) => {
    ctx.drawImage(sheet, 0, 0)
    const time = (seconds * ratio).toFixed(2)
    const size = time.length > 4 ? 128 : 152
    // Fixed slots keep the decimal point from drifting while the digits change.
    const step = size * 0.65
    const start = 325 - (time.length - 1) * step / 2
    for (let i = 0; i < time.length; i++)
      txt(time[i], start + i * step, 235, size, PAPER, step, 'center')
    txt('초', start + (time.length - 0.4) * step, 260, 61, PAPER, 68)
    if (end) {
      box(285, 362, 375, 62, RED)
      txt(ok ? '도전 성공!' : '다시 한 번!', 472, 396, 40, PAPER, 345, 'center')
    }
    for (let i = 0; i < peaks.length; i++) {
      const h = 6 + peaks[i] * 78
      box(34 + 8 * i, 1036 - h / 2, 5, h, i < ratio * peaks.length ? RED : '#726d66')
    }
    if (!end) box(32 + 656 * ratio, 990, 3, 92, PAPER)
  }
}

// Real-time, original-speed export. Use playbackRate = 0.8 separately for listening.
export async function makeClip({ audio, lines, label, seconds, ok, week, onProgress }) {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Context || !globalThis.MediaRecorder || !globalThis.document)
    throw error('이 브라우저에서 영상 저장을 지원하지 않아요.')
  if (!audio?.size || !Array.isArray(lines) || lines.length !== 4 || !Number.isFinite(seconds) || seconds < 0)
    throw new TypeError('녹음 파일, 주문 네 줄과 기록이 필요해요.')
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx || !canvas.captureStream) throw error('브라우저에서 영상 캡처를 지원하지 않아요.')
  const ac = new Context()
  let video, out, source, recorder, tick, hidden = false
  const interrupted = () => error('화면을 켜 둔 상태에서 영상을 다시 만들어 주세요.', 'AbortError')
  function leave() {
    if (!document.hidden) return
    hidden = true
    recorder?.abort(interrupted())
  }
  document.addEventListener('visibilitychange', leave)
  try {
    // Resume during the export button's user gesture. Never connect to ac.destination.
    if (ac.state !== 'running') await ac.resume()
    const buffer = await ac.decodeAudioData(await audio.arrayBuffer())
    if (!buffer.duration) throw error('재생할 수 있는 녹음이 없어요.', 'NotReadableError')
    if (hidden || document.hidden) throw interrupted()
    const draw = poster(ctx, { lines, label, seconds, ok, week }, waveform(buffer))
    draw(0, false)
    video = canvas.captureStream(FPS)
    out = ac.createMediaStreamDestination()
    source = ac.createBufferSource()
    source.buffer = buffer
    source.connect(out)
    const stream = new MediaStream([...video.getVideoTracks(), ...out.stream.getAudioTracks()])
    if (!stream.getVideoTracks().length || !stream.getAudioTracks().length)
      throw error('영상에 음성을 담을 수 없어요.')
    recorder = session(stream, true)
    onProgress?.(0)
    recorder.start()
    const start = ac.currentTime
    const duration = buffer.duration + 1
    const deadline = performance.now() + duration * 1000 + 5000
    source.start(start)
    draw(0, false)
    tick = setInterval(() => {
      try {
        if (performance.now() > deadline || hidden) throw interrupted()
        const t = ac.currentTime - start
        draw(Math.min(1, t / buffer.duration), t >= buffer.duration)
        if (t >= duration) {
          clearInterval(tick)
          recorder.stop()
        } else onProgress?.(Math.min(0.99, t / duration))
      } catch (e) { recorder.abort(e) }
    }, 1000 / FPS)
    const blob = await recorder.done
    onProgress?.(1)
    return { blob, ext: blob.type.includes('mp4') ? 'mp4' : 'webm' }
  } finally {
    clearInterval(tick)
    document.removeEventListener('visibilitychange', leave)
    recorder?.abort()
    try { source?.stop() } catch {}
    source?.disconnect()
    release(video)
    release(out?.stream)
    await ac.close().catch(() => {})
  }
}
