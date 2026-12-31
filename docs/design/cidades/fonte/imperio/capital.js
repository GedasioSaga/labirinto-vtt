/**
 * A CAPITAL que já vem pronta: o plano vira rua, muro, canal, aqueduto, monumento e bairro. A mesma semente com as
 * mesmas escolhas dá a mesma cidade; a cheia é o mesmo plano com mais quadras.
 */
import { comprimento, curto, dentroDoContorno, medirLinha, sorte } from '../contas.js'
import { criarEstado, porBairro } from '../cidade.js'
import { AGUA_PADRAO } from '../agua.js'
import { LARGURA_DO_AQUEDUTO } from './aqueduto.js'
import { JEITO_DA_CLASSE, MAIOR_TAMANHO, imperioDe, jeitoCompleto, paletaDaClasse } from './estilos.js'
import { usaFormato } from '../formatos/qualFormato.js'
import { DE_FORA, ESCALAS, MONUMENTOS, filaDosMonumentos } from './monumentos.js'
import { MEIO_CANAL, PALACIO, planoDaCapital } from './planoDaCapital.js'
import { cantosDoMonumento } from './obstaculos.js'

/** Um bairro tem no máximo tantas quadras: o Sorteio novo de um não refaz meia cidade. */
const QUADRAS_POR_BAIRRO = 4
/** A água da capital: é a do canal dela, e a do primeiro traço de quem começa sem canal. */
export const AGUA_DA_CAPITAL = { base: 'terra', ...AGUA_PADRAO, cor: 'rio', ondas: 0.3 }

export const capitalVazia = (largura, altura, semente) => ({ ...criarEstado(largura, altura, semente), tipo: 'imperio', monumentos: [], aquedutos: [] })

export function capitalPronta(semente, jeito = null) {
  let pronta = null
  for (const { estado } of erguer(semente, jeito)) pronta = estado
  return pronta
}

/** Quantos monumentos a capital cheia tem se ele não disser. */
export const monumentosDaCheia = (casas) => Math.min(40, 13 + Math.round(casas / 420))
/** Casas por quadra de 46 x 46 (a do oriental é maior), medido em 60 sementes por estilo; o que cada monumento toma sai à parte. */
const CASAS_POR_QUADRA = { classico: 27.4, oriental: 32.2, deserto: 26.2 }
const QUADRAS_POR_MONUMENTO = { classico: 0.54, oriental: 0.55, deserto: 0.24 }

/** De 1.000 a 10.000 casas: o plano ganha colunas e filas até a conta fechar. */
export function* capitalGrande(semente, casas, jeito = null) {
  const E = jeitoCompleto(jeito)
  const obras = jeito?.monumentos ?? monumentosDaCheia(casas)
  yield* erguer(semente, { ...jeito, monumentos: obras }, porteDaCheia(casas / CASAS_POR_QUADRA[E.estilo] + obras * QUADRAS_POR_MONUMENTO[E.estilo], E.estilo), jeito)
}

function porteDaCheia(quadras, estilo) {
  if (estilo === 'deserto') {
    const largura = Math.sqrt((quadras * 46 ** 2) / Math.PI + 67.5 ** 2) - 67.5
    const aneis = Math.max(2, Math.round(largura / 46))
    return { aneis, estica: largura / 46 / aneis }
  }
  // A cidade cresce para os lados e para o portão por igual, com o palácio perto do fundo.
  let melhor = null
  for (let colunas = 3; colunas < 20; colunas += 1) {
    for (let linhas = Math.max(3, Math.floor(colunas * 0.9)); linhas <= colunas * 1.45 + 1; linhas += 1) {
      const fundos = Math.max(1, Math.round(colunas * 0.3))
      const estica = Math.sqrt(quadras / (2 * colunas * (linhas + fundos + 2) - 4))
      if (!melhor || Math.abs(estica - 1) < Math.abs(melhor.estica - 1)) melhor = { colunas, linhas, fundos, estica }
    }
  }
  return melhor
}

/** Ergue a cidade aos poucos: cada `yield` tem mais um bairro de pé. `guardado` é o jeito que fica no estado. */
function* erguer(semente, jeito, porte = null, guardado = jeito) {
  const E = jeitoCompleto(jeito)
  const plano = planoDaCapital(semente, E, porte)
  let id = 0
  const novo = () => (id += 1)
  const travessia = plano.canal ? { travessia: 'pedra' } : null
  const ruas = plano.ruas.map((r) => {
    const n = novo()
    return { id: n, chave: n, reta: true, ...r, ...travessia }
  })
  const muralhas = plano.muros.map((m) => ({ id: novo(), fechada: true, quina: 25, ...m }))
  const monumentos = lugares(semente, E, plano).map((m) => ({ id: novo(), ...m }))
  const aquedutos = plano.aqueduto ? [{ id: novo(), p: ateAsTermas(plano, monumentos), largura: LARGURA_DO_AQUEDUTO }] : []
  let e = {
    ...criarEstado(plano.largura, plano.altura, semente), tipo: 'imperio', ...(guardado ? { jeito: guardado } : null), monumentos, aquedutos, ruas, muralhas,
    ...(plano.canal ? { agua: { ...AGUA_DA_CAPITAL, formas: plano.canal.map((p) => ({ id: novo(), faz: 'agua', p, raio: MEIO_CANAL, reta: true, beira: 'cais' })) } } : null),
    proximo: id + 1,
  }
  yield { estado: e, parte: 0 }
  const grupos = bairrosDaCapital(semente, E, plano)
  for (const [k, { classe, contorno }] of grupos.entries()) {
    e = porBairro(e, contorno, { semente: semente * 31 + k, escolhas: JEITO_DA_CLASSE[classe], paleta: paletaDaClasse(E.estilo, classe), classe }).estado
    yield { estado: e, parte: (k + 1) / grupos.length }
  }
}

/** A água corre reta até a beira da obra que a recebe; sem as termas, acaba na caixa d'água da quadra delas. */
function ateAsTermas({ aqueduto: { de, rumo }, termas }, monumentos) {
  const obra = monumentos.find((m) => m.tipo === 'termas')
  const [x, y] = obra ? [obra.x, obra.y] : termas.centro
  // A linha continua reta: a ponta é o pé da obra nela, e não o meio da obra.
  const l = (x - de[0]) * rumo[0] + (y - de[1]) * rumo[1]
  const em = (s) => [curto(de[0] + rumo[0] * s), curto(de[1] + rumo[1] * s)]
  if (!obra) return [de, em(l)]
  const P = cantosDoMonumento(obra, 0.3)
  let s = l
  while (s > 4 && dentroDoContorno(P, ...em(s))) s -= 0.1
  return [de, em(s)]
}

const emLista = new Intl.ListFormat('pt-BR')
/** Nos formatos da cidade não há canal com porto. */
const daFila = (estado) => (usaFormato(estado.jeito) ? { ...imperioDe(estado), canal: false } : imperioDe(estado))
/** Os tipos que ele pediu e que não acharam lugar nenhum na cidade. */
const deFora = (estado) => [...new Set(filaDosMonumentos(daFila(estado)))].filter((t) => !estado.monumentos.some((m) => m.tipo === t))

/**
 * O que ficou de fora do que ele pediu, e o que fazer: falta o canal, falta quadra, ou os tipos ligados não se repetem. Só
 * fala quando isso mudou de `antes` (a cidade que estava na mesa) para cá.
 */
export function avisoDosMonumentos(estado, antes) {
  const [E, dantes] = [imperioDe(estado), imperioDe(antes)]
  const avisos = !usaFormato(estado.jeito) && !E.canal && dantes.canal && E.quais.split('+').includes('porto') ? ['Sem o canal não há porto de rio: ele volta quando você ligar o Canal.'] : []
  const ha = estado.monumentos.length
  const fora = deFora(estado)
  const mudou = String(fora) !== String(deFora(antes)) || ['monumentos', 'quais', 'tamanho', 'estilo'].some((k) => dantes[k] !== E[k])
  if (ha >= E.monumentos || !mudou) return avisos
  if (ha === filaDosMonumentos(daFila(estado)).length) return [...avisos, `Com estes tipos a cidade tem ${ha === 1 ? 'só o palácio' : `${ha} monumentos`}. Ligue templo, jardim ou mercado para ter mais: estes se repetem.`]
  const semQuais = fora.length ? `, sem ${emLista.format(fora.map((t) => MONUMENTOS[t].nome.toLowerCase()))}` : ''
  return [...avisos, `Só ${ha === 1 ? 'coube o palácio' : `couberam ${ha} monumentos`}${semQuais}. ${E.tamanho < MAIOR_TAMANHO ? 'Aumente a cidade para caber mais.' : 'Esta já é a maior cidade: desligue algum tipo ou peça menos.'}`]
}

/** Cada monumento no lugar que o estilo quer para ele, com um pouco de sorteio entre os que servem. */
function lugares(semente, E, plano) {
  const fila = filaDosMonumentos(E)
  const livres = new Set(plano.celulas.filter((c) => c.inteira && !c.passaAgua))
  const postos = [{ tipo: 'palacio', x: plano.palacio.centro[0], y: plano.palacio.centro[1], giro: Math.round(plano.palacio.giro * 1000) / 1000, ...PALACIO }]
  let doForum = 0
  const guardar = (tipo, lugar, w, d) => postos.push({ tipo, x: lugar.ponto[0], y: lugar.ponto[1], giro: Math.round(lugar.giro * 1000) / 1000, w: curto(w), d: curto(d) })
  for (const [k, tipo] of fila.entries()) {
    const { w, d } = MONUMENTOS[tipo]
    if (tipo === 'palacio') continue
    const livre = tipo === 'circo' ? plano.circo : tipo === 'porto' ? plano.porto : DE_FORA.includes(tipo) ? plano.fora[(DE_FORA.indexOf(tipo) + (plano.lado > 0 ? 1 : 0)) % 2] : null
    if (livre) {
      guardar(tipo, livre(w, d), w, d)
      continue
    }
    const nota = (c) => {
      const s = sorte(semente, 421, k, Math.round(c.centro[0]), Math.round(c.centro[1])) * 0.12
      const naAvenida = c.naAvenida ? 0 : 3
      if (tipo === 'forum') return naAvenida + c.longe + s * 0.2 + (c.dentro ? 0 : 0.2)
      if (tipo === 'templo') return naAvenida + c.longe + (c.lado === doForum ? 0.6 : 0) + s * 0.2
      if (tipo === 'termas') return c === plano.termas ? -1 : Math.abs(c.longe - 0.6) + (c.naAvenida ? 0.4 : 0) + s
      if (tipo === 'circo') return c.doCirco ? 0 : 99
      if (tipo === 'arena') return Math.abs(c.longe - 0.58) + (c.naAvenida ? 0.5 : 0) + (c.lado === plano.lado ? 0.2 : 0) + s
      if (tipo === 'mercado') return naAvenida * 0.12 + Math.abs(c.longe - 0.66) + (c.noCanal ? -0.15 : 0) + s
      if (tipo === 'quartel') return 1 - c.noPortao + (c.naAvenida ? 0.5 : 0) + s
      if (tipo === 'porto') return (c.noCanal ? 0 : 99) + Math.abs(c.longe - 0.7) + (c.naAvenida ? 0.5 : 0) + s
      if (tipo === 'jardim') return c.longe + (c.naAvenida ? 0.35 : 0) + s
      return Math.abs(c.longe - 0.4) + (c.naAvenida ? 0.3 : 0) + s
    }
    const melhores = [...livres].filter((c) => tipo === 'circo' || !c.doCirco).map((c) => ({ c, n: nota(c) })).filter(({ n }) => n < 90).sort((a, b) => a.n - b.n)
    let posto = false
    for (const { c } of melhores.slice(0, 12)) {
      const frentes = [...c.frentes].sort((a, b) => (tipo === 'porto' ? Number(b.noCanal) - Number(a.noCanal) : 0) || b.rua - a.rua)
      for (const f of tipo === 'porto' ? frentes.filter((v) => v.noCanal) : frentes) {
        const escala = ESCALAS.find((v) => f.em(w * v, d * v))
        if (!escala) continue
        guardar(tipo, f.em(w * escala, d * escala), w * escala, d * escala)
        livres.delete(c)
        if (tipo === 'forum' && !doForum) doForum = c.lado
        posto = true
        break
      }
      if (posto) break
    }
  }
  return postos
}

function classeDa(c, plano) {
  if (c.noFlanco && c.lado !== plano.lado) return 'estrangeiros'
  if (c.naAvenida && !c.dentro) return 'comerciantes'
  if (c.longe < 0.46) return 'nobres'
  if (c.noCanal) return 'comerciantes'
  return c.longe > 0.72 ? 'povo' : 'artesaos'
}

/** Quadras vizinhas da mesma classe viram um bairro só. A do monumento entra junto: se ele sair, nascem casas ali. */
function bairrosDaCapital(semente, E, plano) {
  let grupos = plano.celulas.map((c) => ({ c, classe: classeDa(c, plano), n: 1 }))
  for (let mudou = true; mudou;) {
    mudou = false
    for (let i = 0; i < grupos.length && !mudou; i += 1) {
      for (let j = i + 1; j < grupos.length && !mudou; j += 1) {
        const [a, b] = [grupos[i], grupos[j]]
        if (a.classe !== b.classe || a.n + b.n > QUADRAS_POR_BAIRRO || a.n !== b.n) continue
        const junta = plano.juntar(a.c, b.c)
        if (!junta) continue
        grupos = [...grupos.filter((g) => g !== a && g !== b), { c: junta, classe: a.classe, n: a.n + b.n }]
        mudou = true
      }
    }
  }
  const [x, y] = plano.palacio.centro
  return grupos.map(({ c, classe }) => ({ classe, contorno: plano.contornoDe(c), perto: comprimento(c.centro[0] - x, c.centro[1] - y) })).sort((a, b) => a.perto - b.perto)
}

/** Quanto a avenida e o portão saem do eixo do palácio, em quadrados (0 = alinhados). */
export function foraDoEixo(estado, ponto) {
  const palacio = estado.monumentos.find((m) => m.tipo === 'palacio')
  return palacio ? Math.abs((ponto[0] - palacio.x) * Math.cos(palacio.giro) + (ponto[1] - palacio.y) * Math.sin(palacio.giro)) : 0
}
export const comprimentoDaAvenida = (estado) => medirLinha(estado.ruas[0].p).total
