import { describe, expect, it } from 'vitest'
import { sorteioDaSemente } from '../olhares/olhares'
import { DIFERENCAS_DA_FALSA, PECAS_DA_BALANCA_MAX, PECAS_DA_BALANCA_MIN, PESOS_DA_BALANCA_MAX, type BalancaDoPuzzle, type BalancaNoProgresso, type DiferencaDaFalsa, type LugarNaBalanca } from '../tipos'
import {
  aFalsa,
  apontar,
  avisosDaBalanca,
  balancaPadrao,
  comAPronta,
  comecoDaBalanca,
  comoIgualar,
  gerarBalanca,
  naBandeja,
  pecasQueCabem,
  pesagensQuePrecisa,
  pesar,
  porNoPrato,
  primeiraPesagem,
  PRONTAS_DA_BALANCA,
} from './balanca'

/**
 * A BALANÇA (25/12/2026). As metas foram escritas antes do código:
 *   achar a falsa: quem raciocina, lendo errado 5% das pesagens, resolve na 1ª ou 2ª tentativa em 80% ou mais; quem chuta, em 25% ou menos;
 *   equilibrar: quem raciocina iguala em até 8 pesagens em 90% ou mais;
 *   500 sementes de cada jogo, todas com solução dentro do limite.
 */
const QUEM = { personagemId: null, tokenId: 't1', nome: 'Robô' }
const LE_ERRADO = 0.05
const PARTIDAS = 400
const SEMENTES = 500
const TEMPO_MS = 60_000

const pronta = (id: string): BalancaDoPuzzle => {
  const achada = PRONTAS_DA_BALANCA.find((p) => p.id === id)
  if (achada === undefined) throw new Error(`sem a pronta ${id}`)
  return comAPronta(balancaPadrao(), achada)
}

// ------------------------------------------------------------------ a prova: a menor quantidade de pesagens, por busca

/** O que ainda pode ser: `u` sem saber o lado, `h` se for pesada, `l` se for leve; o resto é boa. */
interface Duvida { u: number; h: number; l: number }

/** Se dá para achar a falsa com `n` pesagens, qualquer que seja ela: a busca passa por toda divisão possível dos pratos. */
function daPara(total: number, { u, h, l }: Duvida, n: number, memoria: Map<string, boolean>, primeiroPrato?: number): boolean {
  if (u + h + l <= 1) return true
  if (n === 0) return false
  const chave = `${u},${h},${l},${n},${primeiroPrato ?? ''}`
  const lembrada = memoria.get(chave)
  if (lembrada !== undefined) return lembrada
  const boas = total - u - h - l
  let achou = false
  for (let eu = 0; eu <= u && !achou; eu++)
    for (let eh = 0; eh <= h && !achou; eh++)
      for (let el = 0; el <= l && !achou; el++)
        for (let du = 0; du <= u - eu && !achou; du++)
          for (let dh = 0; dh <= h - eh && !achou; dh++)
            for (let dl = 0; dl <= l - el && !achou; dl++) {
              const esquerda = eu + eh + el
              const direita = du + dh + dl
              if (esquerda < direita || esquerda === 0 || esquerda - direita > boas) continue
              if (primeiroPrato !== undefined && esquerda !== primeiroPrato) continue
              achou =
                daPara(total, { u: u - eu - du, h: h - eh - dh, l: l - el - dl }, n - 1, memoria) &&
                daPara(total, { u: 0, h: eu + eh, l: du + dl }, n - 1, memoria) &&
                daPara(total, { u: 0, h: du + dh, l: eu + el }, n - 1, memoria)
            }
  memoria.set(chave, achou)
  return achou
}

const duvidaInicial = (pecas: number, diferenca: DiferencaDaFalsa): Duvida => (diferenca === 'naoSabe' ? { u: pecas, h: 0, l: 0 } : { u: 0, h: diferenca === 'pesada' ? pecas : 0, l: diferenca === 'leve' ? pecas : 0 })

describe('Balança: sempre tem solução', () => {
  it('a conta das pesagens bate com a busca, para toda quantidade de peças e todo tipo de falsa', () => {
    for (const diferenca of DIFERENCAS_DA_FALSA)
      for (let pecas = PECAS_DA_BALANCA_MIN; pecas <= PECAS_DA_BALANCA_MAX; pecas++) {
        const n = pesagensQuePrecisa(pecas, diferenca)
        const memoria = new Map<string, boolean>()
        expect(daPara(pecas, duvidaInicial(pecas, diferenca), n, memoria, primeiraPesagem(pecas, diferenca)), `${pecas} peças, ${diferenca}, em ${n}, começando como a ficha manda`).toBe(true)
        expect(daPara(pecas, duvidaInicial(pecas, diferenca), n - 1, new Map()), `${pecas} peças, ${diferenca}: ${n - 1} não bastam`).toBe(false)
        expect(pecasQueCabem(n, diferenca)).toBeGreaterThanOrEqual(pecas)
      }
  }, TEMPO_MS)

  it('as de fábrica e 500 sementes de cada jogo cabem no limite; a montada sem saída é avisada', () => {
    for (const { id } of PRONTAS_DA_BALANCA) expect(avisosDaBalanca(pronta(id)), id).toEqual([])
    for (let semente = 0; semente < SEMENTES; semente++) {
      const sorteio = sorteioDaSemente(semente)
      const pecas = PECAS_DA_BALANCA_MIN + Math.floor(sorteio() * (PECAS_DA_BALANCA_MAX - PECAS_DA_BALANCA_MIN + 1))
      const diferenca = DIFERENCAS_DA_FALSA[Math.floor(sorteio() * DIFERENCAS_DA_FALSA.length)]
      const falsa = gerarBalanca({ ...balancaPadrao(), modo: 'falsa', pecas, diferenca, limite: 1 }, semente)
      expect(avisosDaBalanca(falsa), `falsa ${semente}`).toEqual([])
      for (const doisPratos of [false, true]) {
        const quantos = 3 + Math.floor(sorteio() * (PESOS_DA_BALANCA_MAX - 2))
        const carga = gerarBalanca({ ...balancaPadrao(), modo: 'equilibrar', doisPratos, pesos: Array.from({ length: quantos }, (_, i) => i + 1) }, semente)
        expect(carga.pesos).toHaveLength(quantos)
        expect(new Set(carga.pesos).size).toBe(quantos)
        const jeito = comoIgualar(carga)
        expect(jeito, `carga ${semente}`).not.toBeNull()
        const soma = (indices: readonly number[]) => indices.reduce((total, i) => total + carga.pesos[i], 0)
        expect(soma(jeito?.doOutroLado ?? [])).toBe(carga.carga + soma(jeito?.comACarga ?? []))
      }
    }
    expect(avisosDaBalanca({ ...pronta('nove'), limite: 1 })).toHaveLength(1)
    expect(avisosDaBalanca({ ...pronta('feira'), pesos: [2, 4, 8], carga: 5 })).toHaveLength(1)
  }, TEMPO_MS)
})

// ------------------------------------------------------------------ os robôs jogam pelo mesmo motor da tela

type Rodada = { esquerda: number[]; direita: number[] }

function comPratos(balanca: BalancaDoPuzzle, jogo: BalancaNoProgresso, { esquerda, direita }: Rodada): BalancaNoProgresso {
  let agora = jogo
  for (let i = 0; i < jogo.lugares.length; i++) {
    const lugar: LugarNaBalanca = esquerda.includes(i) ? 'esquerda' : direita.includes(i) ? 'direita' : 'mesa'
    agora = porNoPrato(balanca, agora, i, lugar) ?? agora
  }
  return agora
}

/** O que a pessoa lê na balança: uma em cada vinte vezes ela se confunde. */
const lido = (desce: number, sorteio: () => number): number => (sorteio() < LE_ERRADO ? Math.floor(sorteio() * 3) - 1 : Math.sign(desce))

interface Suspeita { peca: number; pesaMais: boolean }

function tentativasAteAchar(balanca: BalancaDoPuzzle, semente: number, raciocina: boolean): number {
  // Outra semente: com a mesma, o robô sortearia junto com o mestre e adivinharia a falsa.
  const sorteio = sorteioDaSemente(semente * 31 + 17)
  let jogo = comecoDaBalanca({ ...balanca, semente })
  const mesa = { ...balanca, semente }
  for (let tentativa = 1; tentativa <= 20; tentativa++) {
    let suspeitas: Suspeita[] = Array.from({ length: mesa.pecas }, (_, peca) => peca).flatMap((peca) =>
      mesa.diferenca === 'naoSabe' ? [{ peca, pesaMais: true }, { peca, pesaMais: false }] : [{ peca, pesaMais: mesa.diferenca === 'pesada' }],
    )
    const daria = ({ esquerda, direita }: Rodada, { peca, pesaMais }: Suspeita): number => (esquerda.includes(peca) ? (pesaMais ? -1 : 1) : direita.includes(peca) ? (pesaMais ? 1 : -1) : 0)
    for (let pesagem = 0; raciocina && pesagem < mesa.limite && new Set(suspeitas.map((s) => s.peca)).size > 1; pesagem++) {
      // Imagina algumas pesagens e fica com a que deixa menos dúvida no pior caso.
      let melhor: { rodada: Rodada; sobra: number } | null = null
      for (let ideia = 0; ideia < 120; ideia++) {
        const ordem = Array.from({ length: mesa.pecas }, (_, i) => i).sort(() => sorteio() - 0.5)
        const cada = 1 + Math.floor(sorteio() * Math.floor(mesa.pecas / 2))
        const rodada = { esquerda: ordem.slice(0, cada), direita: ordem.slice(cada, cada * 2) }
        const sobra = Math.max(...[-1, 0, 1].map((lado) => suspeitas.filter((s) => daria(rodada, s) === lado).length))
        if (melhor === null || sobra < melhor.sobra) melhor = { rodada, sobra }
      }
      if (melhor === null) break
      const { rodada } = melhor
      const feito = pesar(mesa, comPratos(mesa, jogo, rodada), QUEM)
      if (typeof feito === 'string') throw new Error(feito)
      jogo = feito.jogo
      const viu = lido(jogo.notas.at(-1)?.desce ?? 0, sorteio)
      const restam = suspeitas.filter((s) => daria(rodada, s) === viu)
      if (restam.length > 0) suspeitas = restam
    }
    const alvo = suspeitas[Math.floor(sorteio() * suspeitas.length)].peca
    const dito = apontar(mesa, porNoPrato(mesa, jogo, alvo, 'apontada') ?? jogo, QUEM)
    if (dito === null) throw new Error('ninguém apontado')
    if (dito.certa) return tentativa
    jogo = dito.jogo
  }
  return Infinity
}

/** Guarda os jeitos que ainda batem com tudo o que viu e tenta um deles. */
function pesagensAteIgualar(balanca: BalancaDoPuzzle, semente: number): number {
  const sorteio = sorteioDaSemente(semente * 31 + 17)
  const jeitos = Array.from({ length: 2 ** balanca.pesos.length - 1 }, (_, i) => balanca.pesos.flatMap((_peso, k) => (((i + 1) >> k) & 1 ? [k] : [])))
  const soma = (indices: readonly number[]) => indices.reduce((total, i) => total + balanca.pesos[i], 0)
  const total = soma(balanca.pesos.map((_, i) => i))
  let cargas = Array.from({ length: total }, (_, i) => i + 1)
  let jogo = comecoDaBalanca(balanca)
  for (let pesagem = 1; pesagem <= 40; pesagem++) {
    const meio = cargas[Math.floor(cargas.length / 2)]
    const servem = jeitos.filter((jeito) => cargas.includes(soma(jeito)))
    const jeito = [...servem].sort((a, b) => Math.abs(soma(a) - meio) - Math.abs(soma(b) - meio))[0] ?? jeitos[Math.floor(sorteio() * jeitos.length)]
    const feito = pesar({ ...balanca, limite: 0 }, comPratos(balanca, jogo, { esquerda: [], direita: jeito }), QUEM)
    if (typeof feito === 'string') {
      // O mesmo jeito de novo: a leitura errada fechou as portas, e ele recomeça a conta.
      cargas = Array.from({ length: total }, (_, i) => i + 1).filter((carga) => carga !== soma(jeito))
      continue
    }
    jogo = feito.jogo
    if (feito.igualou) return pesagem
    const viu = lido(jogo.notas.at(-1)?.desce ?? 0, sorteio)
    const restam = cargas.filter((carga) => (viu === 0 ? carga !== soma(jeito) : Math.sign(soma(jeito) - carga) === viu))
    cargas = restam.length > 0 ? restam : Array.from({ length: total }, (_, i) => i + 1)
  }
  return Infinity
}

const parte = (certos: number): number => certos / PARTIDAS

describe('Balança: os robôs', () => {
  it('quem raciocina acha a falsa em até duas tentativas, e quem chuta quase nunca', () => {
    const contas: Record<string, number> = {}
    for (const id of ['seis', 'nove', 'doze']) {
      const jogadas = Array.from({ length: PARTIDAS }, (_, i) => tentativasAteAchar(pronta(id), 9000 + i, true))
      contas[`${id} na 1ª`] = parte(jogadas.filter((n) => n === 1).length)
      contas[`${id} até a 2ª`] = parte(jogadas.filter((n) => n <= 2).length)
      expect(contas[`${id} até a 2ª`], id).toBeGreaterThanOrEqual(0.8)
    }
    contas['nove no chute'] = parte(Array.from({ length: PARTIDAS }, (_, i) => tentativasAteAchar(pronta('nove'), 9000 + i, false)).filter((n) => n <= 2).length)
    expect(contas['nove no chute']).toBeLessThanOrEqual(0.25)
  }, TEMPO_MS)

  it('quem raciocina iguala a carga da feira em até 8 pesagens, mesmo só sabendo qual lado pesa mais', () => {
    const jogadas = Array.from({ length: PARTIDAS }, (_, i) => pesagensAteIgualar({ ...pronta('feira'), mostraQuanto: false }, 7000 + i)).sort((a, b) => a - b)
    expect(parte(jogadas.filter((n) => n <= 8).length)).toBeGreaterThanOrEqual(0.9)
  }, TEMPO_MS)

  it('a recusa não gasta pesagem, mexer num prato prende a balança, e apontar a errada recomeça com outra falsa', () => {
    const balanca = pronta('nove')
    const comeco = comecoDaBalanca(balanca)
    expect(pesar(balanca, comeco, QUEM)).toBe('pratos_vazios')
    expect(pesar(balanca, comPratos(balanca, comeco, { esquerda: [0, 1], direita: [2] }), QUEM)).toBe('pratos_desiguais')
    const feito = pesar(balanca, comPratos(balanca, comeco, { esquerda: [0, 1, 2], direita: [3, 4, 5] }), QUEM)
    if (typeof feito === 'string') throw new Error(feito)
    expect(feito.jogo).toMatchObject({ solta: true, feitas: 1 })
    expect(pesar(balanca, feito.jogo, QUEM)).toBe('ja_pesou')
    expect(porNoPrato(balanca, feito.jogo, 0, 'mesa')?.solta).toBe(false)
    const errada = aFalsa(balanca, 0).peca === 0 ? 1 : 0
    const apontada = porNoPrato(balanca, feito.jogo, errada, 'apontada')
    if (apontada === null) throw new Error('não apontou')
    const dito = apontar(balanca, apontada, QUEM)
    expect(dito).toMatchObject({ certa: false, jogo: { trocas: 1, feitas: 0, notas: [] } })
    expect(naBandeja(dito?.jogo ?? comeco, 'mesa')).toHaveLength(9)
    const falsas = Array.from({ length: 30 }, (_, trocas) => aFalsa(balanca, trocas).peca)
    expect(new Set(falsas).size).toBeGreaterThan(4)
  })
})
