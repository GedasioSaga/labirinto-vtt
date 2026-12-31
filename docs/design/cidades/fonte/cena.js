/**
 * A CENA: o que o pintor recebe. Sai do estado (mestre) ou do pacote da jogadora, sempre na mesma forma, e não
 * leva nada que não se veja. Também diz quais azulejos mudaram de uma cena para outra, para repintar só eles.
 */
import { pecasDoCastelo } from './formatos/castelo.js'
import { trilhasDoParque } from './formatos/parque.js'
import { cantosDoRetangulo, sorte } from './contas.js'
import { aguaMudada, campoConhecido, campoDoEstado } from './agua.js'
import { casasDoChao, ehEscavada, estaAberta, lerPintura, lugarDaCasa, partesDaMuralha, telhadoDaCasa, tracosDaMuralha } from './cidade.js'
import { portoDoEstado, viradaPara } from './porto.js'
import { cenaDoImperio } from './imperio/vidaDoImperio.js'
import { quintais } from './quintal.js'
import { partesDaRua } from './ruas.js'
import { estiloDe, tintasDoEstilo } from './branca/estiloBranco.js'
import { caixasDeHoje, cenaDeHoje } from './hoje/cenaDeHoje.js'
import { caixasDoAlto, relevoDaCena } from './altas/cenaDoAlto.js'
import { relevoDoPacote } from './altas/vistaDoAlto.js'
import { campoDaCena } from './terreno/campos.js'
import { mesmoTerreno, soltosDoTerreno, terrenoDaCena } from './terreno/escolhasDoTerreno.js'
import { soloDaCena, soloMudado } from './chao/chaoDaCena.js'
import { areaDoPacote } from './chao/areaDaCidade.js'
import { SOMBRA_DA_TARDE } from './hora.js'
import { copaDaCidade } from './grandes/arvores.js'
import { comEnfeitesDasGrandes, grandesDaCena } from './grandes/obrasGrandes.js'
import { caixaComSombra } from './grandes/solidos.js'
import { DUNA_INTEIRA } from './terreno/relevoDaAreia.js'

export const LADO_DO_AZULEJO = 256
/** Pixels do mapa por quadrado (o do programa) no nível 0; cada nível tem a metade do anterior. */
export const PX = 40
export const NIVEIS = 5
/** Mapa maior que este ganha níveis: a cidade inteira na tela não pode pedir cem azulejos. */
const LADO_DE_CINCO_NIVEIS = 520
export const niveisDoMapa = ({ largura, altura }) => NIVEIS + (Math.max(largura, altura) > LADO_DE_CINCO_NIVEIS ? 2 : 0)

export const ladoEmQuadrados = (nivel) => (LADO_DO_AZULEJO * 2 ** nivel) / PX

/** O que o quintal lê das escolhas do mestre: o resto delas não mexe em nenhuma planta. */
const daVida = ({ jeito, estilo, ilhas, terreno, chao }) => (jeito || estilo || ilhas || terreno || chao ? JSON.stringify([chao && [chao.qual, chao.verde, chao.alem, chao.passagem], terreno && soltosDoTerreno(terreno), jeito && [jeito.mata, jeito.rochas, jeito.barcos, jeito.navio, jeito.estilo, jeito.riqueza], estilo && [estilo.flores, estilo.palmeiras, estilo.sino], ilhas && Object.values(ilhas).map((i) => i.tem)]) : '')
/** A muralha que só ganhou canhões continua no mesmo lugar. */
const mesmosMuros = (a, b) => a === b || (a.length === b.length && a.every((m, i) => m.p === b[i].p && m.largura === b[i].largura && m.fechada === b[i].fechada && m.naAgua === b[i].naAgua))
/** Mesmo chão, mesmos quintais? Abrir uma casa ou trocar a paleta não mexe em nenhum lote. */
const mesmoChao = (a, b) => a.semente === b.semente && a.ruas === b.ruas && a.pracas === b.pracas && mesmosMuros(a.muralhas, b.muralhas) && a.grandes === b.grandes && a.marcos === b.marcos && a.monumentos === b.monumentos && a.aquedutos === b.aquedutos && (a.agua && a.agua.formas) === (b.agua && b.agua.formas) && (a.relevo && a.relevo.formas) === (b.relevo && b.relevo.formas) && (a.relevo && a.relevo.liquido) === (b.relevo && b.relevo.liquido) && a.casas.length === b.casas.length && daVida(a) === daVida(b)
  && a.casas.every((c, i) => lugarDaCasa(c).n === lugarDaCasa(b.casas[i]).n)
  && a.bairros.length === b.bairros.length && a.bairros.every((v, i) => v.contorno === b.bairros[i].contorno && v.escolhas.patio === b.bairros[i].escolhas.patio && v.chao === b.bairros[i].chao)

const quintaisGuardados = new WeakMap()
let ultimo = null
export function quintaisDoEstado(estado) {
  let guardado = quintaisGuardados.get(estado)
  if (guardado) return guardado
  guardado = ultimo && mesmoChao(ultimo.estado, estado) ? ultimo.quintais : [...quintais(estado), ...(estado.agua ? portoDoEstado(estado).enfeites : [])]
  if (estado.grandes && !(ultimo && ultimo.quintais === guardado)) guardado = comEnfeitesDasGrandes(estado, guardado, viradaPara, copaDaCidade(estado))
  quintaisGuardados.set(estado, guardado)
  ultimo = { estado, quintais: guardado }
  return guardado
}

const LARGURA_DA_TRILHA = 1.5
const vista = (linha) => linha.map(([x, y]) => [x, y])

/** O telhado de uma casa que não mudou é o MESMO objeto: comparar duas cenas fica barato numa cidade cheia. */
const telhadosFeitos = new WeakMap()
function telhadoDaCena(estado, casa, paletas) {
  const paleta = paletas.get(lugarDaCasa(casa).bairro)
  let feito = telhadosFeitos.get(casa)
  if (!feito || feito.paleta !== paleta || feito.estilo !== estado.estilo) telhadosFeitos.set(casa, (feito = { paleta, estilo: estado.estilo, telhado: { ...telhadoDaCasa(estado, casa), ...(estaAberta(casa) ? { planta: lugarDaCasa(casa).modelo } : null) } }))
  return feito.telhado
}

/** A cor e o balanço da água; areia e rocha só quando ele trocou. */
export const aparencia = ({ cor, ondas, areia, rocha }) => ({ cor, ondas, ...(areia ? { areia } : null), ...(rocha ? { rocha } : null) })

/** `semQuintal`: a cidade ainda está enchendo, e o quintal só vale a conta no fim. */
export function cenaDoMestre(estado, { semQuintal = false } = {}) {
  if (estado.tema) return cenaDeHoje(estado)
  const paletas = new Map(estado.bairros.map((b) => [b.id, b.paleta]))
  const enfeites = semQuintal ? [] : quintaisDoEstado(estado)
  const castelos = (estado.marcos || []).filter((m) => m.tipo === 'castelo').map(pecasDoCastelo)
  // A casa escavada fechada não tem telhado: dela só se vê a fachada, que vai no relevo.
  const comTelhado = estado.relevo ? casasDoChao(estado).filter((c) => !ehEscavada(c) || estaAberta(c)) : casasDoChao(estado)
  return {
    largura: estado.largura,
    altura: estado.altura,
    pracas: estado.pracas.filter((p) => !p.parque).map((p) => p.p),
    ruas: [
      ...estado.ruas.flatMap((r) => partesDaRua(estado, r).chao.map((linha) => ({ linha: vista(linha), largura: r.largura, chao: r.chao }))),
      ...estado.pracas.filter((p) => p.parque).flatMap((p) => trilhasDoParque(p).map((linha) => ({ linha, largura: LARGURA_DA_TRILHA, chao: 'terra-batida' }))),
    ],
    muralhas: [...estado.muralhas.map((m) => {
      const { torres, portoes } = partesDaMuralha(estado, m)
      return { linhas: tracosDaMuralha(estado, m), largura: m.largura, torres, portoes, ...(m.degrau ? { degrau: m.degrau } : null) }
    }), ...castelos.map((c) => c.muralha)],
    telhados: [...comTelhado.map((c) => telhadoDaCena(estado, c, paletas)), ...castelos.flatMap((c) => c.telhados)],
    enfeites,
    ...(estado.monumentos ? cenaDoImperio(estado) : null),
    ...(estado.agua ? { obras: estado.ruas.flatMap((r) => partesDaRua(estado, r).obras), agua: { ...aparencia(estado.agua), campo: campoDoEstado(estado) } } : null),
    ...(estado.estilo ? { estilo: tintasDoEstilo(estiloDe(estado)) } : null),
    ...(estado.hora ? { hora: estado.hora } : null),
    ...(estado.relevo ? { relevo: relevoDaCena(estado, enfeites) } : null),
    ...(estado.terreno ? { terreno: terrenoDaCena(estado), campo: campoDaCena(estado) } : null),
    ...soloDaCena(estado),
    ...grandesDaCena(estado),
  }
}

const mesmosNumeros = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
function soloDoPacote({ abre, celas, ...resto }, largura, altura, antes) {
  const igual = antes && antes.area.abre === abre && mesmosNumeros(antes.celas, celas)
  return { ...resto, celas, area: igual ? antes.area : areaDoPacote({ abre, celas }, largura, altura) }
}
/** Só o que veio no pacote: a página da jogadora não tem de onde tirar mais nada. `antes` é a cena anterior dela. */
export function cenaDaJogadora(pacote, largura, altura, antes = null) {
  const { pracas, ruas, muralhas, telhados, enfeites, obras = [], agua, relevo, estilo, hora, corpos, pisos, imperio, terreno, campo, solo, solidos, nivel } = pacote
  const seca = { largura, altura, pracas, ruas, muralhas, telhados, enfeites, ...(estilo ? { estilo } : null), ...(hora ? { hora } : null), ...(terreno ? { terreno } : null), ...(campo ? { campo } : null), ...(solo ? { solo: soloDoPacote(solo, largura, altura, antes && antes.solo) } : null), ...(solidos ? { solidos } : null), ...(nivel ? { nivel } : null), ...(imperio ? { corpos, pisos, imperio } : null), ...(relevo ? { relevo: relevoDoPacote(relevo, largura, altura, antes && antes.relevo) } : null) }
  if (!agua) return seca
  const { margem, fundo } = agua
  const daAgua = antes && antes.agua
  const igual = daAgua && daAgua.de && mesmosNumeros(daAgua.de.margem, margem) && mesmosNumeros(daAgua.de.fundo, fundo)
  return { ...seca, obras, agua: { ...aparencia(agua), campo: igual ? daAgua.campo : campoConhecido(agua, largura, altura), de: { margem, fundo } } }
}

/** As mansardas de um telhado: duas aguinhas viradas para fora, no meio da descida. */
export function mansardas(telhado) {
  const { mansarda, atraves, aguas } = lerPintura(telhado.pintura)
  if (!mansarda || aguas === 0) return []
  const [A, B, C, D] = telhado.cantos
  const [cx, cy] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
  const w = Math.hypot(B[0] - A[0], B[1] - A[1])
  const d = Math.hypot(D[0] - A[0], D[1] - A[1])
  const giro = Math.atan2(B[1] - A[1], B[0] - A[0])
  // Ao comprido da cumeeira ficam em fila; para baixo, a meio caminho do beiral.
  const comprido = atraves ? d : w
  const descida = (atraves ? w : d) / 2
  const quantas = comprido > 7 ? 2 : 1
  const lados = sorte(5, Math.round(cx * 8), Math.round(cy * 8)) < 0.4 ? [1, -1] : [1]
  return lados.flatMap((lado) => Array.from({ length: quantas }, (_, k) => {
    const u = ((k + 0.5) / quantas - 0.5) * comprido * 0.8
    const v = lado * descida * 0.52
    const [px, py] = atraves ? [v, u] : [u, v]
    const [x, y] = [cx + px * Math.cos(giro) - py * Math.sin(giro), cy + px * Math.sin(giro) + py * Math.cos(giro)]
    const fundo = Math.min(1.9, descida * 0.72)
    return { cantos: atraves ? cantosDoRetangulo(x, y, giro, fundo, 1.35) : cantosDoRetangulo(x, y, giro, 1.35, fundo), pintura: atraves ? 1 : 4, telha: telhado.telha, cor: telhado.cor }
  }))
}

const caixaDe = (pontos, folga) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of pontos) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return [x0 - folga, y0 - folga, x1 + folga, y1 + folga]
}

/** O que cada coisa é, em texto. Guardado: a cena de agora é a "de antes" do gesto seguinte. */
const textos = new WeakMap()
const textoDe = (coisa) => {
  let t = textos.get(coisa)
  if (!t) textos.set(coisa, (t = JSON.stringify(coisa)))
  return t
}

/** Cada coisa da cena com a caixa que ela pinta (sombra e terra pisada incluídas), menos os telhados de `iguais`. */
function coisasDaCena(cena, iguais) {
  const coisas = new Map()
  const por = (coisa, pontos, folga) => coisas.set(textoDe(coisa), caixaDe(pontos, folga))
  for (const p of cena.pracas) por(p, p, 3)
  for (const r of cena.ruas) for (let i = 1; i < r.linha.length; i += 1) por([r.largura, r.chao, r.linha[i - 1], r.linha[i]], [r.linha[i - 1], r.linha[i]], r.largura / 2 + (r.chao === 'terra-batida' ? 8 : 1.5))
  for (const o of cena.obras || []) for (let i = 1; i < o.linha.length; i += 1) por([o.tipo, o.largura, o.linha[i - 1], o.linha[i]], [o.linha[i - 1], o.linha[i]], o.largura / 2 + 2.5)
  for (const m of cena.muralhas) {
    for (const l of m.linhas) for (let i = 1; i < l.length; i += 1) por([m.largura, l[i - 1], l[i]], [l[i - 1], l[i]], m.largura / 2 + (m.degrau ? m.degrau + 4 : 3))
    for (const t of m.torres) por(t, [[t.x, t.y]], t.raio + (t.alto || 3))
    for (const p of m.portoes) por(p, [[p.x, p.y]], p.vao / 2 + 4)
  }
  for (const t of cena.telhados) if (!iguais.has(t)) por(t, t.cantos, cena.hora === 'tarde' ? 9 : 7.5)
  for (const e of cena.enfeites) por(e, e.cantos || (e.a ? [e.a, e.b] : [[e.x, e.y]]), e.cantos ? (cena.estilo ? 4 : 1) : e.tipo === 'moinho' ? 20 * e.tam + 3 : e.tipo === 'campanario' ? 9 : /^navio/.test(e.peca) ? 7.5 : 4.5)
  const alcance = cena.hora === 'tarde' ? 0.8 : 0.34
  for (const o of cena.solidos || []) coisas.set(textoDe(o), caixaComSombra(o, cena.hora === 'tarde' ? SOMBRA_DA_TARDE : 1))
  for (const c of [...(cena.corpos || []), ...(cena.pisos || [])]) por(c, [[c.x, c.y]], Math.hypot(c.w, c.d) / 2 + 1 + (c.z1 || 0) * alcance)
  return coisas
}

/** Lado dos quarteirões em que a água mudada se conta. */
const QUARTEIRAO_DA_AGUA = 12.8

/** As caixas que mudaram entre duas cenas, em quadrados; `null` quando mudou tudo. */
export function caixasMudadas(antes, depois) {
  if (JSON.stringify(antes.nivel) !== JSON.stringify(depois.nivel) || !mesmoTerreno(antes.terreno, depois.terreno) || JSON.stringify(antes.campo) !== JSON.stringify(depois.campo)) return null
  const doSolo = soloMudado(antes.solo, depois.solo)
  const doResto = doSolo && caixasSemTerreno(antes, depois)
  const caixas = doResto && [...doResto, ...doSolo]
  // A duna se afasta da casa nova, e a areia da rua muda junto: o que mudou é maior que ela.
  return caixas && depois.terreno ? caixas.map(([x0, y0, x1, y1]) => [x0 - DUNA_INTEIRA, y0 - DUNA_INTEIRA, x1 + DUNA_INTEIRA, y1 + DUNA_INTEIRA]) : caixas
}
function caixasSemTerreno(antes, depois) {
  if (antes.tema || depois.tema) return caixasDeHoje(antes, depois)
  if (!antes.agua !== !depois.agua || (antes.agua && ['cor', 'areia', 'rocha'].some((k) => antes.agua[k] !== depois.agua[k]))) return null
  if (antes.hora !== depois.hora || JSON.stringify(antes.estilo) !== JSON.stringify(depois.estilo) || JSON.stringify(antes.imperio) !== JSON.stringify(depois.imperio)) return null
  const daAgua = antes.agua && antes.agua.campo !== depois.agua.campo ? aguaMudada(antes.agua.campo, depois.agua.campo, QUARTEIRAO_DA_AGUA) : []
  const doAlto = antes.relevo || depois.relevo ? caixasDoAlto(antes.relevo, depois.relevo) : []
  if (!daAgua || !doAlto) return null
  const deAntes = new Set(antes.telhados)
  const iguais = new Set(depois.telhados.filter((t) => deAntes.has(t)))
  const a = coisasDaCena(antes, iguais)
  const b = coisasDaCena(depois, iguais)
  const mudou = [...daAgua, ...doAlto]
  for (const [chave, caixa] of a) if (!b.has(chave)) mudou.push(caixa)
  for (const [chave, caixa] of b) if (!a.has(chave)) mudou.push(caixa)
  return mudou
}
