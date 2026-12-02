"use client";
import { useEffect, useRef, useState } from "react";
import { m as motion, useMotionValue, useTransform } from "framer-motion";

// The house, in depth. One real photo of the Grand plus a hand-built depth map (made from the
// photo's own cut-outs by scripts/theatre-depth.py: stage far, walls and balconies middle, front
// rows near). As the camera pushes in, each pixel moves by its own distance, so the front rows rush
// past, the balconies slide out and the stage holds. On desktop the camera leans a little with
// the pointer. Near the end of the push the front rows fall out of focus, like a real lens.
//
// The stage opening (where the fabric curtain hangs) is a DOM layer kept in register with the
// photo's far plane. If WebGL isn't available, `onFail` lets the Lobby fall back to its three
// flat plates.

const A = "/assets/theatre";
export const FOCUS = [0.5, 0.523]; // the stage, in photo coordinates (the plates' transform-origin)
const Z_NEAR = 1.25; // distance of the nearest row; the stage opening is at Z_FAR
const Z_FAR = 1.5;

const VERT = "attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
const FRAG = `precision mediump float;
varying vec2 v;
uniform sampler2D img;
uniform sampler2D dep;
uniform vec2 cover;
uniform vec2 focus;
uniform float m;
uniform vec2 sway;
float zOf(vec2 s){ return ${Z_NEAR.toFixed(2)} + ${(Z_FAR - Z_NEAR).toFixed(2)} * (1.0 - texture2D(dep, s).r); }
void main(){
  vec2 q = 0.5 + (vec2(v.x, 1.0 - v.y) - 0.5) * cover;
  vec2 s = q;
  for (int i = 0; i < 4; i++) {
    float z = zOf(clamp(s, 0.0, 1.0));
    s = focus + (q - focus - sway / z) * (z - m) / z;
  }
  s = clamp(s, 0.001, 0.999);
  float d = texture2D(dep, s).r;
  // focus pull: only the nearest rows, only as the camera closes in
  float r = smoothstep(0.7, 1.0, d) * smoothstep(0.15, 0.9, m) * 0.006;
  vec3 c = texture2D(img, s).rgb * 0.36;
  c += texture2D(img, s + vec2(r, 0.0)).rgb * 0.16;
  c += texture2D(img, s - vec2(r, 0.0)).rgb * 0.16;
  c += texture2D(img, s + vec2(0.0, r)).rgb * 0.16;
  c += texture2D(img, s - vec2(0.0, r)).rgb * 0.16;
  // the empty front rows fall into shadow, so the stage reads far away
  c *= 1.0 - 0.5 * smoothstep(0.78, 1.0, d);
  gl_FragColor = vec4(c, 1.0);
}`;
// cover: how much of the photo shows on each axis (the photo covers the screen, centred like the
// plates). m: camera travel toward the stage, 0..1. A pixel at distance z grows by z / (z - m),
// so the near rows grow more than the stage, as in a real dolly. The loop finds, for each screen
// pixel, which photo pixel lands there after the move.

const load = (src) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

export default function DepthHouse({ travel, onFail, children }) {
  const canvas = useRef(null);
  const still = useRef(null);
  const swayX = useMotionValue(0);
  const swayY = useMotionValue(0);
  const [ready, setReady] = useState(false);
  // The stage opening rides the far plane: same growth and the same lean as the stage in the photo.
  const openScale = useTransform(travel, (m) => Z_FAR / (Z_FAR - m));
  const openX = useTransform(swayX, (x) => `${(x / Z_FAR) * 100}%`);
  const openY = useTransform(swayY, (y) => `${(y / Z_FAR) * 100}%`);

  useEffect(() => {
    const c = canvas.current;
    const gl = c?.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
    if (!gl) {
      onFail();
      return;
    }
    let raf = 0;
    let alive = true;
    let draw = null;
    const request = () => {
      if (!raf && draw) raf = requestAnimationFrame(draw);
    };
    // the photo the still already picked (srcset), so it's only downloaded once
    const photoSrc = still.current?.currentSrc || `${A}/lobby-photo-1920.webp`;
    Promise.all([load(photoSrc), load(`${A}/lobby-depth.png`)])
      .then(([photo, depth]) => {
        if (!alive) return;
        const sh = (type, src) => {
          const o = gl.createShader(type);
          gl.shaderSource(o, src);
          gl.compileShader(o);
          return o;
        };
        const pr = gl.createProgram();
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
        gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("shader");
        gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(pr, "p");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const tex = (im, unit) => {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        };
        tex(photo, 0);
        tex(depth, 1);
        const u = (n) => gl.getUniformLocation(pr, n);
        gl.uniform1i(u("img"), 0);
        gl.uniform1i(u("dep"), 1);
        gl.uniform2f(u("focus"), FOCUS[0], FOCUS[1]);
        draw = () => {
          raf = 0;
          const dpr = Math.min(devicePixelRatio || 1, 1.5);
          const w = Math.round(c.clientWidth * dpr);
          const h = Math.round(c.clientHeight * dpr);
          if (c.width !== w || c.height !== h) {
            c.width = w;
            c.height = h;
          }
          gl.viewport(0, 0, w, h);
          const ca = w / h;
          const pa = photo.naturalWidth / photo.naturalHeight;
          gl.uniform2f(u("cover"), ca > pa ? 1 : ca / pa, ca > pa ? pa / ca : 1);
          gl.uniform1f(u("m"), travel.get());
          gl.uniform2f(u("sway"), swayX.get(), swayY.get());
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };
        draw();
        setReady(true);
      })
      .catch(() => alive && onFail());
    const offs = [travel.on("change", request), swayX.on("change", request), swayY.on("change", request)];
    addEventListener("resize", request);
    return () => {
      alive = false;
      offs.forEach((off) => off());
      removeEventListener("resize", request);
      cancelAnimationFrame(raf);
    };
  }, [travel, swayX, swayY, onFail]);

  // Desktop: the camera leans a little with the pointer, so the depth shows even when you hold still.
  useEffect(() => {
    if (navigator.webdriver || !matchMedia("(pointer: fine)").matches) return;
    let tx = 0;
    let ty = 0;
    let raf = 0;
    const tick = () => {
      swayX.set(swayX.get() + (tx - swayX.get()) * 0.08);
      swayY.set(swayY.get() + (ty - swayY.get()) * 0.08);
      raf = Math.abs(tx - swayX.get()) + Math.abs(ty - swayY.get()) > 0.0002 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e) => {
      tx = (e.clientX / innerWidth - 0.5) * 0.03;
      ty = (e.clientY / innerHeight - 0.5) * 0.02;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, [swayX, swayY]);

  return (
    <>
      {/* the flat photo shows until the depth view has drawn its first frame (behind the closed doors) */}
      {!ready && (
        // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP set
        <img
          ref={still}
          className="gt-depth-still"
          src={`${A}/lobby-photo-1920.webp`}
          srcSet={`${A}/lobby-photo-1280.webp 1280w, ${A}/lobby-photo-1920.webp 1920w`}
          sizes="max(100vw, 150vh)"
          alt=""
          decoding="async"
        />
      )}
      <canvas ref={canvas} className="gt-depth" data-ready={ready ? "" : undefined} role="img" aria-label="The Grand Theatre's auditorium, seen from the balcony" />
      <motion.div className="gt-set" style={{ scale: openScale, x: openX, y: openY }} aria-hidden>
        {children}
      </motion.div>
    </>
  );
}
