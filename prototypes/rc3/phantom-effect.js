'use strict';
// Bench-only prototype targeting cluster-render@0.9.4. No vehicle connection.
const FS = `precision highp float;
varying vec2 v_uv;
uniform highp float u_time;
uniform float u_charge;
uniform float u_motion;
uniform float u_burst;
uniform vec3 u_tint;
void main() {
  vec2 p = (v_uv - vec2(0.5)) * vec2(2.0, 1.0);
  float r = length(p);
  float t = u_time * u_motion;
  float a = atan(p.y, p.x + 0.00001);
  float wave = 0.028 * sin(a * 5.0 - t * 2.0) * u_motion;
  float radius = 0.24 + u_charge * 0.12 + wave;
  float ring = exp(-abs(r - radius) * 48.0);
  float halo = exp(-abs(r - radius) * 11.0);
  float pulse = 0.8 + 0.2 * sin(t * 3.0);
  float burst = exp(-abs(r - (0.16 + u_burst * 0.36)) * 35.0) * u_burst * (1.0 - u_burst);
  float edge = 1.0 - smoothstep(0.42, 0.49, r);
  float alpha = clamp((ring * 0.45 + halo * 0.22) * (0.22 + 0.78 * u_charge) * pulse + burst * 0.75, 0.0, 0.65) * edge;
  gl_FragColor = vec4(u_tint, alpha);
}`;
const TINT = {comfort:[0.65,0.35,0.95],eco:[0.35,0.7,0.95],sport:[0.85,0.2,0.95],plus:[1,0.12,0.46]};
function uniforms(s) {
  if (!s || typeof s.rpm !== 'number' || !isFinite(s.rpm) || s.rpm < 0 || s.rpm > 9000 || !Object.prototype.hasOwnProperty.call(TINT,s.mode)) throw Error('invalid synthetic telemetry');
  const motion = s.motion === true;
  const burst = motion && typeof s.burst === 'number' && isFinite(s.burst) ? Math.max(0,Math.min(1,s.burst)) : 0;
  return {u_charge:[Math.max(0,Math.min(1,(s.rpm-1500)/5000))],u_motion:[motion?1:0],u_burst:[burst],u_tint:TINT[s.mode].slice()};
}
// Adapter for a MOCK renderer only. Deliberately not called from the MGU app.
function paint(mock,ref,s) {
  if (!mock || mock.benchOnly !== true || !Number.isInteger(ref) || ref <= 0) throw Error('bench renderer required');
  const u = uniforms(s);
  Object.keys(u).forEach(k=>mock.uniform(ref,k,u[k]));
}
module.exports={FS,uniforms,paint};
