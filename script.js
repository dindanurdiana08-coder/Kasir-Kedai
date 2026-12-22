// ===== PENGATURAN =====
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbyy2yNom243Xy96BBkH5oQgTf67cq_ysoZd80-KathyXBExx1nPibawvdjHqlKhMF6Qjg/exec';
const PIN_KASIR = '1234';

let orders = [];
let activeFilter = 'Semua';
let toastTimer = null;
let knownIds = null;
let audioCtx = null;

const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const totalOrder = o => o.total > 0 ? o.total
  : (o.items || []).reduce((sum, item) => sum + item.harga * item.qty, 0);

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2600);
}

function bunyi() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  [880, 1174].forEach((f, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.2, audioCtx.currentTime + i * 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.16 + 0.35);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(audioCtx.currentTime + i * 0.16);
    o.stop(audioCtx.currentTime + i * 0.16 + 0.38);
  });
}

async function ambilPesanan() {
  if (!SHEET_URL) return;
  try {
    const res = await fetch(SHEET_URL + '?t=' + Date.now(), {cache: 'no-store'});
    const json = await res.json();
    if (!json.ok) return;
    const ids = new Set(json.orders.map(o => o.id));
    if (knownIds && json.orders.some(o => !knownIds.has(o.id))) {
      bunyi();
      showToast('Pesanan baru masuk!');
    }
    knownIds = ids;
    orders = json.orders.map(o => {
      if (o.status === 'Diproses') o.status = 'Sedang Disiapkan';
      if (o.status === 'Selesai') o.status = 'Siap Diambil';
      if (o.status === 'Dibayar') { o.status = 'Siap Diambil'; o.bayar = o.bayar || 'Cash/QRIS'; }
      return o;
    });
    renderOrders();
  } catch {}
}

function renderSummary() {
  document.getElementById('sumCount').textContent = orders.length;
  document.getElementById('sumBaru').textContent =
    orders.filter(o => o.status === 'Baru').length;
  document.getElementById('sumOmzet').textContent = rp(orders
    .filter(o => o.bayar)
    .reduce((sum, o) => sum + totalOrder(o), 0));
}

function badgeHTML(order) {
  if (order.bayar) return `<span class="badge badge-dibayar">Dibayar</span>`;
  const map = {'Baru': ['badge-baru', 'Baru'],
    'Sedang Disiapkan': ['badge-diproses', 'Diproses'],
    'Siap Diambil': ['badge-selesai', 'Selesai']};
  const [cls, label] = map[order.status] || ['', order.status];
  return `<span class="badge ${cls}">${esc(label)}</span>`;
}

function actionHTML(order) {
  if (order.bayar) return `<span class="lunas-tag">✓ Lunas (${esc(order.bayar)})</span>`;
  if (order.status === 'Baru')
    return `<button type="button" class="btn-action terima" data-id="${esc(order.id)}" data-next="Sedang Disiapkan">Terima</button>`;
  if (order.status === 'Sedang Disiapkan')
    return `<button type="button" class="btn-action selesai" data-id="${esc(order.id)}" data-next="Siap Diambil">Selesai</button>`;
  if (order.status === 'Siap Diambil')
    return `<button type="button" class="btn-action dibayar" data-id="${esc(order.id)}" data-next="Siap Diambil" data-bayar="1">Dibayar</button>`;
  return `<span class="lunas-tag">✓ Lunas</span>`;
}

function cocokFilter(o) {
  if (activeFilter === 'Semua') return true;
  if (activeFilter === 'Diproses') return o.status === 'Sedang Disiapkan' && !o.bayar;
  if (activeFilter === 'Selesai') return o.status === 'Siap Diambil' && !o.bayar;
  if (activeFilter === 'Dibayar') return !!o.bayar;
  return o.status === activeFilter;
}

function renderOrders() {
  renderSummary();
  const filtered = orders.filter(cocokFilter);
  const container = document.getElementById('ordersList');
  if (!filtered.length) {
    container.innerHTML = `<div class="empty">Belum ada pesanan masuk</div>`;
    return;
  }
  container.innerHTML = filtered.map(o => {
    const isBaru = o.status === 'Baru';
    const items = (o.items && o.items.length) ? o.items
      : [{qty: 1, nama: o.pesananText || '-', harga: 0}];
    const itemsHTML = items.map(item => `
      <div class="item-row">
        <span><span class="item-qty">${item.qty}×</span> ${esc(item.nama)}${item.note ? `<br><small>Catatan: ${esc(item.note)}</small>` : ''}</span>
        ${item.harga ? `<span>${rp(item.qty * item.harga)}</span>` : ''}
      </div>`).join('');
    return `
      <article class="card ${isBaru ? 'is-baru' : ''}">
        <div class="card-top">
          <div>
            <div class="meja">Meja ${esc(o.meja)}</div>
            <div class="tamu-meta">${esc(o.nama)}<span class="jam">· ${esc(o.jam)}</span></div>
          </div>
          ${badgeHTML(o)}
        </div>
        ${isBaru ? `<div class="alert-strip">PERLU DITANGGAPI - Pesanan baru belum diterima</div>` : ''}
        <div class="items">${itemsHTML}</div>
        <div class="card-bottom">
          <div>
            <div class="total-label">Total Harga</div>
            <div class="total-val">${rp(totalOrder(o))}</div>
          </div>
          ${actionHTML(o)}
        </div>
      </article>`;
  }).join('');
}

document.getElementById('pinForm').addEventListener('submit', e => {
  e.preventDefault();
  const input = document.getElementById('pinInput');
  const err = document.getElementById('pinErr');
  if (input.value.trim() === PIN_KASIR) {
    err.textContent = '';
    document.getElementById('pinScreen').style.display = 'none';
    document.getElementById('kasirApp').style.display = 'block';
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    renderOrders();
    ambilPesanan();
    setInterval(ambilPesanan, 5000);
  } else {
    err.textContent = 'PIN salah. Coba lagi.';
    input.value = '';
    input.focus();
  }
});

document.getElementById('btnLogout').addEventListener('click', () => {
  document.getElementById('pinInput').value = '';
  document.getElementById('kasirApp').style.display = 'none';
  document.getElementById('pinScreen').style.display = 'grid';
});

document.getElementById('tabs').addEventListener('click', e => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === btn));
  renderOrders();
});

document.getElementById('ordersList').addEventListener('click', async e => {
  const btn = e.target.closest('.btn-action[data-id]');
  if (!btn) return;
  const target = orders.find(o => o.id === btn.dataset.id);
  if (!target) return;
  if (btn.dataset.bayar) {
    const cara = prompt('Bayar pakai apa? Ketik QRIS atau Cash');
    if (!cara) return;
    target.bayar = /qris/i.test(cara) ? 'QRIS' : 'Cash';
  }
  target.status = btn.dataset.next;
  renderOrders();
  showToast(target.bayar ? `Meja ${target.meja} lunas (${target.bayar})` : `Meja ${target.meja} -> ${target.status}`);
  try {
    await fetch(SHEET_URL, {
      method: 'POST', mode: 'no-cors',
      headers: {'Content-Type': 'text/plain;charset=utf-8'},
      body: JSON.stringify({action: 'updateStatus', id: target.id, status: target.status,
        bayar: target.bayar || '', items: target.items, total: totalOrder(target)})
    });
    setTimeout(ambilPesanan, 800);
  } catch {}
});
