/** A régua da faixa do tempo sem tela: data vira lugar, lugar vira data, e o arrasto não apaga o que o zoom não mostra. */
import { expect, it } from 'vitest'
import { dataEm, eraDoHoje, marcasDaRegua, mesesDaFaixa, montarRegua, xDaData, type DataNaFaixa } from './faixaDoTempo'
import { campanhaDaSessaoEm, comDataNova, comEventoMovido, comEventoNaTecla, comEventoSalvo, linhaDaCampanha, vagaNoAno, type NivelDaData } from './linhaDoTempo'
import type { Evento, Tempo } from './tipos'

const CALENDARIO = { meses: Array.from({ length: 14 }, (_, indice) => ({ nome: `Lua ${indice + 1}`, dias: indice === 13 ? 5 : 26 })) }
const evento = (id: string, quando: DataNaFaixa): Evento => ({ id, titulo: id, quando, verbetes: ['vb-ana'], resumo: 'Um resumo.', segredo: false, sessaoId: 'vb-s1', campanhaId: 'camp' })
const eventos = [
  evento('marco', { era: 'antiga', ano: -300, mes: 14, dia: 5 }),
  evento('cerco', { era: 'reis', ano: 1382 }),
  evento('farol', { era: 'reis', ano: 1520, mes: 3 }),
  evento('porto', { era: 'reis', ano: 1524, mes: 3, dia: 9 }),
]
const tempo: Tempo = { formato: 1, eras: [{ id: 'antiga', nome: 'Antes do mar', campanhaId: 'camp' }, { id: 'reis', nome: 'Era dos Reis', campanhaId: 'camp' }, { id: 'vazia', nome: 'Depois', campanhaId: 'camp' }], faixas: [], eventos }
const daSessao = campanhaDaSessaoEm(new Map())
const linha = linhaDaCampanha(tempo, 'camp', daSessao, true)
const regua = montarRegua(linha, mesesDaFaixa(CALENDARIO, eventos), { ano: 1523, mes: 2, dia: 1 })

const lugar = (data: DataNaFaixa): number => {
  const x = xDaData(regua, data)
  if (x === null) throw new Error(`sem lugar para ${JSON.stringify(data)}`)
  return x
}

it('cada data tem um lugar só, na ordem, e o lugar devolve a mesma data em cada zoom', () => {
  const emOrdem: DataNaFaixa[] = [
    { era: 'antiga', ano: -300 },
    { era: 'antiga', ano: -300, mes: 14, dia: 5 },
    { era: 'reis', ano: 1382 },
    { era: 'reis', ano: 1450 },
    { era: 'reis', ano: 1520, mes: 3 },
    { era: 'reis', ano: 1523, mes: 2, dia: 1 },
    { era: 'reis', ano: 1524, mes: 3, dia: 9 },
    { era: 'reis', ano: 1524, mes: 3, dia: 10 },
    { era: 'reis', ano: 1524, mes: 14, dia: 5 },
  ]
  const lugares = emOrdem.map(lugar)
  expect(lugares).toEqual([...lugares].sort((a, b) => a - b))
  expect(new Set(lugares).size).toBe(emOrdem.length)
  for (const data of emOrdem) {
    expect(dataEm(regua, lugar(data), 'dias')).toEqual({ t: 'data', ...data })
    expect(dataEm(regua, lugar(data), 'anos')).toEqual({ t: 'data', era: data.era, ano: data.ano })
  }
  expect(dataEm(regua, lugar({ era: 'reis', ano: 1524, mes: 3, dia: 9 }), 'meses')).toEqual({ t: 'data', era: 'reis', ano: 1524, mes: 3 })
  expect(dataEm(regua, regua.largura, 'dias')).toEqual({ t: 'era', era: 'vazia' })
  // De bem perto, com o começo do ano e o do mês fora da tela, a régua ainda diz em que ano e em que mês se está.
  const naBeira = marcasDaRegua(regua, { x: -lugar({ era: 'reis', ano: 1524, mes: 3, dia: 9 }) * 60, z: 60 }, 400).filter(({ x, t }) => x === 0 && t !== 'dia')
  expect(naBeira.map(({ texto }) => texto)).toEqual(['1524', 'Lua 3'])
})

it('soltar no mesmo ano, no zoom dos anos, guarda o mês e o dia; noutro ano, muda só a data', () => {
  const mover = (data: DataNaFaixa, nivel: NivelDaData) => comDataNova(tempo, 'porto', data, nivel, 'camp', daSessao)
  expect(mover({ era: 'reis', ano: 1524 }, 'anos')).toBe(tempo)
  const outro = mover({ era: 'reis', ano: 1520, mes: 3, dia: 2 }, 'dias').eventos.find((um) => um.id === 'porto')
  expect(outro).toEqual({ ...eventos[3], quando: { era: 'reis', ano: 1520, mes: 3, dia: 2 } })
  // O hoje: a era cujos anos o contêm; antes de todas, a última; depois do fim, a que começou por último antes dele.
  expect([-300, 1400, 1600, -900].map((ano) => eraDoHoje(linha, ano))).toEqual(['antiga', 'reis', 'reis', 'vazia'])
})

it('dentro do ano manda a data, na Lista e na faixa: o ano sem mês vem primeiro, e só troca de lugar quem tem a mesma data', () => {
  const doAno = [
    evento('tarde', { era: 'reis', ano: 1500, mes: 5 }),
    evento('so-ano', { era: 'reis', ano: 1500 }),
    evento('dia', { era: 'reis', ano: 1500, mes: 3, dia: 9 }),
    evento('mes', { era: 'reis', ano: 1500, mes: 3 }),
  ]
  const lida = (de: Tempo) => linhaDaCampanha(de, 'camp', daSessao, true)
  const ordem = (de: Tempo) => lida(de).emOrdem.map(({ id }) => id)
  const foraDeOrdem = { ...tempo, eventos: doAno }
  const naRegua = montarRegua(lida(foraDeOrdem), mesesDaFaixa(CALENDARIO, doAno), null)
  const porLugar = [...doAno].sort((a, b) => (xDaData(naRegua, a.quando) ?? 0) - (xDaData(naRegua, b.quando) ?? 0)).map(({ id }) => id)
  expect(porLugar).toEqual(['so-ano', 'mes', 'dia', 'tarde'])
  expect(ordem(foraDeOrdem)).toEqual(porLugar)

  const comOutro = comEventoSalvo(foraDeOrdem, 'outro', { titulo: 'Outro', era: 'reis', ano: 1500, resumo: '', segredo: false }, 'camp', daSessao)
  expect(ordem(comOutro)).toEqual(['so-ano', 'outro', 'mes', 'dia', 'tarde'])
  const naTecla = (id: string) => comEventoNaTecla(comOutro, id, 1, lida(comOutro), 'camp', daSessao)
  const trocado = naTecla('so-ano')
  expect(typeof trocado === 'string' ? trocado : ordem(trocado)).toEqual(['outro', 'so-ano', 'mes', 'dia', 'tarde'])
  expect(naTecla('dia')).toBe('data')
  expect(doAno.map((um) => vagaNoAno(lida(comOutro), um, 'reis', 1500))).toEqual([{ de: 4, ate: 4 }, { de: 0, ate: 1 }, { de: 3, ate: 3 }, { de: 2, ate: 2 }])
  // Solto no próprio lugar, nada muda: sem aviso falso com Desfazer.
  expect(comEventoMovido(comOutro, 'dia', { t: 'ano', era: 'reis', ano: 1500, antesDe: null }, 'camp', daSessao)).toBe(comOutro)
})
