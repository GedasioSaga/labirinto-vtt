/** Os pontos de partida: o terreno vazio da semente 7, a cidade pronta e a capital. As duas saem dos mesmos gestos da mão. */
import { aguaEm, campoDoEstado } from '../../cidades/fonte/agua.js'
import { curto, distanciaAoTrecho, ruido, sorte } from '../../cidades/fonte/contas.js'
import { desenharArea, mudarArea, novaCasa, novaRua, novoMuro } from './gestos.js'
import { criarEstado } from './modelo.js'

export const SEMENTE = 7
export const [LARGURA, ALTURA] = [560, 380]
/** Onde a vista abre: a boca do rio, com a praia e o quebra-mar à esquerda. */
export const ABERTURA = [158, 196]

const COSTA = [[-30, -30], [66, -30], [84, 34], [66, 84], [80, 134], [98, 172], [94, 212], [76, 254], [90, 306], [70, 352], [80, 410], [-30, 410]]
const RIO = [[590, 96], [486, 132], [392, 104], [300, 142], [226, 152], [160, 184], [84, 192]]
const QUEBRA_MAR = [[90, 232], [66, 238], [46, 226], [40, 206]]

/** `fator`: o mesmo desenho num mapa maior, para a cidade grande. */
export function terrenoVazio(fator = 1) {
  const [largura, altura] = [LARGURA, ALTURA].map((v) => Math.round(v * fator))
  const costa = COSTA.map(([x, y]) => [x, y * fator])
  const rio = RIO.map(([x, y]) => [80 + (x - 80) * fator, y * fator])
  let estado = criarEstado(largura, altura, SEMENTE)
  const por = (lista) => lista.map((c) => ({ id: estado.proximo++, ...c }))
  estado = { ...estado, proximo: 1 }
  const formas = por([
    { faz: 'agua', p: costa, beira: 'praia', nome: 'Mar' },
    { faz: 'agua', p: rio, raio: 5.2, beira: 'praia', nome: 'Rio' },
  ])
  estado.agua = { ...estado.agua, formas }
  estado.ruas = por([{ p: QUEBRA_MAR.map(([x, y]) => [x, y + (fator - 1) * 200]), largura: 4, chao: 'cascalho', feitio: 'quebramar', mao: true, chave: 1 }])
  estado.objetos = por(mata(estado))
  return estado
}

/** A mata fecha as beiras do mapa e abre uma clareira torta no meio, dos dois lados do rio. */
function mata(estado) {
  const campo = campoDoEstado(estado)
  const o = []
  const passo = 4.1
  const { largura, altura } = estado
  for (let j = 0; j * passo < altura; j += 1) for (let i = 0; i * passo < largura; i += 1) {
    const q = (v) => sorte(SEMENTE, i, j, v)
    const [x, y] = [curto((i + q(1)) * passo), curto((j + q(2)) * passo)]
    const agua = aguaEm(campo, x, y)
    if (agua > -5.5) continue
    const longe = Math.hypot((x - 214) / 148, (y - 200) / 118)
    const denso = (longe - 1) * 1.7 + ruido(x * 0.021, y * 0.021) * 0.55 + ruido(x * 0.07 + 9, y * 0.07) * 0.22
    if (q(3) > denso * 0.95 + 0.012) continue
    const h = q(4)
    const frio = y < 120 && ruido(x * 0.03 + 40, y * 0.03) > 0.05
    const peca = h < 0.05 ? `rochedo${h < 0.025 ? 0 : 1}` : h < 0.14 ? `moita${Math.floor(q(5) * 3)}` : frio && h < 0.75 ? `pinheiro${Math.floor(q(5) * 4)}` : h < 0.42 ? `copa${4 + Math.floor(q(5) * 3)}` : `copa${Math.floor(q(5) * 4)}`
    o.push({ peca, x, y, giro: curto(q(6) * 6.28), tam: curto(0.8 + q(7) * 0.45) })
  }
  // Palmeiras soltas na areia: dizem que ali é praia, sem virar fileira.
  for (let k = 0; k < 60; k += 1) {
    const [x, y] = [curto(60 + sorte(SEMENTE, k, 31) * 50), curto(sorte(SEMENTE, k, 32) * altura)]
    const agua = aguaEm(campo, x, y)
    if (agua < -5 && agua > -9 && sorte(SEMENTE, k, 33) < 0.6) o.push({ peca: `palmeira${k % 2}`, x, y, giro: curto(k), tam: 1 })
  }
  return o
}

/** Os passos da cidade pronta, um gesto cada: a tela respira entre eles e ele vê a cidade se levantar. */
export function passosDaCidade() {
  let mercado
  const guardar = (r, f) => { if (r) f(r.refs[0].id); return r }
  return [
    (e) => novaRua(e, [[404, 214], [330, 206], [262, 200], [196, 212], [128, 214]], { largura: 4, comCasas: false }),
    (e) => novaRua(e, [[250, 296], [246, 246], [232, 196], [236, 152], [252, 96]], { largura: 4, comCasas: false }),
    (e) => guardar(desenharArea(e, [[196, 170], [236, 164], [270, 178], [276, 214], [258, 240], [214, 242], [190, 222]], { uso: 'comercio', cor: 'barro', curva: true, nome: 'Mercado' }), (id) => { mercado = id }),
    (e) => desenharArea(e, [[222, 200], [246, 198], [250, 219], [226, 223]], { uso: 'praca', pai: mercado, nome: 'Praça do Chafariz' }),
    (e) => desenharArea(e, [[276, 178], [318, 172], [344, 196], [336, 238], [290, 254], [258, 240], [276, 214]], { uso: 'densas', cor: 'vinho', curva: true, nome: 'Sete Escadas' }),
    (e) => desenharArea(e, [[104, 204], [148, 200], [190, 206], [190, 236], [146, 246], [100, 236]], { uso: 'porto', cor: 'ardosia', curva: true, nome: 'Cais Velho' }),
    (e) => novaRua(e, [[104, 214], [84, 216], [62, 214]], { feitio: 'pier' }),
    (e) => novaRua(e, [[106, 226], [88, 226], [70, 224]], { feitio: 'pier' }),
    (e) => desenharArea(e, [[206, 246], [258, 244], [286, 258], [280, 296], [232, 304], [198, 284]], { uso: 'oficina', cor: 'ardosia', curva: true, nome: 'Bigorna' }),
    (e) => desenharArea(e, [[258, 100], [308, 92], [330, 118], [300, 132], [258, 138]], { uso: 'nobre', cor: 'barro', curva: true, nome: 'Colina Dourada' }),
    (e) => desenharArea(e, [[176, 108], [226, 100], [246, 124], [222, 142], [178, 160], [158, 138]], { uso: 'templo', cor: 'ardosia', curva: true, nome: 'Largo do Templo' }),
    (e) => desenharArea(e, [[352, 180], [410, 172], [440, 200], [430, 256], [372, 268], [346, 240]], { uso: 'plantacao', cor: 'palha', curva: true, nome: 'Trigal' }),
    (e) => novaRua(e, [[190, 262], [160, 272], [136, 294], [132, 322]], { largura: 2.6, chao: 'terra-batida', uso: 'simples' }),
    (e) => novoMuro(e, [[186, 176], [212, 160], [282, 164], [330, 166], [352, 196], [342, 244], [294, 262], [250, 247], [204, 248], [186, 236]], { fechada: true }),
    (e) => novaCasa(e, 'casarao', 300, 292, { loja: 'moinho', giro: 0.4 }),
  ]
}

const FATOR_DA_GRANDE = 1.5
const SOLO_DA_GRANDE = [['densas', 'vinho'], ['densas', 'barro'], ['comercio', 'ardosia'], ['densas', 'ardosia'], ['simples', 'palha'], ['densas', 'barro'], ['oficina', 'musgo'], ['densas', 'vinho'], ['nobre', 'barro']]
/** A cidade grande: umas três mil casas em bairros apertados. É a prova de peso, e sai dos mesmos gestos. */
export function cidadeGrande() {
  let estado = terrenoVazio(FATOR_DA_GRANDE)
  const [w, h] = [78, 66]
  let k = 0
  const fazer = (r) => { if (r) estado = r.estado; return r }
  for (const p of [[[840, 330], [560, 306], [330, 322], [116, 306]], [[420, 40], [404, 200], [430, 330], [410, 560]], [[640, 40], [650, 260], [632, 560]]]) fazer(novaRua(estado, p, { largura: 4.6, comCasas: false }))
  for (let y = 6; y + h < estado.altura - 4; y += h + 3) for (let x = 112 + ((y / 7) % 9); x + w < estado.largura - 4; x += w + 3) {
    const t = (v) => (sorte(k, v, 3) - 0.5) * 10
    const [uso, cor] = SOLO_DA_GRANDE[k % SOLO_DA_GRANDE.length]
    k += 1
    const r = fazer(desenharArea(estado, [[x + t(1), y + t(2)], [x + w / 2, y + t(3)], [x + w + t(4), y + t(5)], [x + w + t(6), y + h + t(7)], [x + w / 2, y + h + t(8)], [x + t(9), y + h + t(10)]], { uso, cor }))
    if (r && uso === 'densas') fazer(mudarArea(estado, r.refs[0].id, { tamanho: 0, folga: 0.1 }))
  }
  return estado
}

/** Quantas casas há perto da costa: serve ao desafio do terreno. */
export const pertoDaLinha = (linha, x, y) => { let d = Infinity; for (let i = 1; i < linha.length; i += 1) d = Math.min(d, distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], linha[i][0], linha[i][1])); return d }
