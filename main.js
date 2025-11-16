/**
 * Main Plugin Script
 * Coordinates UI, XLSX reading, and layout management
 */

const xlsxReader = new XLSXReader();
const layoutManager = new LayoutManager();

let currentData = [];
let selectedItemId = null;

// UI Elements
const loadXlsxBtn = document.getElementById('loadXlsxBtn');
const runLayoutBtn = document.getElementById('runLayoutBtn');
const fileStatus = document.getElementById('fileStatus');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const recordCount = document.getElementById('recordCount');
const printsList = document.getElementById('printsList');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const statusText = document.getElementById('statusText');
const gaLevelSlider = document.getElementById('gaLevel');
const gaLevelValue = document.getElementById('gaLevelValue');
const useSPBCheckbox = document.getElementById('useSPB');
const useScalingCheckbox = document.getElementById('useScaling');

// Initialize
function init() {
  setupEventListeners();
  updateStatus('Готов к работе');
}

// Setup event listeners
function setupEventListeners() {
  // Load XLSX
  loadXlsxBtn.addEventListener('click', handleLoadXLSX);

  // Run layout
  runLayoutBtn.addEventListener('click', handleRunLayout);

  // Search
  searchInput.addEventListener('input', handleSearch);
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    renderPrintsList(currentData);
  });

  // GA Level slider
  gaLevelSlider.addEventListener('input', () => {
    gaLevelValue.textContent = gaLevelSlider.value;
  });
}

// Handle XLSX loading
async function handleLoadXLSX() {
  try {
    updateStatus('Загрузка файла...');
    loadXlsxBtn.disabled = true;

    const result = await xlsxReader.readFile();

    if (result.success) {
      currentData = result.data;
      fileName.textContent = result.fileName;
      recordCount.textContent = result.recordCount;
      fileStatus.textContent = '✓ Файл загружен';
      fileStatus.style.color = '#4ade80';
      fileInfo.style.display = 'block';
      runLayoutBtn.disabled = false;

      renderPrintsList(currentData);
      updateStatus(`Загружено ${result.recordCount} позиций`);
    } else {
      fileStatus.textContent = '✗ Ошибка загрузки';
      fileStatus.style.color = '#f87171';
      updateStatus(`Ошибка: ${result.error}`);
    }
  } catch (error) {
    console.error('Error loading XLSX:', error);
    updateStatus('Ошибка загрузки файла');
  } finally {
    loadXlsxBtn.disabled = false;
  }
}

// Handle layout execution
async function handleRunLayout() {
  try {
    updateStatus('Запуск раскладки...');
    runLayoutBtn.disabled = true;

    const options = {
      useSPB: useSPBCheckbox.checked,
      useScaling: useScalingCheckbox.checked,
      gaLevel: parseInt(gaLevelSlider.value)
    };

    const result = await layoutManager.runLayout(currentData, options);

    if (result.success) {
      updateStatus(result.message);
      // Update UI with layer IDs
      renderPrintsList(currentData);
    } else {
      updateStatus(`Ошибка: ${result.error}`);
    }
  } catch (error) {
    console.error('Error running layout:', error);
    updateStatus('Ошибка выполнения раскладки');
  } finally {
    runLayoutBtn.disabled = false;
  }
}

// Handle search
function handleSearch() {
  const query = searchInput.value;
  const filtered = xlsxReader.search(query);
  renderPrintsList(filtered);
}

// Render prints list
function renderPrintsList(data) {
  if (!data || data.length === 0) {
    printsList.innerHTML = `
      <div class="empty-state">
        <p>Нет данных для отображения</p>
      </div>
    `;
    return;
  }

  printsList.innerHTML = '';

  data.forEach(item => {
    const printItem = createPrintItem(item);
    printsList.appendChild(printItem);
  });
}

// Create print item element
function createPrintItem(item) {
  const div = document.createElement('div');
  div.className = 'print-item';
  div.dataset.itemId = item.id;

  if (item.selected) {
    div.classList.add('selected');
  }

  div.innerHTML = `
    <div class="print-thumbnail">
      ${item.photo ? `<img src="${item.photo}" alt="Print" />` : '<div class="no-image">🖼️</div>'}
    </div>
    <div class="print-info">
      <div class="article">${item.article}</div>
      <div class="size">Размер: ${item.size}</div>
      <div class="color">Цвет: ${item.color || 'не указан'}</div>
    </div>
    <div class="print-controls">
      <div class="size-input">
        <label>Ширина:</label>
        <input type="number" class="width-input" value="${item.physicalWidth || 150}" min="10" max="500" />
      </div>
      <div class="size-input">
        <label>Высота:</label>
        <input type="number" class="height-input" value="${item.physicalHeight || 150}" min="10" max="500" />
      </div>
    </div>
  `;

  // Click to select
  div.addEventListener('click', () => handlePrintItemClick(item, div));

  // Size inputs
  const widthInput = div.querySelector('.width-input');
  const heightInput = div.querySelector('.height-input');

  widthInput.addEventListener('change', (e) => {
    e.stopPropagation();
    handleSizeChange(item, 'width', parseFloat(e.target.value));
  });

  heightInput.addEventListener('change', (e) => {
    e.stopPropagation();
    handleSizeChange(item, 'height', parseFloat(e.target.value));
  });

  return div;
}

// Handle print item click
async function handlePrintItemClick(item, element) {
  // Deselect all
  document.querySelectorAll('.print-item').forEach(el => {
    el.classList.remove('selected');
  });

  // Select this one
  element.classList.add('selected');
  selectedItemId = item.id;
  item.selected = true;

  // Select layer in Photoshop
  if (item.layerId) {
    await layoutManager.selectLayer(item.layerId);
    updateStatus(`Выбран: ${item.article} (${item.size})`);
  }
}

// Handle size change
async function handleSizeChange(item, dimension, value) {
  if (dimension === 'width') {
    item.physicalWidth = value;
  } else {
    item.physicalHeight = value;
  }

  // Update layer in Photoshop
  if (item.layerId) {
    const width = item.physicalWidth || 150;
    const height = item.physicalHeight || 150;
    await layoutManager.updateLayerSize(item.layerId, width, height);
    updateStatus(`Размер обновлен: ${width}x${height}mm`);
  }
}

// Update status text
function updateStatus(text) {
  statusText.textContent = text;
}

// Initialize on load
init();