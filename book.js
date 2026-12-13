(() => {
  const $ = s => document.querySelector(s);
  const ru = document.documentElement.lang === 'ru';
  const t = (en, rus) => ru ? rus : en;
  const keys = ['top','about','catalog','oratoria','study','contacts'];
  const labels = [$('h1').textContent,$('#about h2').textContent,
    'Historical.Reconstruction','Oratoria36',$('#work > h3').textContent,$('#contacts h2').textContent];
  const ui = document.createElement('div');
  ui.id = 'reader';
  ui.innerHTML = `
    <svg class="ink-filter" width="0" height="0" aria-hidden="true">
      <filter id="pen-stroke" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency=".16 .21" numOctaves="2" seed="12" result="grain"/>
        <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.7" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </svg>
    <div class="tools">
      <div class="view-switch" role="group" aria-label="${t('Viewing mode','Режим просмотра')}">
        <button type="button" id="classic-view">${t('Classic','Классический')}</button>
        <button type="button" id="interactive-view">${t('Interactive','Интерактивный')}</button>
      </div>
      <nav class="book-index" aria-label="${t('Book sections','Разделы книги')}"></nav>
      <div id="languages"></div>
    </div>
    <div class="desk">
      <div class="volume">
        <div class="leaf" tabindex="0"></div>
        <div class="fold"></div>
        <button class="edge left" aria-label="${t('Previous page','Предыдущая страница')}"></button>
        <button class="edge right" aria-label="${t('Next page','Следующая страница')}"></button>
      </div>
    </div>`;
  document.body.prepend(ui);
  const volume = $('.volume'), leaf = $('.leaf');
  const source = $('#top nav').cloneNode(true);
  $('#languages').append(source);
  const contents = $('.book-index');
  const sectionNames = [t('Home','Главная'), ...labels.slice(1)];
  const sectionButtons = sectionNames.map((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = () => {
      if (busy || drag) return;

      turn(i);
    };
    contents.append(button);
    return button;
  });
  const rubricTerms = {
    about: /цифровой двойник|digital twin|EF Core|DDD|full[- ]?stack/giu,
    catalog: /Web\s?API|React|историческ\p{L}+ источник\p{L}*|historical sources/giu,
    oratoria: /магнетронного напыления|magnetron sputtering|DDD/giu,
    study: /backend|full[- ]?stack|C#|\.NET/giu
  };

  function addRubrication(prose, pattern) {
    if (!pattern) return;
    const seen = new Set();
    const walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement.closest('p, li') && !node.parentElement.closest('.pen-initial, a')
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      let end = 0;
      for (const match of node.data.matchAll(pattern)) {
        const key = match[0].toLowerCase();
        if (seen.has(key) || seen.size >= 4) continue;
        seen.add(key);
        fragment.append(node.data.slice(end, match.index));
        const accent = document.createElement('span');
        accent.className = 'rubric-term';
        accent.textContent = match[0];
        fragment.append(accent);
        end = match.index + match[0].length;
      }
      if (end) {
        fragment.append(node.data.slice(end));
        node.replaceWith(fragment);
      }
    }
  }

  const chapters = keys.map((key,i) => {
    const page = document.createElement('div');
    page.className = 'chapter';
    page.dataset.section = key;
    page.innerHTML = `
      <div class="frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="spread">
        <div class="miniature" aria-hidden="true"></div>
        <div class="prose"></div>
      </div>`;
    const prose = page.querySelector('.prose');
    const copy = (...nodes) => nodes.forEach(n => prose.append(n.cloneNode(true)));
    switch(key) {
      case 'top': copy(...document.querySelectorAll('#top > :not(nav)')); break;
      case 'about': copy(...$('#about').children); break;
      case 'catalog': copy($('#work h2'),...$('#catalog').children); break;
      case 'oratoria': copy(...$('#work article:last-of-type').children); break;
      case 'study': copy($('#work > h3'),$('#work ul')); break;
      case 'contacts': copy(...$('#contacts').children,$('footer')); break;
    }
    page.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    for (const paragraph of prose.querySelectorAll(':scope > p')) {
      if (paragraph.matches('h1 + p, [data-section="top"] p:last-of-type')) continue;
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node && !node.data.trim()) node = walker.nextNode();
      const firstLetter = node && /\p{L}\p{M}*/u.exec(node.data);
      if (!firstLetter) continue;
      const range = document.createRange();
      range.setStart(node, firstLetter.index);
      range.setEnd(node, firstLetter.index + firstLetter[0].length);
      const initial = document.createElement('span');
      initial.className = 'pen-initial';
      range.surroundContents(initial);
    }
    prose.querySelector('.pen-initial')?.classList.add('illuminated-initial');
    addRubrication(prose, rubricTerms[key]);
    prose.querySelector('a[download],button')?.classList.add('resume');
    const number = ['I','II','III','IV','V','VI'][i];
    const folio = document.createElement('div');
    folio.className = 'folio';
    folio.textContent = number;
    page.append(folio);
    return page;
  });
  const targets = [$('#top'),$('#about'),$('#catalog'),$('#work article:last-of-type'),$('#work > h3'),$('#contacts')];
  let index = 0, classic = false, busy = false, drag;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    document.body.classList.toggle('reading',!classic);
    sectionButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    if (!classic) {
      const active = sectionButtons[index].getBoundingClientRect();
      const row = contents.getBoundingClientRect();
      if (active.left < row.left) contents.scrollLeft += active.left - row.left;
      else if (active.right > row.right) contents.scrollLeft += active.right - row.right;
    }
    $('#classic-view').setAttribute('aria-pressed', classic);
    $('#interactive-view').setAttribute('aria-pressed', !classic);
    $('.left').disabled = !index;
    $('.right').disabled = index === keys.length-1;
    $('.leaf').setAttribute('aria-label',labels[index]);
    source.querySelectorAll('a').forEach(a => {
      a.hash = classic ? 'classic' : keys[index];
    });
  }
  function show(i) {
    index = i;
    leaf.replaceChildren(chapters[i]);
    leaf.scrollTop = 0;
    sync();
  }
  function draw(p) {
    volume.style.setProperty('--turn',p);
  }
  function prepare(i) {
    const under = leaf.cloneNode(false);
    under.className = 'under';
    under.inert = true;
    under.append(chapters[i]);
    volume.prepend(under);
    volume.classList.toggle('reverse', i < index);
    volume.classList.add('turning');
    draw(0);
  }
  function turn(i, start=0, cancel=false, fromBottom=false) {
    if(busy || drag || i<0 || i>=keys.length || i===index) return;
    busy = true;
    if(!$('.under')) prepare(i);
    if(fromBottom) $('.under').scrollTop = $('.under').scrollHeight;
    const begin = performance.now(), end = cancel ? 0 : 1;
    const duration = reduced.matches ? 0 : 540*Math.abs(end-start);
    function step(now) {
      const x = duration ? Math.min(1,Math.max(0,(now-begin)/duration)) : 1;
      draw(start+(end-start)*x*x*(3-2*x));
      if(x<1) return requestAnimationFrame(step);
      $('.under').remove();
      volume.classList.remove('turning','reverse');
      busy = false;
      if(!cancel) {
        show(i);
        if(fromBottom) leaf.scrollTop = leaf.scrollHeight;
        history.replaceState(null,'','#'+keys[i]);
        leaf.focus({preventScroll:true});
      }
    }
    requestAnimationFrame(step);
  }
  function route() {
    const hash = location.hash.slice(1);
    classic = hash === 'classic';
    show(hash==='work'?keys.indexOf('catalog'):Math.max(0,keys.indexOf(hash)));
  }
  route();
  function setView(nextClassic) {
    if(busy || drag || classic === nextClassic) return;
    classic = nextClassic;
    sync();
    history.replaceState(null,'','#'+(classic?'classic':keys[index]));
    if(classic) targets[index].scrollIntoView();
    else window.scrollTo(0,0);
  }
  $('#classic-view').onclick = () => setView(true);
  $('#interactive-view').onclick = () => setView(false);
  // Ignore momentum after reaching an edge or turning a page.
  let lastWheel = -Infinity, locked = false, distance = 0;
  document.addEventListener('wheel', e => {
    if(classic || e.target.closest('.book-index') || e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY ||
       Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now();
    if(now - lastWheel > 160) {
      locked = false;
      distance = 0;
    }
    lastWheel = now;
    if(busy || drag) locked = true;
    if(locked) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? leaf.clientHeight : 1);
    const dir = Math.sign(dy);
    const remaining = () => dir > 0
      ? leaf.scrollHeight - leaf.clientHeight - leaf.scrollTop
      : leaf.scrollTop;
    if(remaining() > 1) {
      leaf.scrollTop += dy;
      distance = 0;
      locked = remaining() <= 1;
      return;
    }
    if(Math.sign(distance) !== dir) distance = 0;
    distance += dy;
    if(Math.abs(distance) >= 32 && keys[index+dir]) {
      locked = true;
      turn(index+dir, 0, false, dir < 0);
    }
  }, {passive:false});
  volume.onclick = e => {
    if(e.target.closest('a[href="#top"]')) { e.preventDefault(); turn(0); }
    if(e.target.closest('a[href=""]')) { e.preventDefault(); turn(keys.indexOf('catalog')); }
  };
  document.addEventListener('keydown', e => {
    if(classic || drag || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.key==='ArrowRight') turn(index+1);
    if(e.key==='ArrowLeft') turn(index-1);
    if(e.key==='Escape') turn(0);
  });
  volume.onpointerdown = e => {
    if(busy || !e.isPrimary || e.button || e.target.closest('a,button:not(.edge)')) return;
    const edge = e.target.closest('.edge');
    if(!edge && e.pointerType==='mouse') return;
    drag = {x:e.clientX,y:e.clientY,id:e.pointerId,edge,p:0};
    if(edge) edge.setPointerCapture(e.pointerId);
  };
  volume.onpointermove = e => {
    if(!drag || drag.id!==e.pointerId) return;
    const dx = drag.x-e.clientX;
    if(!drag.dir) {
      if(Math.abs(dx)<9 || Math.abs(dx)<Math.abs(drag.y-e.clientY)) return;
      const dir = Math.sign(dx);
      if(!keys[index+dir] || (drag.edge && drag.edge.matches('.left') !== (dir<0))) return;
      drag.dir=dir;
      prepare(index+dir);
    }
    drag.p=Math.min(1,Math.max(0,dx*drag.dir/volume.clientWidth));
    draw(reduced.matches ? 0 : drag.p);
  };
  volume.onpointerup = volume.onpointercancel = e => {
    if(!drag || drag.id!==e.pointerId) return;
    const {dir,p}=drag;
    drag=null;
    if(dir) turn(index+dir,p,e.type==='pointercancel'||p<.17);
  };
  $('.left').onclick = () => turn(index-1);
  $('.right').onclick = () => turn(index+1);
})();
