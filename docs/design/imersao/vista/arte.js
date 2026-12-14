/* Toda a arte do protótipo é desenhada aqui, na hora, por código: paisagens, retratos, chão, paredes e móveis. */
(function () {
  'use strict';

  function sorteio(semente) {
    let s = semente >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function tela(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = (a, b, v) => { const t = limitar((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const mistura = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a = 1) => 'rgba(' + c.map((v) => Math.round(limitar(v, 0, 255))).join(',') + ',' + a + ')';
  const clarear = (hex, t) => css(mistura(rgb(hex), [255, 250, 240], t));
  const escurecer = (hex, t) => css(mistura(rgb(hex), [14, 12, 16], t));

  /** Ruído macio de várias oitavas, sempre igual para a mesma semente. */
  function ruido(semente) {
    const r = sorteio(semente);
    const t = new Float32Array(65536);
    for (let i = 0; i < t.length; i += 1) t[i] = r();
    const um = (x, y) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      let fx = x - xi;
      let fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const l0 = (yi & 255) << 8;
      const l1 = ((yi + 1) & 255) << 8;
      const c0 = xi & 255;
      const c1 = (xi + 1) & 255;
      const a = t[l0 | c0] + (t[l0 | c1] - t[l0 | c0]) * fx;
      const b = t[l1 | c0] + (t[l1 | c1] - t[l1 | c0]) * fx;
      return a + (b - a) * fy;
    };
    return (x, y, oitavas = 5) => {
      let soma = 0;
      let peso = 0.5;
      let total = 0;
      for (let i = 0; i < oitavas; i += 1) {
        soma += um(x, y) * peso;
        total += peso;
        x = x * 2.03 + 17.3;
        y = y * 2.03 + 9.1;
        peso *= 0.5;
      }
      return soma / total;
    };
  }

  function porPonto(w, h, cor) {
    const c = tela(w, h);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    let i = 0;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const k = cor(x, y);
        img.data[i] = k[0];
        img.data[i + 1] = k[1];
        img.data[i + 2] = k[2];
        img.data[i + 3] = 255;
        i += 4;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function brilho(ctx, x, y, r, cor, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(cor, a));
    g.addColorStop(0.45, css(cor, a * 0.36));
    g.addColorStop(1, css(cor, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* ------------------------------------------------------------ as paisagens, vistas de cima */

  function ceuAlto() {
    const w = 1000;
    const h = 690;
    const n = ruido(11);
    const chao = ruido(29);
    const d = new Float32Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const torce = n(x / 210 + 40, y / 210, 2) * 1.5;
        d[y * w + x] = n(x / 118 + torce, y / 92 + torce * 0.6, 6);
      }
    }
    const em = (x, y) => d[limitar(y, 0, h - 1) * w + limitar(x, 0, w - 1)];
    const longe = rgb('#1f4258');
    const campo = rgb('#3f6a62');
    const seco = rgb('#6f7a5c');
    const agua = rgb('#7fb3cb');
    const nuvemSombra = rgb('#8aa1ba');
    const nuvemLuz = rgb('#f4f6f7');
    return porPonto(w, h, (x, y) => {
      const t = chao(x / 34, y / 34, 4);
      let c = mistura(longe, campo, suave(0.3, 0.68, t));
      c = mistura(c, seco, suave(0.58, 0.8, chao(x / 22 + 80, y / 30, 3)) * 0.5);
      const leito = h * 0.56 + 58 * Math.sin(x / 92) + 24 * Math.sin(x / 31 + 1);
      c = mistura(c, agua, 1 - suave(2.5, 6.5, Math.abs(y - leito)));
      c = mistura(c, longe, 0.34);
      c = mistura(c, rgb('#12283a'), suave(0.5, 0.68, em(x - 20, y - 26)) * 0.5);
      const v = em(x, y);
      const luz = limitar((v - em(x - 7, y - 9)) * 7 + 0.5, 0, 1);
      return mistura(c, mistura(nuvemSombra, nuvemLuz, luz), suave(0.5, 0.64, v) * 0.97);
    });
  }

  function marComNeblina() {
    const w = 1000;
    const h = 690;
    const n = ruido(53);
    const fundo = rgb('#123441');
    const raso = rgb('#2f6470');
    const crista = rgb('#b8d3d2');
    const nevoa = rgb('#a9b9bd');
    const c = porPonto(w, h, (x, y) => {
      const onda = n(x / 60 + n(x / 90, y / 60, 2) * 3, y / 15, 5);
      let k = mistura(fundo, raso, suave(0.3, 0.74, onda));
      k = mistura(k, crista, suave(0.68, 0.8, onda) * 0.5);
      return mistura(k, nevoa, suave(0.42, 0.78, n(x / 210 + 9, y / 120 + 31, 4)) * 0.74);
    });
    const ctx = c.getContext('2d');
    const r = sorteio(8);
    for (let i = 0; i < 12; i += 1) {
      const x = 40 + r() * (w - 80);
      const y = 40 + r() * (h - 80);
      const raio = 8 + r() * 17;
      brilho(ctx, x, y, raio * 2.1, [214, 230, 228], 0.5);
      mancha(ctx, x, y, raio, r, 0.34);
      ctx.fillStyle = '#27343a';
      ctx.fill();
      mancha(ctx, x - raio * 0.2, y - raio * 0.22, raio * 0.6, r, 0.34);
      ctx.fillStyle = '#4d5f64';
      ctx.fill();
    }
    return c;
  }

  function mancha(ctx, x, y, raio, r, solto) {
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const k = raio * (1 - solto / 2 + r() * solto);
      ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * k, y + Math.sin(a) * k * 0.86);
    }
    ctx.closePath();
  }

  function telhadosANoite() {
    const menor = 0.56;
    const c = tela(1500, 1040);
    const w = c.width / menor;
    const h = c.height / menor;
    const ctx = c.getContext('2d');
    ctx.scale(menor, menor);
    const r = sorteio(21);
    ctx.fillStyle = '#10151f';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.14);
    ctx.translate(-w / 2, -h / 2);
    const cores = ['#33455f', '#3b4b66', '#5a4448', '#664f46', '#37485a', '#46405a'];
    const luzes = [];
    let y = -170;
    let fila = 0;
    while (y < h + 170) {
      const altura = 64 + r() * 22;
      const rua = fila % 2 === 0 ? 12 : 44;
      let x = -190 + r() * 40;
      while (x < w + 190) {
        const largura = 48 + r() * 58;
        if (r() < 0.07) {
          for (let k = 0; k < 4; k += 1) {
            const ax = x + 8 + r() * (largura - 16);
            const ay = y + 10 + r() * (altura - 20);
            ctx.fillStyle = '#16261f';
            ctx.beginPath();
            ctx.arc(ax + 2, ay + 3, 14, 0, 7);
            ctx.fill();
            ctx.fillStyle = '#27423a';
            ctx.beginPath();
            ctx.arc(ax, ay, 12, 0, 7);
            ctx.fill();
          }
        } else {
          telhado(ctx, r, x, y, largura, altura, cores[Math.floor(r() * cores.length)]);
        }
        x += largura + (r() < 0.22 ? 22 : 4);
      }
      if (rua > 20) for (let x2 = -100 + r() * 90; x2 < w + 100; x2 += 130 + r() * 90) luzes.push([x2, y + altura + rua / 2]);
      y += altura + rua;
      fila += 1;
    }
    for (const [lx, ly] of luzes) {
      brilho(ctx, lx, ly, 92, [255, 170, 84], 0.46);
      ctx.fillStyle = '#ffe3ac';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.6, 0, 7);
      ctx.fill();
    }
    ctx.restore();
    return c;
  }

  function telhado(ctx, r, x, y, w, h, cor) {
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.fillRect(x + 5, y + 7, w, h);
    const deitado = w > h * 0.95;
    const claro = clarear(cor, 0.12 + r() * 0.06);
    const escuro = escurecer(cor, 0.36);
    if (deitado) {
      ctx.fillStyle = claro;
      ctx.fillRect(x, y, w, h / 2);
      ctx.fillStyle = escuro;
      ctx.fillRect(x, y + h / 2, w, h / 2);
    } else {
      ctx.fillStyle = claro;
      ctx.fillRect(x, y, w / 2, h);
      ctx.fillStyle = escuro;
      ctx.fillRect(x + w / 2, y, w / 2, h);
    }
    ctx.strokeStyle = 'rgba(8,10,16,.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (deitado) for (let k = 8; k < h; k += 8) { ctx.moveTo(x, y + k); ctx.lineTo(x + w, y + k); }
    else for (let k = 8; k < w; k += 8) { ctx.moveTo(x + k, y); ctx.lineTo(x + k, y + h); }
    ctx.stroke();
    ctx.strokeStyle = clarear(cor, 0.34);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (deitado) { ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); } else { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); }
    ctx.stroke();
    if (r() < 0.5) {
      const cx = x + 8 + r() * (w - 24);
      const cy = y + 6 + r() * (h * 0.3);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(cx + 2, cy + 3, 10, 9);
      ctx.fillStyle = '#5b5560';
      ctx.fillRect(cx, cy, 10, 9);
      ctx.fillStyle = '#1b1a20';
      ctx.fillRect(cx + 2.5, cy + 2.5, 5, 4);
    }
    if (r() < 0.3) {
      const jx = x + w * (0.25 + r() * 0.5);
      const jy = y + h * (0.62 + r() * 0.2);
      brilho(ctx, jx, jy, 26, [255, 196, 112], 0.55);
      ctx.fillStyle = '#ffdb98';
      ctx.fillRect(jx - 4, jy - 3, 8, 6);
    }
  }

  /* ------------------------------------------------------------ os retratos: um prédio de pé */

  const RETRATO_L = 640;
  const RETRATO_A = 1000;

  function poligono(ctx, pontos) {
    ctx.beginPath();
    pontos.forEach(([x, y], i) => ctx[i === 0 ? 'moveTo' : 'lineTo'](x, y));
    ctx.closePath();
  }

  function janelaAcesa(ctx, x, y, w, h, redonda) {
    brilho(ctx, x, y, Math.max(w, h) * 2.4, [255, 190, 104], 0.5);
    const desenha = (dx) => {
      ctx.beginPath();
      if (redonda) ctx.arc(x, y, w / 2 + dx, 0, 7);
      else {
        ctx.moveTo(x - w / 2 - dx, y + h / 2 + dx);
        ctx.lineTo(x - w / 2 - dx, y - h / 2 + w / 2);
        ctx.arc(x, y - h / 2 + w / 2, w / 2 + dx, Math.PI, 0);
        ctx.lineTo(x + w / 2 + dx, y + h / 2 + dx);
        ctx.closePath();
      }
    };
    desenha(4);
    ctx.fillStyle = '#77685c';
    ctx.fill();
    desenha(0);
    const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, '#ffe6ac');
    g.addColorStop(1, '#f3a64f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#7b5a3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - h / 2 + 1);
    ctx.lineTo(x, y + h / 2);
    ctx.moveTo(x - w / 2, y + 1);
    ctx.lineTo(x + w / 2, y + 1);
    ctx.stroke();
  }

  function farol() {
    const c = tela(RETRATO_L, RETRATO_A);
    const ctx = c.getContext('2d');
    const r = sorteio(5);
    const ceu = ctx.createLinearGradient(0, 0, 0, 760);
    ceu.addColorStop(0, '#1b2946');
    ceu.addColorStop(0.42, '#4b5b80');
    ceu.addColorStop(0.72, '#a1808a');
    ceu.addColorStop(0.92, '#e6a878');
    ceu.addColorStop(1, '#f2c592');
    ctx.fillStyle = ceu;
    ctx.fillRect(0, 0, 640, 760);
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = 'rgba(255,248,230,' + (0.2 + r() * 0.5) + ')';
      ctx.beginPath();
      ctx.arc(r() * 640, r() * 270, 0.6 + r() * 1.1, 0, 7);
      ctx.fill();
    }
    ctx.save();
    ctx.filter = 'blur(9px)';
    for (let i = 0; i < 26; i += 1) {
      const y = 330 + r() * 370;
      ctx.fillStyle = y > 560 ? 'rgba(255,206,160,.3)' : 'rgba(190,178,200,.2)';
      ctx.beginPath();
      ctx.ellipse(r() * 640, y, 70 + r() * 120, 5 + r() * 11, 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
    const mar = ctx.createLinearGradient(0, 742, 0, 1000);
    mar.addColorStop(0, '#8a7f8c');
    mar.addColorStop(0.16, '#43566d');
    mar.addColorStop(1, '#15222f');
    ctx.fillStyle = mar;
    ctx.fillRect(0, 742, 640, 258);
    ctx.lineCap = 'round';
    for (let i = 0; i < 130; i += 1) {
      const y = 750 + r() * r() * 250;
      ctx.strokeStyle = 'rgba(255,214,170,' + (0.05 + r() * 0.2) * (1 - (y - 750) / 320) + ')';
      ctx.lineWidth = 1 + (y - 750) / 140;
      const x = r() * 640;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14 + r() * 44, y);
      ctx.stroke();
    }

    // a pedra
    poligono(ctx, [[20, 1000], [48, 930], [92, 900], [118, 846], [176, 812], [214, 790], [430, 786], [482, 818], [520, 868], [574, 902], [604, 950], [628, 1000]]);
    const pedra = ctx.createLinearGradient(120, 780, 520, 1000);
    pedra.addColorStop(0, '#7d7368');
    pedra.addColorStop(0.5, '#544d4a');
    pedra.addColorStop(1, '#2d2b30');
    ctx.fillStyle = pedra;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 64; i += 1) {
      const x = r() * 640;
      const y = 786 + r() * 220;
      mancha(ctx, x, y, 14 + r() * 34, r, 0.7);
      ctx.fillStyle = x < 300 ? 'rgba(196,176,150,.1)' : 'rgba(16,14,20,.16)';
      ctx.fill();
    }
    ctx.fillStyle = '#5d7a52';
    for (let i = 0; i < 44; i += 1) { mancha(ctx, 190 + r() * 270, 786 + r() * 13, 6 + r() * 8, r, 0.6); ctx.fillStyle = r() < 0.5 ? '#5d7a52' : '#77905f'; ctx.fill(); }
    ctx.restore();

    // a gruta do porão
    brilho(ctx, 322, 936, 150, [120, 196, 214], 0.4);
    ctx.beginPath();
    ctx.moveTo(246, 1000);
    ctx.lineTo(246, 928);
    ctx.bezierCurveTo(252, 872, 392, 872, 398, 928);
    ctx.lineTo(398, 1000);
    ctx.closePath();
    const gruta = ctx.createLinearGradient(0, 880, 0, 1000);
    gruta.addColorStop(0, '#143039');
    gruta.addColorStop(1, '#4f97a5');
    ctx.fillStyle = gruta;
    ctx.fill();
    ctx.strokeStyle = '#8a7b6c';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#2a3136';
    ctx.lineWidth = 4;
    for (let x = 266; x < 396; x += 22) { ctx.beginPath(); ctx.moveTo(x, 892); ctx.lineTo(x, 1000); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(250, 940);
    ctx.lineTo(394, 940);
    ctx.stroke();

    // a luz da lanterna, atrás da torre
    for (const lado of [-1, 1]) {
      const g = ctx.createLinearGradient(322, 0, 322 + lado * 330, 0);
      g.addColorStop(0, 'rgba(255,224,150,.6)');
      g.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = g;
      poligono(ctx, [[322, 186], [322 + lado * 330, 110], [322 + lado * 330, 268], [322, 206]]);
      ctx.fill();
    }

    // o corpo da torre
    const meia = (y) => 60 + ((y - 280) / 530) * 42;
    poligono(ctx, [[322 - meia(280), 280], [322 + meia(280), 280], [322 + meia(812), 812], [322 - meia(812), 812]]);
    const corpo = ctx.createLinearGradient(220, 0, 424, 0);
    corpo.addColorStop(0, '#d9c9ae');
    corpo.addColorStop(0.3, '#f1e6cf');
    corpo.addColorStop(0.62, '#c9b59c');
    corpo.addColorStop(1, '#7d6b66');
    ctx.fillStyle = corpo;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (const [a, b] of [[388, 480], [584, 690]]) {
      const listra = ctx.createLinearGradient(220, 0, 424, 0);
      listra.addColorStop(0, '#a5473c');
      listra.addColorStop(0.32, '#c8604d');
      listra.addColorStop(1, '#61302f');
      ctx.fillStyle = listra;
      ctx.fillRect(200, a, 250, b - a);
    }
    ctx.strokeStyle = 'rgba(70,48,40,.16)';
    ctx.lineWidth = 1.4;
    for (let y = 292, k = 0; y < 812; y += 15, k += 1) {
      ctx.beginPath();
      ctx.moveTo(210, y);
      ctx.quadraticCurveTo(322, y + 9, 434, y);
      for (let x = 224 + (k % 2) * 15; x < 430; x += 30) { ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 18); }
      ctx.stroke();
    }
    ctx.restore();
    for (const y of [388, 482, 584, 692]) {
      ctx.strokeStyle = '#6b5a50';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(322 - meia(y) - 4, y);
      ctx.quadraticCurveTo(322, y + 11, 322 + meia(y) + 4, y);
      ctx.stroke();
      ctx.strokeStyle = '#e6d8bd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(322 - meia(y) - 4, y - 2);
      ctx.quadraticCurveTo(322, y + 9, 322 + meia(y) - 20, y - 1);
      ctx.stroke();
    }

    // cada andar com a sua janela, para se reconhecer de longe
    janelaAcesa(ctx, 294, 340, 17, 42);
    janelaAcesa(ctx, 322, 342, 17, 46);
    janelaAcesa(ctx, 350, 340, 17, 42);
    janelaAcesa(ctx, 322, 436, 44, 44, true);
    janelaAcesa(ctx, 286, 534, 24, 46);
    janelaAcesa(ctx, 354, 534, 24, 46);
    janelaAcesa(ctx, 322, 636, 30, 50);
    ctx.fillStyle = '#5a4234';
    ctx.fillRect(268, 664, 108, 9);
    ctx.strokeStyle = '#463229';
    ctx.lineWidth = 3;
    for (let x = 272; x < 376; x += 12) { ctx.beginPath(); ctx.moveTo(x, 648); ctx.lineTo(x, 666); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(268, 648);
    ctx.lineTo(376, 648);
    ctx.stroke();
    brilho(ctx, 322, 762, 92, [255, 186, 100], 0.4);
    ctx.fillStyle = '#6f5f54';
    ctx.beginPath();
    ctx.moveTo(288, 814);
    ctx.lineTo(288, 748);
    ctx.arc(322, 748, 34, Math.PI, 0);
    ctx.lineTo(356, 814);
    ctx.fill();
    ctx.fillStyle = '#7a4a2c';
    ctx.beginPath();
    ctx.moveTo(295, 814);
    ctx.lineTo(295, 750);
    ctx.arc(322, 750, 27, Math.PI, 0);
    ctx.lineTo(349, 814);
    ctx.fill();
    ctx.strokeStyle = '#4d2d1b';
    ctx.lineWidth = 2;
    for (const x of [308, 322, 336]) { ctx.beginPath(); ctx.moveTo(x, 728); ctx.lineTo(x, 814); ctx.stroke(); }
    ctx.fillStyle = '#e9c064';
    ctx.beginPath();
    ctx.arc(342, 780, 3.4, 0, 7);
    ctx.fill();
    for (const [k, l] of [[0, 46], [1, 58], [2, 70]]) { ctx.fillStyle = ['#a89a86', '#8e8172', '#75695e'][k]; ctx.fillRect(322 - l, 812 + k * 8, l * 2, 9); }
    for (const x of [268, 376]) { brilho(ctx, x, 738, 34, [255, 200, 120], 0.8); ctx.fillStyle = '#ffe9b4'; ctx.fillRect(x - 4, 732, 8, 12); }

    // a galeria e a lanterna
    ctx.fillStyle = '#5f5048';
    poligono(ctx, [[238, 262], [406, 262], [386, 288], [258, 288]]);
    ctx.fill();
    ctx.fillStyle = '#8c7a6a';
    ctx.fillRect(234, 254, 176, 11);
    ctx.strokeStyle = '#3d3538';
    ctx.lineWidth = 3;
    for (let x = 238; x <= 408; x += 14) { ctx.beginPath(); ctx.moveTo(x, 226); ctx.lineTo(x, 256); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(236, 226);
    ctx.lineTo(408, 226);
    ctx.stroke();
    brilho(ctx, 322, 196, 190, [255, 222, 146], 0.85);
    const vidro = ctx.createLinearGradient(0, 146, 0, 254);
    vidro.addColorStop(0, '#fff4cf');
    vidro.addColorStop(1, '#f7c266');
    ctx.fillStyle = vidro;
    ctx.fillRect(280, 148, 84, 106);
    ctx.strokeStyle = '#4c3f3c';
    ctx.lineWidth = 4;
    ctx.strokeRect(280, 148, 84, 106);
    for (const x of [301, 322, 343]) { ctx.beginPath(); ctx.moveTo(x, 148); ctx.lineTo(x, 254); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(280, 200);
    ctx.lineTo(364, 200);
    ctx.stroke();
    const cupula = ctx.createLinearGradient(264, 0, 380, 0);
    cupula.addColorStop(0, '#b4524a');
    cupula.addColorStop(0.35, '#cf6f5c');
    cupula.addColorStop(1, '#5c2b30');
    ctx.fillStyle = cupula;
    ctx.beginPath();
    ctx.moveTo(264, 150);
    ctx.quadraticCurveTo(284, 92, 322, 84);
    ctx.quadraticCurveTo(360, 92, 380, 150);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3d3538';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(322, 86);
    ctx.lineTo(322, 46);
    ctx.moveTo(306, 60);
    ctx.lineTo(344, 60);
    ctx.stroke();
    ctx.fillStyle = '#3d3538';
    poligono(ctx, [[344, 52], [358, 60], [344, 68]]);
    ctx.fill();
    return c;
  }

  function mina() {
    const c = tela(RETRATO_L, RETRATO_A);
    const ctx = c.getContext('2d');
    const r = sorteio(14);
    const ceu = ctx.createLinearGradient(0, 0, 0, 210);
    ceu.addColorStop(0, '#5b7a94');
    ceu.addColorStop(1, '#d8c9a8');
    ctx.fillStyle = ceu;
    ctx.fillRect(0, 0, 640, 220);
    poligono(ctx, [[0, 190], [90, 128], [170, 172], [270, 104], [390, 168], [500, 120], [640, 182], [640, 220], [0, 220]]);
    ctx.fillStyle = '#7f8f8c';
    ctx.fill();
    const camadas = [[196, '#7a5d43'], [340, '#6a5450'], [490, '#57505c'], [640, '#454d63'], [800, '#3a3f58'], [1000, '#2d2c44']];
    for (let k = 0; k < camadas.length - 1; k += 1) {
      const g = ctx.createLinearGradient(0, camadas[k][0], 0, camadas[k + 1][0]);
      g.addColorStop(0, camadas[k][1]);
      g.addColorStop(1, camadas[k + 1][1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, camadas[k][0], 640, camadas[k + 1][0] - camadas[k][0] + 1);
    }
    for (let i = 0; i < 280; i += 1) {
      mancha(ctx, r() * 640, 214 + r() * 790, 8 + r() * 30, r, 0.7);
      ctx.fillStyle = r() < 0.5 ? 'rgba(232,210,180,.055)' : 'rgba(10,8,14,.12)';
      ctx.fill();
    }
    ctx.fillStyle = '#6f8a52';
    ctx.beginPath();
    ctx.moveTo(0, 206);
    for (let x = 0; x <= 640; x += 20) ctx.lineTo(x, 196 + Math.sin(x / 33) * 4);
    ctx.lineTo(640, 214);
    ctx.lineTo(0, 214);
    ctx.fill();

    // o poço
    ctx.fillStyle = '#17131a';
    ctx.fillRect(292, 196, 56, 764);
    ctx.fillStyle = '#6d4f34';
    for (const x of [286, 348]) ctx.fillRect(x, 190, 7, 772);
    for (let y = 236; y < 950; y += 42) ctx.fillRect(292, y, 56, 4);
    ctx.strokeStyle = '#a9a39a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(320, 88);
    ctx.lineTo(320, 560);
    ctx.stroke();

    // as galerias, uma por andar, cada uma com a sua cara
    const galeria = (y, a, b, cor) => {
      ctx.beginPath();
      ctx.moveTo(a, y);
      ctx.lineTo(a, y - 52);
      ctx.quadraticCurveTo(a + 4, y - 72, a + 28, y - 72);
      ctx.lineTo(b - 28, y - 72);
      ctx.quadraticCurveTo(b - 4, y - 72, b, y - 52);
      ctx.lineTo(b, y);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, y - 72, 0, y);
      g.addColorStop(0, '#16121a');
      g.addColorStop(1, cor);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.fillStyle = '#7b5a3b';
      for (let x = a + 34; x < b - 12; x += 62) { if (x > 276 && x < 360) continue; ctx.fillRect(x, y - 68, 6, 68); ctx.fillRect(x - 14, y - 70, 34, 6); }
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.fillRect(a, y - 4, b - a, 4);
    };
    const lampiao = (x, y) => { brilho(ctx, x, y, 66, [255, 186, 96], 0.85); ctx.fillStyle = '#ffe3a4'; ctx.fillRect(x - 3, y - 5, 6, 9); };
    galeria(330, 110, 560, '#5f452f');
    galeria(474, 60, 470, '#54423a');
    galeria(620, 150, 600, '#26495a');
    galeria(772, 70, 540, '#3d355f');
    galeria(942, 130, 590, '#5c3226');
    lampiao(176, 282); lampiao(474, 282); lampiao(110, 424); lampiao(424, 424); lampiao(214, 572);
    for (const [x, t] of [[206, 24], [232, 24], [219, 24], [420, 30]]) { ctx.fillStyle = '#4d3522'; ctx.fillRect(x, 306 - (x === 219 ? 24 : 0), t, 24); ctx.strokeStyle = '#a5794e'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, 307 - (x === 219 ? 24 : 0), t - 2, 22); }
    ctx.strokeStyle = '#a7a199';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(62, 470); ctx.lineTo(288, 470); ctx.moveTo(352, 470); ctx.lineTo(466, 470); ctx.stroke();
    poligono(ctx, [[164, 440], [218, 440], [210, 464], [172, 464]]); ctx.fillStyle = '#6f7780'; ctx.fill();
    for (const x of [178, 204]) { ctx.beginPath(); ctx.arc(x, 466, 6, 0, 7); ctx.fillStyle = '#2d2b30'; ctx.fill(); }
    for (let i = 0; i < 9; i += 1) { mancha(ctx, 172 + i * 5, 438 - r() * 6, 5, r, 0.5); ctx.fillStyle = '#c99c46'; ctx.fill(); }
    ctx.fillStyle = 'rgba(96,178,196,.62)';
    ctx.fillRect(152, 600, 136, 20); ctx.fillRect(354, 600, 245, 20);
    for (const x of [400, 430, 520, 552]) { brilho(ctx, x, 590, 36, [110, 220, 220], 0.7); ctx.fillStyle = '#bff3ea'; ctx.beginPath(); ctx.ellipse(x, 588, 10, 6, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 2, 588, 4, 12); }
    for (let i = 0; i < 11; i += 1) {
      const x = i < 5 ? 100 + i * 34 : 372 + (i - 5) * 28;
      const a = 20 + r() * 28;
      brilho(ctx, x, 758, 40, [176, 142, 255], 0.46);
      poligono(ctx, [[x - 8, 770], [x - 4, 770 - a], [x + 2, 764 - a], [x + 9, 770]]);
      ctx.fillStyle = r() < 0.5 ? '#b79af0' : '#8f74d8';
      ctx.fill();
    }
    brilho(ctx, 488, 912, 130, [255, 120, 60], 0.75);
    ctx.fillStyle = '#2a1c1e'; ctx.beginPath(); ctx.moveTo(450, 942); ctx.lineTo(450, 900); ctx.arc(488, 900, 38, Math.PI, 0); ctx.lineTo(526, 942); ctx.fill();
    ctx.strokeStyle = '#ff9a52'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(488, 902, 27, Math.PI, 0); ctx.moveTo(488, 876); ctx.lineTo(488, 942); ctx.stroke();

    // a gaiola e a casa do poço
    ctx.fillStyle = '#8d7650'; ctx.fillRect(296, 556, 48, 56);
    ctx.fillStyle = '#ffd98e'; ctx.fillRect(302, 564, 36, 34);
    brilho(ctx, 320, 580, 60, [255, 204, 120], 0.5);
    ctx.fillStyle = '#7d5738'; ctx.fillRect(366, 130, 138, 70);
    ctx.fillStyle = '#93503f'; poligono(ctx, [[354, 134], [386, 92], [486, 92], [518, 134]]); ctx.fill();
    janelaAcesa(ctx, 404, 166, 20, 30); janelaAcesa(ctx, 466, 166, 20, 30);
    ctx.strokeStyle = '#5b4330'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(250, 200); ctx.lineTo(312, 66); ctx.moveTo(390, 200); ctx.lineTo(328, 66); ctx.moveTo(276, 144); ctx.lineTo(364, 144); ctx.stroke();
    ctx.strokeStyle = '#3f3a3c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(320, 74, 24, 0, 7); ctx.stroke();
    return c;
  }

  /** O prédio alto: 13 andares finos, cada um com a sua janela, do porão cavado na pedra até a cúpula. */
  function observatorio() {
    const c = tela(RETRATO_L, RETRATO_A);
    const ctx = c.getContext('2d');
    const r = sorteio(33);
    const ceu = ctx.createLinearGradient(0, 0, 0, 840);
    ceu.addColorStop(0, '#10233a');
    ceu.addColorStop(0.45, '#2f5868');
    ceu.addColorStop(0.8, '#8fb0a4');
    ceu.addColorStop(1, '#dfd8b4');
    ctx.fillStyle = ceu;
    ctx.fillRect(0, 0, 640, 840);
    for (let i = 0; i < 90; i += 1) { ctx.fillStyle = 'rgba(240,250,255,' + (0.2 + r() * 0.6) + ')'; ctx.beginPath(); ctx.arc(r() * 640, r() * 380, 0.6 + r() * 1.2, 0, 7); ctx.fill(); }
    // as montanhas, da mais longe para a mais perto
    for (const [base, alto, cor, neve] of [[700, 250, '#5d8290', '#cfe0df'], [790, 190, '#3f6270', '#9fbcbf'], [860, 110, '#2b4650', null]]) {
      const pontos = [[0, base - alto * 0.4]];
      for (let x = 0; x <= 640; x += 80) { pontos.push([x + 14 + r() * 24, base - alto * (0.55 + r() * 0.45)]); pontos.push([x + 52 + r() * 20, base - alto * (0.12 + r() * 0.25)]); }
      poligono(ctx, [...pontos, [660, base], [660, 1000], [0, 1000]]);
      ctx.fillStyle = cor;
      ctx.fill();
      if (neve) for (let i = 1; i < pontos.length - 1; i += 2) { const [x, y] = pontos[i]; poligono(ctx, [[x, y], [x + 19, y + 34], [x + 7, y + 25], [x - 2, y + 42], [x - 12, y + 24], [x - 20, y + 32]]); ctx.fillStyle = neve; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1; }
    }
    ctx.save();
    ctx.filter = 'blur(10px)';
    for (let i = 0; i < 18; i += 1) { ctx.fillStyle = 'rgba(226,236,226,.16)'; ctx.beginPath(); ctx.ellipse(r() * 640, 560 + r() * 250, 80 + r() * 110, 6 + r() * 10, 0, 0, 7); ctx.fill(); }
    ctx.restore();

    // o morro, cortado para mostrar o porão
    poligono(ctx, [[0, 1000], [0, 930], [70, 912], [128, 884], [196, 876], [452, 874], [520, 892], [584, 922], [640, 934], [640, 1000]]);
    const morro = ctx.createLinearGradient(0, 874, 0, 1000);
    morro.addColorStop(0, '#5a5c4c');
    morro.addColorStop(1, '#2a2c2e');
    ctx.fillStyle = morro;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 46; i += 1) { mancha(ctx, r() * 640, 884 + r() * 120, 10 + r() * 26, r, 0.7); ctx.fillStyle = r() < 0.5 ? 'rgba(210,206,170,.07)' : 'rgba(10,12,16,.18)'; ctx.fill(); }
    for (let i = 0; i < 60; i += 1) { mancha(ctx, r() * 640, 880 + r() * 12 + Math.abs(r() - 0.5) * 60, 5 + r() * 8, r, 0.6); ctx.fillStyle = r() < 0.5 ? '#5f7a55' : '#4b6449'; ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#211d22';
    ctx.beginPath();
    ctx.roundRect(206, 908, 228, 78, 8);
    ctx.fill();
    brilho(ctx, 320, 946, 118, [255, 176, 92], 0.6);
    ctx.strokeStyle = '#7d7768';
    ctx.lineWidth = 6;
    ctx.stroke();
    for (const x of [236, 262, 378, 404]) { ctx.fillStyle = '#7a4d2c'; ctx.beginPath(); ctx.roundRect(x - 11, 952, 22, 30, 6); ctx.fill(); ctx.fillStyle = '#c08a4e'; ctx.fillRect(x - 11, 961, 22, 3); ctx.fillRect(x - 11, 972, 22, 3); }
    ctx.fillStyle = '#ffe3a4';
    ctx.fillRect(316, 924, 8, 12);

    // o corpo: um pouco mais largo embaixo
    const meia = (y) => 74 + ((y - 150) / 725) * 30;
    const corpo = ctx.createLinearGradient(230, 0, 420, 0);
    corpo.addColorStop(0, '#b9c0b2');
    corpo.addColorStop(0.32, '#e4e4d2');
    corpo.addColorStop(0.66, '#a9ac9f');
    corpo.addColorStop(1, '#5c6565');
    poligono(ctx, [[320 - meia(150), 150], [320 + meia(150), 150], [320 + meia(878), 878], [320 - meia(878), 878]]);
    ctx.fillStyle = corpo;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const DIVISAS = [150, 215, 281, 346, 412, 477, 543, 608, 674, 739, 805];
    for (const k of [1, 4, 7, 9]) { ctx.fillStyle = 'rgba(46,104,104,.3)'; ctx.fillRect(200, DIVISAS[k], 240, DIVISAS[k + 1] - DIVISAS[k]); }
    ctx.strokeStyle = 'rgba(40,52,52,.16)';
    ctx.lineWidth = 1.2;
    for (let y = 160, k = 0; y < 878; y += 11, k += 1) { ctx.beginPath(); ctx.moveTo(210, y); ctx.lineTo(430, y); for (let x = 216 + (k % 2) * 13; x < 430; x += 26) { ctx.moveTo(x, y); ctx.lineTo(x, y + 11); } ctx.stroke(); }
    ctx.restore();
    for (const y of DIVISAS) {
      ctx.fillStyle = '#4c5654';
      ctx.fillRect(320 - meia(y) - 5, y - 3, meia(y) * 2 + 10, 7);
      ctx.fillStyle = '#d6d8c6';
      ctx.fillRect(320 - meia(y) - 5, y - 3, meia(y) * 2 - 22, 2.4);
    }
    // uma janela diferente por andar, do 10 ao 1
    for (const x of [270, 295, 320, 345, 370]) janelaAcesa(ctx, x, 184, 13, 13, true);
    for (const x of [280, 320, 360]) janelaAcesa(ctx, x, 249, 17, 38);
    janelaAcesa(ctx, 320, 314, 42, 42, true);
    for (const x of [282, 358]) janelaAcesa(ctx, x, 380, 12, 36);
    for (const x of [300, 340]) janelaAcesa(ctx, x, 445, 22, 38);
    janelaAcesa(ctx, 320, 506, 26, 38);
    ctx.fillStyle = '#3c4443';
    ctx.fillRect(262, 528, 116, 6);
    for (let x = 264; x <= 376; x += 14) ctx.fillRect(x, 514, 2.6, 16);
    ctx.fillRect(262, 512, 116, 3);
    for (const x of [276, 306, 336, 366]) janelaAcesa(ctx, x, 576, 13, 24);
    brilho(ctx, 320, 641, 46, [120, 206, 220], 0.5);
    ctx.fillStyle = '#4c5654'; ctx.beginPath(); ctx.arc(320, 641, 23, 0, 7); ctx.fill();
    for (let k = 0; k < 8; k += 1) { ctx.fillStyle = k % 2 ? '#79c7cf' : '#f0c478'; ctx.beginPath(); ctx.moveTo(320, 641); ctx.arc(320, 641, 19, (k / 8) * 6.2832, ((k + 0.9) / 8) * 6.2832); ctx.fill(); }
    for (const x of [284, 356]) janelaAcesa(ctx, x, 707, 20, 36);
    janelaAcesa(ctx, 320, 773, 24, 36);
    for (const x of [270, 370]) { ctx.fillStyle = '#2f6d70'; poligono(ctx, [[x - 9, 750], [x + 9, 750], [x + 9, 794], [x, 786], [x - 9, 794]]); ctx.fill(); ctx.fillStyle = '#e9c878'; ctx.beginPath(); ctx.arc(x, 766, 4, 0, 7); ctx.fill(); }
    // a porta
    brilho(ctx, 320, 846, 84, [255, 196, 112], 0.5);
    ctx.fillStyle = '#4c5654';
    ctx.beginPath(); ctx.moveTo(288, 878); ctx.lineTo(288, 846); ctx.arc(320, 846, 32, Math.PI, 0); ctx.lineTo(352, 878); ctx.fill();
    ctx.fillStyle = '#6b4226';
    ctx.beginPath(); ctx.moveTo(295, 878); ctx.lineTo(295, 847); ctx.arc(320, 847, 25, Math.PI, 0); ctx.lineTo(345, 878); ctx.fill();
    ctx.strokeStyle = '#3f2615';
    ctx.lineWidth = 2;
    for (const x of [308, 320, 332]) { ctx.beginPath(); ctx.moveTo(x, 826); ctx.lineTo(x, 878); ctx.stroke(); }
    for (const [k, l] of [[0, 46], [1, 58]]) { ctx.fillStyle = ['#8f9284', '#74786d'][k]; ctx.fillRect(320 - l, 876 + k * 7, l * 2, 8); }

    // a cúpula, com a fenda aberta e a luneta
    ctx.fillStyle = '#5d6764';
    ctx.fillRect(236, 136, 168, 16);
    const cobre = ctx.createLinearGradient(240, 0, 400, 0);
    cobre.addColorStop(0, '#5fa08f');
    cobre.addColorStop(0.35, '#8cc7b0');
    cobre.addColorStop(1, '#23504f');
    ctx.fillStyle = cobre;
    ctx.beginPath(); ctx.arc(320, 138, 80, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(18,48,48,.4)';
    ctx.lineWidth = 2;
    for (const k of [-56, -30, 34, 58]) { ctx.beginPath(); ctx.moveTo(320 + k, 138); ctx.quadraticCurveTo(320 + k * 0.9, 84, 320, 58); ctx.stroke(); }
    brilho(ctx, 320, 100, 92, [255, 222, 150], 0.5);
    ctx.fillStyle = '#ffe9b4';
    ctx.beginPath(); ctx.moveTo(306, 136); ctx.lineTo(310, 66); ctx.quadraticCurveTo(322, 58, 334, 66); ctx.lineTo(338, 136); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#33403f';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(318, 122); ctx.lineTo(350, 48); ctx.stroke();
    ctx.strokeStyle = '#c99c56';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(346, 57); ctx.lineTo(352, 43); ctx.stroke();
    return c;
  }

  const RETRATOS = {
    farol: {
      nome: 'Farol', titulo: 'Farol da Ponta Cinza', pintar: farol,
      andares: [['L', 0.262], ['4', 0.388], ['3', 0.482], ['2', 0.584], ['1', 0.692], ['T', 0.852], ['B1', 1]],
    },
    mina: {
      nome: 'Mina', titulo: 'Mina do Sopro', pintar: mina,
      andares: [['S', 0.216], ['B1', 0.366], ['B2', 0.51], ['B3', 0.658], ['B4', 0.81], ['B5', 1]],
    },
    observatorio: {
      nome: 'Observatório', titulo: 'Observatório do Pico', pintar: observatorio,
      andares: [['N11', 0.15], ['N10', 0.215], ['N09', 0.281], ['N08', 0.346], ['N07', 0.412], ['N06', 0.477], ['N05', 0.543], ['N04', 0.608], ['N03', 0.674], ['N02', 0.739], ['N01', 0.805], ['SOLO', 0.895], ['SUB', 1]],
    },
  };

  /* ------------------------------------------------------------ chão, parede e móvel do mapa */

  const PISOS = {
    madeira: { base: '#8d6a49', tipo: 'tabua' },
    madeiraEscura: { base: '#6c5140', tipo: 'tabua' },
    pedra: { base: '#8f8b80', tipo: 'laje' },
    pedraFria: { base: '#727b84', tipo: 'laje' },
    terra: { base: '#97744f', tipo: 'terra' },
  };

  /** Pinta um piso inteiro no tamanho pedido; quem chama recorta na forma da sala. */
  function piso(ctx, nome, w, h, semente) {
    const { base, tipo } = PISOS[nome];
    const r = sorteio(semente);
    const cor = rgb(base);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    if (tipo === 'tabua') {
      for (let y = 0; y < h; y += 16) {
        let x = -r() * 120;
        while (x < w) {
          const l = 90 + r() * 120;
          ctx.fillStyle = css(mistura(cor, r() < 0.5 ? [40, 26, 18] : [240, 214, 176], r() * 0.15));
          ctx.fillRect(x, y, l, 16);
          ctx.fillStyle = css(mistura(cor, [24, 14, 10], 0.5), 0.55);
          ctx.fillRect(x, y, 1.3, 16);
          x += l;
        }
        ctx.fillStyle = css(mistura(cor, [24, 14, 10], 0.5), 0.5);
        ctx.fillRect(0, y, w, 1.3);
        ctx.fillStyle = 'rgba(255,236,204,.05)';
        ctx.fillRect(0, y + 1.3, w, 1.6);
      }
    } else if (tipo === 'laje') {
      for (let y = 0, k = 0; y < h; y += 32, k += 1) {
        for (let x = -(k % 2) * 22 - r() * 8; x < w;) {
          const l = 34 + r() * 30;
          ctx.fillStyle = css(mistura(cor, r() < 0.5 ? [44, 46, 54] : [226, 222, 208], r() * 0.16));
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, l - 2, 30, 4);
          ctx.fill();
          x += l;
        }
      }
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = css(mistura(cor, [20, 20, 26], 0.5));
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      for (let i = 0; i < (w * h) / 900; i += 1) {
        mancha(ctx, r() * w, r() * h, 8 + r() * 26, r, 0.6);
        ctx.fillStyle = r() < 0.5 ? 'rgba(60,38,22,.07)' : 'rgba(250,224,180,.07)';
        ctx.fill();
      }
      for (let i = 0; i < (w * h) / 2600; i += 1) {
        mancha(ctx, r() * w, r() * h, 1.6 + r() * 3.4, r, 0.5);
        ctx.fillStyle = r() < 0.5 ? css(mistura(cor, [40, 26, 18], 0.36)) : css(mistura(cor, [250, 230, 200], 0.28));
        ctx.fill();
      }
    }
  }

  /** Móvel visto de cima, no tom Meio-Termo: cor chapada, luz em cima, contorno na própria cor. */
  function movel(ctx, m, T) {
    const caixa = (x, y, w, h, raio, cor) => {
      ctx.fillStyle = 'rgba(14,10,8,.34)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 5, w, h, raio);
      ctx.fill();
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, raio);
      ctx.fill();
      ctx.strokeStyle = escurecer(cor, 0.44);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,244,220,.16)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, w - 6, Math.min(6, h / 3), raio / 2);
      ctx.fill();
    };
    const x = m.x * T;
    const y = m.y * T;
    const w = (m.w || 1) * T;
    const h = (m.h || 1) * T;
    if (m.tipo === 'tapete') {
      ctx.fillStyle = m.cor || '#7c3f3d';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.strokeStyle = clarear(m.cor || '#7c3f3d', 0.32);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x + 7, y + 7, w - 14, h - 14, 3);
      ctx.stroke();
    } else if (m.tipo === 'mesa') {
      caixa(x + 5, y + 6, w - 10, h - 12, 6, '#9b6d45');
      ctx.fillStyle = '#e9dcc0';
      ctx.fillRect(x + w * 0.3, y + h * 0.34, 17, 13);
      ctx.fillStyle = '#b0b9bd';
      ctx.beginPath();
      ctx.arc(x + w * 0.66, y + h * 0.48, 8, 0, 7);
      ctx.fill();
    } else if (m.tipo === 'cama') {
      caixa(x + 4, y + 4, w - 8, h - 8, 5, '#7c5a3d');
      ctx.fillStyle = '#cfd4cf';
      ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
      ctx.fillStyle = '#4e6f87';
      ctx.fillRect(x + 8, y + h * 0.36, w - 16, h * 0.64 - 8);
      ctx.fillStyle = '#f2efe4';
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 11, w - 24, h * 0.18, 4);
      ctx.fill();
    } else if (m.tipo === 'caixa') {
      caixa(x + 7, y + 7, w - 14, h - 14, 3, '#a97b4b');
      ctx.strokeStyle = '#6d4a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 10);
      ctx.lineTo(x + w - 10, y + h - 10);
      ctx.moveTo(x + w - 10, y + 10);
      ctx.lineTo(x + 10, y + h - 10);
      ctx.stroke();
    } else if (m.tipo === 'barril') {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.fillStyle = 'rgba(14,10,8,.34)';
      ctx.beginPath(); ctx.arc(cx + 3, cy + 5, T * 0.33, 0, 7); ctx.fill();
      ctx.fillStyle = '#8f6239';
      ctx.beginPath(); ctx.arc(cx, cy, T * 0.33, 0, 7); ctx.fill();
      ctx.strokeStyle = '#50361f'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#b9895f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, T * 0.22, 0, 7); ctx.stroke();
    } else if (m.tipo === 'estante') {
      caixa(x + 3, y + 3, w - 6, h - 6, 3, '#6f4e33');
      const r = sorteio(Math.round(m.x * 31 + m.y * 7));
      const cores = ['#9c5348', '#4f7388', '#b99a56', '#5f7f5b', '#7a638f'];
      if (w >= h) for (let k = x + 9; k < x + w - 12; k += 8) { ctx.fillStyle = cores[Math.floor(r() * 5)]; ctx.fillRect(k, y + 9, 6, h - 18); }
      else for (let k = y + 9; k < y + h - 12; k += 8) { ctx.fillStyle = cores[Math.floor(r() * 5)]; ctx.fillRect(x + 9, k, w - 18, 6); }
    } else if (m.tipo === 'brasa') {
      const cx = x + w / 2;
      const cy = y + h / 2;
      brilho(ctx, cx, cy, T * 2.4, [255, 170, 84], 0.34);
      ctx.fillStyle = '#4b4548'; ctx.beginPath(); ctx.arc(cx, cy, T * 0.32, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2b272b'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#e8873b'; ctx.beginPath(); ctx.arc(cx, cy, T * 0.22, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(cx - 2, cy - 2, T * 0.11, 0, 7); ctx.fill();
    } else if (m.tipo === 'vaso') {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.fillStyle = 'rgba(14,10,8,.3)'; ctx.beginPath(); ctx.arc(cx + 3, cy + 4, T * 0.3, 0, 7); ctx.fill();
      for (let k = 0; k < 7; k += 1) { const a = k * 0.9; ctx.fillStyle = k % 2 ? '#4f8f62' : '#66a877'; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 11, 6, a, 0, 7); ctx.fill(); }
    } else if (m.tipo === 'escada') {
      ctx.fillStyle = 'rgba(14,10,8,.3)';
      ctx.fillRect(x + 6, y + 8, w - 8, h - 8);
      for (let k = 0; k < 6; k += 1) { ctx.fillStyle = css(mistura([206, 196, 176], [84, 78, 74], k / 6)); ctx.fillRect(x + 5, y + 4 + k * ((h - 8) / 6), w - 10, (h - 8) / 6 - 1.5); }
    } else if (m.tipo === 'bau') {
      caixa(x + 9, y + 14, w - 18, h - 26, 4, '#8a5a30');
      ctx.fillStyle = '#e0b04c';
      ctx.fillRect(x + w / 2 - 4, y + h / 2 - 5, 8, 9);
    }
  }

  window.Arte = {
    sorteio, tela, limitar, suave, rgb, mistura, css, clarear, escurecer, ruido, brilho, mancha, porPonto, piso, movel,
    RETRATOS, RETRATO_L, RETRATO_A,
    PAISAGENS: { ceu: ceuAlto, telhados: telhadosANoite, mar: marComNeblina },
  };
})();
