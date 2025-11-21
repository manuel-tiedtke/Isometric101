const canvas = document.getElementById("iso-canvas");
const ctx = canvas.getContext("2d");
const hud = document.getElementById("hud");
const list = document.getElementById("item-list");

const state = {
  tile: {
    size: 96,
    width: 96,
    height: 48,
  },
  grid: {
    cols: 8,
    rows: 6,
  },
  origin: {
    x: canvas.width / 2,
    y: 120,
  },
  hover: null,
  pinnedItem: null,
};

const inventory = [
  {
    id: "rack-a",
    name: "Compute rack A",
    category: "compute",
    position: { x: 2, y: 1 },
    footprint: { w: 2, h: 1 },
    capacity: "12 nodes",
    details: "High density rack with active cooling.",
  },
  {
    id: "rack-b",
    name: "Storage array",
    category: "storage",
    position: { x: 4, y: 2 },
    footprint: { w: 2, h: 2 },
    capacity: "768 TB",
    details: "NVMe shelf with replication enabled.",
  },
  {
    id: "gateway",
    name: "Edge gateway",
    category: "network",
    position: { x: 1, y: 4 },
    footprint: { w: 1, h: 1 },
    capacity: "80 Gbps",
    details: "Handles ingress, ACLs, and load balancing.",
  },
];

const categoryColor = {
  compute: getComputedStyle(document.documentElement).getPropertyValue("--compute"),
  storage: getComputedStyle(document.documentElement).getPropertyValue("--storage"),
  network: getComputedStyle(document.documentElement).getPropertyValue("--network"),
};

function isoToScreen(x, y) {
  const { width, height } = state.tile;
  return {
    x: (x - y) * (width / 2) + state.origin.x,
    y: (x + y) * (height / 2) + state.origin.y,
  };
}

function screenToIso(x, y) {
  const { width, height } = state.tile;
  const ix = (x - state.origin.x) / (width / 2);
  const iy = (y - state.origin.y) / (height / 2);
  return {
    x: (iy + ix) / 2,
    y: (iy - ix) / 2,
  };
}

function drawGrid() {
  const { cols, rows } = state.grid;
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#1f2937";

  for (let x = 0; x <= cols; x++) {
    const start = isoToScreen(x, 0);
    const end = isoToScreen(x, rows);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }

  for (let y = 0; y <= rows; y++) {
    const start = isoToScreen(0, y);
    const end = isoToScreen(cols, y);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
}

function drawTileHighlight(tile) {
  const { x, y } = tile;
  const { width, height } = state.tile;
  const pos = isoToScreen(x, y);
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y + height / 2);
  ctx.lineTo(pos.x + width / 2, pos.y);
  ctx.lineTo(pos.x + width, pos.y + height / 2);
  ctx.lineTo(pos.x + width / 2, pos.y + height);
  ctx.closePath();
  ctx.fillStyle = "rgba(34, 211, 238, 0.2)";
  ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
  ctx.fill();
  ctx.stroke();
}

function drawFootprintHighlight(item) {
  const { position, footprint } = item;
  const corners = [
    isoToScreen(position.x, position.y + footprint.h),
    isoToScreen(position.x + footprint.w, position.y + footprint.h),
    isoToScreen(position.x + footprint.w, position.y),
    isoToScreen(position.x, position.y),
  ];

  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  corners.slice(1).forEach((corner) => ctx.lineTo(corner.x, corner.y));
  ctx.closePath();
  ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
  ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
}

function drawIsoBox(item) {
  const { width, height } = state.tile;
  const h = height;
  const start = isoToScreen(item.position.x, item.position.y + item.footprint.h);
  const wPixels = item.footprint.w * width;
  const hPixels = item.footprint.h * height;

  ctx.save();
  ctx.translate(start.x, start.y);

  // Top face
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(wPixels / 2, -hPixels / 2);
  ctx.lineTo(wPixels, 0);
  ctx.lineTo(wPixels / 2, hPixels / 2);
  ctx.closePath();
  ctx.fillStyle = applyAlpha(categoryColor[item.category], 0.8);
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.fill();
  ctx.stroke();

  // Left face
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, h);
  ctx.lineTo(wPixels / 2, h + hPixels / 2);
  ctx.lineTo(wPixels / 2, hPixels / 2);
  ctx.closePath();
  ctx.fillStyle = applyAlpha(categoryColor[item.category], 0.65);
  ctx.fill();
  ctx.stroke();

  // Right face
  ctx.beginPath();
  ctx.moveTo(wPixels, 0);
  ctx.lineTo(wPixels, h);
  ctx.lineTo(wPixels / 2, h + hPixels / 2);
  ctx.lineTo(wPixels / 2, hPixels / 2);
  ctx.closePath();
  ctx.fillStyle = applyAlpha(categoryColor[item.category], 0.55);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  drawLabel(item, start.x + wPixels / 2, start.y + hPixels / 2 - 6);
}

function drawLabel(item, x, y) {
  ctx.save();
  ctx.font = "13px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillStyle = "white";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 6;
  ctx.fillText(item.name, x, y);
  ctx.restore();
}

function applyAlpha(color, alpha) {
  const normalized = color.trim();
  if (normalized.startsWith("#") && normalized.length === 7) {
    const r = parseInt(normalized.slice(1, 3), 16);
    const g = parseInt(normalized.slice(3, 5), 16);
    const b = parseInt(normalized.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  if (state.hover) {
    drawTileHighlight(state.hover);
  }

  inventory.forEach(drawIsoBox);

  if (state.pinnedItem) {
    drawFootprintHighlight(state.pinnedItem);
  }
}

function updateHud(tile, item) {
  const activeItem = item || state.pinnedItem;

  if (!tile && !activeItem) {
    hud.textContent = "Move the cursor over the grid to inspect a tile.";
    return;
  }

  const lines = [];
  if (tile) {
    lines.push(`Tile: ${tile.x}, ${tile.y}`);
  }

  if (activeItem) {
    lines.push(`${activeItem.name} (${activeItem.category})`);
    lines.push(activeItem.details);
  }

  hud.textContent = lines.join(" • ");
}

function findItemAtTile(tile) {
  return inventory.find((item) =>
    tile.x >= item.position.x &&
    tile.y >= item.position.y &&
    tile.x < item.position.x + item.footprint.w &&
    tile.y < item.position.y + item.footprint.h
  );
}

function handleMouseMove(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  const iso = screenToIso(x, y);
  const tile = { x: Math.floor(iso.x), y: Math.floor(iso.y) };

  if (
    tile.x < 0 ||
    tile.y < 0 ||
    tile.x >= state.grid.cols ||
    tile.y >= state.grid.rows
  ) {
    state.hover = null;
    updateHud(null, null);
    render();
    return;
  }

  state.hover = tile;
  const item = findItemAtTile(tile);
  updateHud(tile, state.pinnedItem || item);
  render();
}

function handleClick() {
  if (!state.hover) return;
  const item = findItemAtTile(state.hover);
  state.pinnedItem = item || null;
  updateHud(state.hover, state.pinnedItem);
  render();
}

function populateList() {
  const template = document.getElementById("item-card");
  list.innerHTML = "";

  inventory.forEach((item) => {
    const node = template.content.cloneNode(true);
    const card = node.querySelector(".item-card");
    card.dataset.category = item.category;
    card.addEventListener("click", () => {
      state.pinnedItem = item;
      updateHud(state.hover, item);
      render();
    });

    const pill = node.querySelector(".pill");
    pill.style.background = categoryColor[item.category];

    node.querySelector(".name").textContent = item.name;
    node.querySelector(".meta").textContent = `${item.footprint.w}x${item.footprint.h} • ${item.capacity}`;
    node.querySelector(".description").textContent = item.details;
    node.querySelector(".footnote").textContent = `Position (${item.position.x}, ${item.position.y})`;
    list.appendChild(node);
  });
}

function init() {
  hud.textContent = "Move the cursor over the grid to inspect a tile.";
  populateList();
  resizeCanvas();
  render();
  canvas.addEventListener("mousemove", handleMouseMove);
  canvas.addEventListener("click", handleClick);
  canvas.addEventListener("mouseleave", () => {
    state.hover = null;
    updateHud(null, state.pinnedItem);
    render();
  });
  window.addEventListener("resize", () => {
    resizeCanvas();
    render();
  });
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const { clientWidth, clientHeight } = canvas;
  canvas.width = clientWidth * dpr;
  canvas.height = clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.origin.x = canvas.width / 2 / dpr;
  state.origin.y = 120;
}

init();
