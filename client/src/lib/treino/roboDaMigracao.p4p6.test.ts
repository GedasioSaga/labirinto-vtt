// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P4 a P6), o balanceador com fichas inventadas: a luta
 * automática (o motor de verdade e o robô) com as técnicas montadas pelas peças novas.
 * - P4: a técnica que sobe a Parte da forma: o robô a usa (opção `formas`) e a Parte seguinte liga.
 * - P5: o selo pelas respostas no aliado: o aliado ganha o selo com o atributo e os turnos respondidos, e o Atacar do dono
 *   vira N golpes enquanto o selo está nele.
 * - P6: o Imbuir sem ligar: o robô responde "Sim" à pergunta de todo golpe (opção `imbuir`), o golpe soma e cobra.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { PecaImbuir, PecaSeloPelasRespostas } from '../batalha/mecanica/pecas'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS = 24
/** A Bênção sai primeiro na dona (a 1ª sem o selo), depois no Colega; só então o Atacar dela reforça. */
const PASSOS_DA_BENCAO = 80
const GRUPO = 'Forma Inventada'

const cutucada = (dono: Personagem): CartaoDaFicha => tecnica('Cutucada', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 1) }))
const parte = (n: number, tecnicas: CartaoDaFicha[]): CartaoDaFicha => ({ id: `cart_parte_inventada_${n}`, nome: `Parte ${n}`, campos: { grupo: GRUPO, requisito: 'Não gasta SP' }, extras: [], atributos: [], imagem: null, modificadores: [{ atributo: 'forca', delta: 5 * n }], subcartoes: tecnicas })

/** O registro de `PASSOS` passos da luta do dono (lado a, com o `aliado` se houver) contra o Boneco. */
function registro(dono: Personagem, opcoes: Partial<typeof OPCOES_DO_BALANCEADOR> = {}, aliado?: Personagem, passos = PASSOS): string[] {
  const alvo = ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 0, escudo: 0 }, {})
  const boneco = { ...alvo, abas: { ...alvo.abas, habilidades: [cutucada(alvo)] } }
  const lutadores = lutadoresDe([{ ficha: dono, lado: 'a' }, ...(aliado === undefined ? [] : [{ ficha: aliado, lado: 'a' as const }]), { ficha: boneco, lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples', ...opcoes } })
  for (let passo = 0; passo < passos && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.map((linha) => linha.texto)
}

describe('migração das habilidades, P4 a P6, no balanceador', () => {
  it('P4: o robô usa a técnica que sobe a Parte, e a Parte 2 liga', () => {
    const base = ficha('Inventada', { espirito: 10, forca: 10 }, { hp: 500, sp: 200, escudo: 0 }, {})
    const sobe = tecnica('Subida Inventada', base, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: undefined, teste: { tipo: 'naoErra' }, alvo: { ...golpe.alvo, semAlvo: true }, efeitos: [{ tipo: 'sobeDeParte' }] }))
    const partes = [parte(1, [sobe]), parte(2, []), parte(3, [])]
    const dono = { ...base, abas: { ...base.abas, habilidades: [cutucada(base)], transformacoes: partes }, cartoesAtivos: ['cart_parte_inventada_1'] }
    expect(registro(dono).filter((texto) => texto.includes('Parte 2'))[0]).toContain('Parte 2')
  })

  it('P5: o aliado ganha o selo das respostas e o Atacar do dono vira 3 golpes; P6: o robô imbui a eletricidade em todo golpe', () => {
    const base = ficha('Inventada', { espirito: 20, forca: 10 }, { hp: 500, sp: 200, escudo: 0 }, {})
    const selo: PecaSeloPelasRespostas = { tipo: 'seloPelasRespostas', nome: 'Bênção Inventada', natureza: 'buff', turnos: { minimo: 3, maximo: 9 }, atributo: { opcoes: ['forca'], formula: 'Espírito * 0,2' }, reforcaOAtacar: { golpes: 3, formula: 'Espírito * 0,3', condicao: { nome: 'Queimando', turnos: 1 } } }
    // Ação simples: a ação bônus só vale quando o mestre dá, e a luta de teste não tem mestre.
    const bencao = tecnica('Bênção Inventada', base, (buff): MecanicaV1 => ({ ...buff, acao: 'simples', custos: [], efeitos: [], pecas: [selo] }), 'buff')
    const aliado = ficha('Colega', { forca: 10 }, { hp: 500, sp: 0, escudo: 0 }, {})
    const comBencao = registro({ ...base, abas: { ...base.abas, habilidades: [bencao] } }, {}, aliado, PASSOS_DA_BENCAO)
    const eletrico: PecaImbuir = { tipo: 'imbuir', sempre: true, elementos: [{ id: 'proprio', nome: 'Eletricidade', dano: 20, sp: 10, desvantagem: false }] }
    const golpe = tecnica('Golpe Elétrico', base, (g): MecanicaV1 => ({ ...g, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 30), pecas: [eletrico] }))
    const comImbuir = registro({ ...base, abas: { ...base.abas, habilidades: [golpe] } }, { imbuir: true })
    // A Bênção sai na dona (a 1ª sem o selo) e depois no Colega; com ela num aliado, o Atacar vira 3 golpes de 10 + Espírito * 0,3.
    expect([comBencao.find((texto) => texto.includes('usa Bênção Inventada') && texto.includes('em Colega')) ?? null, comBencao.find((texto) => texto.includes('(3º golpe)')) ?? null, comImbuir.find((texto) => texto.includes('usa Golpe Elétrico')) ?? null]).toEqual([
      'Inventada usa Bênção Inventada (turnos: 3, Força) em Colega: sem reação',
      'Inventada usa Mão nua (3º golpe) (com a Bênção) em Boneco: 16 · d20 3+0 = 3 · recebeu 16',
      'Inventada usa Golpe Elétrico (eletricidade) em Boneco: 50 sem reação',
    ])
  })
})
