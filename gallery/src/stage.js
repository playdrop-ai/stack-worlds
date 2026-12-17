import {
  AnimationMixer,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  OrthographicCamera,
  PCFSoftShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const rad = (deg) => (deg * Math.PI) / 180
const Y = new Vector3(0, 1, 0)
const dir = (yaw, pitch) =>
  new Vector3(
    Math.sin(rad(yaw)) * Math.cos(rad(pitch)),
    Math.sin(rad(pitch)),
    Math.cos(rad(yaw)) * Math.cos(rad(pitch)),
  )
function release(model) {
  const used = new Set()
  model.traverse((child) => {
    if (!child.isMesh) return
    child.geometry.dispose()
    for (const mat of [child.material].flat()) {
      if (used.has(mat)) continue
      used.add(mat)
      mat.map?.source?.data?.close?.()
      mat.map?.dispose()
      mat.dispose()
    }
  })
}

// fit() samples projected vertices over a whole movement cycle. A peacock
// can open its train without clipping, even on the narrowest screen.
function project(mesh, vp, box, point, matrix) {
  matrix.multiplyMatrices(vp, mesh.matrixWorld)
  // Geometry in an articulated piece never deforms. Visit each unique
  // vertex without allocating a separate list of transformed positions.
  const a = mesh.geometry.attributes.position
  const step = Math.max(1, Math.floor(a.count / 150000))
  for (let i = 0; i < a.count; i += step) {
    point.fromBufferAttribute(a, i).applyMatrix4(matrix)
    box.expandByPoint(point)
  }
}

export class Stage {
  constructor(host) {
    this.host = host
    this.generation = 0
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 60)
    this.scene = new Scene()
    this.loader = new GLTFLoader()
    this.renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    })
    host.append(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    this.renderer.setClearColor(0x000000, 0)
    const narrow = matchMedia('(pointer: coarse)').matches
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    const hemi = new HemisphereLight(0xf1f8ff, 0xffe5d4, 1.39)
    const sun = (this.sun = new DirectionalLight(0xfff1d4, 2.53))
    sun.castShadow = true
    const size = narrow ? 768 : 1536
    sun.shadow.mapSize.set(size, size)
    Object.assign(sun.shadow.camera, {
      near: 0.05,
      far: 15,
      left: -1.45,
      right: 1.45,
      top: 1.45,
      bottom: -1.45,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00018
    sun.shadow.normalBias = 0.0023
    const rim = (this.rim = new DirectionalLight(0xc4e3ff, 1.13))
    const fill = (this.fill = new DirectionalLight(0xf0fcff, 0.59))
    this.scene.add(hemi, sun, rim, fill)
    this.frame = new Group()
    this.scene.add(this.frame)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    Object.assign(this.controls, {
      minZoom: 0.5,
      maxZoom: 6,
      minPolarAngle: 0.04,
      maxPolarAngle: Math.PI - 0.04,
      zoomSpeed: 0.74,
      rotateSpeed: 0.59,
      enablePan: false,
    })
    this.controls.addEventListener('start', () => {
      this.manual = true
      this.onSpinStop?.()
    })
    this.controls.addEventListener('change', () => this.paint())
    this.visible = true
    this.host.addEventListener('keydown', (e) => this.key(e))
    this.spin = false
    this.play = true
    this.tick = 0
    this.inView = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      this.last = 0
      if (this.visible) this.paint()
    })
    this.inView.observe(host)
    document.addEventListener('visibilitychange', () => {
      this.last = 0
      if (!document.hidden) this.paint()
    })
    this.resizer = new ResizeObserver(() => this.resize())
    this.resizer.observe(host)
    this.resize()
  }
  key(e) {
    if (!this.model || e.altKey || e.metaKey || e.ctrlKey) return
    let key = e.key
    if (
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '-', '+', '=', 'Home', '0'].includes(key)
    )
      return
    e.preventDefault()
    if (key === 'Home' || key === '0') return this.fit()
    this.manual = true
    this.onSpinStop?.()
    if (key === '-' || key === '+' || key === '=') {
      this.camera.zoom = Math.max(
        0.5,
        Math.min(6, this.camera.zoom * (key === '-' ? 1 / 1.2 : 1.2)),
      )
      this.camera.updateProjectionMatrix()
    } else {
      const d = this.camera.position.clone().sub(this.controls.target)
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        const polar = Math.acos(d.y / d.length())
        const a = Math.min(
          Math.PI - 0.05,
          Math.max(0.05, polar + (key === 'ArrowUp' ? -0.16 : 0.16)),
        )
        d.setFromSphericalCoords(d.length(), a, Math.atan2(d.x, d.z))
      } else d.applyAxisAngle(Y, key === 'ArrowLeft' ? -0.22 : 0.22)
      this.camera.position.copy(this.controls.target).add(d)
    }
    this.controls.update()
    this.paint()
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt(2400000 / (w * h))))
    this.renderer.setSize(w, h, false)
    if (!this.manual && this.model) this.refit()
    else this.resizeCamera()
    this.paint()
  }
  resizeCamera() {
    const aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight)
    const scale = this.scale || 1
    Object.assign(this.camera, {
      top: scale,
      bottom: -scale,
      left: -scale * aspect,
      right: scale * aspect,
    })
    this.camera.updateProjectionMatrix()
  }
  clear() {
    ++this.generation
    this.renderer.domElement.hidden = true
    this.clips = []
    this.maps = []
    if (this.model) {
      this.mixer?.stopAllAction()
      this.mixer?.uncacheRoot(this.model)
      this.frame.remove(this.model)
      release(this.model)
      this.mixer = null
      this.model = null
    }
  }
  async open(data, row, clip) {
    this.clear()
    const generation = this.generation
    const { scene, animations, parser } = await this.loader.parseAsync(data, '')
    if (generation !== this.generation) {
      release(scene)
      return
    }
    this.row = row
    this.model = scene
    scene.traverse((c) => {
      if (!c.isMesh) return
      c.castShadow = true
      c.receiveShadow = true
      c.material.metalness = 0
      c.material.roughness = 0.93
      c.material.emissive = new Color(0x161624)
      c.material.emissiveIntensity = 0.08
      const texture = c.material.map
      const ref = parser.associations.get(texture)?.textures
      if (texture && ref != null && !this.maps.some((item) => item.texture === texture)) {
        const index = parser.json.textures[ref].source
        this.maps.push({
          index,
          texture,
          image: texture.image,
          apply: (source) => {
            texture.image = source
            texture.needsUpdate = true
          },
        })
      }
    })
    // Measure in the imported scene’s own space. The frame still carries the
    // previous model’s transform until its replacement is centered below.
    const box = new Box3().setFromObject(scene, true)
    this.frame.add(scene)
    const greatest = Math.max(...box.getSize(new Vector3()).toArray())
    const factor = 1.45 / Math.max(1e-6, greatest)
    this.frame.scale.setScalar(factor)
    this.frame.position.copy(box.getCenter(new Vector3())).multiplyScalar(-factor)
    this.clips = animations
    this.mixer = animations.length ? new AnimationMixer(scene) : null
    this.manual = false
    this.setClip(clip)
    this.renderer.domElement.hidden = false
    this.paint()
  }
  setClip(name) {
    this.clip = this.clips.find((x) => x.name === name) || this.clips[0]
    if (this.mixer) {
      this.mixer.stopAllAction()
      this.mixer.clipAction(this.clip).reset().play()
      this.mixer.setTime(0)
    }
    if (!this.manual) this.fit()
    else this.paint()
  }
  fit() {
    if (!this.model) return
    const { row } = this
    this.manual = false
    this.camera.zoom = 1
    const yaw = row.yaw ?? (row.kind === 'building' ? 35 : row.id.startsWith('streets/') ? 44 : -38)
    const pitch = row.pitch ?? (row.size[2] <= 4 ? 51 : 26)
    const eye = dir(yaw, pitch)
    this.sun.position.copy(dir(yaw - 54, 55)).multiplyScalar(5)
    this.rim.position.copy(dir(yaw + 136, 33)).multiplyScalar(5)
    this.fill.position.copy(dir(yaw + 33, 16)).multiplyScalar(4)
    this.camera.position.copy(eye).multiplyScalar(5)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateMatrixWorld(true)
    const vp = this.camera.matrixWorldInverse
    const bounds = new Box3(),
      point = new Vector3(),
      matrix = new Matrix4()
    const t = this.mixer?.time ?? 0
    const count = this.clip ? 13 : 1
    for (let i = 0; i < count; i++) {
      if (this.clip) this.mixer.setTime((this.clip.duration * i) / count)
      this.frame.updateMatrixWorld(true)
      this.model.traverse((c) => {
        if (c.isMesh) project(c, vp, bounds, point, matrix)
      })
    }
    if (this.clip) this.mixer.setTime(t)
    this.center = bounds.getCenter(new Vector3()).applyMatrix4(this.camera.matrixWorld)
    this.span = bounds.getSize(new Vector3())
    this.eye = eye
    this.refit()
    this.renderer.shadowMap.needsUpdate = true
    this.paint()
  }
  refit() {
    if (!this.span) return
    const w = this.host.clientWidth,
      h = this.host.clientHeight
    const aspect = w / Math.max(1, h)
    const { x, y } = this.span
    const fit = Math.min(0.87, 1 - Math.min(73 / h, 0.21))
    this.scale = 0.5 * Math.max(x / (aspect * 0.91), y / fit)
    // The transport controls need a little clearance at the bottom.
    const bias = this.camera.up
      .clone()
      .applyQuaternion(this.camera.quaternion)
      .multiplyScalar(0.018 * this.scale)
    const target = this.center.clone().sub(bias)
    this.camera.position.copy(this.eye).multiplyScalar(5).add(target)
    this.controls.target.copy(target)
    this.resizeCamera()
    this.controls.update()
  }
  setSpin(active) {
    this.spin = active
    if (active) this.manual = true
    this.paint()
  }
  setPlay(active) {
    this.play = active
    this.last = 0
    this.paint()
  }
  paint() {
    if (!this.tick && this.visible && !document.hidden && this.model)
      this.tick = requestAnimationFrame((now) => this.render(now))
  }
  render(now) {
    this.tick = 0
    if (!this.model || !this.visible || document.hidden) return
    const moving = this.play && this.mixer
    // Bound sustained GPU work. Input and stills are drawn on demand.
    if ((this.spin || moving) && this.last && now - this.last < 1000 / 36) {
      this.paint()
      return
    }
    const step = this.last ? Math.min(0.09, (now - this.last) / 1000) : 0
    this.last = now
    if (moving) {
      this.mixer.update(step)
      this.renderer.shadowMap.needsUpdate = true
    }
    if (this.spin) {
      const t = this.controls.target
      this.camera.position
        .sub(t)
        .applyAxisAngle(Y, step * 0.34)
        .add(t)
      this.controls.update()
    }
    this.renderer.render(this.scene, this.camera)
    if (moving || this.spin) this.paint()
  }
}
