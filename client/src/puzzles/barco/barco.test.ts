import { describe, expect, it } from 'vitest'
import type { CarriedItem } from '../../types/map'
import { agirNoPuzzle, pecasPostas, progressoInicial } from '../motor'
import { novoDesafio } from '../../lib/desafios'
import { sorteioDaSemente } from '../olhares/olhares'
import { AVARIAS_DO_BARCO, DESENHOS_DO_BARCO, OBRAS_DO_BARCO, type AcaoNoPuzzle, type BarcoDoPuzzle, type ProgressoDoPuzzle, type Puzzle, type QuemMexe } from '../tipos'
import { barcoNoProgresso, barcoPadrao, GESTO_DA_OBRA, itemDoMaterial, materiaisDoPuzzle, MELHORIAS_NO_EDITOR, obraNoProgresso, obrasDoBarco, PRONTOS_DO_BARCO, quantasPedidas } from './barco'
import { ehPegar } from './carga'
import { LADO_DO_ALVO, lugarDaObra, pontosDaObra } from './geometria'
import { passosDoRisco, passosDoToque, RAIO_DE_PEGAR, type Ponto } from './gesto'

/**
 * O PUZZLE DO BARCO (25/12/2026). As metas foram escritas antes do código:
 *   reparar: 400 partidas com 250 ms de reação, 15% de gesto torto e 8% de material errado; 100% terminam, mediana entre 25 e 90 s com 3 avarias;
 *   melhorar: 400 partidas, 100% terminam, mediana entre 20 e 90 s para 2 melhorias;
 * O melhorar nasceu com gestos curtos (16,2 s) e ficou abaixo da meta: os gestos é que mudaram (a carga vem do gancho, a adriça se puxa três vezes), e a meta ficou.
 * As faixas de tempo valem para uma pessoa só. Em dupla o conserto sai em menos tempo (a primeira medida, 18 s): ali o teste cobra só que acabe e que ajudar valha a pena;
 *   em toda jogada, mochilas + barco = o que havia no começo: nada em dobro, nada some.
 */
const PARTIDAS = 400
const REACAO_MS = 250
const GESTO_TORTO = 0.15
const MATERIAL_ERRADO = 0.08
const TEMPO_MS = 60_000

const quem = (nome: string): QuemMexe => ({ personagemId: null, tokenId: `t-${nome}`, nome })
const pessoas = ['Ana', 'Bia'] as const
const comBarco = (barco: BarcoDoPuzzle): Puzzle => {
  const { minigame } = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 0, y: 0 })
  if (minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  return { ...minigame.puzzle, encaixes: [], troca: null, futuro: barco }
}

interface Mesa {
  puzzle: Puzzle
  progresso: ProgressoDoPuzzle
  mochilas: CarriedItem[][]
}

/** O material do puzzle, repartido entre as duas (ou todo com a Ana, sozinha), com um item que não é de barco nenhum. */
function mesaCom(barco: BarcoDoPuzzle, gente = 2): Mesa {
  const mochilas: CarriedItem[][] = pessoas.map((nome) => [{ id: `flor-${nome}`, nome: 'Flor', itemId: 'flor', quantidade: 1 }])
  materiaisDoPuzzle(barco).forEach(({ itemId, nome, quantidade }) => {
    const daAna = Math.ceil(quantidade / gente)
    for (const [i, quantos] of [daAna, quantidade - daAna].entries()) if (quantos > 0) mochilas[i].push({ id: `${itemId}-${i}`, nome, itemId, quantidade: quantos })
  })
  const puzzle = comBarco(barco)
  return { puzzle, progresso: progressoInicial(puzzle), mochilas }
}

let ids = 0

const unidades = (mesa: Mesa): number => mesa.mochilas.flat().reduce((soma, vaga) => soma + (vaga.quantidade ?? 1), 0) + pecasPostas(mesa.progresso).length

/** Joga pelo motor do host; o que voltou para a outra pessoa cai na mochila dela. */
function agir(mesa: Mesa, i: number, acao: AcaoNoPuzzle): string[] {
  const antes = unidades(mesa)
  const feito = agirNoPuzzle(mesa.puzzle, mesa.progresso, mesa.mochilas[i], acao, { quem: quem(pessoas[i]), agora: 0, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `n-${(ids += 1)}` })
  mesa.progresso = feito.progresso
  mesa.mochilas[i] = feito.mochila
  for (const efeito of feito.efeitos) if (efeito.tipo === 'devolver') mesa.mochilas[pessoas.findIndex((nome) => `t-${nome}` === efeito.para.tokenId)].push(efeito.vaga)
  expect(unidades(mesa)).toBe(antes)
  return feito.efeitos.map((efeito) => (efeito.tipo === 'recusado' ? efeito.motivo : efeito.tipo))
}

/** As duas trabalham ao mesmo tempo, cada uma no relógio dela. Devolve os segundos até resolver. */
function partida(barco: BarcoDoPuzzle, semente: number, gente: 1 | 2, deUmaVez = false): number {
  const sorteio = sorteioDaSemente(semente)
  const mesa = mesaCom(barco, gente)
  const relogio = gente === 1 ? [0] : [0, 700]
  const torto = (): number => (sorteio() + sorteio() - 1) * 24
  for (let jogada = 0; mesa.progresso.resolvido === null; jogada++) {
    if (jogada > 600) throw new Error(`a partida ${semente} não acaba`)
    const i = relogio.length === 1 || relogio[0] <= relogio[1] ? 0 : 1
    const estado = barcoNoProgresso(mesa.progresso)
    const abertas = obrasDoBarco(barco).slice(0, quantasPedidas(barco)).filter(({ id }) => obraNoProgresso(estado, id).pronta === null)
    const falta = abertas.flatMap((obra) => obra.materiais.filter(({ itemId, quantidade }) => obraNoProgresso(estado, obra.id).postos.reduce((s, p) => s + (p.vaga.itemId === itemId ? p.quantos : 0), 0) < quantidade).map(({ itemId }) => ({ obra: obra.id, itemId })))
    const minha = falta.find(({ itemId }) => mesa.mochilas[i].some((vaga) => vaga.itemId === itemId))
    // Tocar direto na parte: achar o lugar no barco e tocar, sem escolher nada na mochila.
    if (minha !== undefined && deUmaVez) {
      relogio[i] += REACAO_MS + 700 + sorteio() * 600
      expect(agir(mesa, i, { tipo: 'materiais', obra: minha.obra })).toEqual([])
      continue
    }
    // Ler a lista, achar na mochila, arrastar: o erro escolhe a vaga vizinha.
    if (minha !== undefined) {
      const errou = sorteio() < MATERIAL_ERRADO
      const vaga = mesa.mochilas[i].find((v) => (errou ? v.itemId === 'flor' : v.itemId === minha.itemId))
      if (vaga === undefined) throw new Error('sem a vaga')
      relogio[i] += REACAO_MS + 700 + sorteio() * 600 + 800 + sorteio() * 500
      expect(agir(mesa, i, { tipo: 'material', obra: minha.obra, vagaId: vaga.id }).includes('nao_serve')).toBe(errou)
      continue
    }
    // O gesto: cada ponto custa ver, ir até lá e, às vezes, errar o lugar.
    const pronta = abertas.find((obra) => obra.materiais.every(({ itemId }) => !falta.some((f) => f.obra === obra.id && f.itemId === itemId)))
    if (pronta === undefined) {
      relogio[i] += 500
      continue
    }
    const pontos = pontosDaObra(barco.barco, pronta.id)
    const feitos = obraNoProgresso(estado, pronta.id).passos
    const alvo = pontos[feitos]
    const longe = sorteio() < GESTO_TORTO ? 120 : 0
    const mao: Ponto = { x: alvo.x + torto() + longe, y: alvo.y + torto() }
    const de: Ponto = feitos === 0 ? mao : pontos[feitos - 1]
    const agora = GESTO_DA_OBRA[pronta.id].jeito === 'toque' ? passosDoToque(pontos, feitos, mao) : passosDoRisco(pontos, feitos, de, mao, GESTO_DA_OBRA[pronta.id].soOMaisPerto)
    relogio[i] += REACAO_MS + (sorteio() - 0.5) * 180 + 420 + sorteio() * 260
    if (agora > feitos) agir(mesa, i, { tipo: 'trabalhar', obra: pronta.id, ate: agora })
  }
  return Math.max(...relogio) / 1000
}

const mediana = (lista: number[]): number => [...lista].sort((a, b) => a - b)[Math.floor(lista.length / 2)]
const pronto = (id: string): BarcoDoPuzzle => {
  const achado = PRONTOS_DO_BARCO.find((p) => p.id === id)
  if (achado === undefined) throw new Error(`sem o pronto ${id}`)
  return achado.mudar(barcoPadrao())
}

describe('Barco no estaleiro: os robôs', () => {
  it('reparar e melhorar terminam sempre, no tempo escrito antes, e nenhuma unidade se perde nem dobra', () => {
    const jogar = (barco: BarcoDoPuzzle, semente: number, gente: 1 | 2) => Array.from({ length: PARTIDAS }, (_, i) => partida(barco, semente + i, gente))
    const reparar = [jogar(barcoPadrao(), 5000, 1), jogar(barcoPadrao(), 5000, 2)].map(mediana)
    const melhorar = [jogar({ ...pronto('viagem'), quantas: 2 }, 8000, 1), jogar({ ...pronto('viagem'), quantas: 2 }, 8000, 2)].map(mediana)
    console.info(`[barco] medianas, sozinha e em dupla: reparar 3 avarias ${reparar.map((s) => s.toFixed(1)).join(' e ')} s; melhorar 2 ${melhorar.map((s) => s.toFixed(1)).join(' e ')} s`)
    for (const [[sozinha, dupla], piso] of [[reparar, 25], [melhorar, 20]] as const) {
      expect(sozinha).toBeGreaterThanOrEqual(piso)
      expect(sozinha).toBeLessThanOrEqual(90)
      expect(dupla).toBeLessThan(sozinha)
    }
    // Quem toca direto na parte pula a ida à mochila. O tempo é só medido: a faixa de cima é a de quem escolhe o material.
    const direto = [barcoPadrao(), { ...pronto('viagem'), quantas: 2 }].map((barco) => mediana(Array.from({ length: PARTIDAS }, (_, i) => partida(barco, 5000 + i, 1, true))))
    console.info(`[barco] tocando direto na parte, sozinha: reparar ${direto[0].toFixed(1)} s; melhorar ${direto[1].toFixed(1)} s`)
  }, TEMPO_MS)

  it('todo gesto tem os pontos que promete, e um traço que passa por todos o completa, nos três barcos', () => {
    for (const barco of DESENHOS_DO_BARCO)
      for (const obra of OBRAS_DO_BARCO) {
        const pontos = pontosDaObra(barco, obra)
        const { jeito, passos, soOMaisPerto } = GESTO_DA_OBRA[obra]
        expect(pontos, `${barco} ${obra}`).toHaveLength(passos)
        let feitos = 0
        let mao = pontos[0]
        for (const ponto of pontos) {
          feitos = jeito === 'toque' ? passosDoToque(pontos, feitos, ponto) : passosDoRisco(pontos, feitos, mao, ponto, soOMaisPerto)
          mao = ponto
        }
        expect(feitos, `${barco} ${obra}`).toBe(passos)
        for (const { x, y } of pontos) expect(x > 20 && x < 1170 && y > 40 && y < 940, `${barco} ${obra}: ${Math.round(x)},${Math.round(y)} dentro do quadro`).toBe(true)
      }
    // Dois lugares nunca ficam um em cima do outro: o de baixo não receberia o material.
    for (const barco of DESENHOS_DO_BARCO)
      for (const lista of [AVARIAS_DO_BARCO, MELHORIAS_NO_EDITOR])
        lista.forEach((a, i) => {
          for (const b of lista.slice(i + 1)) {
            const [p, q] = [lugarDaObra(barco, a), lugarDaObra(barco, b)]
            expect(Math.hypot(p.x - q.x, p.y - q.y), `${barco}: ${a} e ${b}`).toBeGreaterThanOrEqual(LADO_DO_ALVO)
          }
        })
  })

  it('a costura só anda pela ordem: o rabisco que começa pelo fim não conta, nem no começo nem no meio', () => {
    for (const barco of DESENHOS_DO_BARCO) {
      const pontos = pontosDaObra(barco, 'vela')
      const riscar = (feitos: number, caminho: readonly number[]): number => caminho.reduce((soma, i, n) => passosDoRisco(pontos, soma, pontos[caminho[Math.max(0, n - 1)]], pontos[i], GESTO_DA_OBRA.vela.soOMaisPerto), feitos)
      expect([riscar(0, [5, 4, 3, 2, 1]), riscar(3, [5, 4]), riscar(3, [3, 4, 5])], barco).toEqual([0, 3, 6])
    }
  })

  it('tocar na parte sem nada na mão leva tudo o que ela pede e a pessoa tem; com a lista escondida, não leva nem conta nada', () => {
    const mesa = mesaCom(barcoPadrao())
    mesa.mochilas[0] = [{ id: 't1', nome: 'Tábua', itemId: itemDoMaterial('tabua'), quantidade: 1 }, { id: 't2', nome: 'Tábua', itemId: itemDoMaterial('tabua'), quantidade: 2 }, { id: 'p', nome: 'Prego', itemId: itemDoMaterial('prego'), quantidade: 9 }]
    agir(mesa, 0, { tipo: 'materiais', obra: 'casco' })
    expect(obraNoProgresso(barcoNoProgresso(mesa.progresso), 'casco').postos.map(({ vaga, quantos }) => [vaga.nome, quantos])).toEqual([['Tábua', 3], ['Prego', 6]])
    expect(mesa.mochilas[0]).toMatchObject([{ id: 'p', quantidade: 3 }])
    expect(agir(mesa, 0, { tipo: 'materiais', obra: 'casco' })).toEqual(['sem_material'])
    const segredo = mesaCom({ ...barcoPadrao(), mostraMateriais: false }, 1)
    // Ela tem as tábuas do casco e não tem nada da vela: a resposta é a mesma, sem castigo e sem gastar.
    segredo.mochilas[0] = segredo.mochilas[0].filter(({ nome }) => nome !== 'Lona' && nome !== 'Corda')
    expect([agir(segredo, 0, { tipo: 'materiais', obra: 'casco' }), agir(segredo, 0, { tipo: 'materiais', obra: 'vela' }), segredo.progresso.erros]).toEqual([['sem_material'], ['sem_material'], 0])
  })

  it('a mão que desce em qualquer lugar do anel pega a peça da vez, e parada num lugar só não faz mais de dois pontos', () => {
    const noAnel: Ponto[] = []
    for (let x = -RAIO_DE_PEGAR; x <= RAIO_DE_PEGAR; x += 2) for (let y = -RAIO_DE_PEGAR; y <= RAIO_DE_PEGAR; y += 2) if (Math.hypot(x, y) <= RAIO_DE_PEGAR) noAnel.push({ x, y })
    const falhas: string[] = []
    for (const barco of DESENHOS_DO_BARCO)
      for (const obra of OBRAS_DO_BARCO.filter((o) => GESTO_DA_OBRA[o].jeito === 'risco' && o !== 'vela')) {
        const pontos = pontosDaObra(barco, obra)
        const descer = (i: number, feitos: number): number[] =>
          noAnel.map((d) => {
            const mao = { x: pontos[i].x + d.x, y: pontos[i].y + d.y }
            return passosDoRisco(pontos, feitos, mao, mao, GESTO_DA_OBRA[obra].soOMaisPerto)
          })
        pontos.forEach((_, i) => {
          // Onde a mão desce para começar: o primeiro ponto e, na carga, cada peça no gancho.
          const pegou = descer(i, i).filter((feitos) => feitos > i).length
          if ((i === 0 || ehPegar(obra, i)) && pegou < noAnel.length) falhas.push(`${barco} ${obra} ${i + 1}: pega em ${Math.round((100 * pegou) / noAnel.length)}% do anel`)
          const parada = Math.max(...descer(i, 0))
          if (parada > 2) falhas.push(`${barco} ${obra} ${i + 1}: a mão parada faz ${parada} pontos`)
        })
      }
    expect(falhas).toEqual([])
  })

  it('duas pessoas põem juntas sem passar do que a obra pede, e o que não começou volta a quem pôs', () => {
    const mesa = mesaCom(barcoPadrao())
    // As duas têm sobra: sete tábuas cada uma, e o casco pede quatro.
    for (const i of [0, 1]) mesa.mochilas[i] = [{ id: `tabuas-${i}`, nome: 'Tábua', itemId: itemDoMaterial('tabua'), quantidade: i === 0 ? 3 : 7 }]
    agir(mesa, 0, { tipo: 'material', obra: 'casco', vagaId: 'tabuas-0' })
    agir(mesa, 1, { tipo: 'material', obra: 'casco', vagaId: 'tabuas-1' })
    expect(mesa.mochilas.map((mochila) => mochila[0]?.quantidade ?? 0)).toEqual([0, 6])
    expect(agir(mesa, 1, { tipo: 'material', obra: 'casco', vagaId: 'tabuas-1' })).toEqual(['material_completo'])
    expect(agir(mesa, 0, { tipo: 'trabalhar', obra: 'casco', ate: 1 })).toEqual(['falta_material'])
    agir(mesa, 1, { tipo: 'pegarDeVolta', obra: 'casco' })
    expect(mesa.mochilas.map((mochila) => mochila.reduce((soma, vaga) => soma + (vaga.quantidade ?? 1), 0))).toEqual([3, 7])
    expect(pecasPostas(mesa.progresso)).toEqual([])
  })
})
