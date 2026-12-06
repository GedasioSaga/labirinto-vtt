// @vitest-environment node
/**
 * Transformações, etapa M1 (docs/design/transformacoes/PLANO.md): a leitura das chaves novas da forma e a mecânica 15, o
 * "multiplica" do atributo (D2) e o custo por turno lido da mecânica da forma montada (D10). A Fadiga em % (D1) e o "não
 * deixa desligar" (D12) estão na store (stores/batalhaFabrica.m1Formas.test.ts) e no robô (lib/treino/roboDasTransformacoes.test.ts).
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { atributoComposto } from '../ajusteDaFicha'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { novoCartao, personagemDoArquivo, type CartaoDaFicha, type Personagem } from '../personagem'
import { custoPorTurno, formasComCustoPorTurno } from './custoPorTurno'
import { ficha } from './fichasDaFatiaB.testkit'
import { precisaDaVersao15, type Custo } from './mecanica/modelo'
import { mecanicaDoModeloNovo } from './mecanica/modelos'
import { cartaoComTextoGerado } from './mecanica/textoGerado'
import { lerPecas, pecasParaGuardar, PECA_DE_PARTIDA, type PecaTransformacao } from './mecanica/pecas'

const ATRIBUTOS = { forca: 20, agilidade: 50, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }
/** O Salvar do editor: o texto gerado e os modificadores da peça no cartão (`comOsModsDaForma`). */
const salvo = (cartao: CartaoDaFicha): CartaoDaFicha => cartaoComTextoGerado(novoCartao(cartao.nome), cartao, SISTEMA_DO_LABORATORIO, 'tecnica')
const dono = (): Personagem => ficha('Siegfried', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})

/** Lê e regrava a peça como o disco a guarda (a ida e a volta do Salvar). */
function regravada(crua: Record<string, unknown>): { json: string; versao15: boolean } {
  const lidas = lerPecas([crua])
  if (!lidas.ok) throw new Error(lidas.motivo)
  return { json: JSON.stringify(pecasParaGuardar(lidas.pecas)[0]), versao15: precisaDaVersao15({ pecas: lidas.pecas }) }
}

/** A forma montada pelo Salvar do editor com os custos pedidos (`uso` ausente = a Overload do modelo A Caçada Começa). */
function formaComCustos(nome: string, custos: Custo[], uso?: 'manter'): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const peca: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 0, mods: [], naoErra: false, fadiga: false }
  const mecanica = uso === undefined ? { ...base, custos, pecas: [peca] } : { ...base, uso, acao: 'livre' as const, custos, limite: {}, pecas: [peca] }
  const montado = cartaoComAMecanica(novoCartao(nome), mecanica, 'mestre', { personagem: dono(), sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

describe('M1: as chaves novas da forma e a mecânica 15', () => {
  it('a forma com a Fadiga em %, o multiplica e o "não deixa desligar" lê e regrava igual, e pede a 15', () => {
    const crua = { tipo: 'transformacao', dura: 1, mods: [{ atributo: 'agilidade', valor: 120, modo: 'multiplica' }], fadigaPorcento: 50, travada: true }
    expect(regravada(crua)).toEqual({ json: JSON.stringify(crua), versao15: true })
  })

  it('a forma de hoje (sem as chaves novas) regrava byte a byte igual e não pede a 15', () => {
    const crua = { tipo: 'transformacao', dura: 0, acoes: 0, mods: [{ atributo: 'forca', valor: 10 }], fadiga: false, escudo: 60, acabaQuando: { escudoZerou: true } }
    expect(regravada(crua)).toEqual({ json: JSON.stringify(crua), versao15: false })
  })
})

describe('M1 (D2): o multiplica do atributo da forma', () => {
  it('Agilidade 50 com a forma x1,2 ligada vale 60', () => {
    const forma = salvo(formaMontada('Ignição', dono(), { mods: [{ atributo: 'agilidade', valor: 120, modo: 'multiplica' }] }))
    const ligado: Personagem = { ...dono(), abas: { transformacoes: [forma] }, cartoesAtivos: [forma.id] }
    expect([forma.modificadores, atributoComposto(ligado, 'agilidade').total]).toEqual([[{ atributo: 'agilidade', delta: 0, vezes: 120 }], 60])
  })

  it('a ficha relida do arquivo guarda o vezes do cartão', () => {
    const forma = salvo(formaMontada('Ignição', dono(), { mods: [{ atributo: 'agilidade', valor: 120, modo: 'multiplica' }] }))
    const relida = personagemDoArquivo(JSON.parse(JSON.stringify({ ...dono(), abas: { transformacoes: [forma] } })))
    expect(relida?.abas.transformacoes?.[0]?.modificadores).toEqual([{ atributo: 'agilidade', delta: 0, vezes: 120 }])
  })
})

describe('M1 (D10): o custo por turno lido da mecânica da forma montada', () => {
  const vinte: Custo = { recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }
  const dez: Custo = { recurso: 'sp', quanto: { fixo: 10 }, quando: 'porTurno' }

  it('a Overload montada com 20 SP ao usar e 10 SP por vez cobra 10 a cada vez', () => {
    expect(custoPorTurno(formaComCustos('Caçada', [vinte, dez]), dono())).toEqual({ tipo: 'valor', recurso: 'sp', valor: 10, porTurno: true })
  })

  it('a "Ligar e manter" montada com os dois custos cobra o por vez (não o de ligar); a ficha de texto segue pelo Requisito', () => {
    const brasa = formaComCustos('Brasa', [vinte, dez], 'manter')
    const ligada: Personagem = { ...dono(), abas: { transformacoes: [brasa] }, cartoesAtivos: [brasa.id] }
    const deTexto = { campos: { requisito: 'Gasta 5 SP por turno' } }
    expect([formasComCustoPorTurno(ligada, SISTEMA_DO_LABORATORIO).map((item) => item.custo.valor), custoPorTurno(deTexto, dono())?.valor]).toEqual([[10], 5])
  })
})
