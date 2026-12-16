(() => {
  const colors = { 'City Hotel': '#3279b7', 'Resort Hotel': '#d87932' };
  const hotelShades = {
    'City Hotel': ['#123f6b', '#1769aa', '#168bc2', '#55a9d6', '#8ac5e8', '#a6d3ed', '#c0e0f2', '#d4eaf6', '#e5f2fa'],
    'Resort Hotel': ['#91380d', '#bd4808', '#e16b0b', '#f0931c', '#f5b64e', '#f8ca77', '#f9d99a', '#fbe6bb', '#fcf0d7']
  };
  const monthLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const plotConfig = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'] };
  const baseLayout = { margin: { l: 48, r: 16, t: 12, b: 42 }, paper_bgcolor: 'transparent', plot_bgcolor: 'transparent', font: { family: 'DM Sans, sans-serif', size: 10, color: '#667674' }, xaxis: { gridcolor: '#edf0ed', linecolor: '#e1e6e2', zeroline: false }, yaxis: { gridcolor: '#edf0ed', linecolor: '#e1e6e2', zeroline: false }, legend: { orientation: 'h', y: 1.14, x: 0, font: { size: 10 } }, hoverlabel: { bgcolor: '#172a2c', font: { color: 'white' } } };
  const el = (id) => document.getElementById(id);
  const fmt = (n, digits = 0) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
  const copy = (obj) => JSON.parse(JSON.stringify(obj));

  function colorHotelReferences() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest('script,style,svg,.plot-container')) continue;
      if (node.parentElement.closest('.hotel-name--city,.hotel-name--resort,.hotel-result--city,.hotel-result--resort,.idea-city,.idea-resort')) continue;
      nodes.push(node);
    }
    const tokenPattern = /(City(?: Hotel)?|Resort(?: Hotel)?|\+?\d{1,3}(?:[.,]\d+)?\s?(?:%|€))/g;
    const blockSelector = 'p,li,td,th,figcaption,h1,h2,h3,h4,.hero-legend,.hero-caption,.chart-kicker,.chart-foot,.model-card,.fact-label,.conclusion-caption,.conclusion-number,.callout,.small-note,.csv-caption,.eyebrow';
    nodes.forEach(node => {
      const text = node.nodeValue;
      const block = node.parentElement.closest(blockSelector);
      const parentText = block?.textContent || text;
      const range = block ? document.createRange() : null;
      if (range) { range.selectNodeContents(block); range.setEndBefore(node); }
      const textOffset = range ? range.toString().length : 0;
      const cityPositions = [...parentText.matchAll(/City Hotel/gi)].map(match => match.index);
      if (!cityPositions.length) cityPositions.push(...[...parentText.matchAll(/\bCity\b/g)].map(match => match.index));
      const resortPositions = [...parentText.matchAll(/Resort(?: Hotel)?/g)].map(match => match.index);
      tokenPattern.lastIndex = 0;
      if (!tokenPattern.test(text)) return;
      tokenPattern.lastIndex = 0;
      const fragment = document.createDocumentFragment();
      let last = 0;
      for (const match of text.matchAll(tokenPattern)) {
        fragment.append(document.createTextNode(text.slice(last, match.index)));
        const token = match[0];
        const tokenOffset = textOffset + match.index;
        const lastMention = positions => positions.filter(position => position <= tokenOffset).at(-1) ?? -Infinity;
        const cityBefore = lastMention(cityPositions);
        const resortBefore = lastMention(resortPositions);
        const colorByPreviousHotel = cityBefore !== -Infinity || resortBefore !== -Infinity
          ? cityBefore > resortBefore
          : (cityPositions[0] ?? Infinity) < (resortPositions[0] ?? Infinity);
        const isCityName = /^City(?: Hotel)?$/.test(token);
        const isResortName = /^Resort(?: Hotel)?$/.test(token);
        const isCity = isCityName || (block && /[%€]/.test(token) && colorByPreviousHotel && (cityBefore !== -Infinity || cityPositions.length));
        const isResort = isResortName || (block && /[%€]/.test(token) && !colorByPreviousHotel && (resortBefore !== -Infinity || resortPositions.length));
        if (isCity || isResort) {
          const span = document.createElement('span');
          span.className = isCity ? (isCityName ? 'hotel-name--city' : 'hotel-result--city') : (isResortName ? 'hotel-name--resort' : 'hotel-result--resort');
          span.textContent = token;
          fragment.append(span);
        } else fragment.append(document.createTextNode(token));
        last = match.index + token.length;
      }
      fragment.append(document.createTextNode(text.slice(last)));
      node.replaceWith(fragment);
    });
  }

  function colorKeyIdeas() {
    document.querySelectorAll('p strong, p b').forEach(phrase => {
      if (phrase.closest('.hotel-name--city,.hotel-name--resort,.hotel-result--city,.hotel-result--resort')) return;
      const text = phrase.textContent;
      const mentionsCity = /\bCity(?: Hotel)?\b/i.test(text);
      const mentionsResort = /\bResort(?: Hotel)?\b/i.test(text);
      if (mentionsCity !== mentionsResort) phrase.classList.add(mentionsCity ? 'idea-city' : 'idea-resort');
    });
  }

  function addNarrativeVisuals() {
    document.querySelectorAll('.narrative-stack').forEach(stack => {
      stack.querySelectorAll(':scope > .narrative-band').forEach(band => {
        if (band.querySelector('.band-visual')) return;
        const visual = document.createElement('aside');
        visual.className = 'band-visual';
        const label = band.classList.contains('narrative-band--question') ? 'Pregunta' : band.classList.contains('narrative-band--caveat') ? 'A tener en cuenta' : band.classList.contains('narrative-band--result') ? 'Dato clave' : 'Lectura';
        const metrics = [];
        ['city', 'resort'].forEach(hotel => {
          const value = band.querySelector(`.hotel-result--${hotel}`);
          if (value) metrics.push({ hotel, value: value.textContent.trim() });
        });
        if (metrics.length) {
          metrics.slice(0, 2).forEach(metric => {
            const item = document.createElement('div');
            item.className = `band-visual-metric band-visual-metric--${metric.hotel}`;
            const number = document.createElement('strong');
            number.textContent = metric.value;
            const name = document.createElement('span');
            name.textContent = metric.hotel === 'city' ? 'City Hotel' : 'Resort Hotel';
            item.append(number, name);
            visual.append(item);
          });
        } else {
          const icon = document.createElement('span');
          icon.className = 'band-visual-icon';
          icon.textContent = band.querySelector('.band-mark')?.textContent.trim() || '•';
          const caption = document.createElement('span');
          caption.className = 'band-visual-label';
          caption.textContent = label;
          visual.append(icon, caption);
        }
        band.append(visual);
      });
    });
  }

  async function start() {
    try {
      let data = window.STORY_DATA;
      if (!data) {
        const response = await fetch('data/story.json');
        if (!response.ok) throw new Error('No se pudo cargar data/story.json');
        data = await response.json();
      }
      el('rawCount').textContent = fmt(data.raw);
      el('cleanCount').textContent = fmt(data.clean);
      const finalNumber = el('finalNumber');
      if (finalNumber) finalNumber.textContent = '+147,37%';
      renderComparison(data);
      renderDistribution(data);
      renderHotelActivity(data);
      renderNightlyOccupancy(data);
      renderDemand(data);
      renderSeason();
      renderCountries(data);
      renderDuration(data);
      renderTypes(data);
      renderProfiles(data);
      bindNav();
      bindControls(data);
    } catch (error) {
      document.querySelectorAll('.chart').forEach(chart => { chart.innerHTML = '<p class="chart-error">No se han podido cargar los gráficos. Comprueba la conexión a internet e inténtalo de nuevo.</p>'; });
      console.error(error);
    }
  }

  function renderDistribution(d) {
    const traces = ['City Hotel', 'Resort Hotel'].map(h => {
      const distribution = d.distribution[h];
      const centers = distribution.labels.map(label => {
        if (label.endsWith('+')) return 505;
        const [low, high] = label.split('–').map(Number);
        return (low + high) / 2;
      });
      return { type: 'bar', name: h, x: centers, y: distribution.counts, customdata: distribution.labels, width: 9, marker: { color: colors[h], opacity: .78 }, hovertemplate: `${h}<br>ADR: %{customdata} €<br>Reservas: %{y:,}<extra></extra>` };
    });
    Plotly.newPlot('chartDistribution', traces, { ...copy(baseLayout), barmode: 'overlay', bargap: .08, xaxis: { ...baseLayout.xaxis, title: 'ADR (€)', range: [0, 520], tickvals: [0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500], ticktext: ['0', '50', '100', '150', '200', '250', '300', '350', '400', '450', '500+'] }, yaxis: { ...baseLayout.yaxis, title: 'Reservas' } }, plotConfig);
  }

  function renderComparison(d) {
    const hotels = ['City Hotel', 'Resort Hotel'];
    const traces = [
      { x: hotels, y: hotels.map(h => d.hotel[h].mean), name: 'Media', type: 'bar', marker: { color: hotels.map(h => colors[h]) }, texttemplate: '%{y:.2f} €', textposition: 'outside', hovertemplate: '%{x}<br>Media: %{y:.2f} €<extra></extra>' },
      { x: hotels, y: hotels.map(h => d.hotel[h].median), name: 'Mediana', type: 'bar', marker: { color: ['#95c1e3', '#f1b27e'] }, texttemplate: '%{y:.2f} €', textposition: 'outside', hovertemplate: '%{x}<br>Mediana: %{y:.2f} €<extra></extra>' }
    ];
    Plotly.newPlot('chartComparison', traces, { ...copy(baseLayout), barmode: 'group', yaxis: { ...baseLayout.yaxis, title: 'ADR (€)', rangemode: 'tozero' } }, plotConfig);
  }

  function renderHotelActivity(d) {
    const hotels = ['City Hotel', 'Resort Hotel'];
    const seriesByHotel = Object.fromEntries(hotels.map(hotel => [hotel, d.activity[hotel].weekly]));
    const dateAxis = { ...baseLayout.xaxis, type: 'date', tickformat: '%b %Y', dtick: 'M3' };
    const comparison = hotels.map(hotel => ({
      x: seriesByHotel[hotel].x,
      y: seriesByHotel[hotel].adr,
      name: hotel,
      type: 'scatter',
      mode: 'lines',
      line: { color: colors[hotel], width: 2.5 },
      hovertemplate: `${hotel}<br>%{x|%d %b %Y}<br>ADR mediano: %{y:.2f} €<extra></extra>`
    }));
    Plotly.react('chartAdrComparison', comparison, { ...copy(baseLayout), margin: { l: 62, r: 24, t: 12, b: 48 }, xaxis: dateAxis, yaxis: { ...baseLayout.yaxis, title: 'ADR mediano (€)', rangemode: 'tozero' } }, plotConfig);

    const hotel = el('activityHotel').value;
    const series = seriesByHotel[hotel];
    const traces = [
      { x: series.x, y: series.adr, name: 'ADR mediano', type: 'scatter', mode: 'lines', line: { color: colors[hotel], width: 3 }, hovertemplate: `${hotel}<br>%{x|%d %b %Y}<br>ADR mediano: %{y:.2f} €<extra></extra>` },
      { x: series.x, y: series.reservations, name: 'Reservas no canceladas', type: 'scatter', mode: 'lines', yaxis: 'y2', line: { color: hotelShades[hotel][5], width: 2.5, dash: 'dot' }, hovertemplate: `${hotel}<br>%{x|%d %b %Y}<br>Reservas no canceladas: %{y:,}<extra></extra>` }
    ];
    const layout = {
      ...copy(baseLayout), margin: { l: 62, r: 70, t: 12, b: 48 }, xaxis: dateAxis,
      yaxis: { ...baseLayout.yaxis, title: 'ADR mediano (€)', rangemode: 'tozero' },
      yaxis2: { title: { text: 'Reservas', font: { color: hotelShades[hotel][5] } }, overlaying: 'y', side: 'right', showgrid: false, zeroline: false, rangemode: 'tozero', tickfont: { color: hotelShades[hotel][5] }, automargin: true }
    };
    Plotly.react('chartHotelActivity', traces, layout, plotConfig);
  }

  function renderNightlyOccupancy(d) {
    const hotel = el('occupancyTimeHotel').value;
    const adr = d.activity[hotel].weekly;
    const people = d.occupancy[hotel];
    const traces = [
      { x: adr.x, y: adr.adr, name: 'ADR mediano', type: 'scatter', mode: 'lines', line: { color: colors[hotel], width: 3 }, hovertemplate: `${hotel}<br>%{x|%d %b %Y}<br>ADR mediano: %{y:.2f} €<extra></extra>` },
      { x: people.x, y: people.people, name: 'Personas alojadas estimadas', type: 'scatter', mode: 'lines', yaxis: 'y2', line: { color: hotelShades[hotel][5], width: 2.5, dash: 'dot' }, hovertemplate: `${hotel}<br>%{x|%d %b %Y}<br>Personas estimadas por noche: %{y:.1f}<extra></extra>` }
    ];
    const layout = {
      ...copy(baseLayout), margin: { l: 62, r: 76, t: 12, b: 48 },
      xaxis: { ...baseLayout.xaxis, type: 'date', tickformat: '%b %Y', dtick: 'M3' },
      yaxis: { ...baseLayout.yaxis, title: 'ADR mediano (€)', rangemode: 'tozero' },
      yaxis2: { title: { text: 'Personas por noche', font: { color: hotelShades[hotel][5] } }, overlaying: 'y', side: 'right', showgrid: false, zeroline: false, rangemode: 'tozero', tickfont: { color: hotelShades[hotel][5] }, automargin: true }
    };
    Plotly.react('chartOccupancyTime', traces, layout, plotConfig);
  }

  function renderDemand(d) {
    const hotel = el('occupancyHotel').value;
    const item = d.daily[hotel];
    const guests = item.guests;
    const adr = item.adr;
    const correlation = (a, b) => {
      const meanA = a.reduce((sum, value) => sum + value, 0) / a.length;
      const meanB = b.reduce((sum, value) => sum + value, 0) / b.length;
      const covariance = a.reduce((sum, value, i) => sum + (value - meanA) * (b[i] - meanB), 0);
      const scaleA = Math.sqrt(a.reduce((sum, value) => sum + (value - meanA) ** 2, 0));
      const scaleB = Math.sqrt(b.reduce((sum, value) => sum + (value - meanB) ** 2, 0));
      return covariance / (scaleA * scaleB);
    };
    const ranks = values => {
      const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
      const result = Array(values.length);
      for (let start = 0; start < sorted.length;) {
        let end = start + 1;
        while (end < sorted.length && sorted[end].value === sorted[start].value) end++;
        const averageRank = ((start + 1) + end) / 2;
        for (let i = start; i < end; i++) result[sorted[i].index] = averageRank;
        start = end;
      }
      return result;
    };
    const pearson = correlation(guests, adr);
    const spearman = correlation(ranks(guests), ranks(adr));
    el('correlationMetrics').innerHTML = `<div class="mini-metric"><strong>${fmt(pearson, 3)}</strong><span>Correlaci\u00f3n de Pearson</span></div><div class="mini-metric"><strong>${fmt(spearman, 3)}</strong><span>Correlaci\u00f3n de Spearman</span></div><div class="mini-metric"><strong>${fmt(guests.length)}</strong><span>d\u00edas observados</span></div>`;
    const trace = {
      x: guests,
      y: adr,
      customdata: item.dates,
      type: 'scatter',
      mode: 'markers',
      marker: { color: colors[hotel], size: 6, opacity: .48 },
      name: hotel,
      hovertemplate: `${hotel}<br>Fecha: %{customdata}<br>Personas alojadas: %{x}<br>ADR mediano: %{y:.1f} \u20ac<extra></extra>`
    };
    Plotly.react('chartOccupancy', [trace], {
      ...copy(baseLayout), showlegend: false,
      xaxis: { ...baseLayout.xaxis, title: 'Personas estimadas por noche' },
      yaxis: { ...baseLayout.yaxis, title: 'ADR mediano (\u20ac)' }
    }, plotConfig);
  }

  function renderSeason() {
    const estimates = {
      'Resort Hotel': { unadjusted: [52.75, 139.29], adjusted: [52.97, 131.04] },
      'City Hotel': { unadjusted: [83.39, 110.73], adjusted: [84.15, 107.77] }
    };
    const traces = ['Resort Hotel', 'City Hotel'].flatMap((hotel) => [
      { x: ['Invierno', 'Verano'], y: estimates[hotel].unadjusted, text: estimates[hotel].unadjusted.map((value) => fmt(value, 2) + ' €'), textposition: ['bottom left', 'top right'], textfont: { color: colors[hotel], size: 10 }, type: 'scatter', mode: 'lines+markers+text', name: `${hotel} · Sin ajustar`, legendgroup: hotel, line: { color: colors[hotel], width: 3 }, marker: { size: 8, symbol: 'circle' }, hovertemplate: `${hotel} · Sin ajustar<br>%{x}: %{y:.2f} €<extra></extra>` },
      { x: ['Invierno', 'Verano'], y: estimates[hotel].adjusted, text: estimates[hotel].adjusted.map((value) => fmt(value, 2) + ' €'), textposition: ['top left', 'bottom right'], textfont: { color: colors[hotel], size: 10 }, type: 'scatter', mode: 'lines+markers+text', name: `${hotel} · Ajustado`, legendgroup: hotel, line: { color: colors[hotel], width: 2, dash: 'dash' }, marker: { size: 8, symbol: 'square' }, hovertemplate: `${hotel} · Ajustado<br>%{x}: %{y:.2f} €<extra></extra>` }
    ]);
    Plotly.react('chartSeasonal', traces, { ...copy(baseLayout), yaxis: { ...baseLayout.yaxis, title: 'ADR estimado (€)' }, xaxis: { ...baseLayout.xaxis, type: 'category' } }, plotConfig);
    const changeTraces = [
      { x: ['Resort Hotel', 'City Hotel'], y: [164.07, 32.79], type: 'bar', name: 'Sin ajustar', marker: { color: ['#d87932', '#3279b7'] }, text: [fmt(164.07, 2) + '%', fmt(32.79, 2) + '%'], textposition: 'outside', cliponaxis: false, hovertemplate: '%{x}<br>Sin ajustar: %{y:.2f}%<extra></extra>' },
      { x: ['Resort Hotel', 'City Hotel'], y: [147.37, 28.07], type: 'bar', name: 'Ajustado', marker: { color: ['#f1b27e', '#95c1e3'] }, text: [fmt(147.37, 2) + '%', fmt(28.07, 2) + '%'], textposition: 'outside', cliponaxis: false, hovertemplate: '%{x}<br>Ajustado: %{y:.2f}%<extra></extra>' }
    ];
    Plotly.react('chartSeasonalChange', changeTraces, { ...copy(baseLayout), barmode: 'group', margin: { ...baseLayout.margin, t: 34 }, yaxis: { ...baseLayout.yaxis, title: 'Subida estimada (%)', range: [0, 190], ticksuffix: '%' }, xaxis: { ...baseLayout.xaxis, type: 'category' } }, plotConfig);
  }

  function renderCountries(d) { const h = el('countryHotel').value; const s = d.countries[h]; const traces = s.labels.map((label, i) => ({ x: monthLabels, y: Array.from({ length: 12 }, (_, m) => s.series[String(m + 1)][i]), type: 'scatter', mode: 'lines', stackgroup: 'one', name: label, line: { color: hotelShades[h][i] }, hovertemplate: `${label}<br>%{x}: %{y:.1f}%<extra></extra>` })); Plotly.react('chartCountries', traces, { ...copy(baseLayout), yaxis: { ...baseLayout.yaxis, title: '% de reservas', range: [0, 100] } }, plotConfig); }
  function renderDuration(d) {
    const hotel = el('durationHotel').value;
    const view = el('durationView').value;
    const summary = d.duration[hotel];
    const traces = summary.labels.map((label, index) => {
      const values = view === 'counts'
        ? Array.from({ length: 12 }, (_, month) => summary.counts[String(month + 1)][index])
        : summary.adr[label];
      return {
        x: monthLabels,
        y: values,
        customdata: summary.n,
        type: 'scatter',
        mode: 'lines+markers',
        name: `${label} noches`,
        line: { color: hotelShades[hotel][index], width: 2 },
        marker: { color: hotelShades[hotel][index], size: 5 },
        connectgaps: false,
        hovertemplate: view === 'counts'
          ? `${label} noches<br>%{x}: %{y:,} reservas<br>Total de reservas del mes: %{customdata:,}<extra></extra>`
          : `${label} noches<br>%{x}: %{y:.1f} €<br>Total de reservas del mes: %{customdata:,}<extra></extra>`
      };
    });
    const axisTitle = view === 'counts' ? 'Número de reservas (N)' : 'ADR mediano (€)';
    Plotly.react('chartDuration', traces, { ...copy(baseLayout), yaxis: { ...baseLayout.yaxis, title: axisTitle } }, plotConfig);
  }
  function renderMonthlyCategories(d, dataKey, hotel, view, chartId) {
    const summary = d[dataKey][hotel];
    const lineDashes = ['solid', 'dash', 'dot', 'dashdot', 'longdash'];
    const markerSymbols = ['circle', 'square', 'diamond', 'triangle-up', 'cross'];
    const traces = summary.labels.map((label, i) => ({
      x: monthLabels,
      y: Array.from({ length: 12 }, (_, m) => {
        const monthData = view === 'counts' ? summary.counts : view === 'adr' ? summary.adr : summary.series;
        return monthData[String(m + 1)][i];
      }),
      type: 'scatter', mode: 'lines+markers', name: label,
      line: { color: hotelShades[hotel][i], width: 2.6, dash: lineDashes[i % lineDashes.length] },
      marker: { color: hotelShades[hotel][i], size: 7, symbol: markerSymbols[i % markerSymbols.length], line: { color: '#fff', width: 0.7 } },
      customdata: summary.n,
      hovertemplate: view === 'counts'
        ? `${label}<br>%{x}: %{y:,} reservas<br>Total de observaciones del mes: %{customdata:,}<extra></extra>`
        : view === 'adr'
          ? `${label}<br>%{x}: %{y:.1f} €<br>Total de observaciones del mes: %{customdata:,}<extra></extra>`
          : `${label}<br>%{x}: %{y:.1f}%<br>Total de observaciones del mes: %{customdata:,}<extra></extra>`
    }));
    const axisTitle = view === 'counts' ? 'Número de observaciones (N)' : view === 'adr' ? 'ADR mediano (€)' : 'Reservas (%)';
    Plotly.react(chartId, traces, { ...copy(baseLayout), yaxis: { ...baseLayout.yaxis, title: axisTitle, ...(view === 'composition' ? { range: [0, 100] } : { rangemode: 'tozero' }) } }, plotConfig);
  }
  function renderTypes(d) { renderMonthlyCategories(d, 'trips', el('typeHotel').value, el('typeView').value, 'chartTypes'); }
  function renderProfiles(d) { renderMonthlyCategories(d, 'profiles', el('profileHotel').value, el('profileView').value, 'chartProfiles'); }
  function bindControls(d) {
    el('activityHotel').addEventListener('change', () => renderHotelActivity(d));
    el('occupancyTimeHotel').addEventListener('change', () => renderNightlyOccupancy(d));
    el('occupancyHotel').addEventListener('change', () => renderDemand(d));
    el('countryHotel').addEventListener('change', () => renderCountries(d));
    el('durationHotel').addEventListener('change', () => renderDuration(d));
    el('durationView').addEventListener('change', () => renderDuration(d));
    el('typeHotel').addEventListener('change', () => renderTypes(d));
    el('typeView').addEventListener('change', () => renderTypes(d));
    el('profileHotel').addEventListener('change', () => renderProfiles(d));
    el('profileView').addEventListener('change', () => renderProfiles(d));
  }

  function bindNav() {
    const nav = el('chapterNav'), button = el('menuButton');
    button.addEventListener('click', () => nav.classList.toggle('open'));
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => nav.classList.remove('open')));
    document.addEventListener('click', event => { if (!nav.contains(event.target) && !button.contains(event.target)) nav.classList.remove('open'); });
    addEventListener('scroll', () => { nav.classList.remove('open'); }, { passive: true });
    const sections = [...document.querySelectorAll('[data-chapter]')];
    const links = [...nav.querySelectorAll('.nav-link')];
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
    }), { rootMargin: '-30% 0px -55% 0px' });
    sections.forEach(section => observer.observe(section));
    const updateProgress = () => { const max = document.documentElement.scrollHeight - innerHeight; el('progressBar').style.width = `${max > 0 ? scrollY / max * 100 : 0}%`; };
    addEventListener('scroll', updateProgress, { passive: true }); updateProgress();
  }

  const applyHotelTextColors = () => { colorHotelReferences(); colorKeyIdeas(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyHotelTextColors, { once: true });
  else applyHotelTextColors();
  if (window.Plotly) start();
  else document.addEventListener('DOMContentLoaded', () => window.Plotly ? start() : console.error('Plotly no está disponible'));
})();
