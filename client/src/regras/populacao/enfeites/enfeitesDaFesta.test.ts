/** AS CHAVES DOS ENFEITES: desligada e ligada, cada peça volta para onde estava; em qualquer ordem, o que cabia volta a caber. */
import { expect, it } from 'vitest'
import { mulberry32 } from '../../../lib/dados3d/acaso'
import type { MapData } from '../../../types/map'
import { type EnfeitesDaFesta, ENFEITES_DE_FABRICA } from '../../../types/populacao'
import { cidadeErguida, GRADE } from '../../cidade/mar/mar.testkit'
import { ESCOLHAS_DA_CIDADE } from '../../cidade/pronta/escolhas'
import { manchaDasCasas } from '../rua/mancha'
import { comMudancaDosEnfeites, enfeitesQueFaltam } from './enfeitesDaFesta'

const TETO_DA_PROVA_MS = 240_000
const SORTEIOS = 60

/** A praça de uma cidade murada, pintada como o Largo da festa: inteira e cada vez mais só no meio, até não caber tudo. */
function largos(): readonly MapData[] {
  const map = cidadeErguida(ESCOLHAS_DA_CIDADE, 7)
  const praca = map.cidade?.bairros.find((b) => b.praca !== undefined)?.praca
  if (praca === undefined) throw new Error('a cidade tem uma praça')
  const { x, y, raio } = praca
  const lados = Array.from({ length: Math.ceil(raio) * 2 + 2 }, (_, k) => Math.floor(k - raio))
  const casas = lados.flatMap((c) => lados.map((l) => [Math.floor(x) + c, Math.floor(y) + l] as const)) // as const: a coluna e a linha
  return [0.3, raio * 0.15, raio * 0.35].map((beira) => {
    const mancha = manchaDasCasas(casas.filter(([c, l]) => Math.hypot(c + 0.5 - x, l + 0.5 - y) <= raio - beira), { casa: GRADE })
    if (mancha === null) throw new Error('a praça tem chão')
    return { ...map, gente: [{ id: 'rua', sala: 'rua', quantidade: 24, zona: 'z', mancha }] }
  })
}

const CHAVES = ['palco', 'roda', 'bandeirinhas', 'lanternas'] as const
type Chave = (typeof CHAVES)[number]
const DESLIGADA: Pick<EnfeitesDaFesta, Chave> = { palco: false, roda: 'nada', bandeirinhas: 0, lanternas: 0 }

it('cada chave desligada e ligada traz a peça de volta para o mesmo lugar, e em qualquer ordem o palco, a roda e os varais voltam', () => {
  const pracas = largos()
  const falhas: string[] = []
  for (let v = 0; v < SORTEIOS; v += 1) {
    const praca = pracas[v % pracas.length]
    const sorte = mulberry32(v + 1)
    let n = 0
    const cheio: EnfeitesDaFesta = { ...ENFEITES_DE_FABRICA, limpa: true, roda: v % 4 < 2 ? 'fogueira' : 'mastro' }
    let map: MapData = { ...praca, gente: praca.gente?.map((a) => ({ ...a, id: `rua-${v}`, sala: `rua-${v}` })) }
    let enfeites = cheio
    const acertar = (querem: EnfeitesDaFesta | null): void => {
      const mudanca = enfeitesQueFaltam(map, querem === null ? null : { enfeites: querem, zona: 'z', salas: [`rua-${v}`] }, () => `n${(n += 1)}`)
      if (mudanca !== null) map = comMudancaDosEnfeites(map, mudanca, querem === null ? null : 'z')
    }
    const por = (chave: Chave, ligada: boolean): void => {
      enfeites = { ...enfeites, [chave]: (ligada ? cheio : DESLIGADA)[chave] }
      acertar(enfeites)
    }
    const pecas = (): string[] => (map.festaNoMapa?.[0]?.pecas ?? []).flatMap(({ papel, id }) => map.props.flatMap((p) => (p.id === id ? [[papel, p.x, p.y, p.rotation ?? 0, p.width].join('|')] : []))).sort()
    const grandes = (): string => ['palco', 'tambores', 'roda'].filter((papel) => pecas().some((p) => p.startsWith(papel))).join()
    const varais = (): number => pecas().filter((p) => p.startsWith('bandeirinhas') || p.startsWith('lanternas')).length
    acertar(cheio)
    const [eram, eramGrandes, eramVarais] = [pecas(), grandes(), varais()]
    const conferir = (oQue: string): void => {
      if (grandes() !== eramGrandes || varais() < eramVarais) falhas.push(`${v} ${oQue}: era ${eramGrandes} e ${eramVarais} varais; ficou ${grandes()} e ${varais()}`)
    }
    for (const chave of CHAVES) {
      por(chave, false)
      por(chave, true)
      const agora = pecas()
      const sumiram = eram.filter((p) => !agora.includes(p))
      if (sumiram.length > 0) falhas.push(`${v} ${chave}: não voltou ${sumiram.join(' ')}; ficou ${agora.join(' ')}`)
    }
    // Em qualquer ordem, com mais de uma desligada ao mesmo tempo.
    for (let k = 0; k < 6; k += 1) por(CHAVES[Math.floor(sorte() * CHAVES.length)] ?? 'palco', sorte() < 0.5)
    const ordem = CHAVES.map((chave) => ({ chave, vez: sorte() })).sort((a, b) => a.vez - b.vez)
    for (const { chave } of ordem) por(chave, true)
    conferir(`ordem ${ordem.map((o) => o.chave).join()}`)
    acertar(null)
    acertar(enfeites)
    conferir('a festa religada')
  }
  expect(falhas).toEqual([])
}, TETO_DA_PROVA_MS)
