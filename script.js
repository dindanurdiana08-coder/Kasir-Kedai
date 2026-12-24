const SHEET_URL='https://script.google.com/macros/s/AKfycbyy2yNom243Xy96BBkH5oQgTf67cq_ysoZd80-KathyXBExx1nPibawvdjHqlKhMF6Qjg/exec';
const PIN_KASIR='1234';
const $=id=>document.getElementById(id);
const Z={timeZone:'Asia/Jakarta'};
const rp=n=>'Rp'+Number(n||0).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const kunciTgl=(d=new Date())=>d.toLocaleDateString('sv-SE',Z);
const jamKini=()=>d2(new Date());
const d2=d=>d.toLocaleTimeString('id-ID',{...Z,hour:'2-digit',minute:'2-digit'});
const tglPendek=t=>t?new Date(t+'T12:00:00+07:00').toLocaleDateString('id-ID',{...Z,day:'numeric',month:'short',year:'numeric'}):'';
const total=o=>Number(o.total)>0?Number(o.total):(o.items||[]).reduce((s,i)=>s+i.harga*i.qty,0);
const shift=j=>parseInt(j,10)<15?'Pagi':'Sore';
const baca=(k,a)=>{try{return JSON.parse(localStorage.getItem(k))||a}catch{return a}};
function simpan(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{alert('Gagal menyimpan di perangkat ini. Catat manual.')}}

let orders=baca('bakor_cache',[]),pilih={},known=null,timer,audio,toastT,tandaLama='',filter='hari';

// Baca tanggal/jam dari data Sheet, apa pun nama kolomnya
function waktuSheet(o){
  const v=String(o.tanggal||o.tgl||o.timestamp||o.waktu||o.createdAt||o.date||'');
  let tgl='',m;
  if(/^\d{4}-\d\d-\d\d$/.test(v))tgl=v;
  else if(m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))tgl=`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  else if(v&&!isNaN(new Date(v)))tgl=kunciTgl(new Date(v));
  const j=String(o.jam||'');
  const jam=j.includes('T')&&!isNaN(new Date(j))?d2(new Date(j)):(j.match(/\d{1,2}[.:]\d\d/)||[''])[0].replace(':','.');
  return{tgl,jam};
}
// Tanpa kolom tanggal: pakai tanggal saat pesanan pertama terlihat
function tglPesan(o){
  const s=waktuSheet(o).tgl;if(s)return s;
  const lihat=baca('bakor_lihat',{});
  if(!lihat[o.id]){lihat[o.id]=kunciTgl();simpan('bakor_lihat',lihat)}
  return lihat[o.id];
}
const lunasSheet=o=>!!o.bayar||o.status==='Dibayar';
function transaksi(){
  const map=new Map();
  orders.filter(lunasSheet).forEach(o=>{
    const w=waktuSheet(o),tgl=o.tanggalBayar||w.tgl;
    if(tgl)map.set(String(o.id),{id:o.id,tgl,jam:o.jamBayar||w.jam,meja:o.meja,nama:o.nama,total:total(o),
      cara:/^qris$/i.test(o.bayar)?'QRIS':/^cash$/i.test(o.bayar)?'Cash':'',inv:o.invoice||o.noInvoice||'',kasir:o.kasir||''});
  });
  baca('bakor_jual',[]).forEach(d=>map.set(String(d.id),{...map.get(String(d.id)),...d}));
  return[...map.values()].sort((a,b)=>(b.tgl+b.jam).localeCompare(a.tgl+a.jam));
}
function toast(m){$('toast').textContent=m;$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,3000)}
function bunyi(){
  audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume();
  [880,1174].forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.16;
    o.frequency.value=f;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);
    o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.38)});
}
const aktif=()=>{const l=new Set(transaksi().map(t=>String(t.id)));
  return orders.filter(o=>!lunasSheet(o)&&!l.has(String(o.id))&&tglPesan(o)===kunciTgl())};
function kembali(o){
  const p=pilih[o.id]||{};
  if(p.cara!=='Cash')return{ok:p.cara==='QRIS',teks:''};
  const s=(p.uang||0)-total(o);
  return{ok:s>=0,teks:!p.uang?'':s>=0?'Kembalian '+rp(s):'Kurang '+rp(-s),kurang:s<0};
}
function kartu(o){
  const p=pilih[o.id]||{},k=kembali(o),id=esc(o.id);
  const items=o.items?.length?o.items:[{qty:1,nama:o.pesananText||'-'}];
  const lanjut={Baru:['Terima','Sedang Disiapkan'],'Sedang Disiapkan':['Selesai','Siap Diambil']}[o.status];
  const b=(a,v,label,cls='')=>`<button class="${cls}" data-id="${id}" data-a="${a}" data-v="${v}">${label}</button>`;
  return`<article class="kartu pesanan"><div class="baris"><b><span class="meja">Meja ${esc(o.meja)}</span>${esc(o.nama)}</b><small>${esc(waktuSheet(o).jam)}</small></div>
  ${items.map(i=>`<div class="baris"><span>${esc(i.nama)} <span class="tag">x${esc(i.qty)}</span>${i.note?`<br><small>Catatan: ${esc(i.note)}</small>`:''}</span><b>${i.harga?rp(i.harga*i.qty):''}</b></div>`).join('')}
  <div class="baris total"><span>Total</span><span>${rp(total(o))}</span></div>
  ${lanjut?`<div class="tombol">${b('status',lanjut[1],lanjut[0])}</div>`:''}
  <div class="tombol">${['Cash','QRIS'].map(c=>b('cara',c,c,p.cara===c?'aktif':'')).join('')}
  <button class="lunas" data-id="${id}" data-a="lunas" ${k.ok?'':'disabled'}>✓ Lunas</button></div>
  ${p.cara==='Cash'?`<input class="uang" data-id="${id}" inputmode="numeric" placeholder="Uang Diterima" value="${p.uang?rp(p.uang):''}">
  <div class="tombol">${b('uang',total(o),'Uang Pas')}${b('uang',50000,'Rp50.000')}${b('uang',100000,'Rp100.000')}</div>
  <p class="${k.kurang?'kurang':''}" id="k-${id}">${k.teks}</p>`:''}</article>`;
}
const jumlahkan=a=>a.reduce((s,t)=>s+Number(t.total),0);
function render(paksa){
  const hari=kunciTgl(),a=aktif(),tx=transaksi();
  const tanda=JSON.stringify([hari,a]);
  if(paksa||tanda!==tandaLama){
    tandaLama=tanda;
    const fokus=document.activeElement?.matches('input.uang[data-id]')&&document.activeElement.dataset.id;
    $('daftar').innerHTML=a.map(kartu).join('')||'<div class="kartu">Belum ada pesanan</div>';
    if(fokus)document.querySelector(`input[data-id="${CSS.escape(fokus)}"]`)?.focus();
  }
  $('jumlah').textContent=a.length+' pesanan';

  const tgl=filter==='hari'?hari:$('pilihTgl').value;
  const belum=orders.filter(o=>tgl<hari&&!lunasSheet(o)&&!tx.some(t=>String(t.id)===String(o.id))&&tglPesan(o)===tgl);
  $('daftarRiwayat').innerHTML=tx.filter(t=>t.tgl===tgl).map(t=>`<div class="kartu"><div class="baris"><b>Meja ${esc(t.meja)} • ${esc(t.nama)}</b><b>${rp(t.total)}</b></div>
  <div class="baris"><small>${tglPendek(t.tgl)}, ${esc(t.jam)} ${t.inv?'• '+esc(t.inv):''}</small><span class="tag">${esc(t.cara||'Cash/QRIS')}</span></div>
  <div class="baris"><small>Shift ${shift(t.jam)} ${t.kasir?'• '+esc(t.kasir):''}</small><span class="tag ok">✓ Lunas</span></div></div>`).join('')
  +belum.map(o=>`<div class="kartu baris"><b>Meja ${esc(o.meja)} • ${esc(o.nama)}</b><span class="kurang">Belum bayar ${rp(total(o))}</span></div>`).join('')
  ||'<div class="kartu">Belum ada transaksi</div>';

  const h=tx.filter(t=>t.tgl===hari),semua=jumlahkan(h);
  const km=jumlahkan(tx.filter(t=>t.tgl===kunciTgl(new Date(Date.now()-864e5))));
  const naik=km?Math.round((semua-km)/km*100):null;
  const bagian=(label,list,cls='')=>{const n=jumlahkan(list),p=semua?Math.round(n/semua*100):0;
    return`<div class="kartu ${cls}">${label}<strong>${rp(n)}</strong><progress max="100" value="${p}"></progress> ${p}%</div>`};
  $('ringkas').innerHTML=`<div class="hero">Total Pemasukan Hari Ini<strong>${rp(semua)}</strong>${naik===null?'':`${naik<0?'Turun':'Naik'} ${Math.abs(naik)}% dari kemarin`}</div>
  <div class="dua">${bagian('Cash',h.filter(t=>t.cara==='Cash'),'cash')}${bagian('QRIS',h.filter(t=>t.cara==='QRIS'))}</div><h3>Per Shift</h3>
  ${bagian('☀️ Pagi (08.00-15.00)',h.filter(t=>shift(t.jam)==='Pagi'))}${bagian('🌙 Sore (15.00-22.00)',h.filter(t=>shift(t.jam)==='Sore'))}`;

  const bln=dataBulan(),per={};
  bln.forEach(t=>(per[t.tgl]=per[t.tgl]||[]).push(t));
  const sel=l=>['Cash','QRIS'].map(c=>`<td>${rp(jumlahkan(l.filter(t=>t.cara===c)))}</td>`).join('')+`<td>${rp(jumlahkan(l))}</td>`;
  $('isiBulan').innerHTML=bln.length?`<table><tr><th>Tanggal</th><th>Cash</th><th>QRIS</th><th>Total</th></tr>
  ${Object.keys(per).sort().map(t=>`<tr><td>${tglPendek(t)}</td>${sel(per[t])}</tr>`).join('')}<tr><th>Sebulan</th>${sel(bln)}</tr></table>`:'<p>Belum ada transaksi. Total Rp0</p>';
}
const dataBulan=()=>transaksi().filter(t=>t.tgl.startsWith($('bulan').value));
async function ambil(){
  try{
    const json=await(await fetch(SHEET_URL+'?t='+Date.now(),{cache:'no-store'})).json();
    if(!json.ok)throw 0;
    orders=json.orders.map(o=>{
      if(o.status==='Diproses')o.status='Sedang Disiapkan';
      if(o.status==='Selesai')o.status='Siap Diambil';
      return o;
    });
    if(known&&orders.some(o=>!known.has(o.id))){bunyi();toast('Pesanan baru masuk!')}
    known=new Set(orders.map(o=>o.id));
    simpan('bakor_cache',orders);
  }catch{toast('Gagal mengambil data. Cek internet.')}
  render();
}
async function kirim(o,extra={}){
  try{
    await fetch(SHEET_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'updateStatus',id:o.id,status:o.status,bayar:o.bayar||'',items:o.items,total:total(o),...extra})});
  }catch{toast('Belum terkirim ke Sheet. Cek internet.')}
}
function namaKasir(ganti){
  let n=baca('bakor_kasir','');
  if(!n||ganti){n=(prompt('Nama kasir:',n)||'').trim()||n;if(n)simpan('bakor_kasir',n)}
  $('namaKasir').textContent=n?'Kasir: '+n:'Web Kasir';
  return n;
}
$('daftar').addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;
  const o=orders.find(x=>String(x.id)===b.dataset.id);if(!o)return;
  const{a,v}=b.dataset,p=pilih[o.id]=pilih[o.id]||{};
  if(a==='cara')p.cara=v;
  if(a==='uang')p.uang=Number(v);
  if(a==='status'){o.status=v;kirim(o)}
  if(a==='lunas'){
    if(!kembali(o).ok)return;
    const kasir=namaKasir();if(!kasir)return toast('Isi nama kasir dulu');
    const jam=jamKini(),tgl=kunciTgl(),data=baca('bakor_jual',[]).filter(d=>String(d.id)!==String(o.id));
    data.push({id:o.id,tgl,jam,meja:o.meja,nama:o.nama,cara:p.cara,total:total(o),kasir,inv:o.invoice||o.noInvoice||''});
    simpan('bakor_jual',data);
    o.bayar=p.cara;o.status='Siap Diambil';
    toast(`Meja ${o.meja} lunas (${p.cara})`);
    kirim(o,{tanggalBayar:tgl,jamBayar:jam,shift:shift(jam),kasir});
  }
  render(true);
});
$('daftar').addEventListener('input',e=>{
  const id=e.target.dataset.id,o=orders.find(x=>String(x.id)===id);if(!o)return;
  pilih[o.id].uang=Number(e.target.value.replace(/\D/g,''));
  e.target.value=pilih[o.id].uang?rp(pilih[o.id].uang):'';
  const k=kembali(o),p=$('k-'+id);p.textContent=k.teks;p.className=k.kurang?'kurang':'';
  e.target.closest('article').querySelector('.lunas').disabled=!k.ok;
});
$('nav').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  ['utama','riwayat','laporan'].forEach(h=>$(h).hidden=h!==b.dataset.h);
  [...$('nav').children].forEach(x=>x.classList.toggle('aktif',x===b));render()};
$('filter').onclick=e=>{const b=e.target.closest('button');if(!b)return;filter=b.dataset.f;
  $('pilihTgl').hidden=filter==='hari';[...$('filter').children].forEach(x=>x.classList.toggle('aktif',x===b));render()};
$('pilihTgl').value=kunciTgl();$('bulan').value=kunciTgl().slice(0,7);
$('pilihTgl').onchange=$('bulan').onchange=()=>render();
$('btnBulan').onclick=()=>$('bulanan').hidden=!$('bulanan').hidden;
$('ganti').onclick=()=>namaKasir(true);
$('lonceng').onclick=bunyi;
$('unduh').onclick=()=>{
  const rows=[['Tanggal','Jam','Meja','Nama','Pembayaran','Shift','Kasir','Total'],...dataBulan().map(t=>[t.tgl,t.jam,t.meja,t.nama,t.cara,shift(t.jam),t.kasir,t.total])];
  const csv=rows.map(r=>r.map(v=>`"${String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));
  a.download=`penjualan-${$('bulan').value}.csv`;a.click();
};
function detik(){
  const n=new Date();
  $('tanggal').textContent=n.toLocaleDateString('id-ID',{...Z,weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('waktu').textContent=n.toLocaleTimeString('id-ID',Z);
}
detik();setInterval(()=>{detik();if(!$('app').hidden)render()},1000);
$('pinForm').onsubmit=e=>{
  e.preventDefault();
  if($('pinInput').value.trim()!==PIN_KASIR){$('pinErr').textContent='PIN salah. Coba lagi.';$('pinInput').value='';return}
  $('pinErr').textContent='';$('pinForm').hidden=true;$('app').hidden=false;
  audio=audio||new(window.AudioContext||window.webkitAudioContext)();
  namaKasir();render(true);ambil();clearInterval(timer);timer=setInterval(ambil,10000);
};
$('kunci').onclick=()=>{clearInterval(timer);$('pinInput').value='';$('app').hidden=true;$('pinForm').hidden=false};
