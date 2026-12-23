import * as THREE from 'three';
import { bakedMaterial } from '../objects/baked.js';
import { detail } from '../core/lod.js';
import { Water } from '../objects/water.js';
import { Motes } from '../objects/motes.js';
import { Beads } from '../objects/beads.js';
import ports from '../objects/chamber_ports.json';
import { smooth, lerp } from '../core/math.js';

const LEVEL = -1.72, HULL = { y: 2.0 };

/** The studio's machine, standing in the flooded engine room of a submarine. Beads pour out of it and gather into the S; their colour is the
 *  strongest light in the room. Portholes down both sides glow with the sea outside. */
export class Chamber {
  constructor(A, q) {
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.3, 60); this.scene = new THREE.Scene(); this.world = new THREE.Group(); this.scene.add(this.world);
    this.mat = bakedMaterial(A, { map: A.chamberLight, limits: [2.2, 1.8, 1.8], water: LEVEL, fog: 0.04, fogColor: '#04080b' });
    const hall = this.hall = new THREE.Mesh(A.chamber, this.mat); hall.frustumCulled = false; this.beads = new Beads(A, q.beads);
    // the porthole glass: lit from outside by the sea, a little darker where the glass is thickest
    const glass = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uC: { value: new THREE.Color(0.25, 0.6, 0.85) }, tNoise: { value: A.noise } },
      vertexShader: `varying vec2 vQ;varying vec3 vW;void main(){vQ=position.xy;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec2 vQ;varying vec3 vW;uniform float uTime;uniform vec3 uC;uniform sampler2D tNoise;void main(){float r=length(vQ)/.36;float n=texture2D(tNoise,vQ*1.4+vW.xz*.05+uTime*.02).x;
        float caust=pow(max(1.-abs(texture2D(tNoise,vQ*.9+vec2(uTime*.03,0.)).y-texture2D(tNoise,vQ*1.1-vec2(0.,uTime*.025)).x)*3.,0.),4.);
        gl_FragColor=vec4(uC*(.55+.5*n+caust*.8)*(1.-.45*r*r),1.);}` });
    this.ports = ports.map(([x, y, z], i) => {
      const big = Math.abs(z - -8.6) < 0.3, m = new THREE.Mesh(new THREE.CircleGeometry(big ? 0.5 : 0.35, 48), glass); m.position.set(x, y, z);
      if (big) m.lookAt(x, y, z + 1); else m.lookAt(0, HULL.y, z); return m;
    });
    this.motes = new Motes(q.motes, [8, 6, 8]); this.water = new Water(A, LEVEL);
    this.world.add(hall, this.beads.points, this.motes.mesh, ...this.ports); this.scene.add(this.water.mesh);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); this.hit = new THREE.Vector3();
  }
  layout(ctx) { const tall = (this.tall = ctx.aspect < 0.95); this.cam.aspect = ctx.aspect; this.cam.fov = tall ? 46 : 30; this.cam.updateProjectionMatrix(); }
  at(ndc) { this.ray.setFromCamera(ndc, this.cam); return this.ray.ray.intersectPlane(this.plane, this.hit); }
  /** A press scatters the letter; it finds its shape again. */
  poke(ndc) { const h = this.at(ndc); if (h) this.beads.burst(h.x, h.y); }

  /** p: 0..1 through the section. */
  update(ctx, { p }) {
    const t = ctx.time, c = this.cam, d = this.tall ? 10.8 : 9.4, a = smooth(0.0, 0.4, p), b = smooth(0.68, 1, p);
    const y = lerp(lerp(2.9, 0.5, a), -1.28, b), z = lerp(lerp(d + 1.6, d - 1.4, a), d - 2.2, b);
    c.position.set(ctx.soft.x * 0.5 + Math.sin(t * 0.11) * 0.12, y + ctx.soft.y * 0.16, z); c.lookAt(0, lerp(lerp(1.5, 0.42, a), 0.35, b), 0); c.updateMatrixWorld();
    const on = smooth(0.06, 0.42, p); this.beads.update(ctx, on, ctx.overUI ? null : this.at(ctx.ndc));
    const u = this.mat.uniforms, breathe = 1 + 0.05 * Math.sin(t * 1.3) + 0.04 * Math.sin(t * 2.9);
    detail(this.hall.geometry, ctx.lite); u.uTime.value = t; u.uCheap.value = u.uLite.value = ctx.lite; u.uA.value.setRGB(0.42, 0.72, 1.0).multiplyScalar(lerp(1.4, 0.9, on)); u.uB.value.copy(this.beads.glow).multiplyScalar(4.4 * on * breathe); u.uC.value.setRGB(1, 0.78, 0.52).multiplyScalar(0.9 * smooth(0.02, 0.2, p) * lerp(1, 0.55, on)); u.uEnvTurn.value = ctx.soft.x * 0.02;
    this.ports[0].material.uniforms.uTime.value = t; this.motes.update(ctx, p, c.position.z);
  }
  render(ctx, stage, target) {
    this.water.reflect(ctx, this.scene, this.world, this.cam);
    stage.world(ctx.gl, this.scene, this.cam, target, { focus: this.cam.position.z - 0.1, aperture: 0.03, max: 0.009 });
  }
}
