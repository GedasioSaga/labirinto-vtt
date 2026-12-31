import { describe, expect, it } from 'vitest'
import { luzDoObjeto } from '../../lib/luzDoFogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { efeitoEmVigor } from '../../lib/mobilia/efeitosDaPeca'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import type { MapData, Prop } from '../../types/map'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, ESTADOS_DO_LUGAR, NEVES_DO_LUGAR, TAMANHOS_DO_LUGAR, TIPOS_DO_FROSTPUNK, type EscolhasDoLugar, type TipoDoFrostpunk } from '../../types/mapa/lugares'
import { classeDoChao } from '../bordas/tabelas'
import { chaoDoMapaComCalor, fontesDeCalor } from '../calor/derrete'
import { comOLugar, foiMexido, plantaDoLugar, refeito, type LugarPosto } from '../lugares/montar'
import { chaosQueSomem, defeitos, GRADE, mapaDoMestre, pintadoEm } from '../lugares/roboDosLugares.testkit'
import { comOBairro } from './bairro'
import { comANevascaDele } from './nevasca'

/**
 * O ROBÔ DOS LUGARES DO FROSTPUNK: 60 sementes por lugar, com o tamanho, a entrada, o estado, a neve e o calor rodando juntos. Além do que todo lugar
 * cumpre (`roboDosLugares.testkit.ts`), "Nenhuma" não deixa neve em chão, telhado, peça nem canto; apagado ou em ruína, nada acende, derrete nem
 * esquenta o chão; e a força do calor pedida é a da ficha de cada fonte. A neve e o estado não mudam a planta. O bairro nasce com os três lugares,
 * volta igual do disco, e nem o calor nem trocar a escolha de um deles cobre o chão dos outros.
 */

const SEMENTES = 60

/** Sem isto o lugar não é ele. */
const SEMPRE_TEM: Readonly<Record<TipoDoFrostpunk, readonly NonNullable<Prop['mobilia']>[]>> = {
  pracaDoGerador: ['geradorCentral', 'torreDeCalor', 'tuboGigante', 'postoDeCarvao'],
  minaDeCarvao: ['guinchoDeMina', 'esteiraDeCarga', 'siloComFaixa', 'veioDeMinerio', 'trilhoDeMina'],
  estufaERefeitorio: ['horta', 'plantacaoEmFileiras', 'panelaoDoRefeitorio', 'mesaDeBanquete', 'torreDeCalor'],
  casaDasCaldeiras: ['caldeiraColossal', 'caldeiraDeFornalha', 'mesaDeComando', 'siloComFaixa'],
  postoNaNevasca: ['bancadaDeRadio', 'macaComLencol', 'balaoDeCesto', 'torreDeVigia', 'trenoAVapor'],
  portaoDaCidade: ['portaoDeEngrenagem', 'torreDeCalor', 'siloComFaixa', 'fogaoALenhaDeFerro'],
}

/** O que falta ou sobra no lugar que acabou de nascer. */
function faltas({ map, lugar }: LugarPosto, { tipo, estado, neve, calor }: EscolhasDoLugar): string[] {
  const erros: string[] = []
  const ids = new Set(lugar.pecas.map((p) => p.id))
  const props = map.props.filter((p) => ids.has(p.id))
  for (const peca of SEMPRE_TEM[tipo as TipoDoFrostpunk]) if (!props.some((p) => p.mobilia === peca)) erros.push(`nasceu sem ${peca}`) // as: o laço só passa os do frostpunk
  if (!props.some((p) => p.id === lugar.placa && (p.luminoso?.texto ?? '') !== '')) erros.push('nasceu sem o nome na placa')
  const telhados = map.regions.filter((r) => ids.has(r.id) && r.room?.telhado?.neve !== undefined)
  if (neve === 'nenhuma') {
    for (const p of map.floor) if (p.material !== undefined && classeDoChao(p.material) === 'neve') erros.push(`chão ${p.material} sem neve pedida`)
    for (const c of map.carimbos ?? []) if (/nev/.test(c.tipo)) erros.push(`${c.tipo} sem neve pedida`)
    for (const p of props) if (/nev/i.test(p.mobilia ?? '') || /neve|soterrad/i.test(p.mobiliaVersao ?? '')) erros.push(`${p.mobilia} ${p.mobiliaVersao} sem neve pedida`)
    if (telhados.length > 0) erros.push('telhado com neve sem neve pedida')
  } else if (telhados.length === 0) erros.push('nenhum telhado com neve')
  if (estado !== 'funcionando') {
    for (const p of props) if (luzDoObjeto(p) !== null) erros.push(`${p.mobilia} aceso`)
    if (fontesDeCalor(props, GRADE).length > 0) erros.push('ainda derrete a neve')
    for (const p of map.floor) if (p.material === 'chapa-aquecida' || p.material === 'grelha-com-gelo') erros.push(`${p.material} sem fogo embaixo`)
  }
  if (calor !== undefined) for (const p of props) if ((efeitoEmVigor(p, 'calor')?.valor ?? calor) !== calor) erros.push(`${p.mobilia} com outra força do calor`)
  return erros
}

describe('os lugares do frostpunk', () => {
  it('cabem, deixam a ficha chegar a todo andar e saem sem rastro, em 60 sementes por lugar', { timeout: 180_000 }, () => {
    const mestre = mapaDoMestre()
    const ruins: string[] = []
    for (const tipo of TIPOS_DO_FROSTPUNK) {
      for (let s = 0; s < SEMENTES; s += 1) {
        const escolhas: EscolhasDoLugar = {
          tipo, semente: 97 * s + 5, tamanho: TAMANHOS_DO_LUGAR[s % 3], cor: CORES_DO_LUGAR[s % 6], entrada: ENTRADAS_DO_LUGAR[s % 4], gente: 'media',
          estado: ESTADOS_DO_LUGAR[Math.floor(s / 3) % 3], hora: s % 2 === 0 ? 'dia' : 'noite', neve: NEVES_DO_LUGAR[Math.floor(s / 2) % 4], ...(s % 5 === 0 ? {} : { calor: 3 + (s % 5) * 4 }),
        }
        for (const erro of defeitos(mestre, escolhas, s % 6 === 0, faltas)) ruins.push(`${tipo} ${escolhas.tamanho} ${escolhas.estado} semente ${escolhas.semente} entrada ${escolhas.entrada}: ${erro}`)
      }
    }
    // Um ao lado do outro, no mesmo mapa: o chão de um não cobre o do outro.
    for (const [i, primeiro] of TIPOS_DO_FROSTPUNK.entries()) {
      const segundo = TIPOS_DO_FROSTPUNK[(i + 1) % TIPOS_DO_FROSTPUNK.length]
      let n = 0
      const juntos = [primeiro, segundo].reduce((map, tipo, k) => comOLugar(map, 0, { tipo, semente: 7, tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'nenhuma' }, { em: [1 + k * 65, 1] }, () => `par-${(n += 1)}`)?.map ?? map, createEmptyMap('par', 'Par', 130, 60, GRADE))
      for (const erro of chaosQueSomem(juntos)) ruins.push(`${primeiro} e depois ${segundo}: ${erro}`)
    }
    expect(ruins).toEqual([])
  })

  it('trocar a neve ou o estado não anda parede, porta nem móvel, e sem neve o posto não liga a nevasca', () => {
    const mudou: string[] = []
    /** O que existe numa escolha e não em outra. O entulho da ruína é a mais. */
    const vaiEVem: readonly string[] = ['bonecoDeNeve', 'geloPendurado', 'salamandra']
    for (const tipo of TIPOS_DO_FROSTPUNK) {
      for (const tamanho of TAMANHOS_DO_LUGAR) {
        const planta = (neve: EscolhasDoLugar['neve'], estado: EscolhasDoLugar['estado']) => plantaDoLugar({ tipo, tamanho, semente: 21, neve, estado })
        const antes = planta('media', 'funcionando')
        const paredes = ({ salas, muros, portas }: typeof antes): string => JSON.stringify([salas.map((s) => s.pontos), muros.map(({ de, ate }) => [de, ate]), portas])
        for (const neve of NEVES_DO_LUGAR) {
          for (const estado of ESTADOS_DO_LUGAR) {
            const agora = planta(neve, estado)
            const onde = new Set(agora.objetos.map((o) => o.em.join()))
            const andou = antes.objetos.filter((o) => !vaiEVem.includes(o.tipo) && !onde.has(o.em.join())).map((o) => o.tipo)
            if (paredes(agora) !== paredes(antes) || andou.length > 0) mudou.push(`${tipo} ${tamanho} neve ${neve} ${estado}: ${andou.join(', ') || 'paredes'}`)
          }
        }
      }
    }
    expect(mudou).toEqual([])
    const vazio = createEmptyMap('v', 'V', 20, 20, GRADE)
    expect(comANevascaDele(vazio, { tipo: 'postoNaNevasca', neve: 'nenhuma' }).map).toBe(vazio)
    expect(comANevascaDele(vazio, { tipo: 'postoNaNevasca', neve: 'media' }).map).not.toBe(vazio)
    const naNevasca: MapData = { ...vazio, atmosfera: { sempre: { pronta: 'nevasca' } } }
    expect(comANevascaDele(naNevasca, { tipo: 'postoNaNevasca', neve: 'media' }).map, 'a atmosfera já traz a neve').toBe(naNevasca)
  })

  it('no bairro, o calor só pinta por cima da neve, e trocar a neve, o estado e a luz de um lugar não cobre o chão dos outros', { timeout: 120_000 }, () => {
    let n = 0
    const novoId = (): string => `c-${(n += 1)}`
    const { map } = comOBairro(createEmptyMap('bairro', 'Bairro', 70, 50, GRADE), 0, 'dia', novoId)
    const [semCalor, comCalor] = [pintadoEm(map.floor), pintadoEm(chaoDoMapaComCalor(map, map.floor))]
    const cobertos = new Set<string>()
    let derretidas = 0
    for (let y = GRADE / 2; y < map.height * GRADE; y += GRADE) {
      for (let x = GRADE / 2; x < map.width * GRADE; x += GRADE) {
        const [era, ficou] = [semCalor(x, y), comCalor(x, y)]
        if (era === ficou) continue
        derretidas += 1
        if (ficou !== 'neve-derretida' || classeDoChao(era ?? '') !== 'neve') cobertos.add(`${era} coberto por ${ficou}`)
      }
    }
    expect([...cobertos]).toEqual([])
    expect(derretidas).toBeGreaterThan(500)

    const ruins: string[] = []
    let atual = map
    // As trocas se acumulam, como o mestre faria: um lugar depois do outro, sem voltar ao começo.
    for (let i = 0; i < 24; i += 1) {
      const lugar = (atual.lugares ?? []).find((l) => l.tipo === (map.lugares ?? [])[i % 3].tipo)
      const muda: Partial<EscolhasDoLugar> = i % 4 === 3 ? { hora: i % 8 === 3 ? 'noite' : 'dia' } : i % 2 === 0 ? { neve: NEVES_DO_LUGAR[(i / 2) % 4] } : { estado: ESTADOS_DO_LUGAR[Math.floor(i / 4) % 3] }
      const depois = lugar === undefined ? null : refeito(atual, lugar.id, muda, novoId)
      if (depois === null) throw new Error(`não refez o lugar ${i}`)
      for (const material of chaosQueSomem(depois.map)) ruins.push(`${lugar?.tipo} com ${JSON.stringify(muda)}: some ${material}`)
      atual = depois.map
    }
    expect(ruins).toEqual([])
  })

  it('o bairro inteiro nasce com os três lugares e a cratera, só acende os postes de noite e volta igual do disco', () => {
    for (const hora of ['dia', 'noite'] as const) {
      let n = 0
      const { map } = comOBairro(createEmptyMap('bairro', 'Bairro', 70, 50, GRADE), 0, hora, () => `b-${(n += 1)}`)
      expect(map.lugares?.map((l) => l.tipo), hora).toEqual(['pracaDoGerador', 'casaDasCaldeiras', 'estufaERefeitorio'])
      expect(map.barranco?.riscos, hora).toHaveLength(3)
      expect(chaosQueSomem(map), hora).toEqual([])
      const postes = map.props.filter((p) => p.mobilia === 'lampiao')
      expect(postes.length, hora).toBeGreaterThan(9)
      expect(postes.filter((p) => (luzDoObjeto(p) !== null) !== (hora === 'noite')), hora).toEqual([])
      const aberto = deserializeMap(serializeMap(map))
      // A versão de fábrica não vai para o arquivo: volta sem ela, e é a mesma peça.
      expect(aberto.props, hora).toEqual(map.props.map(({ mobiliaVersao, ...p }) => ({ ...p, ...(normalizarVersaoDoMovel(p.mobilia, mobiliaVersao) === undefined ? {} : { mobiliaVersao }) })))
      expect(aberto.barranco, hora).toEqual(map.barranco)
      expect(aberto.lugares?.filter((l) => foiMexido(aberto, l)), hora).toEqual([])
    }
  })
})
