/* All content and image links work without JavaScript. */
const menu = document.querySelector('.menu');
const bar = menu.closest('.bar');
const isOpen = button => button.getAttribute('aria-expanded') === 'true';
const expand = (button, open) => button.setAttribute('aria-expanded', String(open));
menu.hidden = false;
menu.addEventListener('click', () => expand(menu, !isOpen(menu)));
bar.addEventListener('keydown', event => {
  if (event.key === 'Escape' && isOpen(menu)) {
    expand(menu, false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target) && isOpen(menu)) expand(menu, false);
});
bar.addEventListener('focusout', event => {
  if (event.relatedTarget && !bar.contains(event.relatedTarget)) expand(menu, false);
});

/* All eight projects stay in reading order. Only the jump list collapses on small screens. */
const topics = document.querySelector('.topics');
if (topics) {
  const picker = topics.querySelector('.pick-topic');
  const links = [...topics.querySelectorAll('#projects a')];
  const projects = links.map(link => document.getElementById(link.hash.slice(1)));
  picker.hidden = false;
  picker.addEventListener('click', () => expand(picker, !isOpen(picker)));
  topics.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen(picker)) {
      expand(picker, false);
      picker.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!picker.contains(event.target)) expand(picker, false);
  });
  topics.addEventListener('focusout', event => {
    if (event.relatedTarget && !topics.contains(event.relatedTarget)) expand(picker, false);
  });

  let current;
  let pending = false;
  function highlight() {
    pending = false;
    const line = Math.max(160, innerHeight * .3);
    const firstBelow = projects.findIndex(project => project.getBoundingClientRect().top > line);
    const index = firstBelow < 0 ? projects.length - 1 : Math.max(0, firstBelow - 1);
    if (links[index] === current) return;
    current?.removeAttribute('aria-current');
    current = links[index];
    current.setAttribute('aria-current', 'location');
  }
  function schedule() {
    if (!pending) requestAnimationFrame(highlight);
    pending = true;
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  highlight();
}

/* The field model moves to the project that is open and loads its close-up on top.
   build_site.py writes each position. Without JavaScript the list and the pins still link to the projects. */
const explorer = document.querySelector('.explorer');
if (explorer) {
  const model = explorer.querySelector('.model');
  const world = explorer.querySelector('.world');
  const whole = explorer.querySelector('.whole');
  const stops = [...explorer.querySelectorAll('.stop[data-view]')];
  const pins = explorer.querySelectorAll('.pin');

  function load(stop) {
    if (stop.dataset.loaded) return;
    stop.dataset.loaded = 'true';
    const image = new Image();
    image.className = 'close-up';
    image.alt = '';
    image.style.cssText = stop.dataset.part;
    image.src = stop.dataset.image;
    image.decode().then(() => world.append(image), () => delete stop.dataset.loaded);
  }
  function look() {
    const stop = stops.find(item => item.open);
    world.style.transform = stop ? stop.dataset.view : '';
    explorer.classList.toggle('zoomed', Boolean(stop));
    whole.hidden = !stop;
    if (stop) load(stop);
  }
  function zoomOut() {
    const stop = stops.find(item => item.open);
    if (!stop) return;
    stop.open = false;
    if (document.activeElement === whole) stop.firstElementChild.focus({ preventScroll: true });
  }
  stops.forEach((stop, i) => {
    stop.addEventListener('toggle', () => {
      // Browsers without exclusive <details> groups need the others closed here.
      if (stop.open) for (const other of stops) if (other !== stop) other.open = false;
      look();
    });
    for (const [target, near] of [[stop, pins[i]], [pins[i], stop]]) {
      target.addEventListener('pointerenter', () => { near.classList.add('near'); load(stop); });
      target.addEventListener('pointerleave', () => near.classList.remove('near'));
    }
    pins[i].addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      stop.open = true;
    });
  });
  model.addEventListener('click', zoomOut);
}

const ripeness = document.querySelector('.ripeness');
if (ripeness) {
  const slider = ripeness.querySelector('input');
  const ripen = () => ripeness.style.setProperty('--v', slider.valueAsNumber * .08);
  slider.addEventListener('input', ripen);
  ripen();
  slider.parentElement.hidden = false;
}

const comparison = document.querySelector('.comparison');
if (comparison) {
  const slider = comparison.querySelector('input');
  const field = comparison.querySelector('.original-label');
  const mask = comparison.querySelector('.mask-label');
  function reveal() {
    const percent = slider.valueAsNumber;
    comparison.style.setProperty('--split', `${percent}%`);
    slider.setAttribute('aria-valuetext', `${percent}% field image, ${100 - percent}% canopy mask`);
    field.hidden = percent < 36;
    mask.hidden = percent > 64;
  }
  slider.addEventListener('input', reveal);
  reveal();
  comparison.hidden = false;
}

/* Adapted from the Blueberry Breeding Lab's Season ribbon and Every winter views.
   The stored results are stage offsets, not raw weather or a cultivar prediction. */
const demo = document.getElementById('season-demo');
if (demo) {
  const sites = JSON.parse(document.getElementById('season-data').textContent);
  const locationSelect = document.getElementById('season-place');
  const day = document.getElementById('season-day');
  const order = document.getElementById('winter-order');
  const views = demo.querySelectorAll('.season-switch button');
  const band = demo.querySelector('.season-band');
  const reading = demo.querySelector('.season-reading');
  const stages = ['Collecting chill', 'Warming up', 'Buds opening', 'Flowering', 'Berries growing', 'Harvest', 'After harvest'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const axes = demo.querySelectorAll('.season-axis');
  const marker = demo.querySelector('.locator i');
  let site, rows, start, duration;

  // Use a non-leap calendar, as in the model. Each boundary is the first day of the next stage.
  function boundaries(w) {
    return [w.chill + 1, w.budbreak, w.bloomStart, w.bloomEnd + 1, w.harvestStart, w.harvestEnd + 1];
  }

  function date(offset) {
    const d = new Date(start + offset * 86400000);
    return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
  }

  function timeline(rows) {
    const bands = rows.map((ends, y) => {
      let x = 0;
      return ends.map((end, i) => {
        const rect = `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="var(--stage-${i})"/>`;
        x = end;
        return rect;
      }).join('');
    });
    return `<svg viewBox="0 0 ${duration} ${rows.length}" preserveAspectRatio="none" aria-hidden="true">${bands.join('')}</svg>`;
  }

  function dates(ends) {
    const [, bud, bloom, fruit, harvest, after] = ends;
    return `<dl class="season-dates">
      <div><dt>Budbreak</dt><dd>${date(bud)}</dd></div>
      <div><dt>Flowering</dt><dd>${date(bloom)} – ${date(fruit - 1)}</dd></div>
      <div><dt>Harvest</dt><dd>${date(harvest)} – ${date(after - 1)}</dd></div>
    </dl>`;
  }

  function showDay() {
    const offset = day.valueAsNumber;
    const counts = stages.map(() => 0);
    for (const ends of rows) {
      const stage = ends.findIndex(end => offset < end);
      counts[stage < 0 ? stages.length - 1 : stage]++;
    }
    const shares = counts.map((n, i) => n ? `${n} ${stages[i].toLowerCase()}` : '').filter(Boolean);
    const text = `${date(offset)} · ${shares.join(' · ')}`;
    reading.textContent = text;
    day.setAttribute('aria-valuetext', text);
    band.style.setProperty('--cursor', `${(offset + .5) / duration * 100}%`);
  }

  function showWinters() {
    const list = [...site.winters].sort((a, b) => a[order.value] - b[order.value] || a.year - b.year);
    demo.querySelector('.winter-list').innerHTML = list.map(w => {
      const year = site.hemisphere === 'north' ? `${w.year - 1}–${String(w.year).slice(2)}` : w.year;
      const ends = boundaries(w);
      return `<details><summary><span>${year}</span>${timeline([ends])}<span>${w.chillHours} h</span></summary>
        ${dates(ends)}
        <p>Days with freeze in bloom: ${w.freezeDays}. Frost on young fruit: ${w.frostDays}. Heavy rain at harvest: ${w.rainDays}.</p>
      </details>`;
    }).join('');
  }

  function showSite() {
    site = sites[locationSelect.selectedIndex];
    rows = site.winters.map(boundaries);
    const { pin } = locationSelect.selectedOptions[0].dataset;
    marker.hidden = !pin;
    if (pin) marker.style.cssText = pin;
    start = site.hemisphere === 'north' ? Date.UTC(2000, 10, 1) : Date.UTC(2001, 3, 1);
    const lastHarvest = Math.max(...site.winters.map(w => w.harvestEnd));
    const d = new Date(start);
    const ticks = [];
    duration = 0;
    while (duration <= lastHarvest) {
      const offset = duration;
      const month = document.createElement('span');
      month.textContent = months[d.getUTCMonth()];
      d.setUTCMonth(d.getUTCMonth() + 1);
      duration = (d.getTime() - start) / 86400000;
      month.style.flex = duration - offset;
      ticks.push(month);
    }
    for (const axis of axes) axis.replaceChildren(...ticks.map(month => month.cloneNode(true)));
    // Sort each transition independently. This preserves the number of winters in
    // each stage on every date while grouping the stage colours into one ribbon.
    const columns = rows[0].map((_, i) => rows.map(row => row[i]).sort((a, b) => b - a));
    const ribbon = rows.map((_, i) => columns.map(column => column[i]));
    const typical = ribbon[Math.floor(ribbon.length / 2)];
    band.innerHTML = timeline(ribbon);
    day.max = duration - 1;
    day.value = typical[2];
    showDay();
    const count = site.winters.filter(w => w.freezeDays > 0).length;
    demo.querySelector('.season-typical').innerHTML = `<p class="stamp">Median dates · ${ribbon.length} winters</p>
      ${dates(typical)}<p>Freeze during flowering in <strong>${count} of ${ribbon.length} winters</strong>.</p>`;
    showWinters();
  }

  demo.querySelector('.season-key').innerHTML = stages.map((name, i) =>
    `<span style="--swatch:var(--stage-${i})">${name}</span>`).join('');
  for (const button of views) {
    button.addEventListener('click', () => {
      for (const view of views) {
        view.setAttribute('aria-pressed', String(view === button));
        document.getElementById(view.getAttribute('aria-controls')).hidden = view !== button;
      }
    });
  }
  locationSelect.addEventListener('change', showSite);
  order.addEventListener('change', showWinters);
  day.addEventListener('input', showDay);
  showSite();
  locationSelect.closest('label').hidden = false;
  demo.querySelector('.season-interactive').hidden = false;
  demo.querySelector('.season-compare').open = false;
}

const tools = document.getElementById('publication-tools');
if (tools) {
  const search = document.getElementById('publication-search');
  const year = document.getElementById('publication-year');
  const count = document.getElementById('publication-count');
  const empty = document.getElementById('no-publications');
  const bars = document.querySelectorAll('.year-bar');
  const normal = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const groups = [...document.querySelectorAll('[data-publication-group]')].map(group => ({
    group,
    papers: [...group.querySelectorAll('.paper')].map(paper => ({
      paper, text: normal(paper.firstElementChild.textContent)
    }))
  }));
  function filter() {
    const words = normal(search.value).trim().split(/\s+/).filter(Boolean);
    let total = 0;
    for (const { group, papers } of groups) {
      let visible = 0;
      for (const { paper, text } of papers) {
        paper.hidden = (year.value !== '' && paper.dataset.year !== year.value) || !words.every(word => text.includes(word));
        if (!paper.hidden) visible++;
      }
      group.hidden = visible === 0;
      total += visible;
    }
    for (const link of bars) {
      if (link.hash === '#year-' + year.value) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    empty.hidden = total > 0;
    count.textContent = `${total} publication${total === 1 ? '' : 's'}`;
  }
  for (const link of bars) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const selected = link.hash.slice('#year-'.length);
      year.value = year.value === selected ? '' : selected;
      filter();
    });
  }
  search.addEventListener('input', filter);
  year.addEventListener('change', filter);
  tools.addEventListener('submit', event => event.preventDefault());
  document.getElementById('clear-search').addEventListener('click', () => {
    search.value = '';
    year.value = '';
    filter();
    search.focus();
  });
  tools.hidden = false;
  filter();
}

/* Thumbnails link to the original files, including when the dialog API is unavailable. */
if (typeof HTMLDialogElement === 'function') {
  document.addEventListener('click', event => {
    const opener = event.target.closest('a[data-photo]');
    if (!opener || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const gallery = opener.closest('[data-gallery]');
    const items = gallery ? [...gallery.querySelectorAll('a[data-photo]')] : [opener];
    const box = document.createElement('dialog');
    box.className = 'viewer';
    box.setAttribute('aria-labelledby', 'viewer-title');
    box.innerHTML = '<figure><figcaption id="viewer-title" aria-live="polite"></figcaption></figure>'
      + '<div class="viewer-controls"><span class="stamp"></span>'
      + '<button class="button" type="button" data-step="-1">Previous</button>'
      + '<button class="button" type="button" data-step="1">Next</button>'
      + '<button class="button primary" type="button" autofocus>Close</button></div>';
    const caption = box.querySelector('figcaption');
    let index = items.indexOf(opener);
    const show = () => {
      const link = items[index];
      const image = new Image();
      image.alt = link.querySelector('img').alt;
      image.src = link.href;
      caption.previousElementSibling?.remove();
      caption.before(image);
      const legend = link.closest('figure')?.querySelector('figcaption');
      caption.textContent = legend?.textContent || image.alt;
      box.querySelector('.stamp').textContent = items.length === 1 ? '' : `${index + 1} / ${items.length}`;
    };
    const step = direction => {
      index = (index + direction + items.length) % items.length;
      show();
    };
    for (const button of box.querySelectorAll('[data-step]')) {
      button.hidden = items.length < 2;
      button.addEventListener('click', () => step(Number(button.dataset.step)));
    }
    box.querySelector('[autofocus]').addEventListener('click', () => box.close());
    box.addEventListener('click', e => {
      if (e.target !== box) return;
      const r = box.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close();
    });
    box.addEventListener('keydown', e => {
      if (items.length < 2 || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    });
    box.addEventListener('close', () => {
      box.remove();
      document.documentElement.classList.remove('viewing');
      opener.focus({ preventScroll: true });
    });
    show();
    document.body.append(box);
    document.documentElement.classList.add('viewing');
    box.showModal();
  });
}
