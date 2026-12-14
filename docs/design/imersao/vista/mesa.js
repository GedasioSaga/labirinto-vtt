/* Uma mesa pequena de mentira: planta em letras, paredes, visão da ficha, o que já foi visto, câmera e fichas. */
(function () {
  'use strict';

  const { tela, piso, movel, limitar, clarear, escurecer } = window.Arte;
  const T = 64; // px de arte por quadrado
  const M = 1; // quadrados de folga em volta da planta
  const PAREDE = 'parede';
  const PARAPEITO = 'parapeito';
  const JANELA = 'janela'; // deixa ver, não deixa passar
  const BEIRA = 'beira';

  /**
   * `linhas`: cada letra é uma sala; espaço é o lado de fora; 'o' é buraco e 'v' é vão (os dois deixam ver para baixo).
   * `sacadas`: letras sem parede para fora, só parapeito. `juntas`: pares de letras sem parede entre si.
   * `janelas`: trechos da parede que deixam ver. `muros`: parede no meio de uma sala.
   */
  function planta(def) {
    const h = def.linhas.length;
    const w = Math.max(...def.linhas.map((l) => l.length));
    const em = (x, y) => (def.linhas[y] && def.linhas[y][x]) || ' ';
    const sacadas = new Set(def.sacadas || '');
    const juntas = new Set((def.juntas || []).flatMap((p) => [p, p[1] + p[0]]));
    const portas = def.portas || [];
    const chaves = (lista) => new Set((lista || []).map((t) => t.x + ',' + t.y + ',' + t.lado));
    const janelas = chaves(def.janelas);
    const muros = chaves(def.muros);
    const portaEm = (x, y, lado) => portas.find((p) => p.x === x && p.y === y && p.lado === lado);
    const aberto = (c) => c === 'o' || c === 'v';
    const pisavel = (x, y) => { const c = em(x, y); return c !== ' ' && !aberto(c); };

    const tipoEntre = (a, b) => {
      if (a === b || juntas.has(a + b)) return null;
      if (a === 'o' || b === 'o') return (a === ' ' || b === ' ') ? PAREDE : BEIRA;
      if (a === 'v' || b === 'v') return (a === ' ' || b === ' ') ? PAREDE : PARAPEITO;
      if (a === ' ' || b === ' ') return sacadas.has(a === ' ' ? b : a) ? PARAPEITO : PAREDE;
      return PAREDE;
    };
    const tipoEm = (x, y, lado) => {
      const chave = x + ',' + y + ',' + lado;
      if (muros.has(chave)) return PAREDE;
      const tipo = lado === 'd' ? tipoEntre(em(x, y), em(x + 1, y)) : tipoEntre(em(x, y), em(x, y + 1));
      return tipo === PAREDE && janelas.has(chave) ? JANELA : tipo;
    };

    const trechos = [];
    const bloqueio = new Map();
    const junta = (lista) => {
      for (const s of lista) {
        const ant = trechos[trechos.length - 1];
        if (ant && ant.tipo === s.tipo && ant.sala === s.sala && ant.x2 === s.x1 && ant.y2 === s.y1 && (ant.x1 === ant.x2) === (s.x1 === s.x2)) { ant.x2 = s.x2; ant.y2 = s.y2; } else trechos.push({ ...s });
      }
    };
    for (let y = -1; y < h; y += 1) {
      const fila = [];
      for (let x = 0; x < w; x += 1) {
        const tipo = tipoEm(x, y, 'b');
        if (tipo) bloqueio.set(x + ',' + y + ',b', tipo);
        if (tipo && !portaEm(x, y, 'b')) fila.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1, tipo, sala: em(x, y) + em(x, y + 1) });
      }
      junta(fila);
    }
    for (let x = -1; x < w; x += 1) {
      const fila = [];
      for (let y = 0; y < h; y += 1) {
        const tipo = tipoEm(x, y, 'd');
        if (tipo) bloqueio.set(x + ',' + y + ',d', tipo);
        if (tipo && !portaEm(x, y, 'd')) fila.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1, tipo, sala: em(x, y) + em(x + 1, y) });
      }
      junta(fila);
    }
    const trechoDaPorta = (p) => (p.lado === 'd' ? { x1: p.x + 1, y1: p.y, x2: p.x + 1, y2: p.y + 1 } : { x1: p.x, y1: p.y + 1, x2: p.x + 1, y2: p.y + 1 });

    const m = { def, w, h, em, pisavel, trechos, portas, trechoDaPorta, sacadas };
    m.seguraVista = () => [...trechos.filter((s) => s.tipo === PAREDE), ...portas.filter((p) => !p.aberta).map(trechoDaPorta)];
    m.passa = (x1, y1, x2, y2) => {
      if (!pisavel(x2, y2)) return false;
      const [x, y, lado] = x1 !== x2 ? [Math.min(x1, x2), y1, 'd'] : [x1, Math.min(y1, y2), 'b'];
      const porta = portaEm(x, y, lado);
      return porta ? porta.aberta : !bloqueio.has(x + ',' + y + ',' + lado);
    };
    return m;
  }

  /** Caminho pelos quadrados, sem atravessar parede, parapeito nem porta fechada. */
  function caminho(m, de, ate) {
    const ini = [Math.floor(de.x), Math.floor(de.y)];
    const fim = [Math.floor(ate.x), Math.floor(ate.y)];
    if (!m.pisavel(fim[0], fim[1])) return null;
    const chave = (c) => c[0] + ',' + c[1];
    const veio = new Map([[chave(ini), null]]);
    const fila = [ini];
    while (fila.length) {
      const c = fila.shift();
      if (c[0] === fim[0] && c[1] === fim[1]) {
        const volta = [];
        for (let k = c; k; k = veio.get(chave(k))) volta.unshift({ x: k[0] + 0.5, y: k[1] + 0.5 });
        return volta.slice(1);
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const n = [c[0] + dx, c[1] + dy];
        if (veio.has(chave(n))) continue;
        const reto = dx === 0 || dy === 0;
        const pode = reto ? m.passa(c[0], c[1], n[0], n[1])
          : m.passa(c[0], c[1], n[0], c[1]) && m.passa(n[0], c[1], n[0], n[1]) && m.passa(c[0], c[1], c[0], n[1]) && m.passa(c[0], n[1], n[0], n[1]);
        if (pode) { veio.set(chave(n), c); fila.push(n); }
      }
    }
    return null;
  }

  /** Tudo o que a ficha enxerga a partir de um ponto, como polígono (em quadrados). */
  function visao(m, olho, longe = 60) {
    const segs = m.seguraVista().concat([
      { x1: -longe, y1: -longe, x2: longe, y2: -longe }, { x1: longe, y1: -longe, x2: longe, y2: longe },
      { x1: longe, y1: longe, x2: -longe, y2: longe }, { x1: -longe, y1: longe, x2: -longe, y2: -longe },
    ]);
    const angulos = [];
    for (const s of segs) {
      for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
        const a = Math.atan2(y - olho.y, x - olho.x);
        angulos.push(a - 0.0004, a, a + 0.0004);
      }
    }
    angulos.sort((a, b) => a - b);
    const pontos = [];
    for (const a of angulos) {
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      let menor = Infinity;
      for (const s of segs) {
        const ex = s.x2 - s.x1;
        const ey = s.y2 - s.y1;
        const det = dx * ey - dy * ex;
        if (Math.abs(det) < 1e-9) continue;
        const t = ((s.x1 - olho.x) * ey - (s.y1 - olho.y) * ex) / det;
        const u = ((s.x1 - olho.x) * dy - (s.y1 - olho.y) * dx) / det;
        if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < menor) menor = t;
      }
      if (menor < Infinity) pontos.push([olho.x + dx * menor, olho.y + dy * menor]);
    }
    return pontos;
  }

  function dentro(pontos, x, y) {
    let sim = false;
    for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i, i += 1) {
      const [xi, yi] = pontos[i];
      const [xj, yj] = pontos[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) sim = !sim;
    }
    return sim;
  }

  function trilha(ctx, pontos) {
    ctx.beginPath();
    pontos.forEach(([x, y], i) => ctx[i === 0 ? 'moveTo' : 'lineTo'](x, y));
    ctx.closePath();
  }

  /** Só os quadrados de piso que passam no filtro, como caminho (em px de arte). */
  function trilhaDoChao(ctx, m, serve = () => true) {
    ctx.beginPath();
    for (let y = 0; y < m.h; y += 1) for (let x = 0; x < m.w; x += 1) if (m.em(x, y) !== ' ' && serve(m.em(x, y))) ctx.rect(x * T, y * T, T, T);
  }

  /** Pinta a planta inteira num canvas, com uma folga em volta. `esconder`: letras de sala que não entram no desenho. */
  function pintar(m, { esconder = '', semPortas = false } = {}) {
    const c = tela((m.w + M * 2) * T, (m.h + M * 2) * T);
    const ctx = c.getContext('2d');
    const some = new Set(esconder);
    ctx.translate(M * T, M * T);
    const letras = [...new Set(m.def.linhas.join(''))].filter((l) => l !== ' ' && l !== 'o' && l !== 'v' && !some.has(l));
    letras.forEach((l, i) => {
      const folha = tela(m.w * T, m.h * T);
      const f = folha.getContext('2d');
      piso(f, m.def.pisos[l], folha.width, folha.height, 7 + i * 13 + (m.def.semente || 0));
      ctx.save();
      trilhaDoChao(ctx, m, (k) => k === l || (k === 'o' && l === m.def.chaoDoBuraco));
      ctx.clip();
      ctx.drawImage(folha, 0, 0);
      ctx.restore();
    });
    const temLado = (s) => ![...s.sala].every((k) => k === ' ' || some.has(k));
    const some2 = (s) => [...s.sala].some((k) => some.has(k));
    const visiveis = m.trechos.filter(temLado);
    const linha = (lista, cor, largura, dx = 0, dy = 0) => {
      ctx.strokeStyle = cor;
      ctx.lineWidth = largura;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const s of lista) { ctx.moveTo(s.x1 * T + dx, s.y1 * T + dy); ctx.lineTo(s.x2 * T + dx, s.y2 * T + dy); }
      ctx.stroke();
    };
    const emL = (s) => { const t = m.trechoDaPorta(s); const outro = s.lado === 'd' ? m.em(s.x + 1, s.y) : m.em(s.x, s.y + 1); return { ...t, sala: m.em(s.x, s.y) + outro }; };
    const portasFalsas = m.portas.filter((p) => some2(emL(p))).map(emL);
    const paredes = visiveis.filter((s) => s.tipo === PAREDE).concat(portasFalsas);

    // sombra das paredes no chão
    ctx.save();
    trilhaDoChao(ctx, m, (k) => !some.has(k) && k !== 'o' && k !== 'v');
    ctx.clip();
    ctx.filter = 'blur(7px)';
    linha(paredes, 'rgba(12,8,8,.62)', 22, 4, 7);
    ctx.filter = 'none';
    ctx.strokeStyle = 'rgba(20,14,10,.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < m.w; x += 1) { ctx.moveTo(x * T, 0); ctx.lineTo(x * T, m.h * T); }
    for (let y = 1; y < m.h; y += 1) { ctx.moveTo(0, y * T); ctx.lineTo(m.w * T, y * T); }
    ctx.stroke();
    for (const o of m.def.moveis || []) if (!some.has(m.em(Math.floor(o.x), Math.floor(o.y)))) movel(ctx, o, T);
    ctx.restore();

    linha(paredes, '#322b29', 13);
    linha(paredes, '#766b60', 8.5);
    linha(paredes, 'rgba(255,240,214,.2)', 2.4, -1.4, -1.8);

    const janelas = visiveis.filter((s) => s.tipo === JANELA);
    linha(janelas, '#322b29', 13);
    linha(janelas, '#b9dbe0', 8);
    linha(janelas, '#46565c', 2.6);

    const parapeitos = visiveis.filter((s) => s.tipo === PARAPEITO);
    linha(parapeitos, 'rgba(10,8,8,.4)', 7, 3, 4);
    linha(parapeitos, '#3d342c', 8);
    linha(parapeitos, '#c2ab82', 4);
    for (const s of parapeitos) {
      const n = Math.max(1, Math.round(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)));
      for (let k = 0; k <= n; k += 1) {
        const x = (s.x1 + ((s.x2 - s.x1) * k) / n) * T;
        const y = (s.y1 + ((s.y2 - s.y1) * k) / n) * T;
        ctx.fillStyle = '#3d342c'; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#dac59b'; ctx.beginPath(); ctx.arc(x - 0.8, y - 1, 5, 0, 7); ctx.fill();
      }
    }
    if (!semPortas) for (const p of m.portas) if (!some2(emL(p))) porta(ctx, m, p);
    return c;
  }

  /** A mesma planta com as portas por cima. `estado` diz como cada uma está para quem olha: aberta, fechada ou sem sinal dela (null). */
  function comPortas(base, m, estado) {
    const c = tela(base.width, base.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(base, 0, 0);
    ctx.translate(M * T, M * T);
    for (const p of m.portas) { const aberta = estado(p); if (aberta !== null) porta(ctx, m, { ...p, aberta }); }
    return c;
  }

  /** A porta em que se clicou, se o clique caiu perto dela. */
  function portaPerto(m, x, y, alcance = 0.34) {
    return m.portas.find((p) => {
      const s = m.trechoDaPorta(p);
      const px = limitar(x, Math.min(s.x1, s.x2), Math.max(s.x1, s.x2));
      const py = limitar(y, Math.min(s.y1, s.y2), Math.max(s.y1, s.y2));
      return Math.hypot(x - px, y - py) < alcance;
    });
  }
  /** Os dois quadrados que a porta separa. */
  const ladosDaPorta = (p) => [{ x: p.x + 0.5, y: p.y + 0.5 }, p.lado === 'd' ? { x: p.x + 1.5, y: p.y + 0.5 } : { x: p.x + 0.5, y: p.y + 1.5 }];

  function porta(ctx, m, p) {
    const s = m.trechoDaPorta(p);
    ctx.save();
    ctx.translate(s.x1 * T, s.y1 * T);
    if (p.lado === 'd') ctx.rotate(Math.PI / 2);
    if (p.aberta) ctx.rotate(p.lado === 'd' ? 1.25 : -1.25);
    ctx.fillStyle = 'rgba(10,8,8,.35)';
    ctx.fillRect(4, -2, T - 6, 12);
    ctx.fillStyle = p.secreta ? '#a08a70' : '#efe2c0';
    ctx.beginPath();
    ctx.roundRect(3, -6, T - 6, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#6b5233';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#b8863c';
    ctx.beginPath();
    ctx.arc(T - 13, 0, 3, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  const umPonto = tela(1, 1).getContext('2d', { willReadFrequently: true });
  /** O que o jogador já viu: um canvas baixo que só cresce. `folga`: quantos quadrados em volta da planta ele alcança. */
  function memoria(m, { escala = 32, folga = 4, contorno = 0.2 } = {}) {
    const c = tela((m.w + folga * 2) * escala, (m.h + folga * 2) * escala);
    const ctx = c.getContext('2d');
    ctx.setTransform(escala, 0, 0, escala, folga * escala, folga * escala);
    const chao = new Set();
    return {
      canvas: c, folga, escala, versao: 0, chao,
      /** `dela`: a planta como o jogador a tem. Quadrado que não existe nela não entra na lembrança. */
      ver(pontos, dela = m) {
        ctx.fillStyle = '#fff';
        trilha(ctx, pontos);
        ctx.fill();
        // a parede inteira, e não só a metade de cá
        if (contorno) { ctx.strokeStyle = '#fff'; ctx.lineWidth = contorno; ctx.stroke(); }
        for (let y = 0; y < m.h; y += 1) for (let x = 0; x < m.w; x += 1) if (dela.em(x, y) !== ' ' && !chao.has(x + ',' + y) && dentro(pontos, x + 0.5, y + 0.5)) chao.add(x + ',' + y);
        this.versao += 1;
      },
      /** Este ponto já foi visto? */
      viu(x, y) {
        const px = Math.floor((x + folga) * escala);
        const py = Math.floor((y + folga) * escala);
        umPonto.clearRect(0, 0, 1, 1);
        umPonto.drawImage(c, px, py, 1, 1, 0, 0, 1, 1);
        return umPonto.getImageData(0, 0, 1, 1).data[3] > 127;
      },
      /** Apaga um pedaço: o que se lembrava dali era outra coisa. */
      tirar(x0, y0, x1, y1) {
        ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
        for (let y = Math.floor(y0); y < y1; y += 1) for (let x = Math.floor(x0); x < x1; x += 1) if (x + 0.5 > x0 && y + 0.5 > y0 && x + 0.5 < x1 && y + 0.5 < y1) chao.delete(x + ',' + y);
        this.versao += 1;
      },
      esquecer() {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.restore();
        chao.clear();
        this.versao += 1;
      },
    };
  }

  const camera = (x, y, z) => ({ x, y, z });
  const paraTela = (cam, t, x, y) => [(x - cam.x) * cam.z + t.w / 2, (y - cam.y) * cam.z + t.h / 2];
  const paraMapa = (cam, t, px, py) => [(px - t.w / 2) / cam.z + cam.x, (py - t.h / 2) / cam.z + cam.y];
  /** Prepara o ctx para desenhar em quadrados do mapa. */
  function noMapa(ctx, cam, t) {
    const k = cam.z * t.dpr;
    ctx.setTransform(k, 0, 0, k, (t.w / 2 - cam.x * cam.z) * t.dpr, (t.h / 2 - cam.y * cam.z) * t.dpr);
  }
  const naTela = (ctx, t) => ctx.setTransform(t.dpr, 0, 0, t.dpr, 0, 0);
  /** Começa o quadro: a tela inteira de uma cor só, até a última coluna de pontos. */
  function limpar({ ctx, canvas }, cor) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = cor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function colar(ctx, img) { ctx.drawImage(img, -M, -M, img.width / T, img.height / T); }

  const camadas = new WeakMap();
  /** O andar como o jogador tem: à vista, inteiro; já visto, apagado; o resto nem entra no desenho. */
  function comMemoria(ctx, t, cam, img, mem, vista) {
    let folha = camadas.get(t.canvas);
    if (!folha || folha.width !== t.canvas.width || folha.height !== t.canvas.height) { folha = tela(t.canvas.width, t.canvas.height); camadas.set(t.canvas, folha); }
    const c = folha.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, folha.width, folha.height);
    noMapa(c, cam, t);
    c.filter = 'brightness(.42) saturate(.6)';
    colar(c, img);
    c.filter = 'none';
    c.save();
    trilha(c, vista);
    c.clip();
    colar(c, img);
    c.restore();
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(mem.canvas, -mem.folga, -mem.folga, mem.canvas.width / mem.escala, mem.canvas.height / mem.escala);
    c.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(folha, 0, 0);
    naTela(ctx, t);
  }

  /** Enquadra a planta no espaço livre (em px de tela). */
  function enquadrar(m, t, livre, teto = 72) {
    const w = t.w - livre.esq - livre.dir;
    const h = t.h - livre.cima - livre.baixo;
    const z = Math.min(teto, w / (m.w + 1.4), h / (m.h + 1.4));
    return camera(m.w / 2 - ((livre.esq - livre.dir) / 2) / z, m.h / 2 - ((livre.cima - livre.baixo) / 2) / z, z);
  }

  const FICHAS = {
    bia: { nome: 'Bia', cor: '#4f8fc7' },
    caio: { nome: 'Caio', cor: '#c98a3d' },
    nina: { nome: 'Nina', cor: '#6aa56f' },
    guarda: { nome: 'Guarda', cor: '#b0574d' },
    espiao: { nome: 'Espião', cor: '#7d67a3' },
  };

  function ficha(ctx, cam, t, f, { apagada = false, semNome = false, anel = '#ffffff' } = {}) {
    const [x, y] = paraTela(cam, t, f.x, f.y);
    const r = cam.z * 0.36;
    const { nome, cor } = FICHAS[f.id];
    ctx.save();
    ctx.globalAlpha = apagada ? 0.5 : 1;
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.1, y + r * 0.18, r * 1.06, r, 0, 0, 7); ctx.fill();
    ctx.fillStyle = cor;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = Math.max(1.6, r * 0.13);
    ctx.strokeStyle = anel;
    if (apagada) ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.96)';
    ctx.font = '600 ' + Math.round(r * 1.02) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nome[0], x, y + r * 0.05);
    if (!semNome && cam.z > 24) {
      ctx.font = '600 ' + Math.round(Math.max(11, Math.min(13, cam.z * 0.24))) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = 'rgba(10,8,8,.82)';
      ctx.strokeText(nome, x, y + r + 14);
      ctx.fillStyle = '#f6f2e8';
      ctx.fillText(nome, x, y + r + 14);
    }
    ctx.restore();
  }

  /**
   * Arrastar o mapa, arrastar ficha, clicar e dar zoom. Os retornos dizem o que aconteceu; quem chama decide.
   * `pegar(x, y)` devolve { mover(dx, dy), soltar() } quando há outra coisa para arrastar naquele ponto.
   */
  function mexer(t, cam, { fichas = () => [], pegar = () => null, aoClicar, aoArrastar, aoSoltar, aoMexer, min = 24, max = 110 }) {
    let gesto = null;
    const ponto = (e) => { const b = t.canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    t.canvas.addEventListener('pointerdown', (e) => {
      if (gesto || e.button !== 0) return;
      const p = ponto(e);
      const [x, y] = paraMapa(cam(), t, p[0], p[1]);
      const f = fichas().find((k) => Math.hypot(k.x - x, k.y - y) < 0.5);
      gesto = { id: e.pointerId, ini: p, ultimo: p, f, coisa: f ? null : pegar(x, y), de: [x, y], andou: false };
      t.canvas.setPointerCapture(e.pointerId);
    });
    t.canvas.addEventListener('pointermove', (e) => {
      const p = ponto(e);
      if (!gesto || e.pointerId !== gesto.id) {
        const [x, y] = paraMapa(cam(), t, p[0], p[1]);
        t.canvas.style.cursor = fichas().some((k) => Math.hypot(k.x - x, k.y - y) < 0.5) ? 'grab' : pegar(x, y) ? 'move' : 'default';
        return;
      }
      if (!gesto.andou && Math.hypot(p[0] - gesto.ini[0], p[1] - gesto.ini[1]) < 5) return;
      gesto.andou = true;
      t.canvas.style.cursor = 'grabbing';
      if (gesto.f && aoArrastar) aoArrastar(gesto.f, ...paraMapa(cam(), t, p[0], p[1]));
      else if (gesto.coisa) { const [x, y] = paraMapa(cam(), t, p[0], p[1]); t.canvas.style.cursor = 'move'; gesto.coisa.mover(x - gesto.de[0], y - gesto.de[1]); }
      else { const c = cam(); c.x -= (p[0] - gesto.ultimo[0]) / c.z; c.y -= (p[1] - gesto.ultimo[1]) / c.z; c.solta = true; aoMexer(); }
      gesto.ultimo = p;
    });
    const fim = (e) => {
      if (!gesto || e.pointerId !== gesto.id) return;
      const g = gesto;
      gesto = null;
      t.canvas.style.cursor = 'default';
      const p = ponto(e);
      const alvo = paraMapa(cam(), t, p[0], p[1]);
      if (g.f && g.andou && aoSoltar) aoSoltar(g.f, ...alvo);
      else if (g.coisa && g.andou) g.coisa.soltar();
      else if (!g.andou && aoClicar && e.type === 'pointerup') aoClicar(...alvo, g.f);
    };
    t.canvas.addEventListener('pointerup', fim);
    t.canvas.addEventListener('pointercancel', fim);
    t.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = ponto(e);
      const c = cam();
      const [x, y] = paraMapa(c, t, p[0], p[1]);
      c.z = Math.max(min, Math.min(max, c.z * Math.exp(-e.deltaY * 0.0012)));
      c.x = x - (p[0] - t.w / 2) / c.z;
      c.y = y - (p[1] - t.h / 2) / c.z;
      c.solta = true;
      aoMexer();
    }, { passive: false });
  }

  /** Move uma ficha pelo caminho, quadrado a quadrado. Com menos movimento, ela aparece no lugar. */
  function andar(f, pontos, { velocidade = 5.2, passo, fim }) {
    f.rumo = (f.rumo || 0) + 1;
    const rumo = f.rumo;
    if (!pontos || !pontos.length) return;
    if (window.UI.Movimento.reduzido) {
      for (const p of pontos) { f.x = p.x; f.y = p.y; passo(); }
      if (fim) fim();
      return;
    }
    let i = 0;
    let antes = performance.now();
    const quadro = (agora) => {
      if (f.rumo !== rumo) return;
      let resto = Math.min(0.05, (agora - antes) / 1000) * velocidade;
      antes = agora;
      while (resto > 0 && i < pontos.length) {
        const dx = pontos[i].x - f.x;
        const dy = pontos[i].y - f.y;
        const d = Math.hypot(dx, dy);
        if (d <= resto) { f.x = pontos[i].x; f.y = pontos[i].y; resto -= d; i += 1; } else { f.x += (dx / d) * resto; f.y += (dy / d) * resto; resto = 0; }
      }
      passo();
      if (i < pontos.length) requestAnimationFrame(quadro);
      else if (fim) fim();
    };
    requestAnimationFrame(quadro);
  }

  window.Mesa = {
    T, M, PAREDE, PARAPEITO, JANELA, BEIRA, FICHAS, planta, pintar, comPortas, portaPerto, ladosDaPorta, caminho, visao, dentro, trilha, memoria, camera, paraTela, paraMapa, noMapa, naTela, limpar,
    colar, comMemoria, enquadrar, ficha, mexer, andar, clarear, escurecer,
  };
})();
