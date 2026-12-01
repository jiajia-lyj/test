(() => {
  const STORE_KEY = 'shike-cafeteria-v1';
  const LOGIN_KEY = 'shike-admin-session';
  const today = new Date();
  const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const sampleDishes = [
    { id: 'd01', name: '红烧狮子头', category: '热菜', type: '荤菜', spicy: '不辣', allergens: '含大豆、鸡蛋', price: 16, calories: 420, description: '', active: true },
    { id: 'd02', name: '清蒸鲈鱼', category: '热菜', type: '荤菜', spicy: '不辣', allergens: '含鱼', price: 22, calories: 260, description: '', active: true },
    { id: 'd03', name: '宫保鸡丁', category: '热菜', type: '荤菜', spicy: '微辣', allergens: '含花生、大豆', price: 14, calories: 380, description: '', active: true },
    { id: 'd04', name: '香菇青菜', category: '热菜', type: '素菜', spicy: '不辣', allergens: '', price: 8, calories: 150, description: '', active: true },
    { id: 'd05', name: '鱼香茄子', category: '热菜', type: '素菜', spicy: '微辣', allergens: '含大豆', price: 9, calories: 230, description: '', active: true },
    { id: 'd06', name: '凉拌木耳', category: '凉菜', type: '素菜', spicy: '微辣', allergens: '含芝麻', price: 6, calories: 90, description: '', active: true },
    { id: 'd07', name: '番茄炒蛋', category: '热菜', type: '素菜', spicy: '不辣', allergens: '含鸡蛋', price: 9, calories: 210, description: '', active: true },
    { id: 'd08', name: '香煎鸡腿排', category: '热菜', type: '荤菜', spicy: '不辣', allergens: '含大豆', price: 18, calories: 360, description: '', active: true },
    { id: 'd09', name: '糖醋里脊', category: '热菜', type: '荤菜', spicy: '不辣', allergens: '含小麦、鸡蛋', price: 15, calories: 410, description: '', active: true },
    { id: 'd10', name: '时蔬炒饭', category: '主食', type: '主食', spicy: '不辣', allergens: '含鸡蛋', price: 8, calories: 330, description: '', active: true },
    { id: 'd11', name: '冬瓜排骨汤', category: '汤品', type: '荤菜', spicy: '不辣', allergens: '', price: 5, calories: 120, description: '', active: true },
    { id: 'd12', name: '紫菜蛋花汤', category: '汤品', type: '素菜', spicy: '不辣', allergens: '含鸡蛋', price: 4, calories: 75, description: '', active: true },
    { id: 'd13', name: '米饭', category: '主食', type: '主食', spicy: '不辣', allergens: '', price: 2, calories: 230, description: '', active: true },
    { id: 'd14', name: '水果拼盘', category: '其他', type: '素菜', spicy: '不辣', allergens: '', price: 6, calories: 110, description: '', active: true }
  ];
  const defaultState = {
    dishes: sampleDishes,
    menus: {},
    history: [],
    settings: { canteen: '食刻食堂', subtitle: 'GOOD FOOD, GOOD DAY', note: '用心烹饪每一餐，愿你有个好胃口。', logo: '' },
    posters: {}
  };
  let state = readState();
  let meal = '午餐';
  let logoImage = null;
  let photoPreviewUrl = '';
  let recognitionCandidates = [];
  let toastTimer;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const money = (value) => Number(value || 0).toFixed(2);
  const menuKey = () => `${$('#menu-date').value}|${meal}`;

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!saved || !Array.isArray(saved.dishes)) return structuredClone(defaultState);
      return { ...structuredClone(defaultState), ...saved, settings: { ...defaultState.settings, ...saved.settings } };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function persist(showSaved = true) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      if (showSaved) {
        $('#save-state').innerHTML = '<i></i> 草稿已保存';
        $('#save-state').classList.remove('save-error');
      }
    } catch {
      $('#save-state').textContent = '存储空间不足';
      $('#save-state').classList.add('save-error');
    }
  }

  function getMenu() {
    const current = state.menus[menuKey()];
    if (current && Array.isArray(current.items)) return current;
    const defaultItems = meal === '午餐' ? ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09', 'd10', 'd11', 'd13'] : [];
    return { items: defaultItems.map((id) => ({ id, price: null })), title: '今日菜谱', note: state.settings.note, subtitle: state.settings.subtitle };
  }

  function updateCurrentMenu(items) {
    const current = getMenu();
    state.menus[menuKey()] = { ...current, items };
    persist();
    render();
  }

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
  }

  function renderCatalog() {
    const query = $('#dish-search').value.trim().toLowerCase();
    const menu = getMenu();
    const dishes = state.dishes.filter((dish) => dish.active && `${dish.name} ${dish.category}`.toLowerCase().includes(query));
    $('#dish-catalog').innerHTML = dishes.length ? dishes.map((dish) => {
      const selected = menu.items.some((item) => item.id === dish.id);
      return `<div class="catalog-row"><input class="catalog-check" type="checkbox" data-add-dish="${escapeHtml(dish.id)}" aria-label="选择${escapeHtml(dish.name)}" ${selected ? 'checked' : ''}><div><span class="catalog-name">${escapeHtml(dish.name)}</span><span class="catalog-category">${escapeHtml(dish.category)}</span></div><span class="catalog-price">¥${money(dish.price)}</span><button class="catalog-add" data-add-dish="${escapeHtml(dish.id)}" title="加入菜单" aria-label="加入${escapeHtml(dish.name)}" ${selected ? 'disabled' : ''}>＋</button></div>`;
    }).join('') : '<div class="catalog-empty">没有找到匹配的菜品</div>';
  }

  function renderSelected() {
    const menu = getMenu();
    const selectedDishes = menu.items.map((item) => ({ item, dish: state.dishes.find((dish) => dish.id === item.id) })).filter(({ dish }) => dish);
    $('#selected-total').textContent = String(selectedDishes.length);
    $('#selected-list').innerHTML = selectedDishes.length ? selectedDishes.map(({ item, dish }, index) => `<div class="selected-row" draggable="true" data-selected-index="${index}"><span class="drag-handle" title="拖动调整顺序">⠿</span><span class="selected-name">${escapeHtml(dish.name)}<small>${escapeHtml(dish.category)}${dish.calories !== null && dish.calories !== undefined && dish.calories !== '' && Number.isFinite(Number(dish.calories)) ? ` · 约 ${Number(dish.calories)} 千卡` : ''}</small></span><span class="selected-price">¥${money(item.price ?? dish.price)}</span><input class="quantity-input" type="number" min="0" max="9999" step="0.01" aria-label="${escapeHtml(dish.name)}价格" value="${money(item.price ?? dish.price)}" data-price-index="${index}"><span class="reorder-buttons"><button data-move-up="${index}" title="上移" aria-label="${escapeHtml(dish.name)}上移" ${index === 0 ? 'disabled' : ''}>↑</button><button data-move-down="${index}" title="下移" aria-label="${escapeHtml(dish.name)}下移" ${index === selectedDishes.length - 1 ? 'disabled' : ''}>↓</button></span><button class="remove-selected" data-remove-index="${index}" title="移出菜单" aria-label="移除${escapeHtml(dish.name)}">×</button></div>`).join('') : '<div class="selected-placeholder">尚未选择菜品。可以从上方添加，或前往菜品库新增菜品。</div>';
    renderCatalog();
  }

  function formatPosterDate(dateValue) {
    const date = new Date(`${dateValue}T00:00:00`);
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function renderPoster() {
    const menu = getMenu();
    const selected = menu.items.map((item) => ({ item, dish: state.dishes.find((dish) => dish.id === item.id) })).filter(({ dish }) => dish);
    const poster = state.posters[menuKey()];
    const title = poster?.title ?? menu.title ?? '今日菜谱';
    const note = poster?.note ?? menu.note ?? state.settings.note;
    $('#poster-title').textContent = title;
    $('#title-input').value = title;
    $('#poster-note').textContent = note;
    $('#note-input').value = note;
    $('#poster-subtitle').textContent = poster?.subtitle ?? menu.subtitle ?? state.settings.subtitle;
    $('#poster-canteen').textContent = state.settings.canteen;
    $('#poster-footer-date').textContent = state.settings.canteen;
    $('#poster-date').textContent = formatPosterDate($('#menu-date').value);
    $('#poster-meal').textContent = meal;
    $('#poster-logo').innerHTML = state.settings.logo ? `<img src="${state.settings.logo}" alt="">` : '食';
    const dishRows = selected.map(({ item, dish }) => `<div class="poster-dish"><span class="poster-dish-name" title="${dish.allergens ? `过敏原：${escapeHtml(dish.allergens)}` : '无已登记过敏原'}"><span>${escapeHtml(dish.name)}${dish.allergens ? '<sup class="allergen-mark">*</sup>' : ''}</span>${dish.calories !== null && dish.calories !== undefined && dish.calories !== '' && Number.isFinite(Number(dish.calories)) ? `<small class="poster-dish-calories">约 ${Number(dish.calories)} 千卡 / 份</small>` : ''}</span><span class="poster-dish-price">¥${money(item.price ?? dish.price)}</span></div>`);
    if (selected.some(({ dish }) => dish.allergens)) dishRows.push('<div class="poster-allergen-note">* 含过敏原，请按需选择</div>');
    $('#poster-dishes').innerHTML = dishRows.length ? dishRows.join('') : '<div class="poster-dish-empty">今日菜单 · 用心准备</div>';
    $('#poster').classList.toggle('poster-crowded', selected.length > 8);
    $('#dish-count').textContent = String(state.dishes.filter((dish) => dish.active).length);
    $('#history-count').textContent = String(state.history.length);
    $('#weekday-label').textContent = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(`${$('#menu-date').value}T00:00:00`));
    renderSelected();
  }

  function renderDishLibrary() {
    const query = $('#library-search').value.trim().toLowerCase();
    const dishes = state.dishes.filter((dish) => `${dish.name} ${dish.category}`.toLowerCase().includes(query));
    $('#library-count').textContent = `${dishes.length} 道菜品`;
    $('#empty-dishes').classList.toggle('hidden', dishes.length > 0);
    $('.dish-table-wrap').classList.toggle('hidden', dishes.length === 0);
    $('#dish-table-body').innerHTML = dishes.map((dish, index) => `<tr><td><span class="dish-emoji">${['🥬','🥕','🍚','🍅','🥗','🍲'][index % 6]}</span>${escapeHtml(dish.name)}</td><td>${escapeHtml(dish.category)}</td><td>${escapeHtml(dish.type)}</td><td>${escapeHtml(dish.spicy)}</td><td>${dish.allergens ? escapeHtml(dish.allergens) : '无'}</td><td>¥${money(dish.price)}</td><td><span class="status-tag ${dish.active ? '' : 'inactive'}">${dish.active ? '已启用' : '已停用'}</span></td><td><div class="row-actions"><button data-edit-dish="${escapeHtml(dish.id)}">编辑</button><button data-toggle-dish="${escapeHtml(dish.id)}">${dish.active ? '停用' : '启用'}</button></div></td></tr>`).join('');
  }

  function renderHistory() {
    const rows = state.history;
    $('#history-summary').textContent = `${rows.length} 份海报`;
    $('#empty-history').classList.toggle('hidden', rows.length > 0);
    $('#history-list').innerHTML = rows.map((record) => `<article class="history-row"><div class="history-thumb">食</div><div class="history-info"><strong>${escapeHtml(record.title)} · ${escapeHtml(record.meal)}</strong><small>${escapeHtml(formatPosterDate(record.date))}　${escapeHtml(record.time)} · 食堂管理员</small></div><span class="history-dishes">${escapeHtml(record.dishes.join('、'))}</span><div class="history-actions"><button data-download-history="${escapeHtml(record.id)}" data-format="png">下载 PNG</button><button data-download-history="${escapeHtml(record.id)}" data-format="pdf">下载 PDF</button></div></article>`).join('');
  }

  function render() {
    renderPoster();
    renderDishLibrary();
    renderHistory();
  }

  function switchView(viewName) {
    $$('.view').forEach((view) => view.classList.toggle('active', view.id === `view-${viewName}`));
    $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === viewName));
    $('#breadcrumb-title').textContent = { menu: '今日菜谱', dishes: '菜品库', history: '生成记录' }[viewName] || '今日菜谱';
    $('#profile-menu').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function addDishToMenu(id) {
    const menu = getMenu();
    if (menu.items.some((item) => item.id === id)) return;
    menu.items.push({ id, price: null });
    updateCurrentMenu(menu.items);
  }

  function openDishModal(id = '') {
    const dish = state.dishes.find((item) => item.id === id);
    $('#dish-form').reset();
    $('#dish-id').value = dish?.id || '';
    $('#dish-modal-title').textContent = dish ? '编辑菜品' : '新增菜品';
    $('#dish-name').value = dish?.name || '';
    $('#dish-category').value = dish?.category || '热菜';
    $('#dish-price').value = dish?.price ?? '';
    $('#dish-calories').value = dish?.calories ?? '';
    $('#dish-type').value = dish?.type || '荤菜';
    $('#dish-spicy').value = dish?.spicy || '不辣';
    $('#dish-allergens').value = dish?.allergens || '';
    $('#dish-description').value = dish?.description || '';
    $('#dish-modal').showModal();
  }

  function saveDish(event) {
    event.preventDefault();
    const id = $('#dish-id').value || `dish-${crypto.randomUUID()}`;
    const existing = state.dishes.find((dish) => dish.id === id);
    const caloriesValue = $('#dish-calories').value;
    const dish = { id, name: $('#dish-name').value.trim(), category: $('#dish-category').value, price: Number($('#dish-price').value), calories: caloriesValue === '' ? null : Number(caloriesValue), type: $('#dish-type').value, spicy: $('#dish-spicy').value, allergens: $('#dish-allergens').value.trim(), description: $('#dish-description').value.trim(), active: existing?.active ?? true };
    if (existing) state.dishes = state.dishes.map((item) => item.id === id ? dish : item);
    else state.dishes.unshift(dish);
    persist();
    $('#dish-modal').close();
    render();
    showToast(existing ? '菜品信息已更新' : '新菜品已添加');
  }

  function removeFromMenu(index) {
    const menu = getMenu();
    menu.items.splice(index, 1);
    updateCurrentMenu(menu.items);
  }

  function moveMenuItem(from, to) {
    const menu = getMenu();
    if (to < 0 || to >= menu.items.length) return;
    [menu.items[from], menu.items[to]] = [menu.items[to], menu.items[from]];
    updateCurrentMenu(menu.items);
  }

  function getPosterData(key = menuKey()) {
    const menu = state.menus[key] || { items: [] };
    const [date, selectedMeal] = key.split('|');
    const custom = state.posters[key] || {};
    return {
      date, meal: selectedMeal, title: custom.title ?? menu.title ?? '今日菜谱', note: custom.note ?? menu.note ?? state.settings.note,
      subtitle: custom.subtitle ?? menu.subtitle ?? state.settings.subtitle, canteen: state.settings.canteen, logo: state.settings.logo,
      dishes: menu.items.map((item) => {
        const dish = state.dishes.find((entry) => entry.id === item.id);
        return dish ? { name: dish.name, category: dish.category, type: dish.type, allergens: dish.allergens, spicy: dish.spicy, price: Number(item.price ?? dish.price), calories: dish.calories !== null && dish.calories !== undefined && dish.calories !== '' && Number.isFinite(Number(dish.calories)) ? Number(dish.calories) : null } : null;
      }).filter(Boolean)
    };
  }

  function roundedRect(context, x, y, width, height, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fill();
  }

  function wrapCanvasText(context, text, maxWidth) {
    const lines = [];
    let line = '';
    for (const character of text) {
      const next = line + character;
      if (context.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = character;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  async function drawPosterCanvas(data) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const scale = 3.125;
    const width = 794 * scale;
    const height = 1123 * scale;
    canvas.width = width;
    canvas.height = height;
    context.scale(scale, scale);
    const pageWidth = 794;
    const pageHeight = 1123;
    context.fillStyle = '#fffdf7';
    context.fillRect(0, 0, pageWidth, pageHeight);
    context.strokeStyle = '#e9e6da';
    context.lineWidth = 1;
    context.strokeRect(26, 26, pageWidth - 52, pageHeight - 52);
    context.textBaseline = 'middle';
    context.fillStyle = '#245c47';
    context.beginPath();
    context.roundRect(64, 67, 42, 42, [14, 14, 14, 3]);
    context.fill();
    if (logoImage) context.drawImage(logoImage, 64, 67, 42, 42);
    else {
      context.fillStyle = '#fff';
      context.font = 'bold 24px "Noto Sans SC", sans-serif';
      context.textAlign = 'center';
      context.fillText('食', 85, 89);
    }
    context.textAlign = 'left';
    context.fillStyle = '#20372e';
    context.font = 'bold 17px "Noto Sans SC", sans-serif';
    context.fillText(data.canteen, 118, 89);
    context.textAlign = 'right';
    context.fillStyle = '#9aa294';
    context.font = '12px "DM Sans", sans-serif';
    context.fillText('DAILY MENU  ✳', pageWidth - 64, 89);
    context.textAlign = 'center';
    context.fillStyle = '#9eaa92';
    context.font = '12px "DM Sans", sans-serif';
    context.fillText(data.subtitle || 'GOOD FOOD, GOOD DAY', pageWidth / 2, 241);
    context.fillStyle = '#244d3b';
    context.font = 'bold 52px "Noto Sans SC", sans-serif';
    context.fillText(data.title, pageWidth / 2, 292, pageWidth - 120);
    context.fillStyle = '#5c695c';
    context.font = '16px "Noto Sans SC", sans-serif';
    context.fillText(`${formatPosterDate(data.date)}    /    ${data.meal}`, pageWidth / 2, 337);
    context.fillStyle = '#d96645';
    context.font = '18px serif';
    context.fillText('✳', pageWidth / 2, 403);
    context.strokeStyle = '#dddccd';
    context.beginPath();
    context.moveTo(252, 403);
    context.lineTo(360, 403);
    context.moveTo(pageWidth - 252, 403);
    context.lineTo(pageWidth - 360, 403);
    context.stroke();
    const columns = 2;
    const gutter = 35;
    const left = 84;
    const columnWidth = (pageWidth - left * 2 - gutter) / 2;
    const rowHeight = data.dishes.length > 16 ? 42 : data.dishes.length > 12 ? 50 : 61;
    const maxRows = Math.min(20, Math.ceil(data.dishes.length / columns));
    data.dishes.forEach((dish, index) => {
      const column = Math.floor(index / maxRows);
      const row = index % maxRows;
      if (column >= columns) return;
      const x = left + column * (columnWidth + gutter);
      const y = 442 + row * rowHeight;
      context.strokeStyle = '#dfdfd3';
      context.setLineDash([2, 4]);
      context.beginPath();
      context.moveTo(x, y + rowHeight - 3);
      context.lineTo(x + columnWidth, y + rowHeight - 3);
      context.stroke();
      context.setLineDash([]);
      context.textAlign = 'left';
      context.textBaseline = 'top';
      context.fillStyle = '#20372e';
      context.font = `${data.dishes.length > 16 ? 15 : 17}px "Noto Sans SC", sans-serif`;
      const name = dish.allergens ? `${dish.name}*` : dish.name;
      const lines = wrapCanvasText(context, name, columnWidth - 64).slice(0, 2);
      lines.forEach((line, lineIndex) => context.fillText(line, x, y + 7 + lineIndex * 20));
      if (dish.calories !== null && dish.calories !== undefined && dish.calories !== '' && Number.isFinite(Number(dish.calories))) {
        context.fillStyle = '#9aa294';
        context.font = '10px "Noto Sans SC", sans-serif';
        context.textAlign = data.dishes.length > 12 ? 'right' : 'left';
        context.textBaseline = data.dishes.length > 12 ? 'middle' : 'top';
        context.fillText(`约 ${Number(dish.calories)} 千卡/份`, data.dishes.length > 12 ? x + columnWidth : x, data.dishes.length > 12 ? y + rowHeight / 2 + 13 : y + rowHeight - 13, columnWidth - 64);
        context.textAlign = 'left';
        context.textBaseline = 'top';
      }
      context.textAlign = 'right';
      context.textBaseline = 'middle';
      context.fillStyle = '#72816d';
      context.font = '14px "DM Sans", sans-serif';
      context.fillText(`¥${money(dish.price)}`, x + columnWidth, y + rowHeight / 2 - 3);
    });
    const noteY = pageHeight - 103;
    if (data.dishes.some((dish) => dish.allergens)) {
      context.textAlign = 'center';
      context.fillStyle = '#9b704e';
      context.font = '12px "Noto Sans SC", sans-serif';
      context.fillText('* 含过敏原，请按需选择', pageWidth / 2, noteY - 29);
    }
    context.strokeStyle = '#eeeade';
    context.beginPath();
    context.moveTo(75, noteY - 10);
    context.lineTo(pageWidth - 75, noteY - 10);
    context.stroke();
    context.textAlign = 'center';
    context.fillStyle = '#778171';
    context.font = '14px "Noto Sans SC", sans-serif';
    context.fillText(data.note, pageWidth / 2, noteY + 12, pageWidth - 120);
    context.fillStyle = '#abb0a3';
    context.font = '11px "Noto Sans SC", sans-serif';
    context.textAlign = 'left';
    context.fillText('新鲜出品 · 温暖相伴', 75, pageHeight - 57);
    context.textAlign = 'right';
    context.fillText(data.canteen, pageWidth - 75, pageHeight - 57);
    return canvas;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadPoster(data, format) {
    try {
      const canvas = await drawPosterCanvas(data);
      const safeDate = data.date.replaceAll('-', '');
      if (format === 'png') {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('PNG 生成失败');
        downloadBlob(blob, `今日菜谱-${safeDate}-${data.meal}.png`);
      } else {
        const imageBytes = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.94).split(',')[1]), (character) => character.charCodeAt(0));
        const pdf = createImagePdf(imageBytes, canvas.width, canvas.height);
        downloadBlob(pdf, `今日菜谱-${safeDate}-${data.meal}.pdf`);
      }
      return true;
    } catch (error) {
      showToast(`导出失败：${error.message || '请重试'}`);
      return false;
    }
  }

  function createImagePdf(jpegBytes, imageWidth, imageHeight) {
    const encoder = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const offsets = [0];
    const pushBytes = (bytes) => { chunks.push(bytes); offset += bytes.length; };
    const pushText = (text) => pushBytes(encoder.encode(text));
    pushText('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const object = (id, parts) => {
      offsets[id] = offset;
      pushText(`${id} 0 obj\n`);
      for (const part of parts) pushBytes(typeof part === 'string' ? encoder.encode(part) : part);
      pushText('\nendobj\n');
    };
    object(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
    object(2, ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);
    object(3, ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>']);
    object(4, [`<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`, jpegBytes, '\nendstream']);
    const content = 'q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ';
    object(5, [`<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream`]);
    const xrefOffset = offset;
    pushText('xref\n0 6\n0000000000 65535 f \n');
    for (let id = 1; id <= 5; id++) pushText(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    pushText(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  async function generateMenu() {
    const menu = getMenu();
    const dishes = menu.items.map((item) => ({ item, dish: state.dishes.find((dish) => dish.id === item.id) })).filter(({ dish }) => dish);
    if (!$('#menu-date').value || dishes.length === 0) {
      showToast('请先选择日期，并至少添加一道菜品');
      return;
    }
    if (dishes.length > 40) {
      showToast('当前模板最多展示 40 道菜品，请分餐安排或减少菜品');
      return;
    }
    if (dishes.some(({ item, dish }) => !dish.name || !Number.isFinite(Number(item.price ?? dish.price)))) {
      showToast('请检查菜名与价格后再生成');
      return;
    }
    const data = getPosterData();
    const now = new Date();
    const posterSnapshot = { ...data };
    const record = { id: crypto.randomUUID(), date: data.date, meal, title: data.title, time: now.toLocaleString('zh-CN'), isoTime: now.toISOString(), dishes: data.dishes.map((dish) => dish.name), menuKey: menuKey(), poster: posterSnapshot };
    state.history.unshift(record);
    state.history = state.history.slice(0, 100);
    state.menus[menuKey()] = { ...menu, status: 'generated', updatedAt: now.toISOString() };
    persist();
    render();
    showToast('海报已生成，正在导出 PNG');
    await downloadPoster(data, 'png');
    switchView('history');
  }

  function installLogo(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = source;
    });
  }

  function handleLogoUpload(file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('LOGO 仅支持 PNG、JPG 或 WebP 图片');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('LOGO 文件不能超过 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        logoImage = await installLogo(reader.result);
        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = 240;
        canvas.getContext('2d').drawImage(logoImage, 0, 0, 240, 240);
        state.settings.logo = canvas.toDataURL('image/png');
        persist();
        render();
        showToast('LOGO 已更新');
      } catch {
        showToast('图片无法读取，请换一张试试');
      }
    };
    reader.readAsDataURL(file);
  }

  function renderRecognitionCandidates() {
    $('#recognition-candidates').innerHTML = recognitionCandidates.map((candidate, index) => `<div class="recognition-candidate" data-recognition-row="${index}"><label class="recognition-select"><input type="checkbox" data-photo-candidate="${index}" checked><span>加入</span></label><label>菜名<input data-photo-name="${index}" maxlength="24" value="${escapeHtml(candidate.name)}"></label><label>售价（元）<input data-photo-price="${index}" type="number" min="0" max="9999" step="0.01" value="${money(candidate.price)}"></label><label>估算热量（千卡/份）<input data-photo-calories="${index}" type="number" min="0" max="4000" step="1" value="${candidate.calories ?? ''}"></label></div>`).join('');
  }

  function preparePhotoRecognition() {
    const availableDishes = state.dishes.filter((dish) => dish.active);
    if (!availableDishes.length) {
      showToast('请先在菜品库添加并启用菜品');
      return;
    }
    const selectedIds = new Set(getMenu().items.map((item) => item.id));
    const currentMenuDishes = availableDishes.filter((dish) => selectedIds.has(dish.id));
    const examples = (currentMenuDishes.length ? currentMenuDishes : availableDishes).slice(0, 4);
    recognitionCandidates = examples.map((dish) => ({ dishId: dish.id, name: dish.name, category: dish.category, price: dish.price, calories: dish.calories ?? '' }));
    renderRecognitionCandidates();
    $('#recognition-results').classList.remove('hidden');
    showToast('已生成演示识别草稿，请逐项核对');
  }

  function applyPhotoRecognition() {
    const confirmed = recognitionCandidates.flatMap((candidate, index) => {
      if (!$(`[data-photo-candidate="${index}"]`).checked) return [];
      const name = $(`[data-photo-name="${index}"]`).value.trim();
      const priceValue = $(`[data-photo-price="${index}"]`).value;
      const caloriesValue = $(`[data-photo-calories="${index}"]`).value;
      const price = Number(priceValue);
      const calories = caloriesValue === '' ? null : Number(caloriesValue);
      if (!name || name.length > 24 || priceValue === '' || !Number.isFinite(price) || price < 0 || price > 9999
        || (calories !== null && (!Number.isInteger(calories) || calories < 0 || calories > 4000))) return [{ invalid: true }];
      return [{ name, category: candidate.category, price, calories }];
    });
    if (!confirmed.length) {
      showToast('请至少选择一道待加入的菜品');
      return;
    }
    if (confirmed.some((candidate) => candidate.invalid)) {
      showToast('请检查菜名、售价和热量范围后再加入');
      return;
    }
    const menu = getMenu();
    confirmed.forEach((candidate) => {
      let dish = state.dishes.find((entry) => entry.name.trim().toLowerCase() === candidate.name.toLowerCase());
      if (dish) {
        dish.calories = candidate.calories;
      } else {
        dish = { id: `dish-${crypto.randomUUID()}`, name: candidate.name, category: candidate.category || '热菜', type: '荤菜', spicy: '不辣', allergens: '', price: candidate.price, calories: candidate.calories, description: '照片识别草稿，信息待核实', active: true };
        state.dishes.unshift(dish);
      }
      const menuItem = menu.items.find((item) => item.id === dish.id);
      if (menuItem) menuItem.price = candidate.price;
      else menu.items.push({ id: dish.id, price: candidate.price });
    });
    state.menus[menuKey()] = menu;
    recognitionCandidates = [];
    $('#recognition-results').classList.add('hidden');
    persist();
    render();
    showToast(`已将 ${confirmed.length} 道复核菜品加入本餐菜单`);
  }

  function handlePhotoSelection(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择有效的图片文件');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('菜品照片不能超过 10 MB');
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoPreviewUrl = URL.createObjectURL(file);
    $('#photo-preview').src = photoPreviewUrl;
    $('#photo-filename').textContent = file.name;
    $('#photo-preview-wrap').classList.remove('hidden');
    $('#recognize-photo').disabled = false;
    $('#recognition-results').classList.add('hidden');
    recognitionCandidates = [];
  }

  function setMenuItemPrice(index, value) {
    const price = Number(value);
    if (!Number.isFinite(price) || price < 0) return;
    const menu = getMenu();
    menu.items[index].price = price;
    state.menus[menuKey()] = menu;
    persist();
    const label = $(`[data-price-index="${index}"]`).closest('.selected-row').querySelector('.selected-price');
    if (label) label.textContent = `¥${money(price)}`;
    const posterRow = $$('#poster-dishes .poster-dish')[index];
    if (posterRow) posterRow.querySelector('.poster-dish-price').textContent = `¥${money(price)}`;
  }

  document.addEventListener('click', async (event) => {
    const viewButton = event.target.closest('[data-view]');
    if (viewButton) { switchView(viewButton.dataset.view); return; }
    const addButton = event.target.closest('[data-add-dish]');
    if (addButton && !addButton.matches('.catalog-check')) { addDishToMenu(addButton.dataset.addDish); return; }
    const removeButton = event.target.closest('[data-remove-index]');
    if (removeButton) { removeFromMenu(Number(removeButton.dataset.removeIndex)); return; }
    const upButton = event.target.closest('[data-move-up]');
    if (upButton) { moveMenuItem(Number(upButton.dataset.moveUp), Number(upButton.dataset.moveUp) - 1); return; }
    const downButton = event.target.closest('[data-move-down]');
    if (downButton) { moveMenuItem(Number(downButton.dataset.moveDown), Number(downButton.dataset.moveDown) + 1); return; }
    const editButton = event.target.closest('[data-edit-dish]');
    if (editButton) { openDishModal(editButton.dataset.editDish); return; }
    const toggleButton = event.target.closest('[data-toggle-dish]');
    if (toggleButton) {
      const dish = state.dishes.find((item) => item.id === toggleButton.dataset.toggleDish);
      if (dish) { dish.active = !dish.active; persist(); render(); showToast(dish.active ? '菜品已启用' : '菜品已停用'); }
      return;
    }
    const downloadButton = event.target.closest('[data-download-history]');
    if (downloadButton) {
      const record = state.history.find((item) => item.id === downloadButton.dataset.downloadHistory);
      if (record) {
        const data = record.poster || { ...getPosterData(record.menuKey), logo: state.settings.logo };
        const generated = await downloadPoster(data, downloadButton.dataset.format);
        if (generated) showToast(`已下载 ${downloadButton.dataset.format.toUpperCase()}`);
      }
      return;
    }
    const closeButton = event.target.closest('[data-close]');
    if (closeButton) { $(`#${closeButton.dataset.close}`).close(); return; }
  });

  $('#menu-date').addEventListener('change', () => { render(); persist(); });
  $('#photo-input').addEventListener('change', (event) => {
    handlePhotoSelection(event.target.files[0]);
    event.target.value = '';
  });
  $('#recognize-photo').addEventListener('click', preparePhotoRecognition);
  $('#apply-photo-dishes').addEventListener('click', applyPhotoRecognition);
  $('#dish-catalog').addEventListener('change', (event) => {
    const checkbox = event.target.closest('.catalog-check');
    if (!checkbox) return;
    if (checkbox.checked) addDishToMenu(checkbox.dataset.addDish);
    else {
      const menu = getMenu();
      const index = menu.items.findIndex((item) => item.id === checkbox.dataset.addDish);
      if (index >= 0) removeFromMenu(index);
    }
  });
  $$('.segment').forEach((button) => button.addEventListener('click', () => {
    meal = button.dataset.meal;
    $$('.segment').forEach((segment) => segment.classList.toggle('selected', segment === button));
    render();
  }));
  $('#dish-search').addEventListener('input', renderCatalog);
  $('#library-search').addEventListener('input', renderDishLibrary);
  $('#new-dish-button').addEventListener('click', () => openDishModal());
  $('#add-dish-shortcut').addEventListener('click', () => openDishModal());
  $('#empty-new-dish').addEventListener('click', () => openDishModal());
  $('#dish-form').addEventListener('submit', saveDish);
  $('#clear-menu').addEventListener('click', () => {
    if (!getMenu().items.length || !confirm('清空当前餐次的全部菜品？')) return;
    updateCurrentMenu([]);
    showToast('菜单已清空');
  });
  $('#generate-button').addEventListener('click', generateMenu);
  $('#title-input').addEventListener('input', (event) => {
    const current = getMenu();
    state.posters[menuKey()] = { ...state.posters[menuKey()], title: event.target.value };
    $('#poster-title').textContent = event.target.value || '今日菜谱';
    current.title = event.target.value;
    state.menus[menuKey()] = current;
    persist();
  });
  $('#note-input').addEventListener('input', (event) => {
    state.posters[menuKey()] = { ...state.posters[menuKey()], note: event.target.value };
    $('#poster-note').textContent = event.target.value;
    persist();
  });
  $('#logo-upload').addEventListener('change', (event) => { handleLogoUpload(event.target.files[0]); event.target.value = ''; });
  $('#png-button').addEventListener('click', async () => { if (await downloadPoster(getPosterData(), 'png')) showToast('PNG 海报已下载'); });
  $('#pdf-button').addEventListener('click', async () => { if (await downloadPoster(getPosterData(), 'pdf')) showToast('A4 PDF 海报已下载'); });
  $('#settings-button').addEventListener('click', () => {
    $('#canteen-name').value = state.settings.canteen;
    $('#poster-subtitle-input').value = state.settings.subtitle;
    $('#default-note').value = state.settings.note;
    $('#settings-modal').showModal();
  });
  $('#poster-settings-button').addEventListener('click', () => $('#settings-modal').showModal());
  $('#settings-form').addEventListener('submit', (event) => {
    event.preventDefault();
    state.settings.canteen = $('#canteen-name').value.trim();
    state.settings.subtitle = $('#poster-subtitle-input').value.trim();
    state.settings.note = $('#default-note').value.trim();
    for (const menu of Object.values(state.menus)) if (!menu.note) menu.note = state.settings.note;
    persist();
    $('#settings-modal').close();
    render();
    showToast('食堂信息已保存');
  });
  $('#profile-button').addEventListener('click', () => $('#profile-menu').classList.toggle('hidden'));
  $('#logout-button').addEventListener('click', () => {
    sessionStorage.removeItem(LOGIN_KEY);
    $('#app-shell').classList.add('hidden');
    $('#login-screen').classList.remove('hidden');
    $('#profile-menu').classList.add('hidden');
  });
  $('#login-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if ($('#login-user').value.trim() !== 'admin' || $('#login-password').value !== '123456') {
      showToast('账号或密码不正确');
      return;
    }
    sessionStorage.setItem(LOGIN_KEY, 'admin');
    $('#login-screen').classList.add('hidden');
    $('#app-shell').classList.remove('hidden');
    showToast('登录成功');
  });
  $('#clear-history').addEventListener('click', () => {
    if (!state.history.length || !confirm('清除全部生成记录？已下载的文件不会受影响。')) return;
    state.history = [];
    persist();
    renderHistory();
    $('#history-count').textContent = '0';
    showToast('生成记录已清除');
  });
  $('#selected-list').addEventListener('input', (event) => {
    const priceIndex = event.target.dataset.priceIndex;
    if (priceIndex !== undefined) setMenuItemPrice(Number(priceIndex), event.target.value);
  });
  let draggedIndex = null;
  $('#selected-list').addEventListener('dragstart', (event) => {
    const row = event.target.closest('[data-selected-index]');
    if (!row) return;
    draggedIndex = Number(row.dataset.selectedIndex);
    event.dataTransfer.effectAllowed = 'move';
  });
  $('#selected-list').addEventListener('dragover', (event) => { if (event.target.closest('[data-selected-index]')) event.preventDefault(); });
  $('#selected-list').addEventListener('drop', (event) => {
    event.preventDefault();
    const row = event.target.closest('[data-selected-index]');
    if (!row || draggedIndex === null) return;
    const targetIndex = Number(row.dataset.selectedIndex);
    const menu = getMenu();
    const [item] = menu.items.splice(draggedIndex, 1);
    menu.items.splice(targetIndex, 0, item);
    draggedIndex = null;
    updateCurrentMenu(menu.items);
  });
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      $('#dish-search').focus();
    }
    if (event.key === 'Escape') $('#profile-menu').classList.add('hidden');
  });

  $('#menu-date').value = localToday;
  if (sessionStorage.getItem(LOGIN_KEY) === 'admin') $('#login-screen').classList.add('hidden');
  else {
    $('#login-screen').classList.remove('hidden');
    $('#app-shell').classList.add('hidden');
  }
  if (state.settings.logo) installLogo(state.settings.logo).then((image) => { logoImage = image; }).catch(() => {});
  const savedDraft = getMenu();
  if (!state.menus[menuKey()] && savedDraft.items.length) {
    state.menus[menuKey()] = savedDraft;
    persist(false);
  }
  render();
})();