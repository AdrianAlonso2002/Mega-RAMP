import * as THREE from "three";
import { type BallFinish } from "../features/rewards/Medals";
import { BALL_FINISH_APPEARANCE } from "../features/rewards/BallAppearance";

/** A tapered, curved wake built from one fixed tube. No allocations in update. */
export class SpeedTrail {
  private readonly rings = 24;
  private readonly sides = 10;
  private readonly duration = 0.24;
  private readonly capacity = this.rings - 1;
  private readonly positions = new Float32Array(this.rings * this.sides * 3);
  private readonly normals = new Float32Array(this.positions.length);
  private readonly alpha = new Float32Array(this.rings * this.sides);
  private readonly history = new Float32Array(this.capacity * 3);
  private readonly ages = new Float32Array(this.capacity);
  private readonly cosine = new Float32Array(this.sides);
  private readonly sine = new Float32Array(this.sides);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly tint = new THREE.Color(0xffffff);
  private readonly accentTint = new THREE.Color(0xffffff);
  private readonly finishSheen = { value: 0 };
  private readonly finishOpacity = { value: 0.2 };
  private readonly material = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: this.tint },
      accentTint: { value: this.accentTint },
      finishSheen: this.finishSheen,
      opacity: this.finishOpacity,
    },
    vertexShader: `attribute float trailAlpha;
      varying float wakeAlpha;varying vec3 wakeNormal,wakeView;
      void main(){vec4 view=modelViewMatrix*vec4(position,1.0);
        wakeAlpha=trailAlpha;wakeNormal=normalMatrix*normal;wakeView=-view.xyz;
        gl_Position=projectionMatrix*view;}`,
    fragmentShader: `uniform vec3 tint,accentTint;uniform float finishSheen,opacity;
      varying float wakeAlpha;varying vec3 wakeNormal,wakeView;
      void main(){float facing=abs(dot(normalize(wakeNormal),normalize(wakeView)));
        float softSurface=.25+.75*pow(clamp(facing,0.0,1.0),.6);
        float edgeSheen=pow(1.0-clamp(facing,0.0,1.0),2.0)*finishSheen;
        vec3 finishTint=mix(tint,accentTint,edgeSheen);
        gl_FragColor=vec4(finishTint,opacity*wakeAlpha*softSurface);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  readonly object: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly previous = new THREE.Vector3();
  private readonly direction = new THREE.Vector3(0, 0, -1);
  private readonly head = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly neighbor = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly headSide = new THREE.Vector3(1, 0, 0);
  private readonly side = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private write = 0;
  private filled = 0;
  private clock = 0;
  private strength = 0;
  private initialized = false;
  private finish: BallFinish = "clear";

  constructor() {
    for (let i = 0; i < this.sides; i++) {
      this.cosine[i] = Math.cos((i * Math.PI * 2) / this.sides);
      this.sine[i] = Math.sin((i * Math.PI * 2) / this.sides);
    }
    const indices = new Uint16Array((this.rings - 1) * this.sides * 6);
    let offset = 0;
    for (let ring = 0; ring < this.rings - 1; ring++)
      for (let side = 0; side < this.sides; side++) {
        const a = ring * this.sides + side,
          b = (ring + 1) * this.sides + side,
          next = (side + 1) % this.sides;
        indices[offset++] = a;
        indices[offset++] = ring * this.sides + next;
        indices[offset++] = (ring + 1) * this.sides + next;
        indices[offset++] = a;
        indices[offset++] = (ring + 1) * this.sides + next;
        indices[offset++] = b;
      }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.geometry.setAttribute(
      "normal",
      new THREE.BufferAttribute(this.normals, 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.geometry.setAttribute(
      "trailAlpha",
      new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage),
    );
    this.material.userData.graphicsNoColorGrade = true;
    this.object = new THREE.Mesh(this.geometry, this.material);
    this.object.name = "ball-speed-wake";
    this.object.frustumCulled = false;
    this.object.renderOrder = 19;
    this.object.visible = false;
  }
  setFinish(finish: BallFinish): void {
    if (finish === this.finish) return;
    this.finish = finish;
    const appearance = BALL_FINISH_APPEARANCE[finish];
    this.tint.set(appearance.tint);
    this.accentTint.set(appearance.trailAccent);
    this.finishSheen.value = appearance.trailSheen;
    this.finishOpacity.value = appearance.trailOpacity;
  }
  reset(): void {
    this.filled = 0;
    this.write = 0;
    this.clock = 0;
    this.strength = 0;
    this.initialized = false;
    this.object.visible = false;
  }
  private sample(ring: number, target: THREE.Vector3): void {
    if (ring === 0) {
      target.copy(this.head);
      return;
    }
    const index =
      (this.write - Math.min(ring, this.filled) + this.capacity) %
      this.capacity;
    target.fromArray(this.history, index * 3);
  }
  private perpendicular(side: THREE.Vector3, tangent: THREE.Vector3): void {
    side.addScaledVector(tangent, -side.dot(tangent));
    if (side.lengthSq() < 1e-6) {
      if (Math.abs(tangent.y) < 0.9) side.set(-tangent.z, 0, tangent.x);
      else side.set(0, tangent.z, -tangent.y);
    }
    side.normalize();
  }
  update(
    delta: number,
    position: THREE.Vector3,
    speed: number,
    airborne: boolean,
    intensity: number,
    ballRadius = 0.75,
  ): void {
    if (delta <= 0) return;
    if (
      !this.initialized ||
      delta > this.duration ||
      this.previous.distanceToSquared(position) > 64
    ) {
      this.reset();
      this.previous.copy(position);
      this.initialized = true;
      return;
    }
    const distance = this.previous.distanceToSquared(position);
    if (distance > 1e-8)
      this.direction.subVectors(position, this.previous).normalize();
    const active =
      intensity > 0.3 &&
      (speed > 12 || (airborne && speed > 5)) &&
      distance > 0.0001;
    for (let i = 0; i < this.capacity; i++) this.ages[i] += delta;
    const rear = ballRadius * 0.28;
    this.head.copy(position).addScaledVector(this.direction, -rear);
    if (active) {
      const interval = this.duration / (this.rings - 2);
      for (let time = interval - this.clock; time <= delta; time += interval) {
        const t = time / delta,
          index = this.write * 3;
        this.history[index] =
          this.previous.x +
          (position.x - this.previous.x) * t -
          this.direction.x * rear;
        this.history[index + 1] =
          this.previous.y +
          (position.y - this.previous.y) * t -
          this.direction.y * rear;
        this.history[index + 2] =
          this.previous.z +
          (position.z - this.previous.z) * t -
          this.direction.z * rear;
        this.ages[this.write] = delta - time;
        this.write = (this.write + 1) % this.capacity;
        this.filled = Math.min(this.capacity, this.filled + 1);
      }
      this.clock = (this.clock + delta) % interval;
      this.strength = Math.min(1, this.strength + delta * 10);
    } else {
      this.clock = 0;
      this.strength = Math.max(0, this.strength - delta / this.duration);
    }
    this.previous.copy(position);
    this.object.visible =
      intensity > 0.3 && this.filled >= 2 && this.strength > 0;
    if (!this.object.visible) return;
    this.tangent.copy(this.direction).negate();
    this.perpendicular(this.headSide, this.tangent);
    this.side.copy(this.headSide);
    for (let ring = 0; ring < this.rings; ring++) {
      this.sample(ring, this.center);
      if (ring < this.filled) {
        this.sample(ring + 1, this.neighbor);
        this.tangent.subVectors(this.neighbor, this.center);
        if (this.tangent.lengthSq() < 1e-8)
          this.tangent.copy(this.direction).negate();
        else this.tangent.normalize();
      }
      this.perpendicular(this.side, this.tangent);
      this.up.crossVectors(this.tangent, this.side).normalize();
      const index =
        (this.write - Math.min(ring, this.filled) + this.capacity) %
        this.capacity;
      const age = ring === 0 ? 0 : this.ages[index];
      const progress = Math.min(
        1,
        Math.max(ring / this.filled, age / this.duration),
      );
      const width = ballRadius * 0.92 * Math.pow(1 - progress, 1.25);
      const fade = Math.pow(1 - progress, 0.8) * this.strength * intensity;
      for (let side = 0; side < this.sides; side++) {
        const vertex = ring * this.sides + side,
          offset = vertex * 3,
          c = this.cosine[side],
          s = this.sine[side];
        const nx = this.side.x * c + this.up.x * s,
          ny = this.side.y * c + this.up.y * s,
          nz = this.side.z * c + this.up.z * s;
        this.positions[offset] = this.center.x + nx * width;
        this.positions[offset + 1] = this.center.y + ny * width;
        this.positions[offset + 2] = this.center.z + nz * width;
        this.normals[offset] = nx;
        this.normals[offset + 1] = ny;
        this.normals[offset + 2] = nz;
        this.alpha[vertex] = fade;
      }
    }
    this.geometry.getAttribute("position").needsUpdate = true;
    this.geometry.getAttribute("normal").needsUpdate = true;
    this.geometry.getAttribute("trailAlpha").needsUpdate = true;
  }
  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.object.removeFromParent();
  }
}
