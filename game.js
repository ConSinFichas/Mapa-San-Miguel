const canvas = document.getElementById('juego');
const ctx = canvas.getContext('2d');
const gameScreen = document.getElementById('game-screen');

let TILE_SIZE = 80;
let mapaData = null;
const teclas = {};

const tilesetImg = new Image();
tilesetImg.src = 'tileset PS.png';

const jugador = {
  gridX: 86,
  gridY: 33,
  pixelX: 86 * 80,
  pixelY: 33 * 80,
  dir: 'abajo',
  moviendo: false,
  paso: 0
};

function obtenerZoom() {
  return window.innerWidth <= 768 ? 0.5 : 0.75;
}

function redimensionarCanvas() {
  canvas.width = gameScreen.clientWidth;
  canvas.height = gameScreen.clientHeight;
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', redimensionarCanvas);
redimensionarCanvas();

fetch('mapa.json').then(r => r.json()).then(data => {
  mapaData = data;
  TILE_SIZE = mapaData.tilewidth || 80;
  ubicarJugadorEnPlaza();
  redimensionarCanvas();
  requestAnimationFrame(bucleJuego);
});

function puedeCaminar(x, y) {
  if (x < 0 || y < 0 || x >= mapaData.width || y >= mapaData.height) return false;
  const col = mapaData.layers.find(l => l.name.toLowerCase() === 'colisiones');
  return !col || !col.data || col.data[y * col.width + x] === 0;
}

function tieneSalida(x, y) {
  return puedeCaminar(x, y) && (
    puedeCaminar(x + 1, y) || puedeCaminar(x - 1, y) ||
    puedeCaminar(x, y + 1) || puedeCaminar(x, y - 1)
  );
}

function ubicarJugadorEnPlaza() {
  const capaObj = mapaData.layers.find(l => l.type === 'objectgroup');
  if (capaObj && capaObj.objects) {
    const spawn = capaObj.objects.find(o => o.name.toLowerCase() === 'inicio');
    if (spawn) {
      jugador.gridX = Math.floor(spawn.x / TILE_SIZE);
      jugador.gridY = Math.floor(spawn.y / TILE_SIZE);
      jugador.pixelX = jugador.gridX * TILE_SIZE;
      jugador.pixelY = jugador.gridY * TILE_SIZE;
      return;
    }
  }

  let startX = 86;
  let startY = 33;

  if (!tieneSalida(startX, startY)) {
    for (let radio = 1; radio < 20; radio++) {
      let encontrado = false;
      for (let dy = -radio; dy <= radio; dy++) {
        for (let dx = -radio; dx <= radio; dx++) {
          if (tieneSalida(startX + dx, startY + dy)) {
            startX += dx;
            startY += dy;
            encontrado = true;
            break;
          }
        }
        if (encontrado) break;
      }
      if (encontrado) break;
    }
  }

  jugador.gridX = startX;
  jugador.gridY = startY;
  jugador.pixelX = startX * TILE_SIZE;
  jugador.pixelY = startY * TILE_SIZE;
}

function dibujarTile(rawGid, destX, destY) {
  if (rawGid === 0) return;
  const FLIP_H = 0x80000000, FLIP_V = 0x40000000, FLIP_D = 0x20000000;
  const flipH = (rawGid & FLIP_H) !== 0, flipV = (rawGid & FLIP_V) !== 0, flipD = (rawGid & FLIP_D) !== 0;
  const gid = rawGid & ~(FLIP_H | FLIP_V | FLIP_D);
  const cols = mapaData.tilesets[0].columns;
  const srcX = ((gid - 1) % cols) * TILE_SIZE;
  const srcY = Math.floor((gid - 1) / cols) * TILE_SIZE;
  const mitad = TILE_SIZE / 2;

  ctx.save();
  ctx.translate(destX + mitad, destY + mitad);
  if (flipH) ctx.scale(-1, 1);
  if (flipV) ctx.scale(1, -1);
  if (flipD) { ctx.rotate(Math.PI / 2); ctx.scale(1, -1); }
  ctx.drawImage(tilesetImg, srcX, srcY, TILE_SIZE, TILE_SIZE, -mitad, -mitad, TILE_SIZE, TILE_SIZE);
  ctx.restore();
}

function dibujarCapa(nombre, camX, camY, anchoVista, altoVista) {
  const capa = mapaData.layers.find(l => l.name.toLowerCase() === nombre.toLowerCase());
  if (!capa || !capa.data || !capa.visible) return;

  const colInicio = Math.max(0, Math.floor(camX / TILE_SIZE));
  const colFin = Math.min(capa.width - 1, Math.ceil((camX + anchoVista) / TILE_SIZE));
  const filaInicio = Math.max(0, Math.floor(camY / TILE_SIZE));
  const filaFin = Math.min(capa.height - 1, Math.ceil((camY + altoVista) / TILE_SIZE));

  for (let row = filaInicio; row <= filaFin; row++) {
    for (let col = colInicio; col <= colFin; col++) {
      const gid = capa.data[row * capa.width + col];
      if (gid !== 0) dibujarTile(gid, col * TILE_SIZE, row * TILE_SIZE);
    }
  }
}

function dibujarJugador() {
  const x = jugador.pixelX, y = jugador.pixelY;
  const bal = jugador.moviendo ? Math.sin(jugador.paso * 0.5) * 4 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x + 40, y + 70, 22, 10, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(x + 24, jugador.moviendo && jugador.paso % 2 === 0 ? y + 58 : y + 64, 12, 10);
  ctx.fillRect(x + 44, jugador.moviendo && jugador.paso % 2 !== 0 ? y + 58 : y + 64, 12, 10);

  ctx.fillStyle = '#e63946';
  ctx.fillRect(x + 22, y + 36 + bal, 36, 26);

  if (jugador.dir === 'arriba') {
    ctx.fillStyle = '#457b9d';
    ctx.fillRect(x + 26, y + 38 + bal, 28, 20);
  }

  ctx.fillStyle = '#ffcdb2';
  ctx.fillRect(x + 24, y + 14 + bal, 32, 24);

  ctx.fillStyle = '#d62828';
  ctx.fillRect(x + 22, y + 10 + bal, 36, 12);

  ctx.fillStyle = '#1d3557';
  if (jugador.dir === 'abajo') {
    ctx.fillRect(x + 30, y + 24 + bal, 4, 8);
    ctx.fillRect(x + 46, y + 24 + bal, 4, 8);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 26, y + 18 + bal, 28, 4);
  } else if (jugador.dir === 'izquierda') {
    ctx.fillRect(x + 26, y + 24 + bal, 4, 8);
  } else if (jugador.dir === 'derecha') {
    ctx.fillRect(x + 50, y + 24 + bal, 4, 8);
  }
}

function actualizarMovimiento() {
  const vel = (teclas['Shift'] || teclas['b'] || teclas['B']) ? 16 : 8;

  if (!jugador.moviendo) {
    let dx = 0, dy = 0;
    if (teclas['ArrowUp'] || teclas['w'] || teclas['W']) { jugador.dir = 'arriba'; dy = -1; }
    else if (teclas['ArrowDown'] || teclas['s'] || teclas['S']) { jugador.dir = 'abajo'; dy = 1; }
    else if (teclas['ArrowLeft'] || teclas['a'] || teclas['A']) { jugador.dir = 'izquierda'; dx = -1; }
    else if (teclas['ArrowRight'] || teclas['d'] || teclas['D']) { jugador.dir = 'derecha'; dx = 1; }

    if ((dx || dy) && puedeCaminar(jugador.gridX + dx, jugador.gridY + dy)) {
      jugador.gridX += dx;
      jugador.gridY += dy;
      jugador.moviendo = true;
      jugador.paso++;
    }
  } else {
    const objX = jugador.gridX * TILE_SIZE, objY = jugador.gridY * TILE_SIZE;
    if (jugador.pixelX < objX) jugador.pixelX = Math.min(objX, jugador.pixelX + vel);
    if (jugador.pixelX > objX) jugador.pixelX = Math.max(objX, jugador.pixelX - vel);
    if (jugador.pixelY < objY) jugador.pixelY = Math.min(objY, jugador.pixelY + vel);
    if (jugador.pixelY > objY) jugador.pixelY = Math.max(objY, jugador.pixelY - vel);
    if (jugador.pixelX === objX && jugador.pixelY === objY) jugador.moviendo = false;
  }
}

function obtenerCamara(zoom) {
  const anchoMundo = mapaData.width * TILE_SIZE;
  const altoMundo = mapaData.height * TILE_SIZE;
  const anchoVista = canvas.width / zoom;
  const altoVista = canvas.height / zoom;
  const mitad = TILE_SIZE / 2;

  const camX = anchoMundo <= anchoVista
    ? -(anchoVista - anchoMundo) / 2
    : Math.max(0, Math.min((jugador.pixelX + mitad) - anchoVista / 2, anchoMundo - anchoVista));

  const camY = altoMundo <= altoVista
    ? -(altoVista - altoMundo) / 2
    : Math.max(0, Math.min((jugador.pixelY + mitad) - altoVista / 2, altoMundo - altoVista));

  return { x: Math.round(camX), y: Math.round(camY), anchoVista, altoVista };
}

function bucleJuego() {
  if (mapaData && tilesetImg.complete) {
    actualizarMovimiento();
    const zoom = obtenerZoom();
    const cam = obtenerCamara(zoom);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);

    dibujarCapa('Suelo', cam.x, cam.y, cam.anchoVista, cam.altoVista);
    dibujarCapa('Objetos detras', cam.x, cam.y, cam.anchoVista, cam.altoVista);
    dibujarCapa('Objetos medio', cam.x, cam.y, cam.anchoVista, cam.altoVista);
    dibujarCapa('Objetos', cam.x, cam.y, cam.anchoVista, cam.altoVista);
    dibujarJugador();
    dibujarCapa('Techos', cam.x, cam.y, cam.anchoVista, cam.altoVista);

    ctx.restore();
  }
  requestAnimationFrame(bucleJuego);
}

window.addEventListener('keydown', e => teclas[e.key] = true);
window.addEventListener('keyup', e => teclas[e.key] = false);
document.querySelectorAll('[data-key]').forEach(btn => {
  const k = btn.getAttribute('data-key');
  const on = e => { e.preventDefault(); teclas[k] = true; btn.classList.add('activo'); };
  const off = e => { e.preventDefault(); teclas[k] = false; btn.classList.remove('activo'); };
  btn.addEventListener('touchstart', on, { passive: false });
  btn.addEventListener('touchend', off, { passive: false });
  btn.addEventListener('mousedown', on);
  btn.addEventListener('mouseup', off);
  btn.addEventListener('mouseleave', off);
});
function togglePlay() { document.getElementById('play-icon').classList.toggle('playing'); }
