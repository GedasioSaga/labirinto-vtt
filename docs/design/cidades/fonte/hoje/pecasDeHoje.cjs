// As peças das cidades de hoje, para o montar.cjs pintar junto com as outras: os carros e a mobília de rua que o programa
// já tem (só leitura) e, feitos aqui por relevo, naves, vagões e cápsulas: a altura de cada ponto dá a luz, como na pilha de fatias.

/** O mesmo formato dos barcos: [nome, módulo, exportação, casasW, casasH, semente, cor da lataria]. Sai nos 4 quartos. */
const RODAS = [
  ['sedaCinza', 'carroModerno', 'montarCarroModerno', 3, 1.5, 3, 'inox'], ['sedaAzul', 'carroModerno', 'montarCarroModerno', 3, 1.5, 4, 'azul'], ['sedaBranco', 'carroModerno', 'montarCarroModerno', 3, 1.5, 5, 'marmore'],
  ['hatchVinho', 'carroModerno', 'montarCarroModernoHatch', 3, 1.5, 3, 'vinho'], ['hatchMusgo', 'carroModerno', 'montarCarroModernoHatch', 3, 1.5, 4, 'musgo'], ['taxi', 'carroModerno', 'montarCarroModernoTaxi', 3, 1.5, 3, 'ocre'],
  ['viatura', 'viaturaDePolicia', 'montarViaturaDePolicia', 3, 1.5, 3, 'marmore'], ['ambulancia', 'ambulancia', 'montarAmbulancia', 3.6, 1.6, 3, 'marmore'], ['furgao', 'furgao', 'montarFurgao', 3.5, 1.52, 3, 'linho'],
  ['onibus', 'onibus', 'montarOnibus', 7, 1.85, 3, 'ocre'], ['caminhao', 'caminhao', 'montarCaminhao', 6, 1.9, 3, 'azul'], ['moto', 'moto', 'montarMoto', 1.5, 0.7, 3, 'vinho'],
  ['cacamba', 'cacambaDeEntulho', 'montarCacambaDeEntulho', 2.8, 1.7, 3, 'ocre'], ['betoneira', 'betoneira', 'montarBetoneira', 2.1, 1.5, 3, 'ocre'],
  ['conteinerAzul', 'conteiner', 'montarConteiner', 4.2, 1.8, 3, 'azul'], ['conteinerFerrugem', 'conteiner', 'montarConteiner', 4.2, 1.8, 5, 'vinho'],
]
/** [nome, tipo no índice do programa, casasW, casasH, semente]: também nos 4 quartos. */
const DA_RUA = [
  ['banco', 'bancoDePraca', 2, 0.8, 3], ['balanco', 'balanco', 2.6, 1.6, 3], ['escorregador', 'escorregador', 2.6, 1.1, 3], ['pontoDeOnibus', 'pontoDeOnibus', 3, 1.2, 3],
  ['semaforo', 'semaforo', 0.9, 0.9, 3], ['hidrante', 'hidrante', 0.7, 0.7, 3], ['lixeira', 'lixeiraDeRua', 0.8, 0.8, 3], ['antena', 'antenaParabolica', 1.6, 1.6, 3], ['grua', 'guindasteDeTorre', 11, 4, 3],
]
/** Os móveis de quem mora e trabalha hoje: [nome, tipo, casasW, casasH, giro, semente], no formato dos MOVEIS. */
const POR_DENTRO = [
  ['mesaComputador', 'mesaComComputador', 2, 1, 0, 3], ['cadeiraGiratoria', 'cadeiraGiratoria', 1, 1, 0, 3], ['sofa', 'sofa', 2, 1, 0, 3], ['geladeira', 'geladeira', 1, 1, 0, 3], ['fogao', 'fogao', 1, 1, 0, 3], ['pia', 'pia', 1, 1, 0, 3],
  ['vaso', 'vasoSanitarioModerno', 1, 1, 0, 3], ['box', 'boxDeChuveiro', 1, 1, 0, 3], ['mesaRedonda', 'mesaRedonda', 2, 2, 0, 3], ['prateleira0', 'prateleiraDeDeposito', 2, 1, 0, 3], ['leito', 'leitoHospitalar', 1, 2, 0, 3],
  ['lavadora', 'maquinaDeLavar', 1, 1, 0, 3], ['painel', 'painelDeValvulas', 2, 1, 0, 3], ['tambor', 'tamborQuimico', 1, 1, 0, 3],
]

const PX = 40
const comprimento = Math.hypot
const entre = (v, a, b) => Math.min(b, Math.max(a, v))
const caixa = (x, y, w, d, r) => {
  const [dx, dy] = [Math.abs(x) - w / 2 + r, Math.abs(y) - d / 2 + r]
  return Math.min(Math.max(dx, dy), 0) + comprimento(Math.max(dx, 0), Math.max(dy, 0)) - r
}
const oval = (x, y, a, b) => (comprimento(x / a, y / b) - 1) * Math.min(a, b)
/** Asa em flecha: o trapézio que recua `flecha` por quadrado de lado. */
const asa = (x, y, raiz, ponta, meia, flecha, x0) => {
  const s = Math.abs(y) / meia
  const largo = raiz + (ponta - raiz) * s
  return Math.max(Math.abs(x - x0 + flecha * Math.abs(y)) - largo / 2, Math.abs(y) - meia)
}
const domo = (d, alto, macio) => alto * Math.sqrt(entre(-d / macio, 0, 1))

/** Cada nave é uma lista de partes `{ d, alto, cor }`: a mais alta vence. O nariz aponta para +x. */
const NAVES = {
  naveCargueira: { w: 11, h: 7.4, partes: (x, y) => [
    { d: caixa(x + 0.4, y, 7.6, 3.4, 0.7), alto: 1.2, macio: 0.5, cor: [176, 170, 158] },
    { d: caixa(x - 3.9, y, 2.6, 2.6, 1.1), alto: 1.35, macio: 0.8, cor: [192, 186, 172] },
    { d: caixa(x - 4.2, y, 1, 1.7, 0.4), alto: 1.7, macio: 0.3, cor: [78, 112, 124] },
    ...[-1, 1].flatMap((l) => [{ d: caixa(x + 2.6, y - l * 2.6, 3.4, 1.5, 0.6), alto: 1, macio: 0.6, cor: [150, 112, 88] }, { d: oval(x + 4.6, y - l * 2.6, 0.55, 0.6), alto: 1.1, macio: 0.4, cor: [96, 196, 214] }, { d: caixa(x + 1.4, y - l * 1.9, 0.6, 1.2, 0.1), alto: 0.7, macio: 0.2, cor: [120, 118, 112] }]),
    ...[-1.9, 0, 1.9].map((dx) => ({ d: caixa(x + 0.7 + dx, y, 1.6, 2.4, 0.12), alto: 1.5, macio: 0.12, cor: dx ? [146, 142, 134] : [168, 128, 88] })),
  ] },
  naveRapida: { w: 9.4, h: 6.6, partes: (x, y) => [
    { d: asa(x, y, 3.4, 0.9, 3.1, 0.72, -0.7), alto: 0.5, macio: 0.5, cor: [186, 190, 192] },
    { d: oval(x, y, 4.5, 0.95), alto: 1.3, macio: 0.8, cor: [204, 204, 198] },
    { d: oval(x - 1.7, y, 1.05, 0.44), alto: 1.7, macio: 0.4, cor: [66, 104, 124] },
    ...[-1, 1].flatMap((l) => [{ d: caixa(x + 2.6, y - l * 1.25, 3, 0.8, 0.38), alto: 1.05, macio: 0.4, cor: [112, 124, 138] }, { d: oval(x + 4.1, y - l * 1.25, 0.34, 0.34), alto: 1.1, macio: 0.3, cor: [118, 214, 232] }, { d: caixa(x + 1.5, y - l * 2.5, 0.5, 0.5, 0.1), alto: 0.8, macio: 0.2, cor: [196, 104, 82] }]),
  ] },
  vagao: { w: 8.6, h: 2.5, partes: (x, y) => [
    { d: caixa(x, y, 8.3, 2.3, 0.4), alto: 1, macio: 0.35, cor: [206, 204, 194] },
    ...[-1, 1].map((l) => ({ d: caixa(x, y - l * 0.98, 8.1, 0.2, 0.08), alto: 1.02, macio: 0.1, cor: [176, 78, 62] })),
    ...[-2.4, 0, 2.4].map((dx) => ({ d: caixa(x - dx, y, 1.5, 1.1, 0.12), alto: 1.25, macio: 0.12, cor: [150, 154, 152] })),
  ] },
  vagaoDeVidro: { w: 8.6, h: 2.6, partes: (x, y) => [
    { d: caixa(x, y, 8.4, 2.4, 1.1), alto: 1, macio: 0.6, cor: [214, 220, 222] },
    { d: caixa(x, y, 7, 1.2, 0.55), alto: 1.3, macio: 0.4, cor: [84, 146, 160] },
    ...[-2.2, 0, 2.2].map((dx) => ({ d: caixa(x - dx, y, 0.16, 1.5, 0.06), alto: 1.4, macio: 0.08, cor: [190, 200, 204] })),
  ] },
  ...Object.fromEntries([['capsulaClara', [208, 212, 212]], ['capsulaAmbar', [204, 150, 92]], ['capsulaMar', [96, 158, 164]]].map(([nome, cor]) => [nome, { w: 3.1, h: 1.7, partes: (x, y) => [
    { d: caixa(x, y, 2.9, 1.4, 0.68), alto: 0.8, macio: 0.5, cor },
    { d: oval(x - 0.35, y, 0.8, 0.46), alto: 1.1, macio: 0.35, cor: [58, 92, 108] },
    ...[-1, 1].map((l) => ({ d: caixa(x + 0.85, y - l * 0.62, 0.8, 0.26, 0.12), alto: 0.85, macio: 0.12, cor: [92, 104, 116] })),
  ] }])),
  naveLarga: { w: 8.6, h: 8.6, partes: (x, y) => [
    { d: oval(x, y, 4, 4), alto: 0.8, macio: 1.6, cor: [170, 180, 186] },
    { d: Math.abs(comprimento(x, y) - 3) - 0.3, alto: 0.95, macio: 0.25, cor: [128, 140, 150] },
    { d: oval(x, y, 1.7, 1.7), alto: 1.7, macio: 1.4, cor: [92, 142, 150] },
    ...[0, 1, 2, 3, 4, 5].map((k) => ({ d: oval(x - Math.cos(k * 1.047 + 0.5) * 3, y - Math.sin(k * 1.047 + 0.5) * 3, 0.42, 0.42), alto: 1.2, macio: 0.3, cor: k % 3 ? [186, 176, 150] : [206, 124, 92] })),
    { d: caixa(x - 3.9, y, 1.2, 1.6, 0.3), alto: 1, macio: 0.3, cor: [186, 190, 188] },
  ] },
}

/** Uma nave virada `quartos` de volta, com a luz sempre de cima à esquerda. */
function pintarNave(nome, quartos) {
  const nave = NAVES[nome]
  const [w, h] = quartos % 2 ? [nave.h, nave.w] : [nave.w, nave.h]
  const [L, A] = [Math.round(w * PX), Math.round(h * PX)]
  const pixels = Buffer.alloc(L * A * 4)
  const [co, si] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quartos]
  const em = (x, y) => {
    const [u, v] = [x * co + y * si, y * co - x * si]
    let alta = { z: -1, d: 9, cor: null }
    for (const p of nave.partes(u, v)) {
      if (p.d > 0.03) continue
      const z = p.alto * 0.4 + domo(p.d, p.alto, p.macio)
      if (z > alta.z) alta = { z, d: p.d, cor: p.cor }
    }
    return alta
  }
  const e = 0.05
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) {
    const [x, y] = [(i + 0.5) / PX - w / 2, (j + 0.5) / PX - h / 2]
    const aqui = em(x, y)
    if (!aqui.cor) continue
    const [dx, dy] = [em(x + e, y).z - aqui.z, em(x, y + e).z - aqui.z].map((v) => entre(v, -0.35, 0.35))
    const luz = 1 + entre((dx * 0.54 + dy * 0.84) * 2.2, -0.42, 0.34)
    // A borda de cada peça ganha o traço escuro do Meio-Termo; as chapas, um risco fino.
    const traco = 1 - 0.34 * entre(1 - -aqui.d / 0.07, 0, 1)
    const chapa = Math.abs((((x * co + y * si) * 0.9) % 1) + 1) % 1 < 0.05 ? 0.93 : 1
    const o = (j * L + i) * 4
    for (let k = 0; k < 3; k += 1) pixels[o + k] = entre(aqui.cor[k] * luz * traco * chapa, 0, 255)
    pixels[o + 3] = Math.round(255 * entre(-aqui.d / 0.03 + 0.4, 0, 1))
  }
  return { nome: `${nome}${quartos * 90}`, x: -L / 2, y: -A / 2, w: L, h: A, pixels }
}
const pintarNaves = () => Object.keys(NAVES).flatMap((nome) => [0, 1, 2, 3].map((k) => pintarNave(nome, k)))

module.exports = { RODAS, DA_RUA, POR_DENTRO, pintarNaves }
