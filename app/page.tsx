"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const groups = [
  { name: "硬骨鱼纲", value: 3937, color: "#49b9c7" },
  { name: "鸟纲", value: 1569, color: "#f3b45b" },
  { name: "两栖纲", value: 399, color: "#8fc77b" },
  { name: "爬行纲", value: 185, color: "#bd9ad7" },
  { name: "哺乳纲", value: 137, color: "#ef7d73" },
  { name: "其他鱼类", value: 7, color: "#8593a0" },
];
const maxGroupValue = Math.max(...groups.map((item) => item.value));

const chapters = [
  ["01", "85%意味着什么", "overview"],
  ["02", "水下的断点", "fish"],
  ["03", "天空的断点", "birds"],
  ["04", "地图的空白", "blindspot"],
  ["05", "重新连接", "restore"],
];

function MiniLineChart() {
  const [hoveredSystem, setHoveredSystem] = useState<string | null>(null);
  const systems = [
      { label: "淡水", end: 15, decline: 85, color: "#52c4d1" },
      { label: "陆地", end: 31, decline: 69, color: "#f1b35d" },
      { label: "海洋", end: 44, decline: 56, color: "#9aadb5" },
    ];
    const x = (year: number) => 52 + ((year - 1970) / 50) * 286;
    const y = (value: number) => 24 + ((100 - value) / 100) * 184;

  return (
      <figure className="chart-shell system-slope">
        <figcaption>
          <strong>三大生态系统的受监测种群指数</strong>
          <span>悬停曲线查看数据</span>
        </figcaption>
        <div className="slope-canvas">
        <svg viewBox="0 0 400 250" role="img" aria-labelledby="systems-chart-title systems-chart-desc">
          <title id="systems-chart-title">1970至2020年淡水、陆地和海洋种群指数变化</title>
          <desc id="systems-chart-desc">淡水指数由100降至15，陆地降至31，海洋降至44。</desc>
          {[0, 25, 50, 75, 100].map((value) => (
            <g key={value}>
              <line x1="52" y1={y(value)} x2="338" y2={y(value)} className="grid-line" />
              <text x="42" y={y(value) + 4} textAnchor="end" className="axis-label">{value}</text>
            </g>
          ))}
          {systems.map((system) => (
            <g key={system.label} className={`slope-series ${hoveredSystem === system.label ? "is-active" : ""}`} onMouseEnter={() => setHoveredSystem(system.label)} onMouseLeave={() => setHoveredSystem(null)} onFocus={() => setHoveredSystem(system.label)} onBlur={() => setHoveredSystem(null)} tabIndex={0} aria-label={`${system.label}种群指数从100降至${system.end}，下降${system.decline}%`}>
              <line className="slope-hit" x1={x(1970)} y1={y(100)} x2={x(2020)} y2={y(system.end)} />
              <line x1={x(1970)} y1={y(100)} x2={x(2020)} y2={y(system.end)} stroke={system.color} strokeWidth="3" />
            </g>
          ))}
          <text x={x(1970)} y="232" textAnchor="middle" className="year-label">1970</text>
          <text x={x(2020)} y="232" textAnchor="middle" className="year-label">2020</text>
        </svg>
        {hoveredSystem && (() => {
          const system = systems.find((item) => item.label === hoveredSystem)!;
          return <div className="slope-tooltip" style={{ borderColor: system.color }} role="status">
            <span style={{ color: system.color }}>{system.label}</span>
            <strong>下降 {system.decline}%</strong>
            <dl><div><dt>1970</dt><dd>100</dd></div><div><dt>2020</dt><dd>{system.end}</dd></div></dl>
            <p>受监测种群的加权相对丰度指数</p>
          </div>;
        })()}
        </div>
        <p className="chart-source">来源：WWF/ZSL《Living Planet Report 2024》。指数衡量受监测种群的平均相对变化，不代表动物个体总数；图中直线只连接1970与2020两个端点，不表示逐年变化轨迹。</p>
      </figure>
  );
}

type CoverageCell = { lon: number; lat: number; records: number; species: number; longRecords: number; medianLastYear: number; fish: number; birds: number; other: number };
type CoverageData = { metadata: { specificLocationRecords: number; excludedAreaMidpoints: number; uniqueSpecies: number }; cells: CoverageCell[] };
type GeoGeometry = { type: "Polygon" | "MultiPolygon"; coordinates: number[][][] | number[][][][] };
type RiverSample = { id: number; name: string; x: number; y: number; csi: number; dor: number; dof: number; flow: number; status: string };
type RiverData = { metadata: { sourceReaches: number; displayReaches: number; displayThreshold: string }; paths: Record<string, Record<string, string>>; samples: RiverSample[] };
type DamCell = { lon: number; lat: number; count: number };
type FishPoint = { id: number; species: string; common: string; region: string; country: string; lon: number; lat: number; annual: number; category: "decline" | "stable" | "increase"; first: number; last: number; observations: number; distanceKm: number; river: string; csi: number; dor: number; dof: number; status: "free" | "good" | "impacted"; upstreamDams: number; upstreamDamsKnownYear: number; nearestUpstreamDamKm: number | null; earliestUpstreamDamYear: number | null; latestUpstreamDamYear: number | null };
type FishMatchData = { metadata: { candidateSeries: number; matchedWithin25Km: number; unmatched: number }; summary: Record<string, { records: number; species: number; declining: number; stable: number; increasing: number; medianAnnual: number }>; points: FishPoint[] };
type BirdPoint = { id: number; species: string; common: string; order: string; location: string; country: string; region: string; lon: number; lat: number; annual: number; category: "decline" | "stable" | "increase"; first: number; last: number; observations: number; span: number };
type BirdRegion = { region: string; records: number; species: number; declining: number; declineShare: number; medianSpan: number };
type BirdData = { metadata: { records: number; specificRecords: number; species: number }; regions: BirdRegion[]; points: BirdPoint[] };

const project = ([lon, lat]: number[]) => [20 + ((lon + 180) / 360) * 960, 20 + ((90 - lat) / 180) * 470];
const ringPath = (ring: number[][]) => ring.map((point, index) => `${index ? "L" : "M"}${project(point).join(" ")}`).join(" ") + "Z";
const geometryPath = (geometry: GeoGeometry) => geometry.type === "Polygon"
  ? (geometry.coordinates as number[][][]).map(ringPath).join(" ")
  : (geometry.coordinates as number[][][][]).flatMap((polygon) => polygon.map(ringPath)).join(" ");

function MonitoringMap() {
  const [coverage, setCoverage] = useState<CoverageData | null>(null);
  const [land, setLand] = useState<GeoGeometry[]>([]);
  const [group, setGroup] = useState<"records" | "fish" | "birds" | "other">("records");
  const [hovered, setHovered] = useState<{ cell: CoverageCell; cx: number; cy: number } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("./data/lpd-freshwater-grid.json").then((response) => response.json()),
      fetch("./data/world-110m.geojson").then((response) => response.json()),
    ]).then(([coverageData, world]) => {
      setCoverage(coverageData);
      setLand(world.features.map((feature: { geometry: GeoGeometry }) => feature.geometry));
    });
  }, []);

  const visibleCells = coverage?.cells.filter((cell) => cell[group] > 0) ?? [];
  const maxValue = Math.max(1, ...visibleCells.map((cell) => cell[group]));
  const labels = { records: "全部记录", fish: "鱼类", birds: "水鸟", other: "其他类群" };
  const latitude = (value: number) => `${Math.abs(value)}°${value < 0 ? "S" : "N"}`;
  const longitude = (value: number) => `${Math.abs(value)}°${value < 0 ? "W" : "E"}`;

  return (
    <figure className="coverage-map">
      <div className="map-toolbar">
        <div><strong>全球淡水种群监测覆盖</strong><span>每个圆表示一个5°网格，面积随记录数增加</span></div>
        <div className="map-filters" role="group" aria-label="选择地图类群">
          {(Object.keys(labels) as Array<keyof typeof labels>).map((key) => <button key={key} className={group === key ? "active" : ""} onClick={() => setGroup(key)}>{labels[key]}</button>)}
        </div>
      </div>
      <div className="interaction-guide" aria-label="地图交互说明">
        <span><b>1</b> 点击标签切换类群</span>
        <span><b>2</b> 悬停圆点查看信息</span>
      </div>
      {!coverage ? <div className="map-loading">正在读取监测数据…</div> : (
        <div className="map-canvas">
        <svg viewBox="0 0 1000 510" role="img" aria-label={`${labels[group]}淡水种群监测覆盖地图`}>
          <rect width="1000" height="510" className="ocean-bg" />
          {[-60, -30, 0, 30, 60].map((lat) => <line key={`lat${lat}`} x1="20" y1={project([0, lat])[1]} x2="980" y2={project([0, lat])[1]} className="map-grid" />)}
          {[-120, -60, 0, 60, 120].map((lon) => <line key={`lon${lon}`} x1={project([lon, 0])[0]} y1="20" x2={project([lon, 0])[0]} y2="490" className="map-grid" />)}
          <g className="land-layer">{land.map((geometry, index) => <path key={index} d={geometryPath(geometry)} />)}</g>
          <g className={`coverage-dots coverage-${group}`}>
            {visibleCells.map((cell) => {
              const [cx, cy] = project([cell.lon + 2.5, cell.lat + 2.5]);
              const value = cell[group];
              const radius = 2.2 + Math.sqrt(value / maxValue) * 15;
              const description = `${latitude(cell.lat)}至${latitude(cell.lat + 5)}、${longitude(cell.lon)}至${longitude(cell.lon + 5)}；${labels[group]}${value}条；${cell.species}个物种；${cell.longRecords}条长期序列；观测结束年份中位数${cell.medianLastYear}年`;
              return <circle key={`${cell.lon}-${cell.lat}`} cx={cx} cy={cy} r={radius} tabIndex={0} aria-label={description} onMouseEnter={() => setHovered({ cell, cx, cy })} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered({ cell, cx, cy })} onBlur={() => setHovered(null)} />;
            })}
          </g>
        </svg>
        {hovered && <div className={`map-tooltip ${hovered.cx > 720 ? "align-right" : ""}`} style={{ left: `${hovered.cx / 10}%`, top: `${hovered.cy / 5.1}%` }} role="status">
          <strong>{latitude(hovered.cell.lat)}—{latitude(hovered.cell.lat + 5)} · {longitude(hovered.cell.lon)}—{longitude(hovered.cell.lon + 5)}</strong>
          <dl>
            <div><dt>{labels[group]}</dt><dd>{hovered.cell[group]}条</dd></div>
            <div><dt>涉及物种</dt><dd>{hovered.cell.species}种</dd></div>
            <div><dt>长期序列</dt><dd>{hovered.cell.longRecords}条</dd></div>
            <div><dt>观测结束年份中位数</dt><dd>{hovered.cell.medianLastYear}</dd></div>
          </dl>
        </div>}
        </div>
      )}
      {coverage && <div className="map-stats"><span><b>{coverage.metadata.specificLocationRecords.toLocaleString()}</b>条具体地点记录</span><span><b>{coverage.metadata.uniqueSpecies.toLocaleString()}</b>个物种</span><span><b>{coverage.metadata.excludedAreaMidpoints.toLocaleString()}</b>条区域中点记录未上图</span></div>}
      <figcaption>筛选：淡水系统、纳入LPR 2024、非重复序列、1970—2020年至少两个观测值。地图仅表示监测覆盖，空白不等于没有动物或没有生态危机。底图：Natural Earth。</figcaption>
    </figure>
  );
}

function RiverConnectivityMap() {
  const [rivers, setRivers] = useState<RiverData | null>(null);
  const [land, setLand] = useState<GeoGeometry[]>([]);
  const [dams, setDams] = useState<DamCell[]>([]);
  const [metric, setMetric] = useState<"status" | "csi" | "dor">("status");
  const [showDams, setShowDams] = useState(true);
  const [hovered, setHovered] = useState<RiverSample | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("./data/ffr-major-rivers.json").then((response) => response.json()),
      fetch("./data/world-110m.geojson").then((response) => response.json()),
      fetch("./data/gdw-summary.json").then((response) => response.json()),
    ]).then(([riverData, world, damData]) => {
      setRivers(riverData);
      setLand(world.features.map((feature: { geometry: GeoGeometry }) => feature.geometry));
      setDams(damData.grid);
    });
  }, []);

  const schemes = {
    status: { free: ["自由流动", "#58c5bd"], good: ["连通较好", "#f0b65f"], impacted: ["受到影响", "#d26455"] },
    csi: { high: ["CSI 95—100", "#58c5bd"], medium: ["CSI 70—95", "#f0b65f"], low: ["CSI 低于70", "#d26455"] },
    dor: { low: ["DOR 低于10", "#58c5bd"], medium: ["DOR 10—50", "#f0b65f"], high: ["DOR 高于50", "#d26455"] },
  } as const;
  const scheme = schemes[metric];

  return <figure className="river-map">
    <div className="river-map-head"><div><strong>全球主要河流的连通性</strong><span>为保证可读性，地图仅绘制平均流量≥1,000 m³/s的河段；底层FFR数据包含8,477,883条河段</span></div><label><input type="checkbox" checked={showDams} onChange={(event) => setShowDams(event.target.checked)} />显示GDW记录密度</label></div>
    <div className="river-controls" role="group" aria-label="切换河流指标">
      <button className={metric === "status" ? "active" : ""} onClick={() => setMetric("status")}>自由流动状态</button>
      <button className={metric === "csi" ? "active" : ""} onClick={() => setMetric("csi")}>CSI连通性</button>
      <button className={metric === "dor" ? "active" : ""} onClick={() => setMetric("dor")}>DOR调节压力</button>
    </div>
    <div className="interaction-guide"><span><b>1</b> 点击切换指标</span><span><b>2</b> 悬停河流节点查看信息</span></div>
    <div className="river-canvas">
      {!rivers ? <div className="map-loading">正在读取河流网络…</div> : <svg viewBox="0 0 1000 510" role="img" aria-label="全球主要河流连通性地图">
        <rect width="1000" height="510" className="ocean-bg" />
        <g className="river-land">{land.map((geometry, index) => <path key={index} d={geometryPath(geometry)} />)}</g>
        <g className="river-lines">{Object.entries(rivers.paths[metric]).map(([key, path]) => <path key={key} d={path} fill="none" stroke={scheme[key as keyof typeof scheme]?.[1] ?? "#60777d"} />)}</g>
        {showDams && <g className="dam-density">{dams.map((cell) => { const [cx, cy] = project([cell.lon + 1, cell.lat + 1]); return <circle key={`${cell.lon}-${cell.lat}`} cx={cx} cy={cy} r={Math.min(7, 1 + Math.sqrt(cell.count) / 2)} />; })}</g>}
        <g className="river-hover-points">{rivers.samples.map((sample) => <circle key={sample.id} cx={sample.x} cy={sample.y} r="5" tabIndex={0} aria-label={`${sample.name}，CSI ${sample.csi}`} onMouseEnter={() => setHovered(sample)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(sample)} onBlur={() => setHovered(null)} />)}</g>
      </svg>}
      {hovered && <div className={`river-tooltip ${hovered.x > 720 ? "align-right" : ""}`} style={{ left: `${hovered.x / 10}%`, top: `${hovered.y / 5.1}%` }}><strong>{hovered.name}</strong><dl><div><dt>CSI连通性</dt><dd>{hovered.csi}</dd></div><div><dt>DOR调节压力</dt><dd>{hovered.dor}</dd></div><div><dt>DOF破碎压力</dt><dd>{hovered.dof}</dd></div><div><dt>平均流量</dt><dd>{hovered.flow.toLocaleString()} m³/s</dd></div></dl></div>}
    </div>
    <div className="river-legend">{Object.entries(scheme).map(([key, value]) => <span key={key}><i style={{ background: value[1] }} />{value[0]}</span>)}{showDams && <span><i className="dam-key" />GDW障碍物记录密度</span>}</div>
    <figcaption>CSI为连通状态指数，100代表完全连通；DOR衡量水坝蓄水对天然流量的调节压力。GDW密度层汇总质量为Verified、Good或Fair的河网配准位置，包含水坝、船闸等障碍物，并非全球全部小型障碍物的完整普查。地图呈现FFR研究发布时的压力格局，不代表1970—2020年的逐年变化，也不能单独证明障碍物导致某个鱼类种群下降。来源：Grill等（2019）FFR；Global Dam Watch v1.0。</figcaption>
  </figure>;
}

function RiverBarrierExplainer() {
  const [dammed, setDammed] = useState(false);
  return <figure className="barrier-explainer">
    <div className="barrier-head">
      <div className="barrier-title-row">
        <strong>一座水坝，如何改变一条迁徙路线？</strong>
        <div className="barrier-toggle" role="group" aria-label="切换河流状态"><button className={!dammed ? "active" : ""} onClick={() => setDammed(false)}>河流连通</button><button className={dammed ? "active" : ""} onClick={() => setDammed(true)}>水坝阻隔</button></div>
      </div>
      <span>点击标签切换，比较河流连通与受阻后的路径</span>
    </div>
    <div className={`river-profile ${dammed ? "is-dammed" : "is-free"}`}>
      <div className="river-sky"><i className="mountain m1" /><i className="mountain m2" /></div>
      <div className="profile-label feeding">下游觅食地</div><div className="profile-label spawning">上游产卵场</div>
      <div className="profile-water"><div className="current-lines" /><div className="migration-path"><span>◆</span><span>◆</span><span>◆</span></div></div>
      {dammed && <div className="profile-dam"><i /><i /><i /><b>水坝</b></div>}
      <div className="route-result">{dammed ? <><strong>迁徙路线中断</strong><span>鱼无法到达上游繁殖地；种群之间的连接也可能减弱</span></> : <><strong>河流保持连通</strong><span>鱼能够在觅食地、避难地和繁殖地之间移动</span></>}</div>
    </div>
    <div className="barrier-evidence">
      <article><strong>41,145</strong><span>Global Dam Watch记录的水坝与河流障碍物</span></article>
      <article><strong>31,763</strong><span>在GDW中被标记为“Instream”的障碍物记录</span></article>
      <article><strong>15,230</strong><span>YEAR_DAM字段有值，但年份含义与来源并不完全一致</span></article>
    </div>
    <div className="metric-dictionary">
      <article><b>CSI</b><div><strong>连通状态指数</strong><p>0—100分，100表示完全连通。该指标综合河流破碎、水流调节、泥沙截留、取水、道路和城市化等压力。</p></div></article>
      <article><b>DOR</b><div><strong>水流调节程度</strong><p>衡量上游水库蓄水能力相对于天然河流流量的大小。数值越高，水坝改变天然水文节律的潜力越大。</p></div></article>
      <article><b>DOF</b><div><strong>河流破碎程度</strong><p>衡量水坝等障碍物将河网切割成不同片段的程度。它关注的是通道被截断，而不只是水量变化。</p></div></article>
    </div>
    <figcaption>示意图解释作用机制，不代表某条具体河流。水坝对鱼类的实际影响还取决于位置、运行方式、鱼道、物种迁徙习性和其他环境压力。数据：Global Dam Watch v1.0；指标定义：Grill等（2019）全球自由流动河流数据。</figcaption>
  </figure>;
}

function FishRiverTrendMap() {
  const [data, setData] = useState<FishMatchData | null>(null);
  const [rivers, setRivers] = useState<RiverData | null>(null);
  const [land, setLand] = useState<GeoGeometry[]>([]);
  const [layer, setLayer] = useState<"trend" | "dams" | "connectivity">("trend");
  const [selected, setSelected] = useState<FishPoint | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, w: 1000, h: 510 });
  const drag = useRef<{ x: number; y: number; viewX: number; viewY: number } | null>(null);
  useEffect(() => { Promise.all([
    fetch("./data/fish-river-upstream.json").then((response) => response.json()),
    fetch("./data/ffr-major-rivers.json").then((response) => response.json()),
    fetch("./data/world-110m.geojson").then((response) => response.json()),
  ]).then(([fish, riverData, world]) => { setData(fish); setRivers(riverData); setLand(world.features.map((feature: { geometry: GeoGeometry }) => feature.geometry)); }); }, []);
  const points = useMemo(() => data?.points ?? [],[data]);
  const trendLabels = { decline: "下降", stable: "相对稳定", increase: "增长" };
  const connectivityLabels = { free: "自由流动", good: "连通较好", impacted: "受影响" };
  const bins = useMemo(() => [
    { label: "无上游障碍", test: (p: FishPoint) => p.upstreamDams === 0 },
    { label: "1—5处", test: (p: FishPoint) => p.upstreamDams >= 1 && p.upstreamDams <= 5 },
    { label: "6—20处", test: (p: FishPoint) => p.upstreamDams >= 6 && p.upstreamDams <= 20 },
    { label: "20处以上", test: (p: FishPoint) => p.upstreamDams > 20 },
  ].map((bin) => { const subset = points.filter(bin.test); const declining = subset.filter((p) => p.category === "decline").length; return { label: bin.label, records: subset.length, share: subset.length ? Math.round(declining / subset.length * 100) : 0 }; }), [points]);
  const zoom = (factor: number) => setView((old) => { const w = Math.max(220, Math.min(1000, old.w * factor)); const h = w * .51; return { x: Math.max(0, Math.min(1000 - w, old.x + (old.w - w) / 2)), y: Math.max(0, Math.min(510 - h, old.y + (old.h - h) / 2)), w, h }; });
  const pointColor = (point: FishPoint) => layer === "trend" ? ({ decline: "#ce6254", stable: "#697b80", increase: "#258b8f" }[point.category]) : layer === "connectivity" ? ({ free: "#2b9691", good: "#dda448", impacted: "#c85c50" }[point.status]) : point.upstreamDams === 0 ? "#b7c5c0" : point.upstreamDams <= 5 ? "#f2ba5c" : point.upstreamDams <= 20 ? "#e07b4d" : "#a9363f";

  return <figure className="fish-trend-map">
    <div className="fish-map-head"><div><strong>一条鱼类记录，上游有多少处障碍？</strong><span>把监测点接入河网，沿水流方向追溯Global Dam Watch水坝及其他障碍物</span></div><div className="fish-filter">{(["trend", "dams", "connectivity"] as const).map((key) => <button key={key} className={layer === key ? "active" : ""} onClick={() => setLayer(key)}>{{ trend: "鱼类趋势", dams: "上游障碍物", connectivity: "河流连通性" }[key]}</button>)}</div></div>
    <div className="interaction-guide"><span><b>1</b> 切换地图着色指标</span><span><b>2</b> 使用按钮缩放，拖动地图</span><span><b>3</b> 点击圆点查看完整匹配</span></div>
    <div className="fish-map-canvas">
      <div className="zoom-controls"><button onClick={() => zoom(.72)} aria-label="放大地图">＋</button><button onClick={() => zoom(1.38)} aria-label="缩小地图">−</button><button onClick={() => setView({ x: 0, y: 0, w: 1000, h: 510 })}>全球</button></div>
      {!data || !rivers ? <div className="map-loading">正在读取鱼类、河网与水坝匹配结果…</div> : <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label="鱼类监测点、全球河网与上游水坝暴露地图" onPointerDown={(event) => { drag.current = { x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (!drag.current) return; const box = event.currentTarget.getBoundingClientRect(); const x = drag.current.viewX - (event.clientX - drag.current.x) / box.width * view.w; const y = drag.current.viewY - (event.clientY - drag.current.y) / box.height * view.h; setView((old) => ({ ...old, x: Math.max(0, Math.min(1000 - old.w, x)), y: Math.max(0, Math.min(510 - old.h, y)) })); }} onPointerUp={() => { drag.current = null; }}>
        <rect width="1000" height="510" className="ocean-bg" />
        <g className="fish-map-land">{land.map((geometry, index) => <path key={index} d={geometryPath(geometry)} />)}</g>
        <g className="fish-map-rivers">{Object.values(rivers.paths.status).map((path, index) => <path key={index} d={path} />)}</g>
        <g className="fish-trend-points">{points.map((point) => { const [cx, cy] = project([point.lon, point.lat]); return <circle key={point.id} cx={cx} cy={cy} r={Math.max(1.1, 3.2 * view.w / 1000)} fill={pointColor(point)} tabIndex={0} aria-label={`${point.common || point.species}，${trendLabels[point.category]}，上游${point.upstreamDams}处障碍物`} onClick={(event) => { event.stopPropagation(); setSelected(point); }} onFocus={() => setSelected(point)} />; })}</g>
      </svg>}
      {selected && <aside className="match-card"><button className="close-card" onClick={() => setSelected(null)}>×</button><strong>{selected.common || selected.species}</strong><em>{selected.species}</em><dl><div><dt>鱼类趋势</dt><dd>{trendLabels[selected.category]} {selected.annual > 0 ? "+" : ""}{selected.annual}%/年</dd></div><div><dt>观测期</dt><dd>{selected.first}—{selected.last}（{selected.observations}次）</dd></div><div><dt>匹配河段</dt><dd>{selected.river} · 距监测点{selected.distanceKm}公里</dd></div><div><dt>上游障碍物</dt><dd>{selected.upstreamDams}处</dd></div><div><dt>最近上游障碍</dt><dd>{selected.nearestUpstreamDamKm == null ? "未追溯到" : `沿河约${selected.nearestUpstreamDamKm}公里`}</dd></div><div><dt>GDW记录年份</dt><dd>{selected.upstreamDams === 0 ? "—" : selected.upstreamDamsKnownYear === 0 ? "无年份记录" : `${selected.earliestUpstreamDamYear}—${selected.latestUpstreamDamYear}（${selected.upstreamDamsKnownYear}/${selected.upstreamDams}处有年份）`}</dd></div><div><dt>河流连通性</dt><dd>{connectivityLabels[selected.status]} · CSI {selected.csi}</dd></div></dl></aside>}
    </div>
    <div className="dynamic-legend">{layer === "trend" ? <><span><i style={{background:"#ce6254"}} />下降</span><span><i style={{background:"#697b80"}} />相对稳定</span><span><i style={{background:"#258b8f"}} />增长</span></> : layer === "dams" ? <><span><i style={{background:"#b7c5c0"}} />0处</span><span><i style={{background:"#f2ba5c"}} />1—5处</span><span><i style={{background:"#e07b4d"}} />6—20处</span><span><i style={{background:"#a9363f"}} />20处以上</span></> : <><span><i style={{background:"#2b9691"}} />自由流动</span><span><i style={{background:"#dda448"}} />连通较好</span><span><i style={{background:"#c85c50"}} />受影响</span></>}<span className="river-key"><i />主要河网</span></div>
    <div className="dam-comparison"><div><strong>上游障碍物越多，下降记录是否更多？</strong><p>把同一批监测序列按上游障碍物数量分组，柱长表示组内呈下降趋势的记录占比。点击地图上的点，可查看距离与GDW记录年份。</p></div><div>{bins.map((bin) => <div className="dam-bin" key={bin.label}><span>{bin.label}</span><i><b style={{width:`${bin.share}%`}} /></i><strong>{bin.share}%</strong><small>n={bin.records}</small></div>)}</div></div>
    <figcaption>匹配方法：监测点先匹配25公里内最近的FFR河段，再依据河网拓扑向上游追溯Global Dam Watch中标记为Instream、质量为Verified/Good/Fair的水坝及其他障碍物；已移除、毁坏、规划中、建设中、被替代或被淹没的记录不计入。沿河距离为河段长度累计的近似值。年份只使用GDW的YEAR_DAM字段，可能是报告或估算的建设、完工、投运或改造年份，不等同于统一口径的开工年份。鱼类趋势是序列对数线性斜率，不是官方LPI。以上是描述性匹配，不能单独证明障碍物造成种群变化。</figcaption>
  </figure>;
}

function WaterbirdMap() {
  const [data, setData] = useState<BirdData | null>(null);
  const [land, setLand] = useState<GeoGeometry[]>([]);
  const [layer, setLayer] = useState<"trend" | "duration">("trend");
  const [selected, setSelected] = useState<BirdPoint | null>(null);
  const [region, setRegion] = useState<string>("全部地区");
  useEffect(() => { Promise.all([
    fetch("./data/freshwater-birds.json").then((r) => r.json()),
    fetch("./data/world-110m.geojson").then((r) => r.json()),
  ]).then(([birds, world]) => { setData(birds); setLand(world.features.map((f: { geometry: GeoGeometry }) => f.geometry)); }); }, []);
  const points = data?.points.filter((p) => region === "全部地区" || p.region === region) ?? [];
  const color = (p: BirdPoint) => layer === "trend" ? ({ decline: "#d36558", stable: "#73858a", increase: "#278e8b" }[p.category]) : p.span < 5 ? "#d7c7a7" : p.span < 10 ? "#e5ad55" : p.span < 20 ? "#6fa7a1" : "#185a65";
  const labels: Record<string,string> = { decline: "下降", stable: "相对稳定", increase: "增长" };
  const regionNames: Record<string,string> = { Africa:"非洲", Asia:"亚洲", Europe:"欧洲", "Latin America and Caribbean":"拉丁美洲和加勒比", "North America":"北美洲", Oceania:"大洋洲" };
  return <figure className="waterbird-viz">
    <div className="bird-viz-head"><div><strong>被记录的水鸟世界</strong><span>圆点代表具有具体坐标、且能够计算趋势的淡水鸟类监测序列</span></div><div className="bird-layer"><button className={layer === "trend" ? "active" : ""} onClick={() => setLayer("trend")}>种群趋势</button><button className={layer === "duration" ? "active" : ""} onClick={() => setLayer("duration")}>监测时长</button></div></div>
    <div className="interaction-guide"><span><b>1</b> 点击地区筛选</span><span><b>2</b> 切换颜色含义</span><span><b>3</b> 点击圆点查看记录</span></div>
    <div className="bird-regions"><button className={region === "全部地区" ? "active" : ""} onClick={() => setRegion("全部地区")}>全部地区</button>{data?.regions.map((r) => <button key={r.region} className={region === r.region ? "active" : ""} onClick={() => setRegion(r.region)}>{regionNames[r.region]}</button>)}</div>
    <div className="bird-map-wrap">
      {!data ? <div className="map-loading">正在读取水鸟记录…</div> : <svg viewBox="0 0 1000 510" role="img" aria-label="全球淡水鸟类监测趋势地图"><rect width="1000" height="510" className="bird-ocean"/><g className="bird-land">{land.map((g,i)=><path key={i} d={geometryPath(g)}/>)}</g><g className="bird-points">{points.map((p)=>{const [cx,cy]=project([p.lon,p.lat]);return <circle key={p.id} cx={cx} cy={cy} r="4" fill={color(p)} onClick={()=>setSelected(p)} tabIndex={0} onFocus={()=>setSelected(p)}/>})}</g></svg>}
      {selected && <aside className="bird-card"><button onClick={()=>setSelected(null)}>×</button><strong>{selected.common === "No common name" ? selected.species : selected.common}</strong><em>{selected.species}</em><dl><div><dt>监测地点</dt><dd>{selected.location || selected.country}</dd></div><div><dt>所属地区</dt><dd>{regionNames[selected.region]}</dd></div><div><dt>种群趋势</dt><dd>{labels[selected.category]} {selected.annual > 0 ? "+" : ""}{selected.annual}%/年</dd></div><div><dt>监测时间</dt><dd>{selected.first}—{selected.last}</dd></div><div><dt>有效观测</dt><dd>{selected.observations}次</dd></div></dl></aside>}
    </div>
    <div className="bird-legend">{layer === "trend" ? <><span><i style={{background:"#d36558"}}/>下降</span><span><i style={{background:"#73858a"}}/>相对稳定</span><span><i style={{background:"#278e8b"}}/>增长</span></> : <><span><i style={{background:"#d7c7a7"}}/>少于5年</span><span><i style={{background:"#e5ad55"}}/>5—9年</span><span><i style={{background:"#6fa7a1"}}/>10—19年</span><span><i style={{background:"#185a65"}}/>20年以上</span></>}</div>
    <div className="bird-region-chart"><div><strong>下降记录占比</strong><p>柱长表示各地区可计算趋势的水鸟序列中，年均趋势低于−1%的比例；右侧数字是监测时长中位数。</p></div><div>{data?.regions.map((r)=><div className="bird-region-row" key={r.region}><span>{regionNames[r.region]}</span><i><b style={{width:`${r.declineShare}%`}}/></i><strong>{r.declineShare}%</strong><small>中位 {r.medianSpan}年 · n={r.records}</small></div>)}</div></div>
    <figcaption>筛选：Freshwater、Aves、纳入LPR 2024、非重复序列，且1970—2020年至少有两个正值观测。地区柱图使用全部1,466条可计算趋势序列；地图只显示其中646条标记为具体地点的记录。趋势为各序列对数线性斜率，不是官方LPI。LPD未提供迁徙属性，因此结果包含迁徙鸟类和留鸟；地图不代表迁徙路线、种群规模或湿地风险。</figcaption>
  </figure>;
}

function ReconnectExplorer() {
  const [issue, setIssue] = useState<"barrier" | "flow" | "wetland" | "data">("barrier");
  const content = {
    barrier: { tab:"通道被截断", question:"这座阻隔仍然必要吗？", action:"优先评估移除；无法移除时，再改造通行设施与运行方式", verify:"比较修复前后上下游鱼类出现、丰度与迁徙时间", icon:"≈│≈", color:"#2d8584", steps:["确认坝体用途与安全状态","识别受影响的迁徙物种和关键河段","拆除废弃阻隔或恢复有效通行","保持长期坝前—坝后监测"] },
    flow: { tab:"水流失去节律", question:"河里有水，是否仍保留天然季节？", action:"把生态需水纳入水库调度，恢复流量、温度与泥沙节律", verify:"监测产卵季流量、河漫滩淹水及种群响应", icon:"≈∿≈", color:"#397b9b", steps:["重建天然流量基线","确定繁殖和洄游关键时间窗","调整放水量、频率与升降速率","同步跟踪水文与生物变化"] },
    wetland: { tab:"湿地节点失效", question:"迁飞路线上的下一处落脚点还可用吗？", action:"保护和恢复成串湿地，而非孤立修复单个地点", verify:"联合记录水面持续时间、食物资源与水鸟利用情况", icon:"⌁ ○ ⌁", color:"#b47736", steps:["识别繁殖地、停歇地和越冬地","定位无法替代的关键节点","恢复水面、岸带与潮滩生境","跨地区共享迁徙季监测"] },
    data: { tab:"地图仍是空白", question:"没有下降记录，还是从未持续观察？", action:"优先建设长期、标准化并可公开的本地监测", verify:"检查物种、地区和年份覆盖是否真正改善", icon:"· ? ·", color:"#7a708e", steps:["比较已知物种与受监测物种","支持本地机构和社区连续调查","保留精确地点、方法和缺失信息","让修复结果进入开放数据库"] },
  }[issue];
  return <figure className="reconnect-explorer">
    <div className="reconnect-head"><div><strong>从断点到行动</strong><span>选择一种问题，查看诊断、修复与验证如何连接</span></div><div className="reconnect-tabs">{(["barrier","flow","wetland","data"] as const).map((key)=><button key={key} className={issue===key?"active":""} onClick={()=>setIssue(key)}>{({barrier:"河流阻隔",flow:"生态流量",wetland:"湿地网络",data:"监测空白"})[key]}</button>)}</div></div>
    <div className="reconnect-route" style={{"--route-color":content.color} as { [key: string]: string }}>
      <div className="route-icon">{content.icon}</div>
      <div className="route-line"><i/><i/><i/></div>
      <div className="route-stages"><article><small>01 诊断</small><h3>{content.question}</h3></article><article><small>02 行动</small><h3>{content.action}</h3></article><article><small>03 验证</small><h3>{content.verify}</h3></article></div>
    </div>
    <div className="reconnect-checklist">{content.steps.map((step,index)=><span key={step}><b>{index+1}</b>{step}</span>)}</div>
    <figcaption>这是一套决策框架，不是项目优先级排名。实际行动还需要结合物种需求、工程安全、社会用途、成本、地方治理与长期监测。</figcaption>
  </figure>;
}

export default function Home() {
  return (
    <main>
      <nav className="story-nav" aria-label="文章章节">
        <a className="brand" href="#top"><span>水路</span> WATERWAYS</a>
        <div className="nav-links">
          {chapters.map(([n, title, id]) => <a key={id} href={`#${id}`}><b>{n}</b>{title}</a>)}
        </div>
      </nav>

      <header className="hero" id="top">
        <div className="hero-glow" />
        <div className="bird flock-one">⌁</div><div className="bird flock-two">⌁</div><div className="bird flock-three">⌁</div>
        <div className="hero-copy">
          <h1>消失的<br /><em>水路</em></h1>
          <p className="deck">从鱼类到候鸟，全球淡水生命<br />如何失去迁徙通道</p>
          <div className="byline">
            <strong>作者 / 数据分析 / 可视化：KiKi</strong>
            <span>本作品在资料整理、数据处理、文本编辑、代码编写与网页开发过程中使用了 ChatGPT、Claude 和 IBM Bob 辅助完成。作品的选题策划、分析判断、事实核验与最终呈现由作者负责。</span>
          </div>
        </div>
        <div className="river-stage" aria-hidden="true">
          <div className="land left-bank" /><div className="land right-bank" />
          <div className="dam"><span /><span /><span /></div>
          <div className="fish fish-a">◆</div><div className="fish fish-b">◆</div><div className="fish fish-c">◆</div>
        </div>
        <a className="scroll-cue" href="#intro">向下阅读<span>↓</span></a>
      </header>

      <section className="opening prose" id="intro">
        <p className="dropcap">一条河流，对鱼而言是从觅食地通向产卵场的路线；对候鸟而言，则是由河流、湖泊与湿地连接而成的空中驿站。</p>
        <p>但今天，这两套生命通道都面临压力。水坝切开上下游，取水改变水文节律；对于依赖湿地迁徙的鸟类，任何关键停歇地的退化都可能让整条路线失去功能。</p>
        <aside className="fact-callout"><strong>85%</strong><span>1970—2020年，全球受监测淡水脊椎动物种群的加权相对丰度指数从100降至约15。</span></aside>
        <p className="method-flag">数据来源：WWF/ZSL《Living Planet Report 2024》。</p>
      </section>

      <section className="chapter dark" id="overview">
        <div className="section-number">01</div>
        <div className="section-head"><p>THE NUMBER</p><h2>85%<br />意味着什么</h2></div>
        <div className="two-col">
          <div className="copy">
            <p>1970年，全球受监测淡水脊椎动物种群的相对丰度指数被设为100。到2020年，这一指数只剩约15。</p>
            <p>这是《地球生命力报告2024》中三个生态系统里幅度最大的下降。同期，陆地种群指数下降69%，海洋种群指数下降56%。</p>
          </div>
          <MiniLineChart />
        </div>
        <div className="index-explainer">
          <article>
            <h3>一只追踪种群变化的<br />“生态股票指数”</h3>
            <p>一条鱼类序列可能记录捕获数量，一项水鸟调查可能记录巢穴数，另一项研究记录的则是每平方公里种群密度。这些原始数字不能直接相加。</p>
            <p>研究人员首先计算每个种群相对于自身历史基准的变化，再把同一物种的多个种群汇总，并按照动物类群和生物地理区域进行加权。</p>
            <blockquote>指数回答的不是“全球少了多少只动物”，而是“与1970年相比，受监测淡水种群整体发生了多大变化”。</blockquote>
          </article>
          <article className="misread-card">
            <h3>85%不意味着——</h3>
            <ul>
              <li>全球淡水动物个体总数减少了85%</li>
              <li>85%的淡水物种已经消失</li>
              <li>85%的受监测种群都在下降</li>
              <li>每一个种群都下降了85%</li>
            </ul>
            <p>一些种群可能减少，一些基本稳定，也有一些在保护行动后恢复。综合指数仍然大幅向下，是因为下降的总体幅度超过了增长种群的恢复幅度。</p>
          </article>
        </div>
        <div className="composition">
          <div><p className="kicker">谁构成了淡水数据？</p><h3>淡水不只属于鱼</h3><p>一个种群是否被归入淡水系统，取决于它在哪里受到监测、主要依赖什么环境、在哪里繁殖，以及在哪种生态系统中面临主要威胁。</p><p>在符合主分析条件的6,234条记录中，鱼类占主体，水鸟是不可忽略的第二大类群。</p></div>
          <div className="bars">
            {groups.map((item) => <div className="bar-row" key={item.name}><span>{item.name}</span><div><i style={{ width: `${(item.value / maxGroupValue) * 92}%`, background: item.color }} /></div><strong>{item.value.toLocaleString()}</strong></div>)}
            <p>筛选：Freshwater · Included in LPR2024 · 非重复序列</p>
          </div>
        </div>
        <div className="index-coda">
          <h3>一个强烈警报，也是一幅不完整的图景</h3>
          <p>LPI只能反映被持续监测并进入数据库的种群。容易到达的地方、容易观察的动物和持续获得资金的项目，更可能留下长期数据；偏远流域、难以发现的物种和监测能力较弱的地区，则可能没有完整曲线。</p>
          <p>85%告诉我们受监测淡水种群的整体状态已经远低于1970年的基准，却不能单独回答危机发生在哪里、哪些动物下降最快，以及哪些变化仍隐藏在数据之外。</p>
          <strong>接下来，我们先进入水下，再抬头看向天空。</strong>
        </div>
      </section>

      <section className="chapter light" id="fish">
        <div className="section-number">02</div>
        <div className="section-head"><p>UNDERWATER ROUTES</p><h2>水下，鱼被困在<br />河流的两端</h2></div>
        <RiverBarrierExplainer />
        <div className="river-map-intro"><h3>把视野从一座坝拉向全球河网</h3><p>作用机制发生在一条河上，但连通压力并不是零散的局部现象。下面的地图先呈现全球主要河流在自由流动状态、综合连通性和水流调节压力上的差异，再进入鱼类监测点与上游障碍物的逐条匹配。</p></div>
        <RiverConnectivityMap />
        <div className="fish-map-intro">
          <p>水坝或其他河流障碍物与鱼类监测点出现在同一片区域，并不等于二者真正处在同一条迁徙路线上。一处直线距离很近的障碍，可能位于相邻流域；另一处地图上看起来更远的障碍，却可能恰好拦在鱼类必须经过的上游通道。</p>
          <p>因此，我们没有简单地在监测点周围画一个圆，而是先把每条鱼类种群记录匹配到25公里以内最近的河段，再沿全球河网的水流方向向上游追溯GDW障碍物。这样，每个圆点都同时连接了五项信息：鱼类种群趋势、上游障碍物数量、最近障碍物的沿河距离、GDW记录年份，以及所在河段的连通状态。</p>
          <blockquote>地图要回答的不是“附近有没有坝”，而是“沿着这条鱼能够游动的水路，上游存在怎样的阻隔”。</blockquote>
        </div>
        <FishRiverTrendMap />
        <div className="fish-map-reading">
          <article>
            <h3>障碍物更多，鱼类就一定下降得更快吗？</h3>
            <p>这张地图没有给出如此简单的答案。在没有追溯到上游障碍物的1,936条记录中，44.8%呈下降趋势；拥有1至5处上游障碍的421条记录中，这一比例为26.1%；当上游障碍物达到6至20处和20处以上时，下降记录占比分别升至55.1%和52.5%。</p>
            <p>这种非线性的结果提醒我们，上游障碍物数量不能单独解释鱼类变化。大型流域天然拥有更长的河网和更多设施，也往往拥有更密集的监测；不同鱼类的迁徙距离、障碍物位置、鱼道设施、河流污染、捕捞压力和气候变化，都可能改变结果。</p>
          </article>
          <article>
            <h3>地图提供的是调查入口，而不是因果判决</h3>
            <p>2,633条具备趋势计算条件的鱼类序列中，有2,582条在25公里内匹配到河段；其中646条沿河网向上游追溯到至少一处符合筛选条件的GDW障碍物。只有584条记录的上游障碍物至少拥有一个YEAR_DAM值，而且该字段口径并不完全统一；年份缺失与定义差异使许多地点无法判断“鱼类下降发生在设施建成之前还是之后”。</p>
            <p>因此，这一步首先用于发现值得继续调查的地点。要检验水坝影响，还需要筛选建坝年份明确、坝前坝后均有足够观测的序列，并与相似但未受阻隔的河段比较。空间匹配缩小了问题范围，却不能替代这样的时间和对照分析。</p>
          </article>
        </div>
      </section>

      <section className="chapter bird-section" id="birds">
        <div className="section-number">03</div>
        <div className="section-head"><p>FLYWAYS</p><h2>水面之上，水鸟<br />依赖湿地相连</h2></div>
        <div className="bird-intro">
          <p>对鱼来说，河流本身就是道路；对水鸟来说，道路由一片片彼此分离的水面组成。繁殖地、越冬地和途中补充能量的湿地，共同构成一条迁徙通道。飞行让鸟类能够越过陆地，却不能让它们无限期地不落地。</p>
          <p>这也是水鸟进入淡水数据库的原因。它们未必终生生活在河流或湖泊中，但觅食、繁殖或迁徙停歇中的关键阶段依赖淡水环境。主分析样本中的鸟类记录仅次于鱼类，是全球淡水种群变化中不可忽略的一部分。</p>
          <p className="bird-caveat">需要注意的是，LPD没有迁徙属性，淡水鸟类记录同时包含迁徙鸟类和留鸟。以下地图分析的是全部淡水鸟类序列，不能被解读为一张候鸟专属地图。</p>
          <blockquote>鱼类面对的是河道被截断；水鸟面对的，则可能是下一处落脚点从网络中消失。</blockquote>
        </div>
        <WaterbirdMap />
        <div className="bird-reading">
          <article><h3>下降最明显的地区，也未必被看得最清楚</h3><p>在能够计算趋势的1,466条水鸟序列中，大洋洲的下降记录占比最高，为57.0%；拉丁美洲和加勒比为50.8%，亚洲为48.5%。但这些比例不能直接排列各地水鸟危机的严重程度，因为样本规模、物种组成和监测时间差异很大。</p><p>亚洲序列的监测时长中位数只有4年，拉丁美洲和加勒比为5.5年；欧洲为15年，北美洲达到27年。短序列更容易受到异常年份和调查波动影响，也更难识别长期转折。</p></article>
          <article><h3>圆点没有连成线，是刻意的</h3><p>这张地图中的646个可定位点告诉我们水鸟在哪里留下了可计算趋势的计数序列，却没有告诉我们同一只鸟从哪里飞来、下一站去哪里。数据库不包含个体追踪、迁徙路线，也没有区分每个地点是繁殖地、停歇地还是越冬地。</p><p>因此，把同一物种的监测点直接连接起来，会制造一条数据并未证明的“迁徙路线”。要真正判断哪一片湿地是通道中的关键节点，还需补充卫星追踪、全球迁飞区、湿地范围和地表水变化数据。</p></article>
        </div>
        <div className="bird-coda">
          <strong>地图呈现的是我们观察迁徙网络的窗口，而不是迁徙网络本身。</strong>
          <p>它仍然揭示了一个重要事实：淡水危机并不只发生在水下。保护水鸟不能只守住某一个物种或某一片湿地，而要维持一串地点之间的连续可用性。只要其中一个关键节点失效，影响就可能沿整条迁飞路线传递。</p>
        </div>
      </section>

      <section className="chapter dark" id="blindspot">
        <div className="section-number">04</div>
        <div className="section-head"><p>THE BLIND SPOTS</p><h2>监测发生<br />在哪里？</h2></div>
        <div className="chapter-intro">
          <p>地图上的每一个圆点，都代表一个拥有可定位淡水种群监测记录的5°经纬度网格。圆点越大，说明进入Living Planet Database的监测序列越多；切换鱼类、水鸟和其他类群（两栖类、爬行类和哺乳类），可以看到不同动物的监测网络如何分布。</p>
          <p>但这不是一张动物数量地图，也不是一张生态风险地图。一个地区圆点多，不代表那里拥有更多动物或面临更严重的危机，只能说明那里有更多符合数据库标准的公开监测记录。</p>
        </div>
        <MonitoringMap />
        <div className="blindspot-copy">
          <div className="story-block">
            <h3>只有具体地点，才能落在地图上</h3>
            <p>为了减少位置误导，我们从6,220条符合分析条件的淡水种群序列中，只选取4,232条具有具体调查地点的记录绘制地图。这些记录涉及1,057个物种。</p>
            <p>另外1,988条记录的坐标只是国家、地区或大范围调查区域的中点，没有进入点位地图。把这些中点画成精确调查地点，会制造并不存在的空间精度。</p>
          </div>

          <div className="story-block">
            <h3>有记录，不等于有长期监测</h3>
            <p>一次或几次调查能够证明某种动物曾经在这里出现，却未必足以判断它的种群正在增长还是下降。衡量监测质量不能只数地图上有多少圆点，还需要追问一条序列持续了多少年、中间包含多少次有效观测，以及调查是否延续至近年。</p>
            <div className="regional-contrast">
              <article><span>拉丁美洲和加勒比</span><strong>2,278</strong><p>条具体地点记录；约85%的序列延续至2015年以后</p></article>
              <article><span>亚洲</span><strong>215</strong><p>条具体地点记录；延续至2015年以后的不足3%</p></article>
              <article><span>非洲</span><strong>343</strong><p>条具体地点记录；约13%延续至2015年以后</p></article>
            </div>
            <p className="caveat">这些数字不能证明亚洲和非洲的实际监测工作一定更少：部分数据可能没有公开、没有进入LPD，或者只能以区域中点表示。它们描述的是这套全球公开数据库中不同地区被“看见”的程度。</p>
          </div>

          <div className="story-block split-block">
            <div>
              <h3>地图上的空白意味着什么？</h3>
              <p>空白可能意味着当地缺少持续调查，也可能是数据没有公开、位置不够精确、时间序列太短，或监测长期集中于少数容易观察的物种。</p>
              <p>因此，“没有下降记录”与“没有发生下降”是两件完全不同的事。</p>
            </div>
            <aside>
              <strong>空白 ≠ 安全</strong>
              <p>要真正识别监测盲区，还需将进入长期监测的物种数，与当地已知淡水脊椎动物物种总数进行比较。</p>
            </aside>
          </div>

          <div className="story-block conclusion-block">
            <p>Living Planet Index通过物种、类群和生物地理区域加权，尽量减弱监测分布不均带来的偏差。但任何全球指标仍受到基础数据的限制：容易到达的地方、容易观察的动物和持续获得资金的项目，更可能留下长期曲线。</p>
            <p>这张地图呈现的不只是我们知道什么，也包括我们尚不知道什么。</p>
            <blockquote>那里究竟没有发生变化，还是我们从未持续地看见变化？</blockquote>
          </div>
        </div>
      </section>

      <section className="chapter restore" id="restore">
        <div className="section-number">05</div>
        <div className="section-head"><p>RECONNECT</p><h2>重新连接<br />一条水路</h2></div>
        <div className="restore-intro">
          <p>前面的地图呈现了三种不同的断裂：水坝把连续河道切成片段，水鸟依赖的湿地节点可能失效，而监测空白让许多变化无法被及时看见。它们不能由同一种工程解决。</p>
          <p>“重新连接”也不等于在所有河流上拆坝。仍在供水、发电、防洪或航运中发挥作用的设施，需要评估安全、社会用途与生态代价；已经废弃、效益很低或存在安全风险的阻隔，才可能成为优先移除对象。即使水坝保留，运行方式、生态流量和通行设施仍可能改变河流对生命的可用程度。</p>
          <blockquote>修复的起点不是先选择一种工程，而是先判断：这条生命通道究竟在哪里、以什么方式断裂。</blockquote>
        </div>
        <ReconnectExplorer />
        <div className="restore-copy">
          <article><h3>连通，不只是让鱼穿过一道坝</h3><p>鱼道能够帮助部分物种越过障碍，却不必然恢复天然河流。水库可能继续改变流速、水温、泥沙输送和季节涨落；设计不合适的通道也可能只对少数游泳能力较强的鱼有效。因此，修复需要同时检查“能否通过”和“通过之后是否仍有适宜生境”。</p><p>前文的空间匹配可以帮助定位上游坝多、距离近或连通性较低的监测河段，但不能直接决定先修复哪里。优先级还应加入受威胁物种、迁徙需求、阻隔用途、替代方案、工程安全和当地社区影响。</p></article>
          <article><h3>水鸟需要的是一串仍然可用的地点</h3><p>对迁徙水鸟而言，保护一处著名湿地并不足够。如果相邻停歇地干涸、食物减少或受到持续干扰，整条迁飞路线仍可能失去功能。修复必须从孤立保护地转向网络：同时关注繁殖地、越冬地和中途补给点，并让不同地区在迁徙季共享监测信息。</p><p>本报道的水鸟地图只能显示监测地点，不能识别关键迁徙节点。要把“重新连接”落实为空间行动，还需将种群序列与卫星追踪、迁飞区、湿地范围和季节性地表水数据结合。</p></article>
          <article><h3>没有长期监测，修复就无法被验证</h3><p>拆坝、调整放水或恢复湿地之后，水面变多并不自动等于种群恢复。真正的评估需要在行动前建立基线，在行动后持续记录，并尽可能设置未实施修复的相似地点作为对照。</p><p>监测也应成为修复预算的一部分，而不是项目结束后的附加工作。只有公开地点、年份、调查方法和缺失信息，局部行动才可能进入更大的证据网络，回答哪些措施对哪些物种、在什么条件下有效。</p></article>
        </div>
        <div className="restore-ending"><span>从河段，到湿地，再到数据</span><blockquote>保护淡水生命，不只是守住一个点，而是让一条生命通道重新连续，也让它的变化能够被持续看见。</blockquote></div>
      </section>

      <section className="methods-note" id="methods">
        <h2>数据与方法说明</h2>
        <div className="methods-grid">
          <article><h3>种群数据</h3><p><a href="https://www.livingplanetindex.org/data_portal" target="_blank" rel="noreferrer">Living Planet Database 2024</a>，元数据更新于2024年10月10日。网页自行计算的鱼类和鸟类年均趋势，只用于序列分类，不是官方Living Planet Index；官方85%、69%和56%来自《Living Planet Report 2024》。</p></article>
          <article><h3>水坝与障碍物</h3><p><a href="https://www.globaldamwatch.org/" target="_blank" rel="noreferrer">Global Dam Watch v1.0</a>包含41,145个障碍物点。该版本优先覆盖形成水库的主要水坝及较大河流上的障碍物，并非全球所有小坝的完整清单；河网位置是配准后的近似位置。</p></article>
          <article><h3>河网与连通性</h3><p><a href="https://doi.org/10.6084/m9.figshare.7688801" target="_blank" rel="noreferrer">Mapping the world’s free-flowing rivers v1.0</a>提供8,477,883条河段及CSI、DOR、DOF等指标。指标反映研究发布前后的全球压力格局，不是1970—2020年的年度时间序列。</p></article>
          <article><h3>地图与匹配</h3><p>陆地底图来自Natural Earth 1:110m。监测覆盖图采用5°网格；鱼类点匹配25公里内最近河段，再按FFR拓扑追溯上游GDW记录。阈值、趋势分类和距离均为本报道的分析选择，结果用于探索关联，不用于因果归因或工程优先级排序。</p></article>
        </div>
      </section>

      <footer><div><strong>消失的水路</strong><p>全球淡水生命与迁徙通道数据报道</p><p>作者 / 数据分析 / 可视化：KiKi</p></div><div><p>主要数据：Living Planet Database 2024 · Global Dam Watch v1.0</p><p>河网与连通指标：全球自由流动河流数据（Grill等，2019）</p><p className="footer-ai-note">本作品在资料整理、数据处理、文本编辑、代码编写与网页开发过程中使用了 ChatGPT、Claude 和 IBM Bob 辅助完成。作品的选题策划、分析判断、事实核验与最终呈现由作者负责。</p></div><a href="#top">回到顶部 ↑</a></footer>
    </main>
  );
}
