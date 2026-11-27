// ============================================================================
// Grafana Business Charts (Apache ECharts) — Globo 3D de Acessos M365 Entra ID
// Destaca em Vermelho (#F2495C) países com Taxa de Falha >= 20%
// ============================================================================
const echarts = context.echarts;
const chart = context.panel.chart;
const HUB = [-46.63, -23.55]; // Tenant M365 (Brasil - São Paulo)
const GEO_URL = 'https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json';
const logins = {}, fails = {};
const arr = (vals) => vals ? (Array.isArray(vals) ? vals : (vals.toArray ? vals.toArray() : Array.from(vals))) : [];

context.panel.data.series.forEach((s) => {
  const nums = s.fields.filter((x) => x.type === 'number');
  const strs = s.fields.filter((x) => x.type === 'string');
  const isA = (s.refId || 'A') === 'A';
  const add = (lb, v) => {
    const c = lb.Country || lb.country;
    if (!c) return;
    if (isA) {
      const lat = Number(lb.Latitude ?? lb.lat), lon = Number(lb.Longitude ?? lb.lon);
      if (!isFinite(lat) || !isFinite(lon)) return;
      const e = logins[c] || { c, lon, lat, v: 0 };
      e.v += v; logins[c] = e;
    } else {
      fails[c] = (fails[c] || 0) + v;
    }
  };
  if (strs.length && nums.length) {
    const val = arr(nums[nums.length - 1].values);
    val.forEach((v, i) => {
      const lb = Object.assign({}, nums[nums.length - 1].labels || {});
      strs.forEach((sf) => { lb[sf.name] = String(arr(sf.values)[i]); });
      add(lb, Number(v) || 0);
    });
  } else {
    nums.forEach((f) => {
      const vs = arr(f.values);
      add(f.labels || {}, Number(vs[vs.length - 1]) || 0);
    });
  }
});

const interp = (a, b, t) => {
  const toV = (p) => [Math.cos(p[1] * R) * Math.cos(p[0] * R), Math.cos(p[1] * R) * Math.sin(p[0] * R), Math.sin(p[1] * R)];
  const A = toV(a), B = toV(b);
  const d = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
  if (d < 1e-6) return a;
  const k1 = Math.sin((1 - t) * d) / Math.sin(d), k2 = Math.sin(t * d) / Math.sin(d);
  const x = k1 * A[0] + k2 * B[0], y = k1 * A[1] + k2 * B[1], z = k1 * A[2] + k2 * B[2];
  return [Math.atan2(y, x) / R, Math.atan2(z, Math.hypot(x, y)) / R];
};

const edges = Object.values(logins);
const maxV = Math.max(1, ...edges.map((e) => e.v));
const rate = (e) => ((fails[e.c] || 0) / e.v) * 100;
const R = Math.PI / 180;
window.__m365rot = window.__m365rot || [40, -15];
const rot = window.__m365rot;

const project = (p) => {
  if (p[0] >= 900) { const k = Math.round(p[1]) % 4; return [[-1, -1], [1, -1], [1, 1], [-1, 1]][k]; }
  const l = p[0] * R, f = p[1] * R, l0 = -rot[0] * R, f0 = -rot[1] * R;
  const cosc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l - l0);
  let x = Math.cos(f) * Math.sin(l - l0);
  let y = Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l - l0);
  if (cosc < 0) { const n = Math.hypot(x, y) || 1; x /= n; y /= n; }
  return [x, -y];
};

const unproject = (p) => {
  const x = p[0], y = -p[1], rho = Math.min(1, Math.hypot(x, y)), c = Math.asin(rho);
  const l0 = -rot[0] * R, f0 = -rot[1] * R;
  const f = rho ? Math.asin(Math.cos(c) * Math.sin(f0) + (y * Math.sin(c) * Math.cos(f0)) / rho) : f0;
  const l = l0 + Math.atan2(x * Math.sin(c), rho * Math.cos(c) * Math.cos(f0) - y * Math.sin(c) * Math.sin(f0));
  return [l / R, f / R];
};

const visible = (p) => {
  const l = p[0] * R, f = p[1] * R, l0 = -rot[0] * R, f0 = -rot[1] * R;
  return Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l - l0) >= 0;
};

if (!echarts.getMap('m365world2') && !window.__m365loading2) {
  window.__m365loading2 = true;
  fetch(GEO_URL).then((r) => r.json()).then((g) => {
    g.features.push({ type: 'Feature', properties: { name: '__frame' }, geometry: { type: 'Polygon', coordinates: [[[999, 0], [999, 1], [999, 2], [999, 3], [999, 0]]] } });
    echarts.registerMap('m365world2', g);
    chart.setOption(build(), true);
  });
}

function build() {
  const has = !!echarts.getMap('m365world2');
  const pts = edges.filter((e) => visible([e.lon, e.lat]));
  const col = (e) => rate(e) >= 20 ? '#F2495C' : '#5794F2';

  return {
    backgroundColor: 'transparent',
    animation: false,
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(20,24,34,0.95)',
      borderColor: '#5794F2',
      borderWidth: 1,
      padding: [10, 14],
      textStyle: { color: '#eee' },
      formatter: (p) => p.data && p.data.c
        ? '<div style=font-size:16px;font-weight:600;margin-bottom:4px>' + p.data.c + '</div>' +
          '<div style=font-size:14px>Logins: <b>' + p.data.v + '</b></div>' +
          '<div style=font-size:12px;color:' + (p.data.r >= 20 ? '#F2495C' : '#aaa') + '>Falha: ' + p.data.r.toFixed(1) + '%</div>'
        : ''
    },
    geo: has ? {
      map: 'm365world2',
      regions: [{ name: '__frame', itemStyle: { areaColor: 'transparent', borderColor: 'transparent' } }],
      roam: false,
      silent: true,
      projection: { project, unproject },
      itemStyle: { areaColor: 'rgba(140,150,170,0.25)', borderColor: 'rgba(140,150,170,0.4)', borderWidth: 0.5 },
      layoutCenter: ['50%', '50%'],
      layoutSize: (95 * (window.__m365zoom || 1)) + '%'
    } : undefined,
    series: has ? [
      {
        type: 'lines', coordinateSystem: 'geo', polyline: true, zlevel: 1,
        effect: { show: true, period: 4, trailLength: 0.3, symbolSize: 4, constantSpeed: 40 },
        lineStyle: { width: 1.5, opacity: 0.6 },
        data: (() => {
          const out = [];
          edges.forEach((e) => {
            let seg = [];
            for (let i = 0; i <= 48; i++) {
              const p = interp([e.lon, e.lat], HUB, i / 48);
              if (visible(p)) seg.push(p);
              else { if (seg.length > 1) out.push({ coords: seg, lineStyle: { color: col(e) } }); seg = []; }
            }
            if (seg.length > 1) out.push({ coords: seg, lineStyle: { color: col(e) } });
          });
          return out;
        })()
      },
      {
        type: 'effectScatter', coordinateSystem: 'geo', zlevel: 2,
        rippleEffect: { scale: 2.5 },
        symbolSize: (v, p) => 6 + Math.sqrt(p.data.v / maxV) * 20,
        label: { show: true, formatter: (p) => p.data.c, position: 'right', color: '#ccc', fontSize: 11 },
        data: pts.map((e) => ({ value: [e.lon, e.lat], c: e.c, v: e.v, r: rate(e), itemStyle: { color: col(e) } }))
      },
      {
        type: 'scatter', coordinateSystem: 'geo', zlevel: 3, symbol: 'rect', symbolSize: 8,
        itemStyle: { color: '#fff' },
        label: { show: true, formatter: 'Tenant M365', position: 'top', color: '#fff' },
        data: visible(HUB) ? [{ value: HUB }] : []
      }
    ] : []
  };
}
return build();
