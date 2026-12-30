import { validQuad, pointInQuad, midpoint } from './quad.js';
const clamp01 = n => Math.max(0, Math.min(1, n));
const smooth = (a, b, x) => { const t = clamp01((x - a) / Math.max(.0001, b - a)); return t * t * (3 - 2 * t); };

export function attenuation(distance, sourceDistance = 60, mode = 'inverse-square') {
  const d = Math.max(0, distance), reference = Math.max(1, sourceDistance);
  if (mode === 'none') return 1;
  if (mode === 'linear') return reference / Math.max(reference, d);
  return (reference / Math.max(reference, d)) ** 2;
}

export function lightEnvelope(light, distance, range) {
  const feather = Math.max(.01, light.rangeFeather ?? .25);
  return attenuation(distance, light.referenceDistance, light.falloff) * (1 - smooth(range * (1 - feather), range, distance));
}

export function lightModulation(light, time) {
  const phase = time % (light.flickerEvery * 1000);
  const blink = light.flicker && phase < 170 ? (Math.sin(time * .14) > 0 ? .18 : .75) : 1;
  const pulse = light.pulse ? .75 + Math.sin(time * .002 * light.animationSpeed) * .25 : 1;
  return blink * pulse * light.opacity;
}

// Local coordinates: source at (0,0); cone points down its local Y axis.
export function sampleLocalLight(light, x, y) {
  let distance, range, shape = 1;
  if(light.quad&&validQuad(light.quad)&&['cone','shaft'].includes(light.lightStyle)){
    const q=light.quad;if(!pointInQuad(q,x,y))return 0;
    const source=midpoint(q[0],q[1]),end=midpoint(q[3],q[2]),dx=end.x-source.x,dy=end.y-source.y;
    const t=((x-source.x)*dx+(y-source.y)*dy)/Math.max(1,dx*dx+dy*dy);
    range=Math.max(...q.map(p=>Math.hypot(p.x-source.x,p.y-source.y)));distance=Math.hypot(x-source.x,y-source.y);
    const edgeDistance=(a,b)=>Math.abs((b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x))/Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));
    const width=Math.hypot(q[1].x-q[0].x,q[1].y-q[0].y)*(1-t)+Math.hypot(q[2].x-q[3].x,q[2].y-q[3].y)*t;
    shape=Math.min(1,Math.min(edgeDistance(q[0],q[3]),edgeDistance(q[1],q[2]))/Math.max(2,width*.12));
    shape*=1-smooth(1-(light.rangeFeather??.25),1,t);
    return light.intensity*shape*lightEnvelope(light,distance,range);
  }
  if (light.lightStyle === 'halo') {
    if(Math.abs(x)>light.radius||Math.abs(y)>light.radius)return 0;
    distance = Math.hypot(x, y); range = light.radius;
  } else if (light.lightStyle === 'neon') {
    if(Math.abs(x)>light.radius||y < -light.radius||y>light.length+light.radius)return 0;
    const lineY = Math.max(0, Math.min(light.length, y));
    distance = Math.hypot(x, y - lineY); range = light.radius;
  } else {
    if (y < 0 || y >= light.length) return 0;
    const half = (light.startWidth + (light.endWidth - light.startWidth) * y / light.length) / 2;
    if (half <= 0 || Math.abs(x) >= half) return 0;
    shape = 1 - smooth(.65, 1, Math.abs(x) / half);
    distance = Math.hypot(x, y); range = Math.hypot(light.length, light.endWidth / 2);
    // Fade longitudinally too: wide cones do not end at a bright straight edge.
    shape *= 1 - smooth(light.length * (1 - Math.max(.01, light.rangeFeather)), light.length, y);
  }
  if (distance >= range) return 0;
  return light.intensity * shape * lightEnvelope(light, distance, range);
}

export function worldLightSample(light, x, y, scale = light.scale || 1) {
  const angle = -(light.rotation || 0) * Math.PI / 180;
  const dx = (x - light.x) / scale, dy = (y - light.y) / scale;
  return sampleLocalLight(light, dx * Math.cos(angle) - dy * Math.sin(angle), dx * Math.sin(angle) + dy * Math.cos(angle));
}
