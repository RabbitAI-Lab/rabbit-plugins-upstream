(() => {
  const $ = (id) => document.getElementById(id);
  const ir = JSON.parse($('diagram-ir').textContent),
    map = $('system-map'),
    view = $('viewport'),
    box = map.viewBox.baseVal;
  const nodes = new Map(ir.nodes.map((n) => [n.id, n]));
  let zoom = 1,
    drag,
    moved;
  function scale(value, x = view.clientWidth / 2, y = view.clientHeight / 2) {
    const old = map.getBoundingClientRect(),
      v = view.getBoundingClientRect();
    const rx = (x + v.left - old.left) / old.width,
      ry = (y + v.top - old.top) / old.height;
    const floor = Math.min(0.3, view.clientWidth / box.width, view.clientHeight / box.height);
    zoom = Math.min(4, Math.max(floor, value));
    map.style.width = box.width * zoom + 'px';
    map.style.height = box.height * zoom + 'px';
    view.scrollLeft = rx * box.width * zoom - x;
    view.scrollTop = ry * box.height * zoom - y;
  }
  function reset() {
    if (view.hidden) return;
    scale(Math.max(0.85, Math.min(1.35, view.clientWidth / box.width, view.clientHeight / box.height)));
    view.scrollTo(Math.max(0, (view.scrollWidth - view.clientWidth) / 2), 0);
  }
  $('minus').onclick = () => scale(zoom / 1.2);
  $('plus').onclick = () => scale(zoom * 1.2);
  $('fit').onclick = () => scale(Math.min(view.clientWidth / box.width, view.clientHeight / box.height));
  $('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.querySelector('main').requestFullscreen();
  $('full').hidden = !document.fullscreenEnabled;
  $('notes').onclick = $('close').onclick = () => {
    const a = document.querySelector('aside');
    a.hidden = !a.hidden;
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#exports summary')) $('exports').open = false;
  });
  $('svg').onclick = downloadSVG;
  $('png').onclick = downloadPNG;
  $('copy').onclick = copyPNG;
  view.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaX) > 0) return;
      e.preventDefault();
      const b = view.getBoundingClientRect();
      scale(zoom * Math.exp(-e.deltaY * 0.0015), e.clientX - b.left, e.clientY - b.top);
    },
    { passive: false },
  );
  view.onpointerdown = (e) => {
    moved = false;
    if (e.pointerType !== 'mouse' || e.button || e.target.closest('[data-node-id]')) return;
    view.setPointerCapture(e.pointerId);
    drag = [e.clientX + view.scrollLeft, e.clientY + view.scrollTop];
  };
  view.onpointermove = (e) => {
    if (
      drag &&
      (moved ||=
        Math.hypot(e.clientX + view.scrollLeft - drag[0], e.clientY + view.scrollTop - drag[1]) > 4)
    )
      view.scrollTo(drag[0] - e.clientX, drag[1] - e.clientY);
  };
  view.onlostpointercapture = () => (drag = null);
  const zh = ir.language?.startsWith('zh');
  const t = (cn, en) => (zh ? cn : en);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const status = $('status'),
    play = $('play');
  const cards = new Map(
    [...map.querySelectorAll('[data-node-id]')].map((el) => [el.dataset.nodeId, el]),
  );
  const links = new Map([...map.querySelectorAll('[data-link]')].map((el) => [el.dataset.link, el]));
  const legend = $('legend');
  let flow,
    pinned,
    preview,
    timer,
    step = -1,
    motion = !reduced.matches;

  function signal(group, color, once) {
    const path = group.querySelector('path');
    const dot = document.createElementNS(map.namespaceURI, 'circle');
    dot.setAttribute('class', 'signal');
    dot.setAttribute('r', '4');
    dot.setAttribute('fill', color);
    dot.style.offsetPath = 'path("' + path.getAttribute('d') + '")';
    dot.style.animationDuration = once
      ? '1.25s'
      : Math.min(3, Math.max(1.1, path.getTotalLength() / 140)) + 's';
    if (once) dot.style.animationIterationCount = '1';
    path.after(dot);
  }

  const compact = matchMedia('(max-width: 760px)');
  const reader = $('reader'),
    steps = $('steps');
  let reading = compact.matches,
    listed;
  function buildSteps() {
    steps.replaceChildren();
    flow.path.forEach((key, i) => {
      const node = nodes.get(key),
        li = document.createElement('li');
      const add = (parent, tag, txt) => {
        const child = document.createElement(tag);
        child.textContent = txt;
        parent.append(child);
        return child;
      };
      if (i) {
        const edges = ir.edges.filter((e) => e.from === flow.path[i - 1] && e.to === key);
        const labels = edges.map((e) =>
          [e.label, e.kind === 'async' ? t('异步', 'Async') : ''].filter(Boolean).join(' · '),
        );
        add(li, 'div', '↓  ' + labels.filter(Boolean).join(' / ')).className = 'hop';
      }
      const button = add(li, 'button', '');
      button.style.setProperty(
        '--tone',
        cards.get(key).querySelector('.surface').getAttribute('stroke'),
      );
      add(button, 'b', String(i + 1).padStart(2, '0'));
      const body = add(button, 'span', '');
      add(body, 'strong', node.label);
      add(body, 'span', node.responsibility || node.detail || '');
      add(button, 'i', '↗');
      button.title = t('在图中查看', 'Locate in diagram');
      button.onclick = () => {
        stop();
        reading = false;
        pinned = key;
        paint();
        reset();
        cards.get(key).scrollIntoView({ block: 'center', inline: 'center' });
      };
      steps.append(li);
    });
    steps.scrollTop = 0;
    listed = flow;
  }
  function displaySteps() {
    const show = Boolean(flow && reading);
    reader.hidden = !flow;
    reader.textContent = show ? t('看图', 'Map') : t('步骤', 'Steps');
    view.hidden = show;
    steps.hidden = !show;
    for (const name of ['minus', 'plus', 'fit']) $(name).hidden = show;
    if (!show) return;
    if (listed !== flow) buildSteps();
    [...steps.children].forEach((li, i) => {
      if (step >= 0 && i === step + 1) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  }
  reader.onclick = () => {
    stop();
    reading = !reading;
    paint();
    reset();
    if (!reading) cards.get(flow.path[0]).scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  compact.addEventListener('change', () => {
    stop();
    reading = compact.matches;
    paint();
    reset();
  });
  function paint() {
    displaySteps();
    const id = pinned || preview;
    const path = flow?.path;
    const visible = new Set(id ? [id] : path);
    const playing = step >= 0;
    let incoming = 0,
      outgoing = 0;
    map.querySelectorAll('.signal').forEach((el) => el.remove());
    for (const e of ir.edges) {
      const group = links.get(e.id);
      const line = group.querySelector('path');

      const related = id && (e.from === id || e.to === id);
      const included = !id && path?.some((k, i) => k === e.from && path[i + 1] === e.to);
      const current = playing && e.from === path[step] && e.to === path[step + 1];
      if (related) {
        visible.add(e.from);
        visible.add(e.to);
        if (e.to === id) incoming++;
        else outgoing++;
      }
      const color = line.getAttribute('stroke');
      line.style.strokeWidth = related || current ? '3.2' : '';
      group.style.opacity =
        related || current ? 1 : included ? (playing ? 0.35 : 1) : id || path?.length ? 0.12 : 1;
      if (motion && (related || current || (!playing && included))) signal(group, color, playing);
    }
    for (const [key, el] of cards) {
      el.style.opacity = !visible.size || visible.has(key) ? 1 : 0.19;
      el.toggleAttribute('data-emphasis', id === key || (playing && key === path[step + 1]));
      el.setAttribute('aria-pressed', pinned === key);
    }
    for (const b of document.querySelectorAll('[data-flow]'))
      b.setAttribute('aria-pressed', b.dataset.flow === (flow?.id ?? ''));
    map.classList.toggle('no-motion', !motion);
    $('motion').setAttribute('aria-pressed', motion);
    $('motion').textContent = motion ? t('动态', 'Motion') : t('静态', 'Still');
    play.hidden = !flow;
    play.textContent = playing ? t('■ 停止', '■ Stop') : t('▶ 播放', '▶ Play');
    play.disabled = !motion;
    play.title = motion ? '' : t('开启动态后播放', 'Enable motion to play');
    status.replaceChildren();
    if (id) {
      const n = nodes.get(id);
      const info = document.createElement('strong');
      info.textContent = (pinned ? t('已锁定 · ', 'Pinned · ') : '') + n.label;
      status.append(info);
      for (const caption of [t('流入 ', 'In ') + incoming, t('流出 ', 'Out ') + outgoing]) {
        const tag = document.createElement('span');
        tag.textContent = caption;
        status.append(tag);
      }
      status.append(n.responsibility || n.detail || '');
    } else if (!steps.hidden) {
      status.textContent =
        (flow.label || flow.id) +
        ' · ' +
        (playing
          ? step + 2 + ' / ' + path.length
          : t(path.length + ' 个步骤 · 点击查看图中位置', path.length + ' steps · Tap to locate'));
    } else if (flow) {
      path.forEach((k, i) => {
        const b = document.createElement('button');
        b.textContent = nodes.get(k).label;
        if (playing && i === step + 1) b.setAttribute('aria-current', 'step');
        b.onclick = () => cards.get(k).scrollIntoView({ block: 'center', inline: 'center' });
        if (i) status.append(' → ');
        status.append(b);
      });
    } else {
      status.append(legend);
    }
  }
  function stop() {
    clearTimeout(timer);
    step = -1;
    preview = pinned = null;
  }
  function advance() {
    step++;
    if (step === flow.path.length - 1) {
      stop();
      paint();
      return;
    }
    paint();
    (steps.hidden ? cards.get(flow.path[step + 1]) : steps.children[step + 1]).scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
    timer = setTimeout(advance, 1500);
  }
  play.onclick = () => {
    const running = step >= 0;
    stop();
    if (running) paint();
    else advance();
  };
  function setMotion(enabled) {
    motion = enabled;
    if (step >= 0) stop();
    paint();
  }
  $('motion').onclick = () => setMotion(!motion);
  reduced.addEventListener('change', () => setMotion(!reduced.matches));
  for (const b of document.querySelectorAll('[data-flow]')) {
    b.onclick = () => {
      stop();
      flow = ir.flows?.find((f) => f.id === b.dataset.flow);
      paint();
      if (!flow) reading = compact.matches;
      if (flow && !reading)
        cards.get(flow.path[0]).scrollIntoView({ block: 'nearest', inline: 'center' });
      else reset();
    };
  }
  for (const [id, el] of cards) {
    function show() {
      if (!pinned && step < 0 && !drag && preview !== id) {
        preview = id;
        paint();
      }
    }
    function leave() {
      if (preview === id) {
        preview = null;
        paint();
      }
    }
    el.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') show();
    };
    el.onpointerleave = leave;
    el.onfocus = () => {
      if (el.matches(':focus-visible')) show();
    };
    el.onblur = leave;
    el.onclick = () => {
      const unlock = pinned === id;
      stop();
      if (!unlock) pinned = id;
      paint();
    };
    el.onkeydown = (e) => {
      if (['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        el.onclick();
      }
    };
  }
  view.onclick = (e) => {
    if (e.target.closest('[data-node-id]')) return;
    if (moved) {
      moved = false;
      return;
    }
    stop();
    paint();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('exports').open) {
        $('exports').open = false;
        $('exports').querySelector('summary').focus();
        return;
      }
      if (!document.querySelector('aside').hidden) {
        document.querySelector('aside').hidden = true;
        return;
      }
      if (!pinned && !preview && step < 0) flow = null;
      stop();
      paint();
      if (!flow) reset();
    }
  });
  window.addEventListener('resize', reset);
  paint();
  reset();
})();
