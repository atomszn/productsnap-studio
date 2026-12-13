// Each screenshot remains a direct image link without scripting.
(() => {
  const viewer = document.querySelector('.lightbox');
  const viewport = viewer.querySelector('.viewport');
  const image = viewport.querySelector('img');
  const zoom = viewer.querySelector('.zoom');
  function scale(on) {
    viewport.classList.toggle('magnified',on);
    zoom.textContent = on ? 'Fit screen' : 'Zoom in';
    viewport.scrollTo(0,0);
  }
  function open(source) {
    viewer.classList.toggle("portrait", source.naturalHeight > source.naturalWidth);
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    viewer.setAttribute('aria-label',source.alt);
    viewer.showModal();
    scale(false);
  }
  zoom.addEventListener('click', () => scale(!viewport.classList.contains('magnified')));
  viewer.querySelector('.close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

  if (viewer.showModal) document.querySelectorAll('.still').forEach(link => {
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(link.querySelector('img'));
    });
  });
  const gallery = document.querySelector('.gallery');
  if (!gallery) return;
  const controls = gallery.querySelector('.switches');
  if (!controls) return;
  const switches = [...controls.querySelectorAll('[aria-pressed]')];
  const screens = [...gallery.querySelectorAll('.screen')];
  const caption = gallery.querySelector('figcaption');
  let current = 0;
  function select(index) {
    current = index;
    switches.forEach((button,i) => {
      button.setAttribute('aria-pressed', String(i === index));
      screens[i].hidden = i !== index;
    });
    caption.querySelector('span').textContent = screens[index].dataset.note;
  }
  switches.forEach((button,i) => button.addEventListener('click', () => select(i)));
  select(0);
  gallery.classList.add('ready');
  const expand = controls.querySelector('.expand');
  if (!viewer.showModal) { expand.hidden = true; return; }
  const enlarge = () => open(screens[current].querySelector("img"));
  expand.addEventListener('click',enlarge);
  screens.forEach(screen => screen.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    enlarge();
  }));
})();
