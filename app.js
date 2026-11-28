const STORAGE_KEY = 'jtm_lanches_orders_v1';

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

let orders = loadOrders();
let selectedDate = new Date();
let showAllTime = false;
let statusFilter = 'todos';
let searchQuery = '';
let pieChartInstance = null;
let barChartInstance = null;

function loadOrders() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error(e);
  }
  // Exemplos iniciais para demonstração (podem ser apagados ou editados livremente)
  const today = toISODate(new Date());
  return [
    {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 1),
      client: 'Carlos da Oficina',
      items: '2 X-Tudo + 1 Coca-Cola 600ml',
      value: 46.00,
      date: today,
      status: 'pendente',
      note: 'Paga sexta-feira'
    },
    {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 2),
      client: 'Dona Maria (Salão)',
      items: '1 X-Salada + 1 Suco de Laranja',
      value: 24.50,
      date: today,
      status: 'pago',
      note: 'Pago no Pix'
    },
    {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 3),
      client: 'Marcos Entregador',
      items: '1 Cachorro-Quente Especial + 1 Guaraná',
      value: 19.00,
      date: today,
      status: 'pendente',
      note: ''
    }
  ];
}

function saveOrders() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

function toISODate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatBRL(val) {
  return Number(val || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function formatDateBR(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}

function getPeriodOrders() {
  if (showAllTime) return [...orders];
  const targetYear = selectedDate.getFullYear();
  const targetMonth = selectedDate.getMonth() + 1;
  return orders.filter(o => {
    const [y, m] = o.date.split('-').map(Number);
    return y === targetYear && m === targetMonth;
  });
}

function updateMonthHeader() {
  const label = document.getElementById('currentMonthLabel');
  const btnAll = document.getElementById('btnAllTime');
  const pieBadge = document.getElementById('piePeriodBadge');

  if (showAllTime) {
    label.textContent = 'Todos os Meses';
    btnAll.dataset.active = 'true';
    btnAll.textContent = 'Filtrar Mês';
    pieBadge.textContent = 'Todo o período';
  } else {
    const text = `${MONTHS_PT[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`;
    label.textContent = text;
    btnAll.dataset.active = 'false';
    btnAll.textContent = 'Ver Tudo';
    pieBadge.textContent = text;
  }
}

function renderKPIs(periodOrders) {
  const total = periodOrders.reduce((acc, o) => acc + Number(o.value), 0);
  const paidOrders = periodOrders.filter(o => o.status === 'pago');
  const pendingOrders = periodOrders.filter(o => o.status === 'pendente');

  const paidTotal = paidOrders.reduce((acc, o) => acc + Number(o.value), 0);
  const pendingTotal = pendingOrders.reduce((acc, o) => acc + Number(o.value), 0);
  const pctPaid = total > 0 ? Math.round((paidTotal / total) * 100) : 0;

  document.getElementById('kpiTotalVendido').textContent = formatBRL(total);
  document.getElementById('kpiQtdPedidos').textContent = periodOrders.length;

  document.getElementById('kpiTotalPago').textContent = formatBRL(paidTotal);
  document.getElementById('kpiPctPago').textContent = `${pctPaid}%`;

  document.getElementById('kpiTotalPendente').textContent = formatBRL(pendingTotal);
  document.getElementById('kpiQtdPendentes').textContent = pendingOrders.length;

  // Acumulado geral (todos os meses)
  const allTotal = orders.reduce((acc, o) => acc + Number(o.value), 0);
  const allPaid = orders.filter(o => o.status === 'pago').reduce((acc, o) => acc + Number(o.value), 0);
  const allPending = orders.filter(o => o.status === 'pendente').reduce((acc, o) => acc + Number(o.value), 0);

  document.getElementById('allTimeTotalText').textContent = formatBRL(allTotal);
  document.getElementById('allTimePaidPill').textContent = `Pago: ${formatBRL(allPaid)}`;
  document.getElementById('allTimePendingPill').textContent = `Fiado: ${formatBRL(allPending)}`;
}

function renderOrdersList(periodOrders) {
  const container = document.getElementById('ordersList');
  let filtered = periodOrders;

  if (statusFilter !== 'todos') {
    filtered = filtered.filter(o => o.status === statusFilter);
  }

  if (searchQuery.trim() !== '') {
    const q = searchQuery.toLowerCase();
    filtered = filtered.filter(o =>
      o.client.toLowerCase().includes(q) ||
      o.items.toLowerCase().includes(q) ||
      (o.note && o.note.toLowerCase().includes(q))
    );
  }

  filtered.sort((a, b) => b.date.localeCompare(a.date));

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="emoji">🍔</div>
        <strong>Nenhum pedido encontrado</strong>
        <p>Toque em "+ Anotar Pedido" para registrar uma venda ou fiado.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(o => {
    const isPaid = o.status === 'pago';
    return `
      <article class="order-card ${isPaid ? 'is-paid' : ''}">
        <div class="order-top">
          <div>
            <div class="order-client">${escapeHTML(o.client)}</div>
            <div class="order-date">📅 ${formatDateBR(o.date)}</div>
          </div>
          <div class="order-amount">${formatBRL(o.value)}</div>
        </div>
        <div class="order-items">${escapeHTML(o.items)}</div>
        ${o.note ? `<div class="order-note">Obs: ${escapeHTML(o.note)}</div>` : ''}
        <div class="order-footer">
          <span class="status-badge ${isPaid ? 'paid' : 'pending'}">
            ${isPaid ? '✅ Pago' : '⏳ Em Aberto (Fiado)'}
          </span>
          <div class="order-actions">
            <button class="btn-sm pay-toggle" onclick="toggleOrderStatus('${o.id}')">
              ${isPaid ? 'Marcar Fiado' : 'Dar Baixa (Pago)'}
            </button>
            <button class="btn-sm" onclick="openEditModal('${o.id}')">Editar</button>
            <button class="btn-sm del-btn" onclick="deleteOrder('${o.id}')">Excluir</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderClientsTab(periodOrders) {
  const container = document.getElementById('clientsList');
  const map = new Map();

  periodOrders.forEach(o => {
    const key = o.client.trim();
    if (!map.has(key)) {
      map.set(key, { name: key, total: 0, pending: 0, count: 0 });
    }
    const entry = map.get(key);
    entry.total += Number(o.value);
    entry.count += 1;
    if (o.status === 'pendente') entry.pending += Number(o.value);
  });

  const list = Array.from(map.values()).sort((a, b) => b.pending - a.pending || b.total - a.total);

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="emoji">👥</div>
        <strong>Sem clientes neste período</strong>
        <p>Os clientes aparecerão agrupados aqui automaticamente.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(c => `
    <div class="client-card">
      <div class="client-info">
        <h4>${escapeHTML(c.name)}</h4>
        <p>${c.count} pedido(s) • Total consumido: ${formatBRL(c.total)}</p>
      </div>
      <div class="client-balances">
        <div class="client-debt ${c.pending === 0 ? 'clear' : ''}">
          ${c.pending > 0 ? `Deve ${formatBRL(c.pending)}` : 'Tudo Pago ✓'}
        </div>
        <div class="client-total-spent">Saldo pendente</div>
      </div>
    </div>
  `).join('');
}

function renderCharts(periodOrders) {
  if (typeof Chart === 'undefined') return;

  const paidTotal = periodOrders.filter(o => o.status === 'pago').reduce((acc, o) => acc + Number(o.value), 0);
  const pendingTotal = periodOrders.filter(o => o.status === 'pendente').reduce((acc, o) => acc + Number(o.value), 0);

  // 1. Gráfico de Pizza (Pago vs Não Pago)
  const pieCtx = document.getElementById('pieChartStatus').getContext('2d');
  if (pieChartInstance) pieChartInstance.destroy();

  const hasData = paidTotal > 0 || pendingTotal > 0;
  pieChartInstance = new Chart(pieCtx, {
    type: 'pie',
    data: {
      labels: hasData ? ['Já Foi Pago', 'Não Foi Pago (Fiado)'] : ['Sem vendas no período'],
      datasets: [{
        data: hasData ? [paidTotal, pendingTotal] : [1],
        backgroundColor: hasData ? ['#16a34a', '#f59e0b'] : ['#e7dfd3'],
        borderColor: '#ffffff',
        borderWidth: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => hasData ? ` ${ctx.label}: ${formatBRL(ctx.parsed)}` : ' Sem registros'
          }
        }
      }
    }
  });

  document.getElementById('pieLegendCustom').innerHTML = `
    <div class="legend-item">
      <div class="legend-top"><span class="dot" style="background:#16a34a"></span> Já Foi Pago</div>
      <div class="legend-val" style="color:#16a34a">${formatBRL(paidTotal)}</div>
    </div>
    <div class="legend-item">
      <div class="legend-top"><span class="dot" style="background:#f59e0b"></span> Não Foi Pago</div>
      <div class="legend-val" style="color:#d97706">${formatBRL(pendingTotal)}</div>
    </div>
  `;

  // 2. Gráfico de Vendas no Mês (Últimos 6 meses)
  const barCtx = document.getElementById('barChartMonthly').getContext('2d');
  if (barChartInstance) barChartInstance.destroy();

  const labels = [];
  const paidSeries = [];
  const pendingSeries = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    labels.push(`${MONTHS_PT[d.getMonth()].slice(0, 3)}/${String(y).slice(2)}`);

    const monthOrders = orders.filter(o => {
      const [oy, om] = o.date.split('-').map(Number);
      return oy === y && om === m;
    });

    paidSeries.push(monthOrders.filter(o => o.status === 'pago').reduce((s, o) => s + Number(o.value), 0));
    pendingSeries.push(monthOrders.filter(o => o.status === 'pendente').reduce((s, o) => s + Number(o.value), 0));
  }

  barChartInstance = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Pago',
          data: paidSeries,
          backgroundColor: '#16a34a',
          borderRadius: 6
        },
        {
          label: 'Fiado (A receber)',
          data: pendingSeries,
          backgroundColor: '#f59e0b',
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true, grid: { display: false } },
        y: {
          stacked: true,
          beginAtZero: true,
          ticks: {
            callback: (val) => 'R$ ' + val
          }
        }
      },
      plugins: {
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatBRL(ctx.parsed.y)}`
          }
        }
      }
    }
  });
}

function updateDatalist() {
  const uniqueClients = [...new Set(orders.map(o => o.client.trim()))];
  const dl = document.getElementById('clientsDatalist');
  dl.innerHTML = uniqueClients.map(c => `<option value="${escapeHTML(c)}"></option>`).join('');
}

function refreshAll() {
  updateMonthHeader();
  const periodOrders = getPeriodOrders();
  renderKPIs(periodOrders);
  renderOrdersList(periodOrders);
  renderClientsTab(periodOrders);
  renderCharts(periodOrders);
  updateDatalist();
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// AÇÕES CRUD
window.toggleOrderStatus = function(id) {
  const idx = orders.findIndex(o => o.id === id);
  if (idx === -1) return;
  orders[idx].status = orders[idx].status === 'pago' ? 'pendente' : 'pago';
  saveOrders();
  refreshAll();
  showToast(orders[idx].status === 'pago' ? 'Marcado como PAGO! ✅' : 'Voltou para FIADO ⏳');
};

window.deleteOrder = function(id) {
  if (!confirm('Deseja realmente excluir este pedido?')) return;
  orders = orders.filter(o => o.id !== id);
  saveOrders();
  refreshAll();
  showToast('Pedido excluído.');
};

window.openEditModal = function(id) {
  const order = orders.find(o => o.id === id);
  if (!order) return;
  document.getElementById('modalTitle').textContent = 'Editar Pedido';
  document.getElementById('orderId').value = order.id;
  document.getElementById('clientName').value = order.client;
  document.getElementById('orderItems').value = order.items;
  document.getElementById('orderValue').value = order.value;
  document.getElementById('orderDate').value = order.date;
  document.getElementById('orderNote').value = order.note || '';
  document.querySelector(`input[name="orderStatus"][value="${order.status}"]`).checked = true;
  document.getElementById('orderModal').hidden = false;
};

function openNewModal() {
  document.getElementById('modalTitle').textContent = 'Anotar Pedido • JTM Lanches';
  document.getElementById('orderForm').reset();
  document.getElementById('orderId').value = '';
  document.getElementById('orderDate').value = toISODate(new Date());
  document.querySelector('input[name="orderStatus"][value="pendente"]').checked = true;
  document.getElementById('orderModal').hidden = false;
  setTimeout(() => document.getElementById('clientName').focus(), 80);
}

function closeModal() {
  document.getElementById('orderModal').hidden = true;
}

// EVENT LISTENERS
document.getElementById('fabNewOrder').addEventListener('click', openNewModal);
document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('btnCancelModal').addEventListener('click', closeModal);

document.getElementById('orderModal').addEventListener('click', (e) => {
  if (e.target.id === 'orderModal') closeModal();
});

document.querySelectorAll('.q-tag').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById('orderItems');
    const item = btn.dataset.add;
    input.value = input.value.trim() ? `${input.value.trim()} + ${item}` : item;
  });
});

document.getElementById('orderForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('orderId').value;
  const payload = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    client: document.getElementById('clientName').value.trim(),
    items: document.getElementById('orderItems').value.trim(),
    value: parseFloat(document.getElementById('orderValue').value),
    date: document.getElementById('orderDate').value,
    status: document.querySelector('input[name="orderStatus"]:checked').value,
    note: document.getElementById('orderNote').value.trim()
  };

  if (id) {
    const idx = orders.findIndex(o => o.id === id);
    if (idx !== -1) orders[idx] = payload;
    showToast('Pedido atualizado! 🍔');
  } else {
    orders.push(payload);
    showToast('Pedido anotado com sucesso! 🍔');
  }

  saveOrders();
  closeModal();
  refreshAll();
});

// Navegação de mês
document.getElementById('prevMonth').addEventListener('click', () => {
  showAllTime = false;
  selectedDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1);
  refreshAll();
});

document.getElementById('nextMonth').addEventListener('click', () => {
  showAllTime = false;
  selectedDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 1);
  refreshAll();
});

document.getElementById('btnAllTime').addEventListener('click', () => {
  showAllTime = !showAllTime;
  refreshAll();
});

// Abas
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    if (btn.dataset.tab === 'graficos') {
      renderCharts(getPeriodOrders());
    }
  });
});

// Filtros
document.querySelectorAll('.filter-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    statusFilter = chip.dataset.status;
    renderOrdersList(getPeriodOrders());
  });
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderOrdersList(getPeriodOrders());
});

// Backup Export / Import
document.getElementById('btnExportBackup').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(orders, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jtm-lanches-backup-${toISODate(new Date())}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup baixado! 💾');
});

document.getElementById('inputImportBackup').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (Array.isArray(imported)) {
        orders = imported;
        saveOrders();
        refreshAll();
        showToast('Backup restaurado com sucesso! ✅');
      }
    } catch {
      alert('Arquivo de backup inválido.');
    }
  };
  reader.readAsText(file);
});

// Inicializar
refreshAll();
