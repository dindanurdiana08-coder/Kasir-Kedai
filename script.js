// ===== UBAH PIN KASIR DI SINI =====
const PIN_KASIR = '1234';

// Data contoh (5 pesanan dengan status berbeda)
// Status yang dipakai: 'Baru' | 'Diproses' | 'Selesai' | 'Dibayar'
const INITIAL_ORDERS = [
  {
    id: 'ord-1',
    meja: '04',
    nama: 'Rina',
    jam: '11:05',
    status: 'Baru',
    items: [
      { nama: 'Bakmie Ayam Sambal Matah', qty: 2, harga: 35000 },
      { nama: 'Ice Tea', qty: 2, harga: 12000 }
    ]
  },
  {
    id: 'ord-2',
    meja: '09',
    nama: 'Budi',
    jam: '11:12',
    status: 'Baru',
    items: [
      { nama: 'Bakmie Komplit', qty: 1, harga: 42000 },
      { nama: 'Matcha Latte', qty: 1, harga: 25000 }
    ]
  },
  {
    id: 'ord-3',
    meja: '02',
    nama: 'Sari',
    jam: '10:50',
    status: 'Diproses',
    items: [
      { nama: 'Ayam Bakar', qty: 1, harga: 35000 },
      { nama: 'Nasi', qty: 1, harga: 8000 },
      { nama: 'Coffee Gula Aren', qty: 1, harga: 25000 }
    ]
  },
  {
    id: 'ord-4',
    meja: '07',
    nama: 'Dimas',
    jam: '10:31',
    status: 'Selesai',
    items: [
      { nama: 'Bakmie Bakso', qty: 2, harga: 30000 },
      { nama: 'Klepon', qty: 1, harga: 18000 }
    ]
  },
  {
    id: 'ord-5',
    meja: '01',
    nama: 'Ayu',
    jam: '10:08',
    status: 'Dibayar',
    items: [
      { nama: 'Soto Ayam', qty: 1, harga: 28000 },
      { nama: 'Chocolate', qty: 1, harga: 25000 }
    ]
  }
];

let orders = structuredClone(INITIAL_ORDERS);
let activeFilter = 'Semua';
let toastTimer = null;

const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const totalOrder = o => o.items.reduce((sum, item) => sum + item.harga * item.qty, 0);

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2200);
}

function renderSummary() {
  const jumlahPesanan = orders.length;
  const pesananBaru = orders.filter(o => o.status === 'Baru').length;
  const totalPemasukan = orders
    .filter(o => o.status === 'Dibayar')
    .reduce((sum, o) => sum + totalOrder(o), 0);

  document.getElementById('sumCount').textContent = jumlahPesanan;
  document.getElementById('sumBaru').textContent = pesananBaru;
  document.getElementById('sumOmzet').textContent = rp(totalPemasukan);
}

function badgeHTML(status) {
  const map = {
    Baru: 'badge-baru',
    Diproses: 'badge-diproses',
    Selesai: 'badge-selesai',
    Dibayar: 'badge-dibayar'
  };
  return `<span class="badge ${map[status] || ''}">${esc(status)}</span>`;
}

function actionHTML(order) {
  if (order.status === 'Baru') {
    return `<button type="button" class="btn-action terima" data-id="${order.id}" data-next="Diproses">Terima</button>`;
  }
  if (order.status === 'Diproses') {
    return `<button type="button" class="btn-action selesai" data-id="${order.id}" data-next="Selesai">Selesai</button>`;
  }
  if (order.status === 'Selesai') {
    return `<button type="button" class="btn-action dibayar" data-id="${order.id}" data-next="Dibayar">Dibayar</button>`;
  }
  return `<span class="lunas-tag">✓ Lunas</span>`;
}

function renderOrders() {
  renderSummary();

  const filtered = activeFilter === 'Semua'
    ? orders
    : orders.filter(o => o.status === activeFilter);

  const container = document.getElementById('ordersList');

  if (!filtered.length) {
    container.innerHTML = `<div class="empty">Belum ada pesanan masuk</div>`;
    return;
  }

  container.innerHTML = filtered.map(o => {
    const isBaru = o.status === 'Baru';
    const itemsHTML = o.items.map(item => `
      <div class="item-row">
        <span><span class="item-qty">${item.qty}×</span> ${esc(item.nama)}</span>
        <span>${rp(item.qty * item.harga)}</span>
      </div>
    `).join('');

    return `
      <article class="card ${isBaru ? 'is-baru' : ''}">
        <div class="card-top">
          <div>
            <div class="meja">Meja ${esc(o.meja)}</div>
            <div class="tamu-meta">${esc(o.nama)}<span class="jam">· ${esc(o.jam)}</span></div>
          </div>
          ${badgeHTML(o.status)}
        </div>
        ${isBaru ? `<div class="alert-strip">PERLU DITANGGAPI — Pesanan baru belum diterima</div>` : ''}
        <div class="items">${itemsHTML}</div>
        <div class="card-bottom">
          <div>
            <div class="total-label">Total Harga</div>
            <div class="total-val">${rp(totalOrder(o))}</div>
          </div>
          ${actionHTML(o)}
        </div>
      </article>
    `;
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
    renderOrders();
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

document.getElementById('ordersList').addEventListener('click', e => {
  const btn = e.target.closest('.btn-action[data-id]');
  if (!btn) return;
  const target = orders.find(o => o.id === btn.dataset.id);
  if (!target) return;
  target.status = btn.dataset.next;
  renderOrders();
  showToast(`Meja ${target.meja} → ${target.status}`);
});
