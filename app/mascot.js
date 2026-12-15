import {moodFamily,normalizeMood} from './loom-moods.js';
import {getSpriteKernel} from './mascot-pixels.js';
import {dateKey,periodOn} from './model.js';
import {estimatedOvulation,cycleMedicationForDates} from './ovulation-estimate.js';
const TAU=2*Math.PI, clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),mix=(a,b,t)=>a+(b-a)*t;
function ease(x){const t=clamp(x,0,1);return t*t*(3-2*t)}
const tintBloomArtwork=source=>source;
const sources=Object.fromEntries(['peony','tulip','poppy','cosmos'].map(form=>[form,new URL('./assets/'+form+'.webp',import.meta.url).href]));
// Static surfaces use the same forward-facing rest pose as the animated rig.
export const velvetBudSource=new URL('./assets/velvet-bud-forward.png',import.meta.url).href;
sources.velvet=new URL('./assets/velvet-bud.png',import.meta.url).href;
const basePose ={ pace: 1, bounce: 0, droop: 0, sway: 0.045, eye: 1, blush: 0.78, spread: 0 };

const moods = [
  {
    name: "Steady", flower: "sunflower", description: "A slow breath and a soft smile.",
    face: "a dotted smile", pose: {}, mouth: ["1:-1", "2:0", "1:1"],
  },
  {
    name: "Happy", flower: "daisy", description: "Bright eyes, a big grin, and a little bounce.",
    face: "a wide dotted grin", pose: { pace: 1.35, bounce: 0.69, blush: 1, spread: 0.075 },
    mouth: ["1:-2", "2:-1", "2:0", "2:1", "1:2"],
  },
  {
    name: "Low energy", flower: "bluebell", description: "Sleepy eyes and petals that gently droop.",
    face: "sleepy dotted eyes", pose: { pace: 0.66, droop: 0.95, eye: 0.35, blush: 0.58, spread: -0.065 },
  },
  {
    name: "Irritable", flower: "dahlia", description: "Furrowed brows and a little frown.",
    face: "a dotted frown", pose: { pace: 1.18, sway: 0.08, eye: 0.64, blush: 0.90, spread: -0.10 },
    brow: ["-3:-3", "-2:-1", "-2:1", "-3:3"], mouth: ["3:-1", "2:0", "3:1"],
  },
  {
    name: "Tender", flower: "blossom", description: "Soft eyes and rosy cheeks.",
    face: "soft eyes and dotted blush", pose: { pace: 0.79, droop: 0.32, eye: 0.74, blush: 1, spread: 0.042 },
  },
  {
    name: "Overwhelmed", flower: "iris", description: "Wide eyes and fluttering petals.",
    face: "wide dotted eyes", pose: { pace: 1.52, sway: 0.125, blush: 0.68, spread: 0.095 },
    brow: ["-3:-2", "-3:2"],
  },
].map(mood => ({
  ...mood,
  pose: { ...basePose, ...mood.pose },
  mouth: Object.fromEntries((mood.mouth ?? []).map(key => [key, 1])),
  brow: Object.fromEntries((mood.brow ?? []).map(key => [key, 0.62])),
}));


// Keyframes use the same order for every gesture: progress, lift, lean,
// spread, ripple, squint, and glance. Each gesture starts and ends at rest.
const dotIdleGestures = {
  breathe: { duration: 2400, beats: [[.32, .52, .20, .065, .28, .03, .24], [.63, .20, .14, .035, .2, .08, .36]] },
  look: { duration: 2250, beats: [[.25, .16, .77, -.035, .33, .06, 1], [.48, .20, .68, -.025, .32, 0, .87], [.72, -.13, -.47, .025, .26, .10, -.63]] },
  nod: { duration: 1700, beats: [[.26, -.55, .21, .034, .21, .32, .28], [.51, .45, -.12, -.02, .30, .10, -.18], [.72, -.24, .13, .03, .17, .22, .14]] },
  hop: { duration: 1800, beats: [[.16, -.45, -.15, .075, .20, .28, -.1], [.35, 1.55, .52, -.07, .68, .06, .68], [.51, -.53, .26, .12, .72, .30, .20], [.68, 1.02, -.51, -.045, .43, 0, -.62], [.85, -.27, -.14, .06, .24, .20, -.10]] },
  reach: { duration: 2100, beats: [[.24, .25, -.25, -.04, .30, .02, -.32], [.49, 1.10, .48, .14, .55, .07, .65], [.73, .40, .26, .10, .28, .06, .26]] },
  nestle: { duration: 2600, beats: [[.25, -.68, .55, -.055, .15, .50, .44], [.59, -.84, .63, -.095, .19, .56, .20], [.78, -.40, .27, -.04, .15, .30, -.12]] },
  ruffle: { duration: 1750, beats: [[.20, -.32, -.48, -.088, .81, .40, -.48], [.35, .13, .65, .025, 1, .18, .60], [.51, -.34, -.63, -.064, .87, .31, -.52], [.66, .05, .47, .02, .56, .13, .40], [.81, -.11, -.19, -.02, .36, .16, -.18]] },
  flutter: { duration: 2250, beats: [[.19, .43, .34, .07, .85, .07, .46], [.34, -.25, -.52, -.065, .78, .12, -.55], [.52, .55, .39, .09, .93, .06, .40], [.75, -.25, -.23, -.02, .37, .23, -.17]] },
};


// Body motion, facial expression, and duration in milliseconds.
const plushActions = {
  peek: ["look", "wonder", 2300],
  exhale: ["breathe", "relief", 2450],
  nod: ["nod", "smile", 1800],
  giggle: ["hop", "laugh", 2250],
  twirl: ["flutter", "laugh", 2250],
  bloom: ["reach", "wonder", 2750],
  doze: ["nestle", "sleepy", 2800],
  yawn: ["breathe", "yawn", 2600],
  huff: ["ruffle", "pout", 2190],
  shy: ["nestle", "blush", 2500],
  flutter: ["look", "blush", 2250],
  startle: ["flutter", "surprise", 2000],
  settle: ["breathe", "relief", 2700],
  shed: ["breathe", "wonder", 4350],
};
const moodActions = [
  ["peek", "exhale", "nod"],
  ["giggle", "twirl", "bloom"],
  ["doze", "yawn", "settle"],
  ["huff", "peek", "exhale"],
  ["shy", "flutter", "nod"],
  ["startle", "settle", "doze"],
];
// The phase adds a movement accent. Mood still supplies the emotional reactions.
const phaseActions = ["shed", "bloom", "twirl", "settle"];
const plushFaceProfiles = {
  wonder: { eye: .38, brow: .77, mouth: "o" },
  surprise: { eye: .57, brow: .97, mouth: "o" },
  laugh: { eye: -.24, brow: .30, mouth: "laugh", blush: .64 },
  yawn: { eye: -.53, brow: .11, mouth: "yawn" },
  sleepy: { eye: -.63, brow: .03, mouth: "quiet" },
  pout: { eye: -.32, brow: .70, mouth: "pout" },
  blush: { eye: -.17, brow: .15, mouth: "smile", blush: 1 },
  smile: { eye: .06, brow: .19, mouth: "smile" },
  relief: { eye: -.24, brow: .12, mouth: "smile" },
  focus: { eye: -.29, brow: .90, mouth: "focus" },
};

function plushReactionProfile(expression) {
  return plushFaceProfiles[expression?.kind];
}

function createPlushIdle(start, random = Math.random, getForcedAction = null) {
  let next = start + 3650;
  let current = null;
  let last = null;
  let didShed = false;
  const still = [0, 0, 0, 0, 0, 0, 0];
  const finish = [1, 0, 0, 0, 0, 0, 0];

  function begin(now, mood, phase) {
    if (current) return;
    const phaseAction = phaseActions[phase];
    const palette = [...new Set([...moodActions[mood], phaseAction].filter(Boolean))];
    const options = palette.filter(key => key !== last);
    const name = getForcedAction?.(mood) || (phase === 0 && !didShed ? "shed" : options[Math.floor(random() * options.length)]);
    const [motion, suggestedFace, duration] = plushActions[name];
    const face = getForcedAction || name === "shed" || moodActions[mood].includes(name)
      ? suggestedFace : plushActions[moodActions[mood][0]][1];
    current = { name, motion, face, duration, start: now, direction: random() < .5 ? -1 : 1, flurry: random() };
    last = name;
    if (name === "shed") didShed = true;
  }

  return {
    reset(now, phase) {
      next = now + (phase === 0 ? 2400 : 3350);
      current = null;
      last = null;
      didShed = false;
    },
    postpone(now) {
      if (!current) next = now + 3350;
    },
    trigger(now, mood, phase) {
      begin(now, mood, phase);
    },
    sample(now, mood, phase, strength) {
      if (!current && now >= next) begin(now, mood, phase);
      if (!current) return null;
      const { name, motion, face, start: beginning, duration, direction, flurry } = current;
      const progress = Math.max(0, (now - beginning) / duration);
      if (progress >= 1) {
        current = null;
        next = now + 3050 + random() * 2000;
        return null;
      }

      const beats = dotIdleGestures[motion].beats;
      const at = beats.findIndex(beat => beat[0] >= progress);
      const lower = at === 0 ? still : at < 0 ? beats.at(-1) : beats[at - 1];
      const upper = at < 0 ? finish : beats[at];
      const p = ease((progress - lower[0]) / (upper[0] - lower[0]));
      const gain = strength * (name === "shed" ? .62 : 1.11);
      const [lift, lean, spread, ripple, squint, glance] =
        lower.slice(1).map((value, i) => mix(value, upper[i+1], p) * gain);
      const envelope = ease(progress / .21) * (1 - ease((progress - .66) / .34));
      return {
        name, progress, lift, lean: lean * direction, spread, ripple, squint, glance: glance * direction,
        expression: { kind: face, amount: envelope * mix(.42, 1, strength) },
        shed: name === "shed" ? { progress, strength, flurry } : null,
      };
    },
  };
}

const fallingPetalShapes = [
  {
    box: [22, 154, 148, 204], center: [96, 256], release: .17,
    path: "M 20,304 C 27,229 65,179 134,154 C 149,173 146,200 133,226 C 120,252 98,260 87,290 C 80,310 78,334 72,357 C 41,351 24,334 20,304 Z",
  },
  {
    box: [62, 425, 227, 172], center: [175.5, 511], release: .32,
    path: "M 69,481 C 83,454 114,426 151,429 C 179,429 204,453 223,480 C 242,510 250,557 283,586 C 224,597 190,579 157,552 C 123,531 78,520 69,481 Z",
  },
];

function makeFallingPetals(source) {
  return fallingPetalShapes.map(({box, path}) => {
    const [x,y,w,h] = box;
    const tile = createPlushSurface();
    tile.canvas.width = w;
    tile.canvas.height = h;
    tile.translate(-x,-y);
    tile.clip(new Path2D(path));
    tile.drawImage(source, 0, 0);
    return tile.canvas;
  });
}

function plushShedStates(shed) {
  if (!shed) return [];
  return fallingPetalShapes.map(({release}, i) => {
    const progress = shed.progress;
    const takeoff = ease((progress - release) / .071);
    const regrow = ease((progress - release - .32) / .24);
    const flight = clamp((progress - release) / .51, 0, 1);
    const presence = shed.presence ?? 1;
    return {
      removed: takeoff * (1 - regrow) * mix(.63,1,shed.strength) * presence,
      flight,
      opacity: ease((progress - release) / .035) * (1 - ease((flight - .60) / .40)) * presence,
      settle: mix(.28,1,shed.strength),
      drift: (shed.flurry - .5) * (i ? -1 : 1),
    };
  });
}

function maskShedPetals(surface, states) {
  if (!states.some(state => state.removed > .005)) return;
  surface.save();
  surface.globalCompositeOperation = "destination-out";
  surface.fillStyle = "#000";
  states.forEach((state, i) => {
    surface.globalAlpha = state.removed;
    surface.fill(new Path2D(fallingPetalShapes[i].path));
  });
  surface.restore();
}

function paintFallingPetals(surface, tiles, states) {
  if (!tiles || !states.length) return;
  surface.save();
  surface.scale(surface.canvas.width / 640, surface.canvas.width / 640);
  states.forEach(({flight, opacity, settle, drift}, index) => {
    if (opacity <= .005) return;
    const tile = tiles[index];
    const { center: [x,y] } = fallingPetalShapes[index];
    const sway = Math.sin(flight * Math.PI * 2.65 + index) - Math.sin(index);
    surface.save();
    surface.globalAlpha = opacity;
    surface.translate(
      x + ((index ? -135 : -82) * flight + sway * 24 + drift * flight * 30) * settle,
      y + (index ? 107 : 269) * flight ** 1.34 * settle - Math.sin(Math.PI * flight) * 24 * settle,
    );
    surface.rotate((flight * (index ? -.81 : 1.62) + sway * .18) * settle);
    surface.scale((1 - flight*.27) * (.91 + .09 * Math.cos(flight*8)), 1-flight*.23);
    surface.drawImage(tile, -tile.width / 2, -tile.height / 2);
    surface.restore();
  });
  surface.restore();
}
function drawBloomHead(surface, gesture, draw, dotted = false) {
  const size = surface.canvas.width;
  const centerX = size * .5;
  const centerY = size * (dotted ? .475 : .495);
  const scale = 1 - (gesture?.spinShrink ?? 0);
  surface.save();
  surface.translate(centerX, centerY - size * (gesture?.spinLift ?? 0));
  surface.rotate(gesture?.spin ?? 0);
  surface.scale(scale, scale);
  draw(centerX, centerY, size);
  surface.restore();
}

function paintBloomHead(surface, artwork, gesture, dotted = false) {
  drawBloomHead(surface, gesture, (x, y, size) => surface.drawImage(artwork, -x, -y, size, size), dotted);
}


// Coordinates are in the exported 640 × 640 transparent PNGs.
const plushSprites = {
  velvet: {mood:4, center:349, eyeY:353, eyeGap:63, mouthY:392, ink:"#472027",
    marks:[[257,342,308,391],[393,315,437,364],[331,376,388,399]]},
  tulip: {
    path: "bloom-steady-tulip.png", mood: 0, center: 320, eyeY: 403, eyeGap: 65, mouthY: 438,
    marks: [[237, 375, 274, 432], [367, 375, 403, 432], [301, 436, 339, 449]],
  },
  peony: {
    path: "bloom-happy-peony.png", mood: 1, center: 328, eyeY: 386, eyeGap: 65.5, mouthY: 424, accent: [555, 111],
    marks: [[244, 358, 281, 414], [375, 358, 412, 414], [305, 412, 351, 447]],
  },
  poppy: {
    path: "bloom-tender-poppy.png", mood: 4, center: 334, eyeY: 360, eyeGap: 62, mouthY: 397, accent: [530, 100],
    marks: [[254, 332, 291, 388], [378, 332, 415, 388], [316, 393, 350, 408]],
  },
  cosmos: {
    path: "bloom-low-energy-cosmos.png", mood: 2, center: 322, eyeY: 364, eyeGap: 61, mouthY: 406, accent: [532, 89],
    marks: [[237, 337, 286, 388], [359, 337, 407, 388]],
  },
};

function createPlushSurface(size = 640) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d");
}

export function liftPlushAccent(texture, accent, seed) {
  if (!seed) return;
  const { width, height, data } = texture;
  const visited = new Uint8Array(width * height);
  const queue = [seed[1] * width + seed[0]];
  visited[queue[0]] = 1;

  // The heart, star and moon are separate alpha islands in their source PNGs.
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    const x = here % width;
    const y = Math.floor(here / width);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (!visited[next] && data[next * 4 + 3] > 0) {
        queue.push(next);
        visited[next] = 1;
      }
    }
  }
  for (const index of queue) {
    const pixel = index * 4;
    accent.data.set(data.subarray(pixel, pixel + 4), pixel);
    data.fill(0, pixel, pixel + 4);
  }
}

export function clearPlushMarks(texture, marks) {
  const { width, data } = texture;
  const start = data.slice();
  for (const [x0, y0, x1, y1] of marks) {
    const left = x0 - 8;
    const right = x1 + 8;
    const top = y0 - 7;
    const bottom = y1 + 7;
    for (let y = top + 1; y < bottom; y++) {
      for (let x = left + 1; x < right; x++) {
        const u = (x - left) / (right - left);
        const v = (y - top) / (bottom - top);
        const edge = ease(Math.min(x - left, right - x, y - top, bottom - y) / 5);
        const grain = ((x * 17 + y * 29) % 11 - 5) * .18;
        for (let channel = 0; channel < 3; channel++) {
          const at = (y * width + x) * 4 + channel;
          const across = mix(start[(y * width + left) * 4 + channel], start[(y * width + right) * 4 + channel], u);
          const down = mix(start[(top * width + x) * 4 + channel], start[(bottom * width + x) * 4 + channel], v);
          data[at] = mix(start[at], mix(across, down, .46) + grain, edge);
        }
      }
    }
  }
}

// The baked portrait has raised eyes at different heights. Rebuild only those
// small regions with nearby fibers so the leveled face doesn't sit on smooth squares.
function restoreVelvetNap(texture, untouched) {
  const {width,data}=texture, cleared=data.slice();
  data.set(untouched);
  const patches=[
    [284,368,32,29,-16,-58],
    [414,338,29,28,14,-56],
    [355,390,31,17,-8,-65],
  ];
  for(const [cx,cy,rx,ry,dx,dy] of patches){
    for(let y=cy-ry;y<=cy+ry;y++)for(let x=cx-rx;x<=cx+rx;x++){
      const r=Math.hypot((x-cx)/rx,(y-cy)/ry);
      const weight=ease((1-r)/.24);
      if(weight<=0)continue;
      const at=(y*width+x)*4, donor=((y+dy)*width+x+dx)*4;
      for(let c=0;c<3;c++){
        const smooth=(untouched[donor-12+c]+untouched[donor+12+c]+untouched[donor-width*12+c]+untouched[donor+width*12+c])*.25;
        const fiber=clamp((untouched[donor+c]-smooth)*1.75,-22,22);
        data[at+c]=mix(untouched[at+c], cleared[at+c]+fiber, weight);
      }
    }
  }
}

function loadPlushSprite(name, separateAccent = true) {
  const info = plushSprites[name];
  const kernel = getSpriteKernel();
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onerror = reject;
    image.onload = async () => {
      try {
      const fast=await kernel;
      const body = createPlushSurface();
      const accent = separateAccent && info.accent ? createPlushSurface() : null;
      body.drawImage(image, 0, 0, 640, 640);
      const texture = body.getImageData(0, 0, 640, 640);
      if (accent) {
        const accentImage = accent.createImageData(640, 640);
        if(!fast?.lift(texture.data,accentImage.data,info.accent))liftPlushAccent(texture, accentImage, info.accent);
        accent.putImageData(accentImage, 0, 0);
      }
      const reference = separateAccent ? createPlushSurface() : null;
      reference?.putImageData(texture, 0, 0);
      const untouched = name === "velvet" ? texture.data.slice() : null;
      if(!fast?.clear(texture.data,info.marks))clearPlushMarks(texture, info.marks);
      if(untouched)restoreVelvetNap(texture, untouched);
      body.putImageData(texture, 0, 0);
      resolve({
        info, body: body.canvas, accent: accent?.canvas, reference: reference?.canvas,
        petals: separateAccent && name === "poppy" ? makeFallingPetals(reference.canvas) : null,
      });
      }catch(error){reject(error)}
    };
    image.src = sources[name];
  });
}

function paintPlushFace(surface, info, appearance, yaw, pitch, blink, anime = false, reaction = null) {
  const { pose, mouth, brow } = appearance;
  const feel = plushReactionProfile(reaction);
  const amount = reaction?.amount ?? 0;
  const focus = reaction?.kind === "focus" ? amount : 0;
  const eyeRadius = 17.5 + amount * (feel?.mouth === "o" ? 2 : 0);
  const height = Math.max(7.5, 8 + (pose.eye + (feel?.eye ?? 0) * amount) * (1 - blink * .84) * 18.5);
  const eyebrows = brow["-3:2"] ?? 0;
  const frown = mouth["3:1"] ?? 0;
  const smile = mouth["1:2"] ?? 0;
  const mouthOpacity = mouth["2:0"] ?? 0;
  const x = info.center + yaw * 9.5;
  const y = info.eyeY + pitch * 5.2 + focus * 10;
  const dark = "#65304a";
  surface.lineCap = "round";
  surface.lineJoin = "round";

  for (const side of [-1, 1]) {
    const depth = 1 - side * yaw * .10;
    const eyeX = x + info.eyeGap * side;
    surface.fillStyle = dark;
    surface.beginPath();
    surface.ellipse(eyeX, y, eyeRadius * depth, height * depth, yaw * .06, 0, TAU);
    surface.fill();
    surface.fillStyle = "#fff1e6";
    surface.globalAlpha = .62 + .28 * (1 - blink);
    surface.beginPath();
    surface.arc(eyeX - 4 + yaw * (2 + focus * 7), y + height * mix(-.34, .29, focus), 4.8 - blink * 1.7, 0, TAU);
    surface.fill();
    if (anime && height > 13) {
      surface.fillStyle = "#ffc4d3";
      surface.beginPath();
      surface.arc(eyeX + 5 + yaw * 2, y + height * .39, 2.3, 0, TAU);
      surface.fill();
    }
    surface.globalAlpha = 1;

    const sleepyLid = anime ? ease((.62 - pose.eye - (feel?.eye ?? 0) * amount) / .27) : 0;
    if (sleepyLid > .02) {
      surface.globalAlpha = sleepyLid;
      surface.strokeStyle = dark;
      surface.lineWidth = 5.7;
      surface.beginPath();
      surface.moveTo(eyeX - 18, y - height + 2);
      surface.quadraticCurveTo(eyeX, y - height - 3, eyeX + 18, y - height + 1);
      surface.stroke();
      surface.globalAlpha = 1;
    }

    const arch = Math.max(eyebrows * (1 - amount*.52), (brow["-3:" + side * 3] ?? 0) * .85, (feel?.brow ?? 0) * amount);
    if (arch > .01) {
      surface.globalAlpha = arch;
      surface.strokeStyle = "#92506a";
      surface.lineWidth = 5;
      surface.beginPath();
      const tilt = side * (frown * 4 + focus * 6);
      surface.moveTo(eyeX - 15, y - height - 8 + tilt);
      surface.quadraticCurveTo(eyeX, y - height - 16 + focus * 7, eyeX + 15, y - height - 8 - tilt);
      surface.stroke();
      surface.globalAlpha = 1;
    }

    if (feel?.blush && amount > .03) {
      surface.globalAlpha = amount * feel.blush * .55;
      surface.strokeStyle = "#ce647e";
      surface.lineWidth = 3.2;
      const cheekX = eyeX + side * 27;
      for (let i = -1; i <= 1; i++) {
        surface.beginPath();
        surface.moveTo(cheekX + i * 8, y + 31);
        surface.lineTo(cheekX + i * 8 + 3, y + 25);
        surface.stroke();
      }
      surface.globalAlpha = 1;
    }
  }

  if (amount > .01) {
    paintPlushMouth(surface, x, info.mouthY + pitch * 5, feel.mouth, amount);
  }
  if (mouthOpacity * (1 - amount) <= .01) return;
  const lipY = info.mouthY + pitch * 5;
  const width = 14 + smile * 8 - frown * 2;
  surface.globalAlpha = mouthOpacity * (1 - amount);
  surface.strokeStyle = "#94495b";
  surface.fillStyle = "#a94659";
  surface.lineWidth = 5.7;
  surface.beginPath();
  surface.moveTo(x - width, lipY);
  if (smile > .06) {
    surface.quadraticCurveTo(x, lipY - 2, x + width, lipY);
    surface.bezierCurveTo(x + width - 2, lipY + 17 * smile, x - width + 2, lipY + 17 * smile, x - width, lipY);
    surface.fill();
  } else {
    surface.quadraticCurveTo(x, lipY + 14 - frown * 26, x + width, lipY);
    surface.stroke();
  }
  surface.globalAlpha = 1;
}

function paintVelvetFace(surface, info, appearance, blink, reaction = null) {
  const { pose, mouth, brow } = appearance;
  const feel = plushReactionProfile(reaction);
  const amount = reaction?.amount ?? 0;
  const focus = reaction?.kind === "focus" ? amount : 0;
  const eyeRadius = (appearance.eyeWidth ?? 17.5) + amount * (feel?.mouth === "o" ? 2 : 0);
  const height = Math.max(7.5, 8 + (pose.eye + (feel?.eye ?? 0) * amount) * (1 - blink * .84) * 18.5);
  const eyebrows = brow["-3:2"] ?? 0;
  const frown = mouth["3:1"] ?? 0;
  const smile = mouth["1:2"] ?? 0;
  const mouthOpacity = mouth["2:0"] ?? 0;
  const x = info.center;
  const eyeLine = info.eyeY + focus * 4;
  const dark = info.ink ?? "#65304a";
  surface.lineCap = "round";
  surface.lineJoin = "round";

  for (const side of [-1, 1]) {
    const y = eyeLine;
    const eyeX = x + info.eyeGap * side;
    const shut=ease(Math.max(blink*.96,appearance.restLid??0));
    const rx=eyeRadius, ry=Math.max(3.5,height*(1-shut*.48));
    if(shut>.82){
      const closed=ease((shut-.82)/.18);
      surface.globalAlpha=closed;
      surface.strokeStyle='#482126';surface.lineWidth=4.9;
      surface.beginPath();surface.moveTo(eyeX-rx*.83,y);
      surface.quadraticCurveTo(eyeX,y+9,eyeX+rx*.83,y);
      surface.stroke();
      surface.globalAlpha=1-closed;
    }
    if(shut<.99){
      surface.save();
      // Set the pupils on the eyes’ own center on every frame. The offset is a catchlight, not gaze.
      surface.beginPath();surface.ellipse(eyeX,y,rx,ry,0,0,TAU);surface.clip();
      const jewel=surface.createRadialGradient(eyeX-rx*.27,y-ry*.39,1,eyeX,y+ry*.22,Math.max(rx,ry)*1.05);
      jewel.addColorStop(0,'#704238');jewel.addColorStop(.52,'#361918');jewel.addColorStop(.95,'#250e13');
      surface.fillStyle=jewel;surface.fillRect(eyeX-rx-3,y-ry-3,rx*2+6,ry*2+6);
      const irisX=eyeX;
      const glint=surface.createRadialGradient(irisX,y+ry*.55,1,irisX,y+ry*.55,rx*.85);
      glint.addColorStop(0,'#9f5b4c80');glint.addColorStop(1,'#9f5b4c00');
      surface.fillStyle=glint;surface.fillRect(eyeX-rx,y-ry,rx*2,ry*2);
      surface.fillStyle='#fff5e5';
      surface.beginPath();
      surface.ellipse(irisX-rx*.24,y-ry*.32,4.5*(1-shut*.65),3.4*(1-shut*.65),-.40,0,TAU);
      surface.fill();
      if(ry>11){surface.fillStyle='#f7aeaa';surface.beginPath();surface.arc(irisX+rx*.40,y+ry*.35,2.3,0,TAU);surface.fill()}
      surface.restore();
    }
    surface.globalAlpha = 1;

    const sleepyLid = ease((.62 - pose.eye - (feel?.eye ?? 0) * amount) / .27);
    if (sleepyLid > .02) {
      surface.globalAlpha = sleepyLid;
      surface.strokeStyle = dark;
      surface.lineWidth = 5.7;
      surface.beginPath();
      surface.moveTo(eyeX - 18, y - height + 2);
      surface.quadraticCurveTo(eyeX, y - height - 3, eyeX + 18, y - height + 1);
      surface.stroke();
      surface.globalAlpha = 1;
    }

    const arch = Math.max(eyebrows * (1 - amount*.52), (brow["-3:" + side * 3] ?? 0) * .85, (feel?.brow ?? 0) * amount);
    if (arch > .01) {
      surface.globalAlpha = arch;
      surface.strokeStyle = "#92506a";
      surface.lineWidth = 5;
      surface.beginPath();
      const tilt = side * (frown * 4 + focus * 6);
      surface.moveTo(eyeX - 15, y - height - 8 + tilt);
      surface.quadraticCurveTo(eyeX, y - height - 16 + focus * 7, eyeX + 15, y - height - 8 - tilt);
      surface.stroke();
      surface.globalAlpha = 1;
    }

    if (feel?.blush && amount > .03) {
      surface.globalAlpha = amount * feel.blush * .55;
      surface.strokeStyle = "#ce647e";
      surface.lineWidth = 3.2;
      const cheekX = eyeX + side * 27;
      for (let i = -1; i <= 1; i++) {
        surface.beginPath();
        surface.moveTo(cheekX + i * 8, y + 31);
        surface.lineTo(cheekX + i * 8 + 3, y + 25);
        surface.stroke();
      }
      surface.globalAlpha = 1;
    }
  }

  if (amount > .01) {
    paintPlushMouth(surface, x, info.mouthY, feel.mouth, amount, true);
  }
  if (appearance.velvetMouth) {
    paintPlushMouth(surface, x, info.mouthY, appearance.velvetMouth, 1 - amount, true);
    return;
  }
  if (mouthOpacity * (1 - amount) <= .01) return;
  const lipY = info.mouthY;
  const width = 14 + smile * 8 - frown * 2;
  surface.globalAlpha = mouthOpacity * (1 - amount);
  surface.strokeStyle = "#94495b";
  surface.fillStyle = "#a94659";
  surface.lineWidth = 5.7;
  surface.beginPath();
  surface.moveTo(x - width, lipY);
  if (smile > .06) {
    surface.quadraticCurveTo(x, lipY - 2, x + width, lipY);
    surface.bezierCurveTo(x + width - 2, lipY + 17 * smile, x - width + 2, lipY + 17 * smile, x - width, lipY);
    surface.fill();
  } else {
    surface.quadraticCurveTo(x, lipY + 14 - frown * 26, x + width, lipY);
    surface.stroke();
  }
  surface.globalAlpha = 1;
}

function paintPlushMouth(surface, x, y, kind, amount, velvet = false) {
  if (kind === "quiet") return;
  surface.save();
  surface.globalAlpha = amount;
  surface.strokeStyle = velvet ? "#512327" : "#98465d";
  surface.fillStyle = velvet ? "#552427" : "#a74860";
  surface.lineWidth = 5.8;
  surface.beginPath();
  if (kind === "o" || kind === "yawn") {
    const wide = kind === "yawn" ? 15 : 10;
    surface.ellipse(x, y + 8, wide, wide * .94, 0, 0, TAU);
    surface.fill();
  } else if (kind === "laugh") {
    surface.moveTo(x-23, y-2);
    surface.quadraticCurveTo(x, y+1, x+23, y-2);
    surface.bezierCurveTo(x+22, y+29, x-22, y+29, x-23,y-2);
    surface.fill();
    surface.fillStyle = velvet ? "#ae5354" : "#dc7483";
    surface.beginPath();
    surface.ellipse(x, y+16, 10, 4.3, 0, 0, TAU);
    surface.fill();
  } else if (kind === "focus") {
    surface.moveTo(x - 8, y + 3);
    surface.quadraticCurveTo(x, y + 1, x + 8, y + 3);
    surface.stroke();
  } else if (kind === "pout") {
    surface.moveTo(x-13, y+1);
    surface.quadraticCurveTo(x-8, y-9, x, y-3);
    surface.quadraticCurveTo(x+8, y-9, x+13, y+1);
    surface.stroke();
  } else {
    surface.moveTo(x-16, y);
    surface.quadraticCurveTo(x, y+16, x+16, y);
    surface.stroke();
  }
  surface.restore();
}

const spriteBank=new Map(),spriteLoads=new Map();
function requestSprite(name){
 if(spriteBank.has(name))return Promise.resolve(spriteBank.get(name));
 if(!spriteLoads.has(name))spriteLoads.set(name,loadPlushSprite(name).then(sprite=>{spriteBank.set(name,sprite);return sprite}));
 return spriteLoads.get(name);
}
function createPlushAvatar() {
  const sprites=spriteBank;
  const rig = createPlushSurface();
  const warped = createPlushSurface();
  const blend = createPlushSurface();
  let target = null;
  let previous = [];
  let changeAt = 0;
  let fallingDye = null;

  function mixture(now) {
    const progress = ease((now - changeAt) / 440);
    if (progress >= 1 || !previous.length) return [[target, 1]];
    const weights = new Map(previous.map(([name, amount]) => [name, amount * (1 - progress)]));
    weights.set(target, (weights.get(target) ?? 0) + progress);
    return [...weights].filter(([, amount]) => amount >= .004);
  }

  return {
    draw(surface, name, appearance, { now, time, strength, gazeX, gazeY, gazeFocus, gesture, moodIndex, phaseTints, accentY, homeLighting, stillExpression }) {
      if (sprites.has(name) && name !== target) {
        previous = target && strength > 0 ? mixture(now) : [];
        target = name;
        changeAt = now;
      }
      if (target === null) return false;
      const breathing = Math.sin(time * 2.05);
      const idleGaze = 1 - gazeFocus;
      const forward = name === 'velvet';
      const yaw = forward ? 0 : clamp(gazeX * .74 + (gesture?.glance ?? 0) * .48 * idleGaze, -1, 1);
      const pitch = gazeY + (gesture?.lift ?? 0) * .14 * idleGaze;
      const bounce = Math.max(0, Math.sin(time * 2.5)) ** 3 * appearance.pose.bounce;
      const float = 3.0 * breathing * mix(.24, 1, strength) + (gesture?.lift ?? 0) * 12
        + bounce * 15 * strength;
      const lean = gesture?.lean ?? 0;
      const tilt = forward
        ? clamp(.013*Math.sin(time*1.48)*strength + gazeX*.008 + lean*.018, -.026, .026)
        : .039 * Math.sin(time * 1.48) * strength + yaw * .043 + lean * .12 * (1 - gazeFocus * .76);
      const stretch = 1 + breathing * mix(.0025, .015, strength) + (gesture?.spread ?? 0) * .39;
      const blink = Math.max((1 - ease(Math.abs((time * .33 + (appearance.blinkOffset ?? 0)) % 1 - .75) / (name==="velvet" ? .044 : .061))) * strength, gesture?.squint ?? 0);
      const shedding = name === "poppy" ? plushShedStates(gesture?.shed) : [];
      const size = surface.canvas.width;
      const scale = size / 640;
      const tap = (gesture?.tapRight ?? 0) - (gesture?.tapLeft ?? 0);

      blend.clearRect(0, 0, 640, 640);
      blend.globalCompositeOperation = "lighter";
      for (const [key, opacity] of mixture(now)) {
        const asset = sprites.get(key);
        if (!asset) continue;
        const tint = phaseTints?.[key];
        rig.clearRect(0, 0, 640, 640);
        if (strength === 0 && !stillExpression) {
          rig.drawImage(tintBloomArtwork(asset.reference, key, tint), 0, 0);
        } else {
          rig.drawImage(tintBloomArtwork(asset.body, key, tint), 0, 0);
          if (key === 'velvet') paintVelvetFace(rig, asset.info, appearance, blink, gesture?.expression);
          else paintPlushFace(rig, asset.info, appearance, yaw, pitch, blink, true, gesture?.expression);
        }
        if (key === "poppy") maskShedPetals(rig, shedding);
        warped.clearRect(0, 0, 640, 640);
        warped.save();
        warped.translate(320 + yaw * 11, 310 - float);
        warped.rotate(tilt);
        warped.transform(
          (.94 - Math.abs(yaw) * .034) * stretch,
          tap * (forward ? .008 : .04), 0, .94 / stretch, 0, 0,
        );
        warped.drawImage(rig.canvas, -320, -310);
        warped.restore();
        if (asset.accent) {
          warped.globalAlpha = gesture?.accentOpacity ?? 1;
          const accentWidth = 0.76;
          const [anchorX, anchorY] = asset.info.accent;
          // The close-up crops the underlying canvas. Anchor the floating artwork
          // inside the visible upper-right corner of the character stage.
          const targetY=accentY;
          warped.drawImage(asset.accent,
            508 - anchorX * accentWidth - yaw * 5,
            targetY - anchorY * accentWidth + Math.sin(time * 2.2 + .8) * mix(1.1, 6, strength),
            640 * accentWidth, 640 * accentWidth);
          warped.globalAlpha = 1;
        }
        blend.globalAlpha = opacity;
        blend.drawImage(warped.canvas, 0, 0);
      }
      blend.globalAlpha = 1;
      blend.globalCompositeOperation = "source-over";

      if (!homeLighting) {
        surface.save();
        surface.scale(scale, scale);
        surface.translate(320, name==="velvet"?565:595);
        surface.scale(168 - Math.max(0, float) * .72, 22);
        const shadow = surface.createRadialGradient(0, 0, 0, 0, 0, 1);
        shadow.addColorStop(0, name==="velvet"?"#45202b28":"#2813223c");
        shadow.addColorStop(1, "#28132200");
        surface.fillStyle = shadow;
        surface.fillRect(-1, -1, 2, 2);
        surface.restore();
      }
      paintBloomHead(surface, blend.canvas, gesture);
      if (shedding.length) {
        const poppy = sprites.get("poppy");
        const tint = phaseTints?.poppy;
        if (poppy && tint && fallingDye?.color !== tint) {
          fallingDye = { color: tint, petals: makeFallingPetals(tintBloomArtwork(poppy.reference, "poppy", tint)) };
        }
        paintFallingPetals(surface, tint ? fallingDye?.petals : poppy?.petals, shedding);
      }
      return true;
    },
  };
}

const map={Happy:'peony',Steady:'tulip',Tender:'poppy','Low energy':'cosmos'};
const familySkins={Joy:'peony',Calm:'tulip',Connection:'poppy','Sadness and loss':'cosmos',
 'Fear and worry':'cosmos','Anger and aversion':'poppy','Self-conscious':'poppy','Mixed or hard to name':'tulip'};
const skinFor=mood=>Object.hasOwn(map,mood)?map[mood]:familySkins[moodFamily(mood)]||'peony';

const cycleSkins=Object.freeze({period:'poppy',follicular:'tulip',ovulation:'peony',luteal:'cosmos'});
function lookFor(skin){return {skin,form:skin[0].toUpperCase()+skin.slice(1),src:sources[skin]}}
export function cycleMascotLook(phase){
 return Object.hasOwn(cycleSkins,phase)?lookFor(cycleSkins[phase]):null;
}
function mascotCyclePhase(data,date){
 if(data?.settings?.discreet||data?.settings?.mode==='pill'||!data?.periods?.length||date>dateKey()||cycleMedicationForDates(data,date))return '';
 if(periodOn(data,date)?.kind==='period')return 'period';
 const estimate=estimatedOvulation(data,date);
 if(!estimate)return '';
 return date===estimate.date?'ovulation':date<estimate.date?'follicular':'luteal';
}
// Cycle changes the everyday silhouette; check-in picks still respond to mood or energy.
export function resolveMascotAppearance(data,date,preview,{preferCheckin=false}={}){
 const row=data?.entries?.[date];
 const energy=preview?.energy??row?.energy, recorded=preview?.mood??row?.mood;
 const mood=data?.settings?.discreet?'':energy==='Low'&&preview?.mood===undefined?'Low energy':recorded==='Low energy'?'Low energy':normalizeMood(recorded)||'';
 const phase=mascotCyclePhase(data,date);
 const checkinPick=preview!=null||(preferCheckin&&Boolean(mood));
 return {mood,phase,...((!checkinPick&&cycleMascotLook(phase))||lookFor(skinFor(mood)))};
}
// Keep pointer intent separate from the pose; moving to the other side never resets the face.
export function createMascotGaze(){
 let targetX=0,targetY=0,x=0,y=0,hover=false,focus=0,previous=null;
 const toward=(value,target,amount)=>Math.abs(target-value)<.002?target:mix(value,target,amount);
 return {
  aim(nx,ny){targetX=clamp(nx,-1,1);targetY=clamp(ny,-1,1);hover=true},
  leave(){targetX=targetY=0;hover=false},
  reset(){targetX=targetY=x=y=focus=0;hover=false;previous=null},
  sample(now){
   const elapsed=previous===null?1000/60:clamp(now-previous,0,56);previous=now;
   const damping=1-Math.exp(-elapsed/(hover?94:115));
   x=toward(x,targetX,damping);y=toward(y,targetY,damping);
   focus=toward(focus,hover?1:0,1-Math.exp(-elapsed/(hover?58:126)));
   return {x,y,focus,moving:Math.abs(targetX-x)+Math.abs(targetY-y)>.007};
  },
 };
}

export const velvetBudMoods=Object.freeze(['Joyful','Calm','Tender','Sleepy','Worried','Low energy']);
const velvetBase=[1,0,4,2,5,2],velvetActions=['giggle','exhale','shy','yawn','peek','doze'];
const velvetMouth=['laugh','smile','smile','yawn','pout','focus'];
const velvetPresets=velvetBudMoods.map((name,i)=>{
 const base=moods[velvetBase[i]];
 return {...base,name,velvetMouth:velvetMouth[i],eyeWidth:[19.5,17.4,17.8,17.2,18.7,17][i],
  restLid:[0,.11,.06,.28,0,.32][i],blinkOffset:[.07,.52,.29,.38,.57,.12][i],
  pose:{...base.pose,bounce:i===0 ? .38 : base.pose.bounce,eye:[1,.73,.82,.35,.96,.35][i]}};
});
export function mountVelvetBud(stage,getExpression,getReduced,{compact=false}={}){
 return mountMascot(stage,getExpression,getReduced,{compact,getSkin:()=> 'velvet',stillExpression:true,velvet:true});
}

export function mountMascot(stage, getMood, getReduced, {compact=false,getSkin=()=>skinFor(getMood()),stillExpression=false,velvet=false}={}) {
 const canvas=stage.querySelector('canvas'),portrait=stage.querySelector('img'),ctx=canvas.getContext('2d');
 if(!ctx)return ()=>{};
 const lifetime=new AbortController(), signal=lifetime.signal, avatar=createPlushAvatar(),idle=createPlushIdle(performance.now(),Math.random,velvet?index=>velvetActions[index]:null),gaze=createMascotGaze();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'), narrow=matchMedia('(max-width:560px)');
 const dialog=document.querySelector('#sheet'), isHome=stage.classList.contains('bloom-stage');
 const pauseForDialog=isHome||compact;
 let inView=false,frame=0,timer=0,active='',nowMood=1,phase=2,dirty=true,waiting=null, measured=null;
 const paused=()=>!stage.isConnected||document.hidden||!inView||stage.dataset.docked==='true'||(pauseForDialog&&dialog?.open);
 function stop(){if(timer)clearTimeout(timer);if(frame)cancelAnimationFrame(frame);timer=frame=0}
 function queue(wait=0){if(timer||frame||signal.aborted)return;if(wait)timer=setTimeout(()=>{timer=0;frame=requestAnimationFrame(render)},wait);else frame=requestAnimationFrame(render)}
 function wake(){stop();dirty=true;measured=null;if(paused()){gaze.reset();stage.dataset.motionState='paused';return}queue()}
 function render(now){
  frame=0;
  if(paused()){gaze.reset();stage.dataset.motionState='paused';return}
  const form=getSkin(),still=reduced.matches||getReduced();
  stage.dataset.motionState=still?'still':'playing';
  if(!spriteBank.has(form)){
   if(waiting!==form){waiting=form;requestSprite(form).then(()=>{if(waiting===form)waiting=null;wake()},()=>{waiting=null;portrait.hidden=false})}
   return;
  }
  const activeMood=getMood();
  const picked=velvet?velvetBudMoods.indexOf(activeMood):-1;
  const expression=velvet?(picked>=0?picked:2):(Object.hasOwn(map,activeMood)||Boolean(moodFamily(activeMood)))?plushSprites[skinFor(activeMood)].mood:plushSprites[form].mood;
  const displayMood=(velvet?velvetPresets:moods)[expression];
  const changed=form!==active||nowMood!==expression;
  if(still&&!changed&&!dirty)return;
  if(changed){active=form;nowMood=expression;phase=velvet?-1:['poppy','tulip','peony','cosmos'].indexOf(form);idle.reset(now,phase);if(getMood()&&!velvet)idle.trigger(now,nowMood,phase)}
  canvas.dataset.still=still?'1':'0';
  if(measured===null){
   const cssSize=(canvas.hidden?portrait:canvas).getBoundingClientRect().width||stage.clientWidth;
   // Allow near-native original texture detail on Retina without a full 3x fill at each frame.
   measured=clamp(Math.ceil(Math.max(1,cssSize)*Math.min(devicePixelRatio||1,2.6)/32)*32,256,compact?384:832);
   if(canvas.width!==measured||canvas.height!==measured)canvas.width=canvas.height=measured;
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  }

  if(still)gaze.reset();
  const look=gaze.sample(now);
  const gesture=still?null:idle.sample(now,nowMood,phase,velvet ? .77 : 1);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(avatar.draw(ctx,form,displayMood,{now:still?now+500:now,time:still?0:now*.001*displayMood.pose.pace,strength:still?0:1,gazeX:look.x,gazeY:look.y,gazeFocus:look.focus,gesture,moodIndex:nowMood,accentY:isHome?120:164,homeLighting:isHome,stillExpression})){
   if(canvas.hidden){canvas.hidden=false;portrait.hidden=true;measured=null}
   if(stage.dataset.rendered!==form)stage.dataset.rendered=form;
   if(stillExpression)stage.dataset.expression=displayMood.name;
  }
  dirty=false;
  if(!still){
   const fps=compact?24:narrow.matches?24:look.moving?45:30;
   queue(Math.max(0,1000/fps-(performance.now()-now)-7));
  }
 }
 const intersections=new IntersectionObserver(items=>{inView=items[0]?.isIntersecting??false;wake()},{threshold:.04});
 intersections.observe(stage);
 const resized=new ResizeObserver(wake);resized.observe(stage);
 const state=new MutationObserver(wake);state.observe(stage,{attributes:true,attributeFilter:['data-docked']});if(pauseForDialog&&dialog)state.observe(dialog,{attributes:true,attributeFilter:['open']});
 stage.addEventListener('loom:mascot-update',wake,{signal});
 stage.addEventListener('click',()=>{if(!reduced.matches&&!getReduced()){const t=performance.now();idle.reset(t,phase);idle.trigger(t,nowMood,phase);wake()}},{signal});
 const canTrack=e=>e.pointerType!=='touch'&&!reduced.matches&&!getReduced();
 function aim(e){
  if(!canTrack(e))return;
  const r=stage.getBoundingClientRect();
  if(r.width&&r.height)gaze.aim(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1);
 }
 for(const event of ['pointerenter','pointermove'])stage.addEventListener(event,aim,{passive:true,signal});
 for(const event of ['pointerleave','pointercancel'])stage.addEventListener(event,e=>{if(canTrack(e))gaze.leave()},{passive:true,signal});
 reduced.addEventListener('change',wake,{signal});narrow.addEventListener('change',wake,{signal});window.addEventListener('resize',wake,{passive:true,signal});document.addEventListener('visibilitychange',wake,{signal});
 return ()=>{lifetime.abort();stop();intersections.disconnect();resized.disconnect();state.disconnect()};
}
