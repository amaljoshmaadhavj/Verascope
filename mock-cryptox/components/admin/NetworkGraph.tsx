"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";

export interface GraphData {
  nodes: any[];
  links: any[];
}

const CITIES = [
  { name: "Chennai", x: 0.78, y: 0.18 },
  { name: "Coimbatore", x: 0.12, y: 0.48 },
  { name: "Madurai", x: 0.35, y: 0.78 },
  { name: "Salem", x: 0.25, y: 0.32 },
  { name: "Trichy", x: 0.35, y: 0.52 },
  { name: "Vellore", x: 0.62, y: 0.30 },
  { name: "Tirunelveli", x: 0.30, y: 0.90 },
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function getSpreadPosition(index: number, total: number, w: number, h: number, avoidZone: { x: number; y: number; r: number }): { x: number; y: number } {
  const pad = 50;
  const attempts = 20;
  for (let a = 0; a < attempts; a++) {
    const cols = Math.ceil(Math.sqrt(total * (w / h)));
    const rows = Math.ceil(total / cols);
    const cw = (w - pad * 2) / cols;
    const ch = (h - pad * 2) / rows;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const jx = (hash(`lx${index}_${a}`) % Math.floor(cw * 0.5)) - cw * 0.25;
    const jy = (hash(`ly${index}_${a}`) % Math.floor(ch * 0.5)) - ch * 0.25;
    const x = pad + col * cw + cw / 2 + jx;
    const y = pad + row * ch + ch / 2 + jy;
    const dx = x - avoidZone.x, dy = y - avoidZone.y;
    if (Math.sqrt(dx * dx + dy * dy) > avoidZone.r + 30) return { x, y };
  }
  const nx = pad + (hash(`fb${index}`) % Math.floor(w * 0.4));
  const ny = pad + (hash(`fy${index}`) % Math.floor(h - pad * 2));
  return { x: nx, y: ny };
}

interface TooltipInfo {
  x: number; y: number;
  node: any;
}

export function NetworkGraph({ data, onNodesRevealed }: { data?: GraphData; onNodesRevealed?: (ids: string[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const spawnRef = useRef<Map<string, number>>(new Map());
  const animRef = useRef<number>(0);
  const seenFraudRef = useRef<Set<string>>(new Set());
  const staggerIndexRef = useRef<number>(0);
  const lastRevealedRef = useRef<string>("");
  
  // Attack Sequence State
  const attackStartRef = useRef<number | null>(null);
  const [criticalMessage, setCriticalMessage] = useState<string | null>(null);

  const [dims, setDims] = useState({ width: 800, height: 600 });
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const { width: wd, height: ht } = e.contentRect;
        if (wd > 0 && ht > 0) setDims({ width: Math.floor(wd), height: Math.floor(ht) });
      }
    });
    ro.observe(el);
    setDims({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const gd = data && data.nodes?.length > 0 ? data : { nodes: [], links: [] };
  const nodesRef = useRef<any[]>([]);

  const drawBg = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#dce8f5");
    grad.addColorStop(0.4, "#e4edf8");
    grad.addColorStop(0.7, "#e8f0f9");
    grad.addColorStop(1, "#d8e8f2");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const patches = [
      { x: 0.08, y: 0.15, r: 180, c: "rgba(99,179,237,0.18)" },
      { x: 0.80, y: 0.18, r: 160, c: "rgba(252,129,74,0.12)" },
      { x: 0.20, y: 0.70, r: 200, c: "rgba(72,187,120,0.13)" },
      { x: 0.65, y: 0.75, r: 150, c: "rgba(159,122,234,0.11)" },
      { x: 0.45, y: 0.50, r: 130, c: "rgba(246,173,85,0.10)" },
      { x: 0.90, y: 0.60, r: 120, c: "rgba(237,100,166,0.09)" },
      { x: 0.30, y: 0.92, r: 150, c: "rgba(56,178,172,0.12)" },
    ];
    patches.forEach(p => {
      const rg = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, p.r);
      rg.addColorStop(0, p.c); rg.addColorStop(1, "transparent");
      ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    });

    ctx.strokeStyle = "rgba(150,180,215,0.18)";
    ctx.lineWidth = 0.5;
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    CITIES.forEach(({ name, x, y }) => {
      const cx = x * w, cy = y * h;
      ctx.fillStyle = "rgba(80,100,130,0.45)";
      ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(80,100,130,0.55)";
      ctx.fillText(name, cx, cy - 11);
    });
  }, []);

  const drawNode = useCallback((ctx: CanvasRenderingContext2D, x: number, y: number, rawGroup: string, label: string, now: number, born: number, isBanActive: boolean) => {
    const age = now - born;
    const t = Math.min(age / 600, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    if (ease <= 0.01) return;

    // Sequence Magic: Overriding visual group until the Ban is active
    let group = rawGroup;
    if (["fraud", "ip_flagged", "device_flagged"].includes(rawGroup) && !isBanActive) {
      group = rawGroup === "fraud" ? "legit" : (rawGroup === "ip_flagged" ? "ip" : "device");
    }

    const isFraud = group === "fraud";
    const isFlagIP = group === "ip_flagged";
    const isFlagDev = group === "device_flagged";
    const isAttack = isFraud || isFlagIP || isFlagDev;
    const isLegit = group === "legit";

    const baseR = isAttack ? 9 : isLegit ? 7 : 5;
    const r = baseR * ease;

    if (isAttack && t >= 1) {
      const p = (Math.sin(now / 250) + 1) / 2;
      ctx.beginPath(); ctx.arc(x, y, r + 4 + p * 8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239,68,68,0.25)`; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r + 2 + p * 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239,68,68,0.4)`; ctx.lineWidth = 1.5; ctx.stroke();
    }
    if (isLegit && t >= 1) {
      const g = (Math.sin(now / 1500) + 1) / 2;
      ctx.beginPath(); ctx.arc(x, y, r + 3 + g * 3, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(59,130,246,0.15)"; ctx.lineWidth = 1.5; ctx.stroke();
    }

    ctx.beginPath(); ctx.arc(x, y + 2, r + 1, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.08)"; ctx.fill();

    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    const colors: Record<string, string> = {
      fraud: "#ef4444", ip_flagged: "#b91c1c", device_flagged: "#ea580c",
      legit: "#3b82f6", ip: "#8b9dc3", device: "#7c8db5",
    };
    ctx.fillStyle = colors[group] || "#94a3b8";
    ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();

    if (isFraud && r > 5) {
      const s = r * 0.4;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke();
    } else if (isLegit && r > 5) {
      const s = r * 0.35;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.1, y + s * 0.7); ctx.lineTo(x + s, y - s * 0.5); ctx.stroke();
    } else if (r > 3) {
      ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fill();
    }

    if (t >= 1) {
      if (isAttack) {
        ctx.font = "bold 7px Inter, system-ui"; ctx.textAlign = "center";
        ctx.fillStyle = "#dc2626";
        ctx.fillText("BLOCKED", x, y - r - 5);
      }
      const short = label ? (label.length > 12 ? label.slice(0, 12) + "…" : label) : "";
      ctx.font = "8px Inter, system-ui"; ctx.textAlign = "center";
      ctx.fillStyle = isAttack ? "#991b1b" : "#64748b";
      ctx.fillText(short, x, y + r + 11);
    }
  }, []);

  const drawDots = useCallback((ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const count = Math.floor(dist / 10);
    ctx.fillStyle = "rgba(30,30,30,0.35)";
    for (let i = 0; i <= count; i++) {
      const tt = count > 0 ? i / count : 0;
      ctx.beginPath(); ctx.arc(x1 + dx * tt, y1 + dy * tt, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const nodes = nodesRef.current;
    let found: TooltipInfo | null = null;
    for (const node of nodes) {
      const pos = posRef.current.get(node.id);
      if (!pos) continue;
      const r = 9;
      const dx = mx - pos.x, dy = my - pos.y;
      if (Math.sqrt(dx * dx + dy * dy) <= r + 4) {
        found = { x: pos.x, y: pos.y, node };
        break;
      }
    }
    setTooltip(found);
  }, []);

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width: w, height: h } = dims;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    ctx.scale(dpr, dpr);

    const nodes = gd.nodes.slice(0, 150);
    nodesRef.current = nodes;
    const now = Date.now();

    const legitNodes = nodes.filter((n: any) => n.group === "legit");
    const ipLegit = nodes.filter((n: any) => n.group === "ip");
    const devLegit = nodes.filter((n: any) => n.group === "device");
    const fraudNodes = nodes.filter((n: any) => n.group === "fraud");
    const flaggedNodes = nodes.filter((n: any) => n.group === "ip_flagged" || n.group === "device_flagged");
    const allAttack = [...fraudNodes, ...flaggedNodes];

    // Detect attack start
    if (allAttack.length > 0 && !attackStartRef.current) {
      attackStartRef.current = now;
    }

    const clusterCX = w * 0.60;
    const clusterCY = h * 0.42;
    const avoidZone = { x: clusterCX, y: clusterCY, r: 70 };

    // Build a map of which IP/device links to which user
    const linkMap = new Map<string, string>(); // child -> parent user
    (gd.links || []).forEach((link: any) => {
      const src = typeof link.source === "object" ? link.source.id : link.source;
      const tgt = typeof link.target === "object" ? link.target.id : link.target;
      // source is always user, target is ip: or fp:
      if ((tgt as string).startsWith("ip:") || (tgt as string).startsWith("fp:")) {
        linkMap.set(tgt, src);
      }
    });

    // 1. Place legit user nodes on a clean grid
    legitNodes.forEach((node: any, i: number) => {
      if (posRef.current.has(node.id)) return;
      posRef.current.set(node.id, getSpreadPosition(i, legitNodes.length, w, h, avoidZone));
    });

    // 2. Place IP and device nodes near their parent user
    [...ipLegit, ...devLegit].forEach((node: any) => {
      if (posRef.current.has(node.id)) return;
      const parentId = linkMap.get(node.id);
      const parentPos = parentId ? posRef.current.get(parentId) : null;
      if (parentPos) {
        // Small offset from parent (15-25px away at a random-ish angle)
        const angle = hash(node.id) * 2.39996; // golden angle for variety
        const dist = 18 + (hash(`d${node.id}`) % 12);
        posRef.current.set(node.id, {
          x: Math.max(30, Math.min(w - 30, parentPos.x + Math.cos(angle) * dist)),
          y: Math.max(30, Math.min(h - 30, parentPos.y + Math.sin(angle) * dist)),
        });
      } else {
        // Fallback: spread if no parent found
        const idx = ipLegit.indexOf(node) !== -1 ? ipLegit.indexOf(node) : devLegit.indexOf(node);
        posRef.current.set(node.id, getSpreadPosition(legitNodes.length + idx, legitNodes.length + ipLegit.length + devLegit.length, w, h, avoidZone));
      }
    });

    // Place ALL blocked nodes in a tight circle with STABLE positions
    // Use a fixed expected total so angles don't shift as nodes arrive one-by-one
    const EXPECTED_TOTAL = 7; // 5 fraud + 1 flagged IP + 1 flagged device
    const allBlockedNodes = [...flaggedNodes, ...fraudNodes];

    // Spawn times
    [...legitNodes, ...ipLegit, ...devLegit].forEach((n: any) => { if (!spawnRef.current.has(n.id)) spawnRef.current.set(n.id, now); });

    // Stagger spawn + position for attack nodes
    const STAGGER = 1200;
    allBlockedNodes.forEach((node: any) => {
      // Assign a permanent slot index when first seen
      if (!seenFraudRef.current.has(node.id)) {
        const slotIndex = staggerIndexRef.current;
        seenFraudRef.current.add(node.id);
        spawnRef.current.set(node.id, (attackStartRef.current || now) + slotIndex * STAGGER);
        staggerIndexRef.current++;
      }
      // Always place at the circle position using permanent slot
      // Find this node's permanent index from the order it was seen
      const seenList = Array.from(seenFraudRef.current);
      const slotIndex = seenList.indexOf(node.id);
      const angle = (Math.PI * 2 * slotIndex) / EXPECTED_TOTAL - Math.PI / 2;
      const r = 40;
      posRef.current.set(node.id, {
        x: clusterCX + Math.cos(angle) * r,
        y: clusterCY + Math.sin(angle) * r,
      });
    });

    // Ban activates 2 seconds AFTER the last node's spawn time
    const lastSpawnTime = allBlockedNodes.reduce((max, n) => {
      const t = spawnRef.current.get(n.id) || 0;
      return t > max ? t : max;
    }, 0);
    const banTime = lastSpawnTime > 0 ? lastSpawnTime + 2000 : 0;

    const render = () => {
      const t = Date.now();
      ctx.clearRect(0, 0, w, h);
      drawBg(ctx, w, h);

      // Check ban status based on last node spawn + 2s
      const currentBanActive = banTime > 0 && t > banTime;

      // Only draw dotted lines if ban is active
      if (currentBanActive) {
        for (let i = 0; i < allAttack.length; i++) {
          for (let j = i + 1; j < allAttack.length; j++) {
            const a = posRef.current.get(allAttack[i].id);
            const b = posRef.current.get(allAttack[j].id);
            const sa = spawnRef.current.get(allAttack[i].id) || 0;
            const sb = spawnRef.current.get(allAttack[j].id) || 0;
            if (a && b && (t - sa) > 600 && (t - sb) > 600) drawDots(ctx, a.x, a.y, b.x, b.y);
          }
        }
      }

      // Show/hide critical message in render loop
      if (banTime > 0 && t > banTime - 1500 && t <= banTime) {
        setCriticalMessage("CRITICAL: Same IP detected in multiple login accounts!");
      } else if (banTime > 0 && t > banTime && criticalMessage) {
        setCriticalMessage(null);
      }

      const ordered = [...legitNodes, ...ipLegit, ...devLegit, ...flaggedNodes, ...fraudNodes];

      const revealedIds: string[] = [];
      ordered.forEach((node: any) => {
        const pos = posRef.current.get(node.id);
        const born = spawnRef.current.get(node.id) || t;
        if (pos && t >= born) {
          drawNode(ctx, pos.x, pos.y, node.group || "unknown", node.label || node.id, t, born, currentBanActive);
          if (["fraud", "ip_flagged", "device_flagged"].includes(node.group)) {
            revealedIds.push(node.id);
          }
        }
      });

      // Only notify parent when the revealed set changes (not every frame)
      const key = revealedIds.join(",");
      if (onNodesRevealed && key !== lastRevealedRef.current) {
        lastRevealedRef.current = key;
        onNodesRevealed(revealedIds);
      }

      animRef.current = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animRef.current);
  }, [gd, dims, drawBg, drawNode, drawDots]);

  const getTooltipContent = (node: any) => {
    // If attack started but ban not active, mask the tooltip status
    const t = Date.now();
    const isBanActive = attackStartRef.current ? (t - attackStartRef.current > 6000) : false;
    let group = node.group || "unknown";
    if (["fraud", "ip_flagged", "device_flagged"].includes(group) && !isBanActive) {
       group = group === "fraud" ? "legit" : (group === "ip_flagged" ? "ip" : "device");
    }

    const isAttack = ["fraud", "ip_flagged", "device_flagged"].includes(group);
    const groupLabels: Record<string, string> = {
      fraud: "🔴 Attacker Node", ip_flagged: "🔴 Flagged IP", device_flagged: "🟠 Flagged Device",
      legit: "🔵 Organic User", ip: "⚪ IP Node", device: "⚪ Device Node",
    };
    return {
      title: groupLabels[group] || group,
      isAttack,
      fields: [
        { label: "ID", value: node.id },
        { label: "Label", value: node.label || "—" },
        { label: "Group", value: group },
        ...(node.ip ? [{ label: "IP", value: node.ip }] : []),
        ...(node.deviceId ? [{ label: "Device ID", value: node.deviceId }] : []),
        ...(node.anomalyScore != null ? [{ label: "Risk Score", value: `${node.anomalyScore}/100` }] : []),
        ...(isAttack ? [{ label: "Status", value: "BLOCKED" }] : [{ label: "Status", value: "Active" }]),
      ],
    };
  };

  return (
    <div className="w-full h-full flex flex-col bg-white">
      {/* Map Container */}
      <div
        ref={containerRef}
        className="flex-grow relative overflow-hidden rounded-xl border border-gray-200 shadow-sm ring-1 ring-black/5"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Critical Overlay Message */}
        {criticalMessage && (
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 bg-red-600 text-white font-bold px-6 py-4 rounded-xl shadow-2xl animate-pulse text-center whitespace-nowrap border-4 border-red-800">
            <div className="text-2xl mb-1 flex items-center justify-center gap-2">⚠️ DETECTED</div>
            <div>{criticalMessage}</div>
          </div>
        )}

        <canvas ref={canvasRef} className="block w-full h-full" />

        {tooltip && (() => {
          const { x, y, node } = tooltip;
          const tc = getTooltipContent(node);
          const tipW = 200, tipH = 30 + tc.fields.length * 20 + 10;
          const { width: cw, height: ch } = dims;
          const left = x + 16 + tipW > cw ? x - tipW - 8 : x + 16;
          const top = y - tipH / 2 < 0 ? 8 : y + tipH > ch ? ch - tipH - 8 : y - tipH / 2;
          return (
            <div
              className="absolute pointer-events-none z-20 bg-white/98 border border-gray-200 rounded-lg shadow-xl p-3"
              style={{ left, top, width: tipW }}
            >
              <div className={`text-xs font-bold mb-2 ${tc.isAttack ? "text-red-600" : "text-blue-700"}`}>{tc.title}</div>
              <div className="space-y-1">
                {tc.fields.map(f => (
                  <div key={f.label} className="flex justify-between text-[10px]">
                    <span className="text-gray-500">{f.label}</span>
                    <span className={`font-medium truncate max-w-[110px] text-right ${f.label === "Status" && tc.isAttack ? "text-red-600 font-bold" : "text-gray-800"}`}>{f.value}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        <div className="absolute bottom-3 left-3 bg-white/90 border border-gray-200 px-2 py-1 rounded text-[10px] text-gray-500 shadow-sm">
          Tamil Nadu Region — Verascope SOC
        </div>
      </div>

      {/* Legend at the Bottom (Small and Horizontal) */}
      <div className="mt-4 px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-center gap-6 text-[10px]">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500 ring-1 ring-red-200 shadow-sm shadow-red-500/30"></div>
          <span className="text-gray-800 font-semibold">Attacker / Blocked</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-blue-500 ring-1 ring-blue-100 shadow-sm shadow-blue-500/30"></div>
          <span className="text-gray-700 font-medium">Organic Identity</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#8b9dc3] ring-1 ring-slate-100"></div>
          <span className="text-gray-600">IP / Device Node</span>
        </div>
        <div className="flex items-center gap-2 pl-4 border-l border-gray-300">
          <div className="flex gap-0.5">
            <div className="w-1 h-1 rounded-full bg-gray-500"></div>
            <div className="w-1 h-1 rounded-full bg-gray-500"></div>
            <div className="w-1 h-1 rounded-full bg-gray-500"></div>
          </div>
          <span className="text-gray-500 font-medium">Ring Connection</span>
        </div>
      </div>
    </div>
  );
}
