
import "./style.css";

import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/* ===== DOM ===== */
const images = ["img/1.jpg","img/2.jpg","img/3.jpg","img/4.jpg"];
let imgIndex = 0;

const app = document.getElementById("app");
const card = document.createElement("div");
card.className = "card";
card.innerHTML = `<div class="photo"><img id="photo" src="${images[0]}" alt="photo"></div>`;
app.appendChild(card);

const hint = document.createElement("div");
hint.className = "hint";
hint.textContent = "Vite + Three.js (local): mượt hơn • Click/chạm để nhảy bước.";
app.appendChild(hint);

const imgEl = card.querySelector("#photo");

function showCard(show){ card.classList.toggle("show", !!show); }
function setPhoto(i){
  imgEl.style.opacity = "0";
  setTimeout(()=>{
    imgEl.src = images[i];
    imgEl.onload = ()=> (imgEl.style.opacity = "1");
  }, 260);

}

/* ===== Timeline ===== */
const HOLD_TREE_MS   = 900;
const BURST_OUT_MS   = 720;
const HOLD_PHOTO_MS  = 1900;
const BURST_NEXT_MS  = 650;
const RETURN_TREE_MS = 1000;

const State = { TREE:"TREE", BURST_OUT:"BURST_OUT", PHOTO:"PHOTO", BURST_NEXT:"BURST_NEXT", RETURN_TREE:"RETURN_TREE" };
let state = State.TREE, stateT = 0;
let treeSpin = 0;

/* ===== Renderer/Scene ===== */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 0.01, 100);
camera.position.set(0,0,3.2);

/* Bloom */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.0, 0.25, 0.08);
composer.addPass(bloom);

/* ===== Tree target builder ===== */
function buildTreeTargets(count){
  const targets = new Float32Array(count*3);
  const colors  = new Float32Array(count*3);

  function insideTree(x,y){
    const yy = (y+1)/2; // 0..1
    const halfWidth = 0.10 + yy*0.55;
    if(Math.abs(x) > halfWidth) return false;
    if(yy < 0.05 || yy > 0.92) return false;

    // scallop cuts
    for(let i=0;i<6;i++){
      const ly = 0.18 + i*0.11;
      const dy = Math.abs(yy - ly);
      if(dy < 0.045){
        const notch = 0.18 + i*0.05;
        if(Math.abs(x) < notch) return false;
      }
    }
    return true;
  }

  let filled = 0, tries = 0;
  while(filled < count && tries < count*80){
    tries++;
    const x = (Math.random()*2-1);
    const y = (Math.random()*2-1);
    if(!insideTree(x,y)) continue;

    const px = x * 0.85;
    const py = (y * 0.95) + 0.35;
    const pz = (Math.random()*2-1) * 0.14;

    const i3 = filled*3;
    targets[i3+0]=px; targets[i3+1]=py; targets[i3+2]=pz;

    const isRed = Math.random() < 0.11;
    const col = new THREE.Color();
    if(isRed) col.setHSL(0.98, 1.0, 0.62);
    else col.setHSL(0.12 + Math.random()*0.06, 1.0, 0.62 + Math.random()*0.10);
    colors[i3+0]=col.r; colors[i3+1]=col.g; colors[i3+2]=col.b;

    filled++;
  }

  // topper diamond
  for(let k=0;k<Math.min(120, count);k++){
    const i = (k*97) % count;
    const i3 = i*3;
    targets[i3+0] = (Math.random()*2-1)*0.06;
    targets[i3+1] = 1.10 + (Math.random()*2-1)*0.04;
    targets[i3+2] = (Math.random()*2-1)*0.04;
    const col = new THREE.Color().setHSL(0.12, 1.0, 0.72);
    colors[i3+0]=col.r; colors[i3+1]=col.g; colors[i3+2]=col.b;
  }

  // trunk sprinkle
  for(let k=0;k<Math.min(220, count);k++){
    const i = (k*131) % count;
    const i3 = i*3;
    targets[i3+0] = (Math.random()*2-1)*0.10;
    targets[i3+1] = -0.35 + (Math.random()*2-1)*0.08;
    targets[i3+2] = (Math.random()*2-1)*0.04;
  }

  return {targets, colors};
}

/* ===== Particles ===== */
const COUNT = Math.min(12000, Math.max(6000, Math.floor((innerWidth*innerHeight)/85)));
const {targets: treeTargets, colors: baseColors} = buildTreeTargets(COUNT);

const positions = new Float32Array(COUNT*3);
const velocities = new Float32Array(COUNT*3);
const targetA = new Float32Array(COUNT*3);
const sizes = new Float32Array(COUNT);

function resetToRing(i){
  const a = Math.random()*Math.PI*2;
  const r = 1.1 + Math.random()*0.6;
  const x = Math.cos(a)*r;
  const y = Math.sin(a)*r*0.75 + 0.45;
  const z = (Math.random()*2-1)*0.10;

  const i3=i*3;
  positions[i3+0]=x; positions[i3+1]=y; positions[i3+2]=z;
  velocities[i3+0]=(Math.random()-0.5)*0.25;
  velocities[i3+1]=(Math.random()-0.5)*0.25;
  velocities[i3+2]=(Math.random()-0.5)*0.12;
  sizes[i]= 2.0 + Math.random()*3.0;
}

for(let i=0;i<COUNT;i++){
  resetToRing(i);
  targetA[i*3+0]=treeTargets[i*3+0];
  targetA[i*3+1]=treeTargets[i*3+1];
  targetA[i*3+2]=treeTargets[i*3+2];
}

const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
geo.setAttribute("aColor", new THREE.BufferAttribute(baseColors, 3));
geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

const mat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uSizeScale: { value: 1.0 } },
  vertexShader: `
    uniform float uSizeScale;
    attribute vec3 aColor;
    attribute float aSize;

    varying vec3 vColor;
    varying float vAlpha;

    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);

      // depth shading based on local Z thickness
      float depth = clamp((position.z + 0.14) / 0.28, 0.0, 1.0); // 0..1
      vAlpha = mix(0.55, 1.0, depth);
      vColor = aColor * mix(0.78, 1.18, depth);

      float size = aSize * uSizeScale * (1.0 / max(0.35, -mv.z));
      gl_PointSize = size * mix(7.5, 11.0, depth);
      gl_Position = projectionMatrix * mv;
    }
  `,

  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;
    void main(){
      vec2 uv = gl_PointCoord.xy - 0.5;
      float d = length(uv);
      float a = smoothstep(0.5, 0.10, d);
      float core = smoothstep(0.25, 0.0, d);
      vec3 col = vColor * (0.85 + core*0.9);
      gl_FragColor = vec4(col, a * vAlpha);
    }
  `,

});

const points = new THREE.Points(geo, mat);
scene.add(points);

/* ===== Sparkle squares (TikTok-style) ===== */
const SPARKLE_COUNT = Math.min(1200, Math.max(700, Math.floor(COUNT * 0.10)));
const sparkleIdx = new Uint32Array(SPARKLE_COUNT);
for(let i=0;i<SPARKLE_COUNT;i++){
  const baseIdx = Math.floor((i / SPARKLE_COUNT) * COUNT);
  sparkleIdx[i] = (baseIdx + Math.floor(Math.random()*97)) % COUNT;
}
const sparklePos = new Float32Array(SPARKLE_COUNT*3);
const sparkleSeed = new Float32Array(SPARKLE_COUNT);
const sparkleSize = new Float32Array(SPARKLE_COUNT);
for(let i=0;i<SPARKLE_COUNT;i++){
  sparkleSeed[i] = Math.random()*1000;
  sparkleSize[i] = 0.8 + Math.random()*1.8;
}
const sparkleGeo = new THREE.BufferGeometry();
sparkleGeo.setAttribute("position", new THREE.BufferAttribute(sparklePos, 3));
sparkleGeo.setAttribute("aSeed", new THREE.BufferAttribute(sparkleSeed, 1));
sparkleGeo.setAttribute("aSize", new THREE.BufferAttribute(sparkleSize, 1));

const sparkleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uPower: { value: 1.0 } },
  vertexShader: `
    uniform float uTime;
    uniform float uPower;
    attribute float aSeed;
    attribute float aSize;
    varying float vTw;
    varying float vAng;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vTw = (0.35 + 0.65 * abs(sin(uTime*2.2 + aSeed))) * uPower;
      vAng = uTime*0.6 + aSeed*6.2831;
      float size = (7.0 + aSize*9.0) * vTw * (1.0 / max(0.55, -mv.z));
      gl_PointSize = size;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vTw;
    varying float vAng;
    void main(){
      vec2 uv = gl_PointCoord.xy - 0.5;
      float c = cos(vAng), s = sin(vAng);
      uv = mat2(c,-s,s,c) * uv;

      float d = max(abs(uv.x), abs(uv.y)); // square
      float core = smoothstep(0.26, 0.0, d);
      float glow = smoothstep(0.52, 0.22, d);

      float cross = smoothstep(0.06, 0.0, abs(uv.x)) * smoothstep(0.52, 0.30, abs(uv.y))
                  + smoothstep(0.06, 0.0, abs(uv.y)) * smoothstep(0.52, 0.30, abs(uv.x));
      cross *= 0.55;

      float a = (glow*0.55 + core*0.55 + cross) * vTw;
      vec3 col = vec3(1.0, 0.78, 0.35) * (0.55 + core*0.9) + vec3(1.0, 0.95, 0.80)*cross;
      gl_FragColor = vec4(col, a);
    }
  `,
});
const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
scene.add(sparkles);


/* ===== Targets ===== */
function setTargetsTree(){ targetA.set(treeTargets); }
function setTargetsOrbit(time){
  const cx = 0.0, cy = 0.35;
  const baseR = 0.65;
  for(let i=0;i<COUNT;i++){
    const a = (i/COUNT)*Math.PI*2 + time*0.9;
    const wob = Math.sin(i*0.05 + time*2.0) * 0.10;
    const r = baseR + wob;
    const x = cx + Math.cos(a)*r;
    const y = cy + Math.sin(a)*r*0.72;
    const z = Math.sin(a*2.0 + time) * 0.08;
    const i3=i*3;
    targetA[i3+0]=x; targetA[i3+1]=y; targetA[i3+2]=z;
  }
}
function explode(strength=1.0){
  const cx=0.0, cy=0.35, cz=0.0;
  for(let i=0;i<COUNT;i++){
    const i3=i*3;
    const dx = positions[i3+0]-cx;
    const dy = positions[i3+1]-cy;
    const dz = positions[i3+2]-cz;
    const len = Math.sqrt(dx*dx+dy*dy+dz*dz) || 1.0;
    const k = (0.8 + Math.random()*1.6) * strength;
    velocities[i3+0] += (dx/len)*k + (Math.random()-0.5)*0.7;
    velocities[i3+1] += (dy/len)*k + (Math.random()-0.5)*0.7;
    velocities[i3+2] += (dz/len)*k + (Math.random()-0.5)*0.35;
  }
}

/* ===== State machine ===== */
function goto(s){
  state = s; stateT = 0;
  if(state===State.TREE){
    showCard(false);
    setTargetsTree();
    bloom.strength = 0.45;
    bloom.threshold = 0.22;
  
    sparkleMat.uniforms.uPower.value = 0.95;
}
  if(state===State.BURST_OUT){
    showCard(false);
    explode(1.35);
    bloom.strength = 1.10;
    bloom.threshold = 0.10;
  
    sparkleMat.uniforms.uPower.value = 1.25;
}
  if(state===State.PHOTO){
    showCard(true);
    bloom.strength = 0.85;
    bloom.threshold = 0.12;
  
    sparkleMat.uniforms.uPower.value = 1.45;
}
  if(state===State.BURST_NEXT){
    showCard(false);
    explode(1.55);
    bloom.strength = 1.20;
    bloom.threshold = 0.10;
  
    sparkleMat.uniforms.uPower.value = 1.55;
}
  if(state===State.RETURN_TREE){
    showCard(false);
    explode(0.85);
    setTargetsTree();
    bloom.strength = 0.55;
    bloom.threshold = 0.18;
  
    sparkleMat.uniforms.uPower.value = 1.10;
}
}
function advance(){
  if(state===State.TREE) goto(State.BURST_OUT);
  else if(state===State.BURST_OUT) goto(State.PHOTO);
  else if(state===State.PHOTO){
    if(imgIndex < images.length-1) goto(State.BURST_NEXT);
    else goto(State.RETURN_TREE);
  } else if(state===State.BURST_NEXT) goto(State.PHOTO);
  else if(state===State.RETURN_TREE) goto(State.TREE);
}
window.addEventListener("pointerdown", advance);

goto(State.TREE);

/* ===== Animation loop ===== */
let last = performance.now();
function tick(now){
  const dt = Math.min(33, now-last);
  last = now;
  const time = now*0.001;
  sparkleMat.uniforms.uTime.value = time;

  stateT += dt;
  if(state===State.TREE && stateT>HOLD_TREE_MS){
    goto(State.BURST_OUT);
  } else if(state===State.BURST_OUT){
    setTargetsOrbit(time);
    if(stateT>BURST_OUT_MS){
      setPhoto(imgIndex);
      showCard(true);
      goto(State.PHOTO);
    }
  } else if(state===State.PHOTO){
    setTargetsOrbit(time);
    if(stateT>HOLD_PHOTO_MS){
      if(imgIndex < images.length-1) goto(State.BURST_NEXT);
      else goto(State.RETURN_TREE);
    }
  } else if(state===State.BURST_NEXT){
    setTargetsOrbit(time);
    if(stateT>BURST_NEXT_MS){
      imgIndex++;
      setPhoto(imgIndex);
      goto(State.PHOTO);
    }
  } else if(state===State.RETURN_TREE){
    if(stateT>RETURN_TREE_MS){
      imgIndex = 0;
      setPhoto(imgIndex);
      goto(State.TREE);
    }
  }

  // physics
  const swirl = (state===State.TREE || state===State.RETURN_TREE) ? 0.35 : 0.62;
  const pull  = (state===State.TREE) ? 2.8 : (state===State.PHOTO ? 3.2 : 2.0);

  for(let i=0;i<COUNT;i++){
    const i3=i*3;
    const cx=0.0, cy=0.35;

    const sx = positions[i3+0]-cx;
    const sy = positions[i3+1]-cy;
    velocities[i3+0] += (-sy) * swirl * 0.0022;
    velocities[i3+1] += ( sx) * swirl * 0.0022;

    const dx = targetA[i3+0]-positions[i3+0];
    const dy = targetA[i3+1]-positions[i3+1];
    const dz = targetA[i3+2]-positions[i3+2];
    velocities[i3+0] += dx * 0.0026 * pull;
    velocities[i3+1] += dy * 0.0026 * pull;
    velocities[i3+2] += dz * 0.0026 * pull;

    velocities[i3+0] += (Math.random()-0.5)*0.006;
    velocities[i3+1] += (Math.random()-0.5)*0.006;
    velocities[i3+2] += (Math.random()-0.5)*0.003;

    velocities[i3+0] *= 0.86;
    velocities[i3+1] *= 0.86;
    velocities[i3+2] *= 0.86;

    positions[i3+0] += velocities[i3+0];
    positions[i3+1] += velocities[i3+1];
    positions[i3+2] += velocities[i3+2];

    if(Math.abs(positions[i3+0])>2.3 || Math.abs(positions[i3+1])>2.0){
      resetToRing(i);
      if(state===State.TREE || state===State.RETURN_TREE){
        targetA[i3+0]=treeTargets[i3+0];
        targetA[i3+1]=treeTargets[i3+1];
        targetA[i3+2]=treeTargets[i3+2];
      }
    }
  }

  geo.attributes.position.needsUpdate = true;

  // update sparkle positions from sampled main particles
  for(let i=0;i<SPARKLE_COUNT;i++){
    const si = sparkleIdx[i];
    const src = si*3, dst = i*3;
    sparklePos[dst+0] = positions[src+0];
    sparklePos[dst+1] = positions[src+1];
    sparklePos[dst+2] = positions[src+2];
  }
  sparkleGeo.attributes.position.needsUpdate = true;


  // ---- gentle 3D sway/spin when the tree is showing ----
  if (state === State.TREE || state === State.RETURN_TREE) {
    treeSpin += dt * 0.00035;
    points.rotation.y = Math.sin(treeSpin) * 0.22;
    points.rotation.x = Math.sin(treeSpin*0.7) * 0.06;
  } else {
    points.rotation.y *= 0.92;
    points.rotation.x *= 0.92;
  }

  // subtle camera breathing
  camera.position.x = Math.sin(time*0.08)*0.03;
  camera.position.y = Math.sin(time*0.07)*0.02;
  camera.lookAt(0,0.35,0);

  composer.render();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* ===== Resize ===== */
function onResize(){
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  composer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", onResize);
