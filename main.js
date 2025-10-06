(function () {
  const fileInput = document.getElementById('fileInput');
  const resetBtn = document.getElementById('resetBtn');
  const exportBtn = document.getElementById('exportBtn');
  const stage = document.getElementById('imageStage');
  const img = document.getElementById('sourceImage');
  const crop = document.getElementById('crop');
  const svg = crop.querySelector('svg.grid');

  const state = {
    imageLoaded: false,
    naturalWidth: 0,
    naturalHeight: 0,
    imageRect: null, // DOMRect of displayed image within stage
    cropRect: { x: 0, y: 0, size: 0 }, // in stage coordinates, square
    dragging: false,
    resizing: false,
    resizeDir: null,
    startPointer: { x: 0, y: 0 },
    startCrop: { x: 0, y: 0, size: 0 }
  };

  // Helpers
  function getImageRect() {
    const r = img.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    return new DOMRect(
      r.left - sr.left,
      r.top - sr.top,
      r.width,
      r.height
    );
  }

  function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

  function positionCrop() {
    crop.style.left = state.cropRect.x + 'px';
    crop.style.top = state.cropRect.y + 'px';
    crop.style.width = state.cropRect.size + 'px';
    crop.style.height = state.cropRect.size + 'px';
    drawGrid();
  }

  function initCrop() {
    state.imageRect = getImageRect();
    const minSide = Math.min(state.imageRect.width, state.imageRect.height);
    const size = Math.max(80, Math.floor(minSide * 0.6));
    const x = Math.floor(state.imageRect.x + (state.imageRect.width - size) / 2);
    const y = Math.floor(state.imageRect.y + (state.imageRect.height - size) / 2);
    state.cropRect = { x, y, size };
    crop.classList.remove('hidden');
    positionCrop();
  }

  function drawGrid() {
    const { size } = state.cropRect;
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.innerHTML = '';

    const makeLine = (x1, y1, x2, y2) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', x2);
      line.setAttribute('y2', y2);
      line.setAttribute('stroke', 'rgba(15,23,42,0.5)');
      line.setAttribute('stroke-width', '1');
      line.setAttribute('stroke-dasharray', '6 6');
      svg.appendChild(line);
    };

    const third = size / 3;
    // Vertical lines
    makeLine(third, 0, third, size);
    makeLine(2 * third, 0, 2 * third, size);
    // Horizontal lines
    makeLine(0, third, size, third);
    makeLine(0, 2 * third, size, 2 * third);
  }

  function constrainCrop() {
    const r = state.imageRect;
    const c = state.cropRect;

    // Ensure within image rect
    c.x = clamp(c.x, r.x, r.x + r.width - c.size);
    c.y = clamp(c.y, r.y, r.y + r.height - c.size);

    // If crop size exceeds image bounds, shrink and re-clamp
    if (c.size > r.width) c.size = r.width;
    if (c.size > r.height) c.size = r.height;
    c.x = clamp(c.x, r.x, r.x + r.width - c.size);
    c.y = clamp(c.y, r.y, r.y + r.height - c.size);
  }

  function onPointerDownMove(e) {
    if (!state.imageLoaded) return;
    e.preventDefault();
    const isHandle = e.target.classList.contains('handle');

    state.imageRect = getImageRect();

    if (isHandle) {
      state.resizing = true;
      state.resizeDir = e.target.dataset.dir; // n,s,e,w,ne,nw,se,sw
    } else {
      state.dragging = true;
    }
    state.startPointer = { x: e.clientX, y: e.clientY };
    state.startCrop = { ...state.cropRect };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp, { once: true });
  }

  function onPointerMove(e) {
    const dx = e.clientX - state.startPointer.x;
    const dy = e.clientY - state.startPointer.y;

    if (state.dragging) {
      state.cropRect.x = state.startCrop.x + dx;
      state.cropRect.y = state.startCrop.y + dy;
      constrainCrop();
      positionCrop();
      return;
    }

    if (state.resizing) {
      const dir = state.resizeDir;
      let x = state.startCrop.x;
      let y = state.startCrop.y;
      let size = state.startCrop.size;

      // Convert resize movement to change in size while keeping square.
      // Use the dominant delta based on direction.
      let delta = 0;
      if (dir === 'n' || dir === 's') {
        delta = dir === 'n' ? -dy : dy;
      } else if (dir === 'e' || dir === 'w') {
        delta = dir === 'w' ? -dx : dx;
      } else {
        // corners: take the larger magnitude to feel natural
        const sdx = dir.includes('w') ? -dx : dx;
        const sdy = dir.includes('n') ? -dy : dy;
        delta = Math.abs(sdx) > Math.abs(sdy) ? sdx : sdy;
      }

      let newSize = clamp(size + delta, 40, Math.min(state.imageRect.width, state.imageRect.height));

      // Anchor top/left edges when resizing from n/w sides
      if (dir.includes('n')) {
        y = state.startCrop.y + (size - newSize);
      }
      if (dir.includes('w')) {
        x = state.startCrop.x + (size - newSize);
      }

      state.cropRect = { x, y, size: newSize };
      constrainCrop();
      positionCrop();
    }
  }

  function onPointerUp() {
    state.dragging = false;
    state.resizing = false;
    state.resizeDir = null;
    window.removeEventListener('pointermove', onPointerMove);
  }

  function updateImageSrc(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      img.onload = () => {
        state.naturalWidth = img.naturalWidth;
        state.naturalHeight = img.naturalHeight;
        state.imageLoaded = true;
        resetBtn.disabled = false;
        exportBtn.disabled = false;
        initCrop();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function exportCrop() {
    if (!state.imageLoaded) return;

    // compute displayed rect and crop relative to image
    const r = getImageRect();
    const c = state.cropRect;

    const dx = c.x - r.x;
    const dy = c.y - r.y;

    const scaleX = state.naturalWidth / r.width;
    const scaleY = state.naturalHeight / r.height;

    const sx = Math.max(0, Math.round(dx * scaleX));
    const sy = Math.max(0, Math.round(dy * scaleY));
    const sSize = Math.round(c.size * scaleX); // square

    const canvas = document.createElement('canvas');
    const target = 512;
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
      img,
      sx, sy, sSize, sSize,
      0, 0, target, target
    );

    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'slack-profile-512.png';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 0);
    }, 'image/png');
  }

  function resetAll() {
    img.removeAttribute('src');
    crop.classList.add('hidden');
    state.imageLoaded = false;
    exportBtn.disabled = true;
    resetBtn.disabled = true;
  }

  // Event bindings
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.');
      return;
    }
    updateImageSrc(file);
  });

  resetBtn.addEventListener('click', resetAll);
  exportBtn.addEventListener('click', exportCrop);

  // Pointer handlers
  crop.addEventListener('pointerdown', onPointerDownMove);
  // Prevent gesture scroll on mobile while manipulating
  crop.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  // Recalculate on window resize to keep crop constrained
  window.addEventListener('resize', () => {
    if (!state.imageLoaded) return;
    // Try to keep crop centered proportionally relative to image rect changes
    const oldRect = state.imageRect;
    const newRect = getImageRect();

    const relX = (state.cropRect.x - oldRect.x) / oldRect.width;
    const relY = (state.cropRect.y - oldRect.y) / oldRect.height;
    const relS = state.cropRect.size / oldRect.width; // relative to width

    state.cropRect.size = relS * newRect.width;
    state.cropRect.x = newRect.x + relX * newRect.width;
    state.cropRect.y = newRect.y + relY * newRect.height;
    state.imageRect = newRect;
    constrainCrop();
    positionCrop();
  });
})();
