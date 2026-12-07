// @vitest-environment node
/**
 * G1 e G2 do kit magnético (docs/design/kit-magnetico/PLANO.md §10), a leitura: o teto da rodada somando todas as regras
 * de subir (`sobePorRodada`) e a etiqueta na ficha de quem ataca (`etiquetaEm: 'quemUsa'`), que só a subida do acumulador
 * aceita (a peça da técnica, a condição e o "Vale em" do dano seguem recusando: não há versão 16 da mecânica). 2 testes.
 */
import { describe, expect, it } from 'vitest'
import { golpeVale, type FatosDoGolpe } from '../valeEm'
import { frasesDoAcumulador } from './frases'
import { acumuladorParaGuardar, lerAcumulador, valeEmDoGolpeLido } from './ler'
import { VERSAO_DO_ACUMULADOR } from './modelo'

const BASE = { v: VERSAO_DO_ACUMULADOR, id: 'acu_carga', nome: 'Carga', maximo: 3, desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'nada' } }

describe('G1: o teto da rodada somando todas as regras', () => {
  it('lê, diz e regrava o sobePorRodada; 0 ou 100 = torto (aviso, sem teto)', () => {
    const lido = lerAcumulador({ ...BASE, sobe: [{ quando: 'acerta', quanto: 1 }, { quando: 'apanha', quanto: 1 }], sobePorRodada: 1 })
    const torto = [0, 100].map((n) => lerAcumulador({ ...BASE, sobe: [{ quando: 'acerta', quanto: 1 }], sobePorRodada: n }))
    expect([
      lido.acumulador?.sobePorRodada,
      lido.deAppNovo,
      lido.avisos,
      lido.acumulador === null ? null : acumuladorParaGuardar(lido.acumulador).sobePorRodada,
      lido.acumulador === null ? [] : frasesDoAcumulador(lido.acumulador).filter((frase) => frase.includes('somando')),
      torto.map((um) => [um.acumulador?.sobePorRodada, um.deAppNovo, um.avisos.some((aviso) => aviso.includes('por rodada'))]),
    ]).toEqual([1, false, [], 1, ['Sobe no máximo 1 por rodada, somando todas as regras'], [[undefined, false, true], [undefined, false, true]]])
  })
})

describe('G2: a etiqueta na ficha de quem ataca', () => {
  it('a subida lê e confere o quemUsa; a peça, a condição e o "Vale em" do dano seguem recusando', () => {
    const se = { em: 'todo', etiqueta: 'Metálico', etiquetaEm: 'quemUsa' }
    const lido = lerAcumulador({ ...BASE, sobe: [{ quando: 'apanha', quanto: 1, se }], valeEm: se })
    const regra = lido.acumulador?.sobe[0]
    const fatos = (deQuemUsa: readonly string[]): FatosDoGolpe => ({ tecnica: null, tiro: false, corpoACorpo: true, etiquetas: [], etiquetasDoAlvo: ['Metálico'], etiquetasDeQuemUsa: deQuemUsa })
    const filtro = regra !== undefined && regra.quando !== 'naoLida' ? regra.se : undefined
    expect([
      filtro,
      filtro === undefined ? null : [golpeVale(filtro, fatos(['metalico'])), golpeVale(filtro, fatos([]))],
      lido.acumulador?.valeEm,
      lido.avisos.some((aviso) => aviso.includes('vale em')),
      valeEmDoGolpeLido(se),
      lido.acumulador === null ? [] : frasesDoAcumulador(lido.acumulador).filter((frase) => frase.startsWith('Sobe')),
    ]).toEqual([se, [true, false], undefined, true, null, ['Sobe: +1 ao receber dano (só nos golpes de quem é Metálico)']])
  })
})
