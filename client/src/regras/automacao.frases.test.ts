/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (d1): as frases da ficha "Ao acionar" e o menu junto do alvo
 * (`regras/automacao/frases.ts`). O mestre lê frase, nunca id nem tipo (plano §4): a lista da jornada sai exata, todo
 * tipo de efeito tem frase sem o id do alvo, e o menu põe primeiro o que o alvo provavelmente vai fazer.
 */
import { describe, expect, it } from 'vitest'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { createEmptyMap } from '../lib/mapFactory'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData } from '../types/map'
import { fraseDoAcionarAgora } from './automacao/fraseDoFeito'
import { fraseDaLista, fraseDoEfeito, propostasDoAlvo, type NomeNaFrase } from './automacao/frases'
import { novaAutomacao } from './automacao/limites'
import { nomeDoAlvo } from './automacao/nomes'

const COMPORTA: NomeNaFrase = { artigo: 'a', nome: 'Grande Comporta' }
const ID_ESCONDIDO = 'id-que-o-mestre-nao-ve'

/** Um efeito de cada um dos 12 tipos, todos apontando para o mesmo id (que não pode aparecer na frase). */
const UM_DE_CADA: EfeitoDaAutomacao[] = [
  { tipo: 'estado', ligado: true, alvo: ID_ESCONDIDO, valor: 'cheia' },
  { tipo: 'nivel', ligado: true, alvo: ID_ESCONDIDO, valor: 'baixa' },
  { tipo: 'enchente', ligado: true, alvo: ID_ESCONDIDO, valor: 'comecar', ate: 60 },
  { tipo: 'comporta', ligado: true, alvo: ID_ESCONDIDO, valor: 'fechar' },
  { tipo: 'porta', ligado: true, alvo: ID_ESCONDIDO, valor: 'trancar' },
  { tipo: 'luz', ligado: true, alvo: ID_ESCONDIDO, valor: 'apagar' },
  { tipo: 'perigo', ligado: true, alvo: ID_ESCONDIDO, valor: 'por', perigo: 'vapor' },
  { tipo: 'gas', ligado: true, alvo: ID_ESCONDIDO, valor: 'desligar' },
  { tipo: 'esteira', ligado: true, alvo: ID_ESCONDIDO, valor: 'avancar', rodadas: 3, cadaS: 6 },
  { tipo: 'relogio', ligado: true, alvo: ID_ESCONDIDO, valor: 'somar', segundos: 120 },
  { tipo: 'avisar', ligado: true, alvo: 'quemTocou', valor: 'quemTocou', frase: 'Range.' },
  { tipo: 'versao', ligado: true, alvo: ID_ESCONDIDO, valor: 'quebrada' },
]

describe('as frases do "Ao acionar"', () => {
  it('a lista da jornada sai exata, e todo tipo de efeito tem frase sem o id do alvo', () => {
    const lista: AutomacaoDoAcionavel = { ...novaAutomacao(), efeitos: [{ tipo: 'comporta', ligado: true, alvo: 'grande-comporta', valor: 'fechar' }] }
    expect(fraseDaLista(lista, () => COMPORTA)).toBe('Ao puxar: fechar a Grande Comporta. Puxar de novo: abre.')
    expect(fraseDaLista(undefined, () => COMPORTA, 'girar')).toBe('Ao girar: nada ainda.')
    // A ponte se baixa e a cancela se ergue: a frase fala como o menu delas, e o que se grava continua "abrir".
    const map: MapData = { ...createEmptyMap('m', 'Fosso', 10, 10, 64), props: [criarMovel('ponteLevadica', { x: 200, y: 200 }, 64, 'ponte'), criarMovel('cancelaListrada', { x: 400, y: 400 }, 64, 'cancela')] }
    const move = (alvo: string): AutomacaoDoAcionavel => ({ ...novaAutomacao(), efeitos: [{ tipo: 'passagem', ligado: true, alvo, valor: 'abrir' }] })
    const nomeDe = (efeito: EfeitoDaAutomacao): NomeNaFrase | null => nomeDoAlvo(map, efeito)
    expect(fraseDaLista(move('ponte'), nomeDe, 'pisar', true)).toBe('Ao pisar: baixar a ponte levadiça. Quando o peso sai: ergue.')
    expect(fraseDaLista(move('cancela'), nomeDe)).toBe('Ao puxar: erguer a cancela listrada. Puxar de novo: abaixa.')
    expect([fraseDoAcionarAgora(move('ponte'), [], nomeDe), fraseDoAcionarAgora({ ...move('cancela'), puxada: true, efeitos: move('cancela').efeitos.map((e) => ({ ...e, antes: 'fechada' })) }, [], nomeDe)]).toEqual([{ frase: 'Baixou a ponte levadiça.' }, { frase: 'Abaixou a cancela listrada.' }])
    for (const efeito of UM_DE_CADA) {
      const frase = fraseDoEfeito(efeito, null)
      expect(frase.length, efeito.tipo).toBeGreaterThan(0)
      expect(frase, efeito.tipo).not.toContain(ID_ESCONDIDO)
    }
  })

  it('o aviso que fecha a frase com ponto não ganha outro (nada de ".”.")', () => {
    const roda: AutomacaoDoAcionavel = {
      ...novaAutomacao(),
      efeitos: [
        { tipo: 'comporta', ligado: true, alvo: 'grande-comporta', valor: 'fechar' },
        { tipo: 'avisar', ligado: true, alvo: 'quemTocou', valor: 'quemTocou', frase: 'A roda range.' },
      ],
    }
    expect(fraseDaLista(roda, () => COMPORTA)).toBe('Ao puxar: fechar a Grande Comporta e avisar quem tocou: “A roda range.” Puxar de novo: abre.')
    expect(fraseDoAcionarAgora(roda, [], () => COMPORTA)).toEqual({ frase: 'Fechou a Grande Comporta e avisou quem tocou: “A roda range.”' })
  })

  it('o passo com atraso diz "depois de N s" na frase da lista', () => {
    const roda: AutomacaoDoAcionavel = {
      ...novaAutomacao(),
      efeitos: [
        { tipo: 'comporta', ligado: true, alvo: 'grande-comporta', valor: 'fechar', atrasoS: 5 },
        { tipo: 'avisar', ligado: true, alvo: 'quemTocou', valor: 'quemTocou', frase: 'Range', atrasoS: 60 },
      ],
    }
    expect(fraseDaLista(roda, () => COMPORTA)).toBe('Ao puxar: fechar a Grande Comporta depois de 5 s e avisar quem tocou depois de 1 min: “Range”. Puxar de novo: abre.')
  })

  it('o menu junto do alvo põe primeiro o que o alvo provavelmente vai fazer', () => {
    const primeiro = (efeitos: EfeitoDaAutomacao[]) => (efeitos[0] === undefined ? null : `${efeitos[0].tipo}:${String(efeitos[0].valor)}`)
    expect(primeiro(propostasDoAlvo({ tipo: 'comporta', id: 'c', fechada: false }))).toBe('comporta:fechar')
    expect(primeiro(propostasDoAlvo({ tipo: 'comporta', id: 'c', fechada: true }))).toBe('comporta:abrir')
    expect(primeiro(propostasDoAlvo({ tipo: 'porta', id: 'p', aberta: false, trancada: true }))).toBe('porta:destrancar')
    expect(primeiro(propostasDoAlvo({ tipo: 'agua', id: 'a', alta: true, enche: false }))).toBe('nivel:baixa')
    expect(primeiro(propostasDoAlvo({ tipo: 'luz', id: 'l', apagada: true }))).toBe('luz:acender')
    expect(primeiro(propostasDoAlvo({ tipo: 'sala', id: 's', perigo: null, esteira: false }))).toBe('perigo:por')
  })
})
