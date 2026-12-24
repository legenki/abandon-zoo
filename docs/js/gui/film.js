// The film's stage: a frame's shapes, drawn as they stand at second `t`.
//
// Nothing here keeps time or knows the story. Given the end of a frame it draws
// the frame finished, which is all that reduced motion needs.

import { luminance, TOKENS } from '../daylight.js';

// Silt, water and paper: the Mac app's own colours, by day and by night.
const GROUND = {
  day: {
    silt: '#b7ab97',
    siltSoft: '#e6dfd0',
    water: '#8ea6a3',
    paper: '#fffdf6',
    shade: 'rgba(60, 50, 30, 0.18)',
  },
  night: {
    silt: '#80766a',
    siltSoft: '#2e2a26',
    water: '#4a6562',
    paper: '#38332b',
    shade: 'rgba(0, 0, 0, 0.45)',
  },
};

const FONTS = {
  mono: '"IBM Plex Mono", Menlo, monospace',
  serif: 'Georgia, "Times New Roman", serif',
  sans: '"Helvetica Neue", Arial, sans-serif',
};

/** The page's palette as it is painted now, with the ground added. */
export function filmColours() {
  const style = getComputedStyle(document.documentElement);
  const page = Object.fromEntries(
    TOKENS.map((name) => [name, style.getPropertyValue(`--${name}`).trim()]),
  );
  return {
    ...page,
    btnInk: style.getPropertyValue('--btn-ink').trim(),
    ...(luminance(page.bg) < 0.4 ? GROUND.night : GROUND.day),
  };
}

const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (p) => 1 - (1 - p) ** 3;

/** How far along a shape is: 0 before it comes, 1 once it has. */
const progress = (at, dur, t) => (t < at ? 0 : dur ? clamp((t - at) / dur) : 1);

function trace(ctx, curve, closed) {
  ctx.beginPath();
  ctx.moveTo(...curve[0]);
  for (const to of curve.slice(1)) {
    if (to.length === 2) ctx.lineTo(...to);
    else ctx.bezierCurveTo(...to);
  }
  if (closed) ctx.closePath();
}

/** A line up to where the hand has got. */
function stroke(ctx, curve, p, colour) {
  if (p <= 0) return;
  // Longer than any stroke on this stage, so the dash never comes round again.
  const far = 4000;
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (p < 1) ctx.setLineDash([lengthOf(curve) * p, far]);
  trace(ctx, curve, false);
  ctx.stroke();
  ctx.restore();
}

/** Near enough: the way through sixteen points of every step. */
function lengthOf(curve) {
  let total = 0;
  let from = curve[0];
  for (const to of curve.slice(1)) {
    const end = to.slice(-2);
    const [a, b] = to.length === 6 ? [to.slice(0, 2), to.slice(2, 4)] : [];
    let last = from;
    for (let i = 1; i <= 16; i++) {
      const s = i / 16;
      const point = [0, 1].map((n) =>
        a
          ? (1 - s) ** 3 * from[n] +
            3 * (1 - s) ** 2 * s * a[n] +
            3 * (1 - s) * s ** 2 * b[n] +
            s ** 3 * end[n]
          : from[n] + (end[n] - from[n]) * s,
      );
      total += Math.hypot(point[0] - last[0], point[1] - last[1]);
      last = point;
    }
    from = end;
  }
  return total;
}

function drawText(ctx, shape, p, t, colours) {
  const face = FONTS[shape.font] || FONTS.sans;
  ctx.font = `${shape.bold ? 600 : 400} ${shape.size || 14}px ${face}`;
  ctx.textAlign = shape.align || 'start';
  ctx.fillStyle = colours[shape.color || 'ink'];
  const letters = [...shape.text];
  const text =
    shape.fx === 'type'
      ? letters.slice(0, Math.ceil(letters.length * p)).join('')
      : shape.text;
  ctx.fillText(text, shape.x, shape.y);
  if (!shape.pen) return;
  // Only a line that starts at `x` is underlined.
  const { x, y } = shape;
  const w = ctx.measureText(shape.text).width;
  stroke(
    ctx,
    [
      [x, y + 6],
      [x + w * 0.3, y + 3, x + w * 0.6, y + 9, x + w, y + 5],
    ],
    ease(progress(shape.pen, 0.6, t)),
    colours.accent,
  );
}

function draw(ctx, shape, t, colours) {
  const { k, fx, at = 0, dur = 0, out } = shape;
  const p = progress(at, dur, t);
  if (k === 'pen') {
    stroke(ctx, shape.curve, ease(p), colours[shape.color || 'accent']);
    return;
  }
  if (((fx || at) && p <= 0) || (out && t >= out)) return;

  ctx.save();
  if (fx === 'in') {
    ctx.globalAlpha = ease(p);
    ctx.translate(0, (1 - ease(p)) * 7);
  } else if (fx === 'fall') {
    ctx.globalAlpha = clamp(p * 3);
    ctx.translate(0, (1 - ease(p)) * -20);
  } else if (fx === 'shake') {
    ctx.globalAlpha = clamp(p * 6);
    ctx.translate(Math.sin(p * Math.PI * 7) * 6 * (1 - p), 0);
  }
  ctx.globalAlpha *= shape.alpha ?? 1;
  if (k === 'text') {
    drawText(ctx, shape, p, t, colours);
  } else {
    if (k === 'poly') {
      trace(ctx, shape.curve, true);
    } else {
      ctx.beginPath();
      ctx.roundRect(shape.x, shape.y, shape.w, shape.h, shape.r || 0);
    }
    if (shape.fill) {
      ctx.save();
      if (shape.lift) {
        // A shadow is measured in the canvas's own points, not the stage's.
        const { a: scale } = ctx.getTransform();
        ctx.shadowColor = colours.shade;
        ctx.shadowBlur = 24 * scale;
        ctx.shadowOffsetY = 9 * scale;
      }
      ctx.fillStyle = colours[shape.fill];
      ctx.fill();
      ctx.restore();
    }
    if (shape.line) {
      ctx.strokeStyle = colours[shape.line];
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** No stage is drawn larger than this, however much room there is. */
const LARGEST = 1.12;

/** Draw a frame at `t` seconds, in the middle of whatever room there is. */
export function drawFrame(canvas, film, frame, t, colours = filmColours()) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  // The panel's own ground: silt, let through a little.
  canvas.style.backgroundColor = `${colours.siltSoft}b3`;
  const ctx = canvas.getContext('2d');
  const scale = Math.min(
    width / film.width,
    height / film.height,
    LARGEST * ratio,
  );
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(
    scale,
    0,
    0,
    scale,
    (width - film.width * scale) / 2,
    (height - film.height * scale) / 2,
  );
  for (const shape of frame.shapes) draw(ctx, shape, t, colours);
}
