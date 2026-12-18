import { AnimationMixer, LoopOnce, LoopRepeat } from 'three'

// GLTFLoader returns clips in document order. Reading by index keeps the
// playback hint attached to its clip even when a loader sanitizes its name.
export class Playback {
  constructor(root, clips, definitions) {
    this.mixer = new AnimationMixer(root)
    this.clips = clips
    this.once = new Set(clips.filter((_, i) => definitions?.[i]?.extras?.loop === false))
  }

  select(name) {
    this.mixer.stopAllAction()
    this.clip = this.clips.find((clip) => clip.name === name) || this.clips[0]
    this.single = this.once.has(this.clip)
    this.action = this.mixer.clipAction(this.clip)
    this.action.clampWhenFinished = this.single
    this.action.setLoop(this.single ? LoopOnce : LoopRepeat, this.single ? 1 : Infinity)
    this.seek(0)
  }

  get ended() {
    return this.single && this.action.paused
  }

  seek(seconds) {
    // A clamped clip pauses itself on the last frame. Reset the action before
    // seeking so framing and replay can both move away from that pose.
    this.action.reset().play()
    this.mixer.setTime(seconds)
  }

  sample(collect) {
    const time = this.action.time
    try {
      // Include both endpoints for a one-shot and skip the duplicate for a loop.
      for (let i = 0; i < 13; i++) {
        this.seek((this.clip.duration * i) / (this.single ? 12 : 13))
        collect()
      }
    } finally {
      this.seek(time)
    }
  }

  update(delta) {
    if (!this.ended) this.mixer.update(delta)
  }

  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mixer.getRoot())
  }
}
