import { downloadCsv } from './admin-csv.mjs';

const formatMoney = new Intl.NumberFormat('vi-VN');
const formatDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

export function parseEnvelopeAmount(input) {
  const value = input.trim();
  if (!/^\d+$|^\d{1,3}([., ])\d{3}(?:\1\d{3})*$/.test(value)) return NaN;
  const amount = Number(value.replace(/[., ]/g, ''));
  return amount <= 999999999999 ? amount : NaN;
}

export function envelopeTotal(rows) {
  return rows.reduce((sum, row) => sum + BigInt(row.amount), 0n);
}

export function envelopeCsvRows(rows) {
  const header = ['Người gửi', 'Bên nhận', 'Số tiền (VND)', 'Ghi chú', 'Thời gian nhập'];
  return [header, ...rows.map((row) => [
    row.name, row.side, row.amount, row.note, row.created_at ? formatDate.format(new Date(row.created_at)) : '',
  ]), ['Tổng cộng', '', envelopeTotal(rows), `${rows.length} phong bì`, '']];
}

export function initEnvelopeInventory(root, store, confirmDeletion) {
  const get = (id) => root.querySelector(`#envelope-${id}`);
  const form = get('form');
  const submit = get('submit');
  const cancel = get('cancel');
  const exportButton = get('export');
  const filter = get('filter');
  const selectedFilter = () => filter.querySelector('input:checked').value;
  const table = get('table-wrap');
  const body = get('table').tBodies[0];
  const empty = get('empty');
  const status = get('status');
  const { name, amount, side, note } = form.elements;
  let rows = [];
  let editing = null;
  let nextId = null;
  let unsubscribe;
  let active = false;
  let loaded = false;
  let busy = false;
  let session = 0;

  function showStatus(message, success = false) {
    status.textContent = message;
    status.classList.toggle('ok', success);
  }

  function updateControls() {
    submit.disabled = !loaded || busy;

    cancel.disabled = busy;
    get('form-title').textContent = editing ? 'Sửa phong bì' : 'Thêm phong bì';
    submit.textContent = editing ? 'Lưu thay đổi' : 'Thêm phong bì';
    cancel.hidden = !editing;
    body.querySelectorAll('button').forEach((button) => { button.disabled = busy || !loaded; });
  }

  function resetForm() {
    form.reset();
    amount.setCustomValidity('');
    editing = null;
    nextId = null;
    updateControls();
  }

  function edit(row) {
    if (busy || !loaded) return;
    editing = row.id;
    name.value = row.name;
    amount.value = formatMoney.format(row.amount);
    amount.setCustomValidity('');
    side.value = row.side;
    note.value = row.note;
    showStatus('');
    updateControls();
    name.focus();
  }

  function button(label, className, action, row) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `btn small ${className}`.trim();
    element.textContent = label;
    element.setAttribute('aria-label', `${label} phong bì của ${row.name || 'khách không ghi tên'}`);
    element.addEventListener('click', action);
    return element;
  }

  function visibleRows() {
    const selected = selectedFilter();
    return selected === 'all' ? rows : rows.filter((row) => row.side === selected);
  }

  function render() {
    const visible = visibleRows();
    get('count').textContent = formatMoney.format(visible.length);
    get('total').textContent = `${formatMoney.format(envelopeTotal(visible))} ₫`;
    exportButton.disabled = visible.length === 0;
    table.hidden = visible.length === 0;
    empty.hidden = visible.length > 0;
    if (loaded) empty.textContent = selectedFilter() === 'all' ? 'Chưa có phong bì nào.' : 'Chưa có phong bì theo bộ lọc này.';
    body.replaceChildren(...visible.map((row) => {
      const tr = document.createElement('tr');
      for (const [className, value] of [
        ['sender', row.name || 'Không ghi tên'],
        ['side', row.side || 'Chưa phân loại'],
        ['amount', `${formatMoney.format(row.amount)} ₫`],
        ['note', row.note],
      ]) {
        const cell = tr.insertCell();
        cell.className = `envelope-${className}`;
        cell.textContent = value;
      }
      const actions = tr.insertCell();
      actions.className = 'envelope-actions';
      actions.append(
        button('Sửa', '', () => edit(row), row),
        button('Xóa', 'danger', () => remove(row), row),
      );
      return tr;
    }));
    updateControls();
  }

  async function remove(row) {
    if (busy || !loaded) return;
    const currentSession = session;
    const sender = row.name || 'khách không ghi tên';
    if (!(await confirmDeletion('Xóa phong bì', sender)) || currentSession !== session || busy || !loaded) return;
    busy = true;
    updateControls();
    try {
      await store.remove(row.id);
      if (currentSession !== session) return;
      rows = rows.filter(({ id }) => id !== row.id);
      if (editing === row.id) resetForm();
      showStatus('Đã xóa phong bì.', true);
    } catch {
      if (currentSession === session) showStatus('Chưa xóa được. Bạn thử lại nhé.');
    } finally {
      if (currentSession === session) {
        busy = false;
        render();
      }
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!loaded || busy) return;
    const value = parseEnvelopeAmount(amount.value);
    if (!Number.isFinite(value)) {
      amount.setCustomValidity('Nhập số tiền bằng đồng, ví dụ 500.000.');
      amount.reportValidity();
      return;
    }
    const currentSession = session;
    const editingId = editing;
    if (!editingId && !nextId) nextId = store.newId();
    const id = editingId || nextId;
    const data = { name: name.value.trim(), amount: value, side: side.value, note: note.value.trim() };
    busy = true;
    updateControls();
    showStatus('Đang lưu…');
    try {
      await store.save(id, data, Boolean(editingId));
      if (currentSession !== session) return;
      const before = rows.find((row) => row.id === id);
      const saved = { ...data, id, created_at: before?.created_at || new Date().toISOString() };
      rows = before ? rows.map((row) => row.id === id ? saved : row) : [saved, ...rows];
      const selectedSide = side.value;
      resetForm();
      if (!editingId) side.value = selectedSide;
      showStatus(editingId ? 'Đã lưu thay đổi.' : 'Đã thêm phong bì.', true);
      name.focus();
    } catch {
      if (currentSession === session) showStatus('Chưa lưu được phong bì. Bạn thử lại nhé.');
    } finally {
      if (currentSession === session) {
        busy = false;
        render();
      }
    }
  });
  amount.addEventListener('input', () => amount.setCustomValidity(''));
  amount.addEventListener('blur', () => {
    const value = parseEnvelopeAmount(amount.value);
    if (Number.isFinite(value)) amount.value = formatMoney.format(value);
  });
  cancel.addEventListener('click', () => {
    resetForm();
    showStatus('');
    name.focus();
  });
  filter.addEventListener('change', render);
  exportButton.addEventListener('click', () => {
    const selected = selectedFilter();
    const suffix = { all: '', 'Nhà trai': '-nha-trai', 'Nhà gái': '-nha-gai', '': '-chua-phan-loai' }[selected];
    downloadCsv(`kiem-ke-phong-bi${suffix}.csv`, envelopeCsvRows(visibleRows()));
  });

  function refresh() {
    unsubscribe?.();
    const currentSession = session;
    loaded = false;
    updateControls();
    empty.textContent = 'Đang tải danh sách…';
    unsubscribe = store.watch((next) => {
      if (currentSession !== session) return;
      rows = next;
      loaded = true;
      render();
    }, () => {
      if (currentSession !== session) return;
      loaded = false;
      empty.textContent = 'Chưa tải được danh sách.';
      showStatus('Bấm “Làm mới” để kết nối lại.');
      updateControls();
    });
  }

  return {
    open() {
      if (active) return;
      active = true;
      refresh();
    },
    close() {
      if (!active) return;
      active = false;
      session += 1;
      unsubscribe?.();
      unsubscribe = undefined;
      rows = [];
      loaded = false;
      busy = false;
      resetForm();
      showStatus('');
      render();
    },
    refresh,
  };
}
