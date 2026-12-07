import { timeDilationFactor, type PhotonOutcome } from '../physics/relativity'

export class RelativityAudio {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private filter: BiquadFilterNode | null = null
  private drones: OscillatorNode[] = []
  private nodes: AudioNode[] = []
  private voices = new Map<OscillatorNode, GainNode>()
  private timer = 0
  private lastTick = 0
  private phase = 0
  private clockRate = 1
  private gravity = 1

  // Se llama desde el gesto de activación. El constructor no abre dispositivos.
  async enable(): Promise<boolean> {
    if (typeof window === 'undefined') return false
    const Context =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Context) return false
    try {
      const ctx = (this.context ??= new Context())
      if (!this.master) {
        const master = (this.master = ctx.createGain())
        const filter = (this.filter = ctx.createBiquadFilter())
        this.nodes.push(filter, master)
        master.gain.value = 0
        master.connect(ctx.destination)
        filter.type = 'lowpass'
        filter.frequency.value = 800
        filter.Q.value = 0.55
        filter.connect(master)
        for (const [multiple, level, shape] of [
          [1, 0.26, 'sine'],
          [2, 0.115, 'triangle'],
          [4, 0.045, 'sine'],
        ] as const) {
          const wave = ctx.createOscillator(),
            gain = ctx.createGain()
          this.drones.push(wave)
          this.nodes.push(wave, gain)
          wave.type = shape
          wave.frequency.value = 55 * multiple
          gain.gain.value = level
          wave.connect(gain).connect(filter)
          wave.start()
        }
      }
      if (ctx.state !== 'running') await ctx.resume()
      if (ctx !== this.context || ctx.state !== 'running') return false
      this.master!.gain.setTargetAtTime(0.38, ctx.currentTime, 0.06)
      this.lastTick = ctx.currentTime
      if (!this.timer) this.timer = window.setInterval(this.tick, 50)
      return true
    } catch {
      this.dispose()
      return false
    }
  }

  update(radius: number, spin: number, properRate?: number, paused = false) {
    const ctx = this.context
    if (!ctx || !this.filter) return
    this.gravity = timeDilationFactor(radius)
    this.clockRate = paused ? 0 : (properRate ?? this.gravity)
    const now = ctx.currentTime
    const fundamental = 55 * this.gravity
    for (let i = 0; i < this.drones.length; i++) {
      this.drones[i].frequency.setTargetAtTime(fundamental * 2 ** i, now, 0.12)
    }
    this.drones[2].detune.setTargetAtTime(19 * spin, now, 0.18)
    this.filter.frequency.setTargetAtTime(85 + 760 * this.gravity, now, 0.14)
  }

  private tick = () => {
    const ctx = this.context
    if (!ctx || ctx.state !== 'running') return
    const delta = ctx.currentTime - this.lastTick
    this.lastTick = ctx.currentTime
    this.phase += delta * this.clockRate
    if (this.phase < 1) return
    this.phase %= 1
    if (document.hidden || this.clockRate === 0) return
    const pitch = 700 + 540 * this.gravity
    this.tone(pitch, pitch * 0.99, 0.14, 0.065)
    this.tone(pitch * 2.68, pitch * 2.65, 0.08, 0.023)
  }

  private tone(from: number, to: number, duration: number, level: number, delay = 0) {
    const ctx = this.context
    if (!ctx || !this.master || ctx.state !== 'running') return
    const wave = ctx.createOscillator(),
      envelope = ctx.createGain()
    const start = ctx.currentTime + delay,
      end = start + duration
    wave.frequency.setValueAtTime(from, start)
    wave.frequency.exponentialRampToValueAtTime(to, end)
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(level, start + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, end)
    wave.connect(envelope).connect(this.master)
    this.voices.set(wave, envelope)
    wave.onended = () => {
      wave.disconnect()
      envelope.disconnect()
      this.voices.delete(wave)
    }
    wave.start(start)
    wave.stop(end + 0.01)
  }
  playPhotonCue(outcome: PhotonOutcome) {
    const pitch = { captured: 135, 'photon-ring': 740, deflected: 1020 }[outcome]
    this.tone(510, pitch, 0.23, 0.15)
    if (outcome === 'photon-ring') this.tone(1100, 1040, 0.28, 0.055, 0.09)
  }
  playProbeCue() {
    this.tone(108, 220, 0.32, 0.18)
    this.tone(330, 495, 0.22, 0.085, 0.1)
  }
  dispose() {
    if (this.timer) window.clearInterval(this.timer)
    this.timer = this.phase = 0
    for (const [wave, envelope] of this.voices) {
      wave.onended = null
      wave.stop()
      wave.disconnect()
      envelope.disconnect()
    }
    this.voices.clear()
    this.drones.forEach((wave) => wave.stop())
    this.nodes.forEach((node) => node.disconnect())
    this.drones = []
    this.nodes = []
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {})
    this.context = this.master = this.filter = null
  }
}
