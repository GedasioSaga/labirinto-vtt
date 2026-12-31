/**
 * A LAVA EM GLSL: as placas de crosta, as bolhas e a cor dela. A água do mapa (`shaderDaAgua.ts`) e a queda de lava (`cachoeiraDoMapa.ts`)
 * põem o mesmo texto no programa delas, para o rio e a cascata serem a mesma lava. Pede no programa `R` (o ruído), `contraste` e `PI2`.
 */
export const LAVA_NO_SHADER = `// ---------- LAVA (pedido de 15/11/2026): o mesmo programa, pelo peso da lava em cada texel ----------

// Sorteio sem seno (Dave Hoskins): o mesmo número em toda placa de vídeo.
vec2 sorteio(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}

// As placas de crosta (Voronoi, F2 - F1): x = a distância (u) até a rachadura mais perto; y = a sorte da placa.
vec2 placas(vec2 q, float lado) {
  vec2 c = q / lado;
  vec2 g = floor(c), f = c - g;
  float d1 = 9.0, d2 = 9.0, sorte = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 h = sorteio(g + o);
      vec2 r = o + 0.12 + 0.76 * h - f;
      float dd = dot(r, r);
      if (dd < d1) { d2 = d1; d1 = dd; sorte = h.y; }
      else if (dd < d2) { d2 = dd; }
    }
  }
  return vec2((sqrt(d2) - sqrt(d1)) * 0.5 * lado, sorte);
}

// Uma bolha por célula de 1,4 casa, no máximo: incha devagar, estoura e some; na volta seguinte, outro lugar da
// célula (ou nenhum). x = a cúpula, y = a altura da cúpula (0 na pele, 1 no alto), z = o anel do estouro, w = o clarão.
vec4 bolha(vec2 q, float t, float quantas) {
  const float LADO = 56.0, INCHA = 1.5, ESTOURA = 0.45;
  vec2 g = floor(q / LADO);
  vec2 h = sorteio(g + 37.0);
  float periodo = mix(3.2, 7.5, h.x);
  float tt = t + h.y * periodo;
  float volta = floor(tt / periodo);
  float tau = tt - volta * periodo;
  vec2 k = sorteio(g + volta * vec2(7.31, 3.17));
  if (k.x >= quantas || tau > INCHA + ESTOURA) return vec4(0.0);
  vec2 m = sorteio(g * 1.7 + volta + 11.0);
  vec2 centro = (g + 0.35 + 0.3 * m) * LADO;
  float dist = length(q - centro);
  float raio = mix(4.5, 8.5, k.y);
  if (tau < INCHA) {
    float rb = raio * (0.3 + 0.7 * sqrt(tau / INCHA));
    float dentro = 1.0 - smoothstep(rb - 1.0, rb + 0.6, dist);
    // A cúpula: alta no meio, com o reflexo da luz do mapa no alto à esquerda.
    vec2 rel = (q - centro) / rb;
    float alto = sqrt(max(0.0, 1.0 - dot(rel, rel)));
    float realce = 1.0 - smoothstep(0.0, 0.5, length(rel + vec2(0.38, 0.38)));
    return vec4(dentro * smoothstep(0.0, 0.2, tau), clamp(alto * 0.75 + realce * 0.5, 0.0, 1.0), 0.0, 0.0);
  }
  float e = (tau - INCHA) / ESTOURA;
  // O anel abre rápido e assenta (ease-out): o estouro é a resposta, não um passeio.
  float anelR = mix(raio, raio * 1.85, 1.0 - (1.0 - e) * (1.0 - e));
  float anel = (1.0 - smoothstep(0.0, 1.8, abs(dist - anelR))) * (1.0 - e);
  float clarao = (1.0 - smoothstep(0.0, anelR, dist)) * (1.0 - e) * (1.0 - e);
  return vec4(0.0, 0.0, anel, clarao);
}

// 1 = a "Lava fria" (30/12/2026): a crosta que esfriou, sem fogo por baixo. A cor pronta é o sinal: nenhuma outra chega perto dela.
float lavaFria(vec3 base) { return 1.0 - smoothstep(0.03, 0.09, distance(base, vec3(0.239, 0.196, 0.188))); }

// A cor da lava num ponto. q: onde o ponto está NA LAVA (anda com ela, u); alongar: as placas compridas no rumo
// de q.x (o rio); lado: o tamanho das placas (u); calor: 0 (crosta fechada, só a rachadura fina) a 1 (mancha
// quente: ilhas de crosta no fundido); uPx: u por pixel da tela.
// Tudo por mistura normal: nada aditivo (vira neon), como o objeto Fogo.
vec3 corDaLava(vec2 q, float alongar, float lado, vec3 base, float calor, float t, float bolhas, float noite, float uPx) {
  // O laranja do fundido puxa para o amarelo no quente, de qualquer base (o magma não vira salmão).
  float fria = lavaFria(base);
  vec3 quente = mix(mix(base, vec3(1.0, 0.72, 0.28), 0.6), base * 0.34, fria);
  vec3 branco = mix(mix(quente, vec3(1.0, 0.86, 0.52), 0.45), quente, fria);
  vec3 escuro = base * vec3(0.55, 0.36, 0.3);
  vec2 qp = vec2(q.x / alongar, q.y);
  // O fundido: veios presos à lava, do vermelho escuro ao laranja; o brilho respira devagar, em manchas.
  float veio = contraste(R(qp / 30.0 + 3.7).r * 0.6 + R(qp / 11.0 + 1.3).g * 0.4, 1.9);
  float respira = 0.86 + 0.14 * sin(t * 0.9 + R(qp / 90.0).b * PI2);
  vec3 fundido = mix(escuro, base, smoothstep(0.15, 0.6, veio));
  fundido = mix(fundido, quente, smoothstep(0.55, 0.95, veio) * (0.35 + 0.65 * calor) * respira);
  // As placas, com a beira torta em duas escalas (tamanhos desiguais, nada de favo); a folga entre elas é a
  // rachadura fina na crosta fechada e abre nas manchas quentes.
  vec2 torto = (R(qp / 23.0).ab - 0.5) * 12.0 + (R(qp / 71.0 + 4.0).rg - 0.5) * 22.0;
  vec2 pl = placas(qp + torto, lado);
  float borda = pl.x, sorte = pl.y;
  float folga = mix(0.55, 6.5, pow(calor, 1.4)) * mix(0.75, 1.25, sorte);
  float aaq = max(uPx, 0.3);
  float naPlaca = smoothstep(folga - aaq, folga + aaq, borda);
  // De longe a rachadura fica menor que o pixel: vira a média, sem chuvisco.
  float longe = smoothstep(1.2, 3.5, uPx);
  naPlaca = mix(naPlaca, clamp(1.0 - folga / (lado * 0.3), 0.0, 1.0), longe);
  // A crosta: quase preta, marrom-avermelhada; a placa mais nova, na mancha quente, ainda guarda um vermelho apagado.
  vec3 crosta = mix(vec3(0.085, 0.06, 0.052), vec3(0.165, 0.1, 0.08), R(qp / 4.5).a);
  crosta = mix(crosta, base * mix(0.95, 1.5, sorte) * (0.9 + 0.2 * R(qp / 4.5).a), fria);
  crosta = mix(crosta, base * 0.4, sorte * sorte * 0.5 * calor * (1.0 - fria));
  crosta = mix(crosta, escuro * 0.85, (1.0 - smoothstep(folga, folga + 2.5, borda)) * 0.55);
  // Racha por dentro da placa: riscos finos que abrem (fio de brasa) e fecham devagar.
  float risca = 1.0 - smoothstep(0.0, 0.035, abs(R(qp / 13.0 + 7.7).r - 0.5));
  float abre = smoothstep(0.55, 0.85, R(qp / 70.0 + vec2(t * 0.03, -t * 0.02)).g);
  crosta = mix(crosta, mix(escuro, base, 0.6), risca * abre * 0.75 * (1.0 - longe));
  // A rachadura: o fio incandescente colado no meio dela; nas folgas largas, o fundido em volta.
  float fio = 1.0 - smoothstep(0.0, max(folga * 0.55, 1.0), borda);
  fundido = mix(fundido, base * 0.4, fria);
  vec3 racha = mix(fundido, mix(quente, branco, fio), fio * 0.85 * respira);
  vec3 cor = mix(racha, crosta, naPlaca);
  // As bolhas (redondas: no espaço da lava, sem o alongar): a cúpula laranja que sobe, pele escura na volta;
  // o clarão e o anel de respingos ao estourar.
  vec4 b = bolha(q, t, bolhas);
  vec3 cupula = mix(escuro * 0.8, quente, smoothstep(0.1, 0.75, b.y));
  cupula = mix(cupula, branco, smoothstep(0.8, 1.0, b.y) * 0.8);
  cor = mix(cor, cupula, b.x);
  cor = mix(cor, branco, b.w * 0.8);
  cor = mix(cor, crosta * 0.8, b.z * 0.7);
  // De noite a lava continua à vista: o que é quente fica mais vivo, a crosta mais escura; ela não acende o chão.
  float quentura = max(1.0 - naPlaca, max(b.x, b.w)) * (1.0 - fria);
  return cor * mix(1.0, mix(0.85, 1.2, quentura), noite);
}

`
