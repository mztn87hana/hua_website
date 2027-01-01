// select placeholder color (grays out until a real option is chosen)
document.querySelectorAll('.form-group select').forEach(select => {
  const updateState = () => select.classList.toggle('placeholder-active', select.value === '');
  updateState();
  select.addEventListener('change', updateState);
});

// hamburger drawer
const hamburger = document.getElementById('hamburger');
const navMobile = document.getElementById('nav-mobile');
const navBackdrop = document.getElementById('nav-backdrop');
const closeBtn = document.getElementById('close-btn');

function openDrawer() {
  navMobile.classList.add('open');
  navBackdrop.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeDrawer() {
  navMobile.classList.remove('open');
  navBackdrop.classList.remove('open');
  document.body.style.overflow = '';
}

if (hamburger && navMobile && closeBtn) {
  hamburger.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);
  navBackdrop.addEventListener('click', closeDrawer);
  navMobile.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeDrawer);
  });
}

// accordion (FAQ)
document.querySelectorAll('.accordion-trigger').forEach(trigger => {
  if (trigger.closest('.works-open')) return; // GIFT cards stay open
  trigger.addEventListener('click', () => {
    const item = trigger.closest('.accordion-item');
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.accordion-item').forEach(i => i.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
  });
});

// works accordion: while a card is open, a click anywhere inside it closes it (photos still open the viewer)
document.querySelectorAll('.works-accordion:not(.works-open) .accordion-item').forEach(item => {
  item.addEventListener('click', e => {
    if (!item.classList.contains('open')) return;
    if (e.target.closest('.accordion-trigger') || e.target.closest('.work-thumb') || e.target.closest('.knit-card')) return;
    if (window.getSelection().toString()) return;
    item.classList.remove('open');
  });
});

// open the accordion card named in the URL (e.g. bouquet.html#memory)
const hashCard = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
if (hashCard && hashCard.classList.contains('accordion-item')) {
  hashCard.classList.add('open');
  hashCard.scrollIntoView();
}

// photo slider: all photos sit side by side and the row slides (drag with mouse / finger)
function createSlider(sliderEl, onChange) {
  const track = sliderEl.querySelector('.slider-track');
  let index = 0;
  let count = 0;
  let startX = null;
  let startTime = 0;
  let dragDX = 0;
  let moved = false;

  function render(animate) {
    track.style.transition = animate ? 'transform 0.4s cubic-bezier(0.22, 0.61, 0.36, 1)' : 'none';
    track.style.transform = `translateX(calc(${-index * 100}% + ${dragDX}px))`;
  }

  function goTo(i, animate = true) {
    index = Math.max(0, Math.min(count - 1, i));
    dragDX = 0;
    render(animate);
    onChange(index, count);
  }

  function setSlides(urls, startIndex = 0) {
    track.innerHTML = '';
    urls.forEach(url => {
      const img = new Image();
      img.src = url;
      img.alt = '';
      img.draggable = false;
      track.appendChild(img);
    });
    count = urls.length;
    goTo(startIndex, false);
  }

  sliderEl.addEventListener('pointerdown', e => {
    startX = e.clientX;
    startTime = Date.now();
    dragDX = 0;
    moved = false;
    sliderEl.setPointerCapture(e.pointerId);
  });

  sliderEl.addEventListener('pointermove', e => {
    if (startX === null) return;
    let dx = e.clientX - startX;
    if (Math.abs(dx) > 5) moved = true;
    const atEdge = (index === 0 && dx > 0) || (index === count - 1 && dx < 0);
    dragDX = atEdge ? dx * 0.35 : dx;
    render(false);
  });

  function endDrag(e) {
    if (startX === null) return;
    const dx = e.clientX - startX;
    const quick = Date.now() - startTime < 250 && Math.abs(dx) > 25;
    const far = Math.abs(dx) > Math.min(60, sliderEl.clientWidth * 0.2);
    startX = null;
    if (moved) {
      // ドラッグ直後のクリックでモーダルが閉じたりしないよう、一度だけ止める
      const block = ev => ev.stopPropagation();
      window.addEventListener('click', block, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', block, true), 80);
    }
    if (far || quick) goTo(index + (dx < 0 ? 1 : -1));
    else goTo(index);
  }

  sliderEl.addEventListener('pointerup', endDrag);
  sliderEl.addEventListener('pointercancel', () => {
    if (startX === null) return;
    startX = null;
    goTo(index);
  });

  return { setSlides, goTo, getIndex: () => index };
}

// arrows + dots shared by every photo modal
// ・写真が1枚だけのときは矢印もドットも出さない
// ・1枚目では「前へ」、最後の写真では「次へ」を隠す
function createModalNav(prevEl, nextEl, dotsWrap) {
  let slider = null;

  function update(index, count) {
    dotsWrap.querySelectorAll('.modal-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === index);
    });
    prevEl.hidden = count < 2;
    nextEl.hidden = count < 2;
    prevEl.disabled = index === 0;
    nextEl.disabled = index === count - 1;
  }

  function buildDots(count) {
    dotsWrap.innerHTML = '';
    if (count < 2) return;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'modal-dot';
      dot.setAttribute('aria-label', `${i + 1}枚目を表示`);
      dot.addEventListener('click', () => slider.goTo(i));
      dotsWrap.appendChild(dot);
    }
  }

  function attach(s) {
    slider = s;
    prevEl.addEventListener('click', () => slider.goTo(slider.getIndex() - 1));
    nextEl.addEventListener('click', () => slider.goTo(slider.getIndex() + 1));
  }

  return { update, buildDots, attach };
}

// past works modal (front/side swipe pairs)
const modal = document.getElementById('gallery-modal');
const modalClose = document.getElementById('modal-close');
const pairItems = document.querySelectorAll('.pair-item');
const sectionCards = document.querySelectorAll('.section-card[data-dir]');
const photoTiles = document.querySelectorAll('.photo-tile');

if (modal && (pairItems.length || sectionCards.length || photoTiles.length)) {
  const nav = createModalNav(
    document.getElementById('modal-prev'),
    document.getElementById('modal-next'),
    document.getElementById('modal-dots')
  );
  const slider = createSlider(document.getElementById('modal-slider'), nav.update);
  nav.attach(slider);

  function openModal(urls, startIndex = 0) {
    nav.buildDots(urls.length);
    slider.setSlides(urls, startIndex);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  pairItems.forEach(item => item.addEventListener('click', () => openModal([item.dataset.front, item.dataset.side])));
  sectionCards.forEach(card => card.addEventListener('click', () => {
    const count = Number(card.dataset.count);
    const urls = Array.from({ length: count }, (_, i) => `${card.dataset.dir}${String(i + 1).padStart(2, '0')}.jpg`);
    openModal(urls);
  }));
  // photo tiles: the whole group opens in the viewer, starting from the tapped photo
  photoTiles.forEach((tile, i) => tile.addEventListener('click', () => {
    const group = [...photoTiles].filter(t => t.dataset.group === tile.dataset.group);
    openModal(group.map(t => t.dataset.full), group.indexOf(tile));
  }));
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
}

// product modal (KNIT ITEMS)
const productModal = document.getElementById('product-modal');
const productCards = document.querySelectorAll('.knit-card');

if (productModal && productCards.length) {
  const imgWrap = document.getElementById('product-modal-img-wrap');
  const nameEl = document.getElementById('product-modal-name');
  const priceEl = document.getElementById('product-modal-price');
  const descEl = document.getElementById('product-modal-desc');
  const materialEl = document.getElementById('product-modal-material');
  const sizeEl = document.getElementById('product-modal-size');
  const colorEl = document.getElementById('product-modal-color');
  const orderNoteEl = document.getElementById('product-modal-order-note');
  const noteEl = document.getElementById('product-modal-note');
  const buyBtn = document.getElementById('product-modal-buy');
  const closeBtn2 = document.getElementById('product-modal-close');

  const productNav = createModalNav(
    document.getElementById('product-modal-prev'),
    document.getElementById('product-modal-next'),
    document.getElementById('product-modal-dots')
  );
  const productSlider = createSlider(imgWrap, productNav.update);
  productNav.attach(productSlider);

  function openProductModal(card) {
    const urls = (card.dataset.imgs || '').split('|').filter(Boolean);
    productNav.buildDots(urls.length);
    productSlider.setSlides(urls, 0);
    if (urls.length === 0) {
      imgWrap.querySelector('.slider-track').innerHTML = '<div class="img-placeholder">coming soon...</div>';
    }
    nameEl.textContent = card.dataset.name;

    const isSold = card.dataset.sold === 'true';
    priceEl.textContent = isSold ? 'SOLD' : card.dataset.price;
    priceEl.classList.toggle('sold', isSold);

    noteEl.textContent = card.dataset.note || '';
    noteEl.style.display = card.dataset.note ? 'block' : 'none';
    descEl.textContent = card.dataset.desc || '';
    descEl.style.display = card.dataset.desc ? '' : 'none';
    materialEl.textContent = card.dataset.material || '';
    sizeEl.textContent = card.dataset.size || '';
    colorEl.textContent = card.dataset.color || '';

    const isLease = card.dataset.lease === 'true';
    if (isLease) {
      orderNoteEl.textContent = 'リース・衣装提供のご相談は、COSTUMEのページからお願いします';
      buyBtn.textContent = 'COSTUMEのページへ';
      buyBtn.href = 'costume.html';
      buyBtn.removeAttribute('target');
    } else {
      orderNoteEl.textContent = 'ご購入はオンラインショップ（BASE）からお願いします';
      buyBtn.textContent = '購入する';
      buyBtn.href = 'https://huaofficial.base.shop';
      buyBtn.target = '_blank';
    }
    orderNoteEl.style.display = isSold ? 'none' : 'block';
    buyBtn.style.display = isSold ? 'none' : 'inline-block';

    productModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    productModal.classList.remove('open');
    document.body.style.overflow = '';
  }

  productCards.forEach(card => card.addEventListener('click', () => openProductModal(card)));
  closeBtn2.addEventListener('click', closeProductModal);
  productModal.addEventListener('click', e => { if (e.target === productModal) closeProductModal(); });
}

// works grid photo modal (COSTUME/GIFT/MEMORY WORKS sections)
const worksModal = document.getElementById('works-modal');

if (worksModal) {
  const worksModalClose = document.getElementById('works-modal-close');
  const photoSel = '.work-thumb img, .knit-card-img img'; // plain photo tiles and product-style cards
  const worksImgs = [...document.querySelectorAll(photoSel)];

  const worksNav = createModalNav(
    document.getElementById('works-modal-prev'),
    document.getElementById('works-modal-next'),
    document.getElementById('works-modal-dots')
  );
  const worksSlider = createSlider(document.getElementById('works-modal-slider'), worksNav.update);
  worksNav.attach(worksSlider);

  function openWorksModal(group, i) {
    worksNav.buildDots(group.length);
    worksSlider.setSlides(group.map(img => img.src), i);
    worksModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeWorksModal() {
    worksModal.classList.remove('open');
    document.body.style.overflow = '';
  }

  worksImgs.forEach(img => {
    const thumb = img.closest('.work-thumb, .knit-card');
    thumb.addEventListener('click', () => {
      const scope = thumb.closest('.accordion-body') || document;
      const group = [...scope.querySelectorAll(photoSel)];
      openWorksModal(group, group.indexOf(img));
    });
  });
  worksModalClose.addEventListener('click', closeWorksModal);
  worksModal.addEventListener('click', e => { if (e.target === worksModal) closeWorksModal(); });
}

// back-to-top arrow: fades in after scrolling down a bit, smooth-scrolls to the top
(() => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', 'ページの先頭へ戻る');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>';
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.appendChild(btn);
  const update = () => btn.classList.toggle('show', window.scrollY > 300);
  window.addEventListener('scroll', update, { passive: true });
  update();
})();
