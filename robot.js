const canvas = document.querySelector('#model');
const ctx = canvas.getContext('2d');
const back = document.querySelector('#back');
const next = document.querySelector('#next');
const parts = [
  ['Chassis and caster', 'Mount the caster at the rear. Leave space under the front edge for the infrared sensors.'],
  ['Motors and wheels', 'Attach a TT motor on each side with its shaft facing outward. Fit both wheels and check that they clear the chassis.'],
  ['Arduino Uno', 'Mount the Uno on nylon standoffs. Leave room for the USB connector and jumper wires.'],
  ['TB6612FNG driver', 'Fix the motor driver in front of the Uno. Channel A drives the left motor and channel B drives the right motor.'],
  ['Infrared sensors', 'Mount both sensors side by side under the nose, facing down. When the robot is centered, both sensors should see the line.'],
  ['Battery pack', 'Secure the battery pack at the rear. Connect it to the driver’s VM supply and check polarity and common ground.'],
  ['Assembly complete', 'Secure loose cables and check that the wheels spin freely. Lift the wheels for calibration before testing on the track.'],
];
const faces = [];
const unoTexture = new Image();
unoTexture.src = 'uno-texture.png';
unoTexture.addEventListener('load', () => draw());
const motion = matchMedia('(prefers-reduced-motion: reduce)');

const views = [
  [.62,.82,1.06], [-.85,.34,1.01], [.3,1.12,1.18],
  [-.55,.95,1.18], [2.75,-.32,1.06], [.9,.82,1.06], [.58,.64,1],
];


function box(part, x, y, z, w, h, d, color, texture) {
  const corners = [
    [x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d],
    [x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d],
  ];
  const sides = [[0,1,2,3],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]];
  sides.forEach((side, i) => faces.push({part, color, light:[.68,.86,.71,.92,.78,1][i],
    points:side.map(n => corners[n]), texture: i === 5 ? texture : undefined}));
}

function wheel(part, x, y, z, width, radius, color) {
  const ring = offset => Array.from({length:24}, (_, i) => {
    const angle = i * Math.PI / 12;
    return [x + offset, y + radius * Math.cos(angle), z + radius * Math.sin(angle)];
  });
  const inner = ring(0);
  const outer = ring(width);
  faces.push({part,color,light:.8,points:inner},{part,color,light:.9,points:outer});
  inner.forEach((point, i) => {
    const n = (i + 1) % inner.length;
    faces.push({part,color,light:i % 2 ? .74 : 1,points:[point,inner[n],outer[n],outer[i]]});
  });
}

box(0,-69,1,-87,138,6,166,'#685381');
box(0,-24,-10,55,48,11,19,'#8696a8');
wheel(0,-12,-21,65,24,11,'#373940');
for (const sign of [-1,1]) {
  box(1,sign < 0 ? -68 : 32,-14,-33,36,23,38,'#ff63c9');
  const wheelX = sign < 0 ? -89 : 70;
  wheel(1,wheelX,-6,-17,19,31,'#26282c');
  wheel(1,sign < 0 ? -90 : 89,-6,-17,1,17,'#a87beb');
}
box(2,-56,11,0,56,4,50,'#078b9e',unoTexture);
box(2,-64,15,32,16,9,13,'#b9c6d1');
box(2,-64,15,4,13,8,11,'#292d32');
box(3,15,11,-38,38,4,27,'#d847a7');
box(3,29,15,-30,10,4,12,'#23252b');
for (const x of [-29,7]) {
  box(4,x,-10,-102,22,4,28,'#328fe0');
  box(4,x+4,-13,-101,5,5,8,'#28262a');
  box(4,x+13,-13,-101,5,5,8,'#28262a');
}
box(5,7,10,19,49,17,50,'#333740');
for (const x of [14,32,49]) box(5,x,27,22,8,3,43,'#acb6ca');

// Fasteners, header pins, sensor emitters, gearbox cans and hub details.
for (const x of [-58,58]) {
  for (const z of [-66,-42,5,45,64]) {
    box(0,x-2,7,z-2,4,1,4,'#65727b');
    box(0,x-1,8,z-1,2,.4,2,'#c8d4da');
  }
  box(1,x-10,-14,-43,20,17,13,'#aeb9c0');
  box(1,x-8,-11,-49,16,11,6,'#343b42');
}
for (const x of [17,35,38,41,44,47]) {
  box(3,x,15,-36,1.5,4,21,'#d5b46b');
}
for (const x of [-29,7]) {
  for (let pin=0;pin<3;pin++) box(4,x+4+pin*4,-4,-80,1.8,4,2,'#d5b46b');
  box(4,x+5,-14,-100,3,1,5,'#a5bdd7');
  box(4,x+14,-14,-100,3,1,5,'#323147');
}
box(5,50,15,7,7,8,12,'#161c25');
box(5,52,23,10,4,2,5,'#bb504c');
for (let i=0;i<8;i++) box(5,10+i*5,27,22,2,2,42,'#48535f');

let [yaw, pitch, zoom] = views[0];
let cameraAnimation = 0;
let stage = 0, selected = 0;
let drag;
let screenFaces = [];

function project(point) {
  const [x,y,z] = point;
  const east = x * Math.cos(yaw) - z * Math.sin(yaw);
  const north = x * Math.sin(yaw) + z * Math.cos(yaw);
  const elevation = y;
  const up = elevation * Math.cos(pitch) - north * Math.sin(pitch);
  const depth = elevation * Math.sin(pitch) + north * Math.cos(pitch);
  const scale = 1250 * zoom / (420 - depth);
  return [400 + east * scale, 267 - up * scale, depth];
}

function drawTexture(texture, points) {
  if (!texture?.naturalWidth) return;
  const width = texture.naturalWidth;
  const height = texture.naturalHeight;
  const uv = [[0,0],[width,0],[width,height],[0,height]];
  for (const [a,b,c] of [[0,1,2],[0,2,3]]) {
    const [p,q,r] = [points[a],points[b],points[c]];
    const [u,v,w] = [uv[a],uv[b],uv[c]];
    const du = v[0]-u[0], dv = v[1]-u[1], eu = w[0]-u[0], ev = w[1]-u[1];
    const determinant = du*ev-dv*eu;
    const ax = ((q[0]-p[0])*ev-(r[0]-p[0])*dv)/determinant;
    const ay = ((q[1]-p[1])*ev-(r[1]-p[1])*dv)/determinant;
    const bx = ((r[0]-p[0])*du-(q[0]-p[0])*eu)/determinant;
    const by = ((r[1]-p[1])*du-(q[1]-p[1])*eu)/determinant;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p[0],p[1]); ctx.lineTo(q[0],q[1]); ctx.lineTo(r[0],r[1]);
    ctx.closePath();
    ctx.clip();
    ctx.transform(ax,ay,bx,by,p[0]-ax*u[0]-bx*u[1],p[1]-ay*u[0]-by*u[1]);
    ctx.drawImage(texture,0,0);
    ctx.restore();
  }
}

function turnToStep(index, animate = true) {
  cancelAnimationFrame(cameraAnimation);
  const [targetYaw, targetPitch, targetZoom] = views[index];
  const deltaYaw = Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw));
  const start = [yaw,pitch,zoom];
  if (!animate || motion.matches) {
    [yaw,pitch,zoom] = views[index];
    draw();
    return;
  }
  const startTime = performance.now();
  const rotate = time => {
    const t = Math.min(1, (time-startTime)/560);
    const ease = 1 - (1-t)**3;
    yaw = start[0] + deltaYaw*ease;
    pitch = start[1] + (targetPitch-start[1])*ease;
    zoom = start[2] + (targetZoom-start[2])*ease;
    draw();
    if (t < 1) cameraAnimation = requestAnimationFrame(rotate);
  };
  cameraAnimation = requestAnimationFrame(rotate);
}

function draw() {
  ctx.clearRect(0,0,800,530);
  screenFaces = faces.filter(face => face.part <= stage).map(face => {
    const points = face.points.map(point => project(point));
    const path = new Path2D();
    points.forEach(([x,y],i) => i ? path.lineTo(x,y) : path.moveTo(x,y));
    path.closePath();
    const depth = points.reduce((sum,p) => sum + p[2],0) / points.length;
    return {...face,path,depth,points};
  }).sort((a,b) => a.depth - b.depth);
  for (const face of screenFaces) {
    ctx.fillStyle = face.color;
    ctx.fill(face.path);
    ctx.fillStyle = `rgba(0,0,0,${1 - face.light})`;
    ctx.fill(face.path);
    if (pitch > 0) drawTexture(face.texture,face.points);
    ctx.strokeStyle = face.part === selected ? '#65ffee' : '#978ab46e';
    ctx.lineWidth = face.part === selected ? 1.6 : .55;
    ctx.stroke(face.path);
  }
}

function showPart(part) {
  selected = part;
  document.querySelector('#part').textContent = `${stage + 1}/${parts.length} · ${parts[part][0]}`;
  document.querySelector('#detail').textContent = parts[part][1];
  draw();
}

function setStep(index, animate = true) {
  stage = index;
  back.disabled = index === 0;
  next.disabled = index === parts.length - 1;
  showPart(index);
  turnToStep(index,animate);
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  cancelAnimationFrame(cameraAnimation);
  drag = {x:event.clientX,y:event.clientY,yaw,pitch};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!drag || !event.isPrimary) return;
  yaw = drag.yaw + (event.clientX - drag.x) * .012;
  pitch = Math.max(-1.1, Math.min(1.35, drag.pitch + (event.clientY - drag.y) * .012));
  draw();
});
canvas.addEventListener('pointercancel', () => { drag = undefined; });
canvas.addEventListener('pointerup', event => {
  if (!drag || !event.isPrimary) return;
  if (Math.hypot(event.clientX - drag.x,event.clientY - drag.y) < 5) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * 800 / bounds.width;
    const y = (event.clientY - bounds.top) * 530 / bounds.height;
    const face = screenFaces.slice().reverse().find(item => ctx.isPointInPath(item.path,x,y));
    if (face) showPart(face.part);
  }
  drag = undefined;
});
function changeZoom(delta) {
  cancelAnimationFrame(cameraAnimation);
  zoom = Math.max(.55, Math.min(1.6, zoom + delta));
  draw();
}
document.querySelector('#out').onclick = () => changeZoom(-.12);
document.querySelector('#in').onclick = () => changeZoom(.12);
document.querySelector('#reset').onclick = () => turnToStep(stage);
back.onclick = () => setStep(stage - 1);
next.onclick = () => setStep(stage + 1);
setStep(0,false);
