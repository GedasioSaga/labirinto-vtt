// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-SOS" (e), docs/design/laboratorio-de-mecanicas/PLANO.md §6, linha 9 da fila): o
 * "Enquanto a técnica X ligada" chega aos leitores que liam a passiva sem a ordem. O motor já tinha a ordem no retrato
 * (`retratoDoDono`, 9b-SOS (d)); as prévias e as contas do mestre e do host não a passavam, e a passiva com "Enquanto a
 * Forma Sombria ligada" nunca valia nelas. Os leitores que dividem a mesma regra estão juntos:
 *  (1) a redução da raça: o Dar dano do mestre (`alvosDoDarDano`), o aviso da reação, o dano livre e o dano por vez da
 *      store (`reducoesDoDanoNaCena`); a Resiste (`resistenciaDaFicha`, `testeSempreDaFicha`, com a ordem);
 *  (2) as saídas que a raça tira na caixa da reação do mestre (`saidasTiradasPelasRacas`) e o Muda atributo da passiva
 *      nas contas fora do golpe (`bonusDaBatalhaNaCena`: a reação, a cura, os testes, o invocado na vez do bando).
 * Mais a tela do jogador, que não tem a ordem: a raça com "Enquanto com o selo X" lê os selos do recorte
 * (`reducoesNoRecorte`).
 */
import { describe, expect, it } from 'vitest'
import { mecanicaDoModeloNovo } from '../../lib/batalha/mecanica/modelos'
import type { PecaDaMecanica, PecaRaca, PecaResiste, PecaStatus } from '../../lib/batalha/mecanica/pecas'
import { bonusDaBatalhaNaCena } from '../../lib/batalha/passivaEnquanto'
import { reducoesDoDanoNaCena } from '../../lib/batalha/reducaoDoDano'
import type { SoSe } from '../../lib/batalha/requisitos/soSe'
import { resistenciaDaFicha, testeSempreDaFicha } from '../../lib/batalha/resisteNaFicha'
import { novaCarta, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { EstadoParaJogador } from '../../lib/batalha/vistaDoJogador'
import { LIMIAR_SANGRENTO } from '../../lib/laboratorio/limiarSangrento.testkit'
import { brakka, bastiao, comAs, SISTEMA_DO_LABORATORIO } from '../../lib/laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import { cartaoComAMecanica, problemaNoEditor } from './editor/gravarNoCartao'
import { reducoesNoRecorte } from './dadosDaFaixa'
import { alvosDoDarDano, saidasTiradasPelasRacas, type MesaDoMestre } from './mesaDoMestre'
import { atributoDeAgora } from '../../stores/batalha/selos'

const FORMA = { id: 'c-forma-sombria', nome: 'Forma Sombria' }
const ENQUANTO_A_FORMA: SoSe = [{ id: 's1', tipo: 'ligada', cartao: FORMA }]
const RACA_DA_FORMA: PecaRaca = { tipo: 'raca', corta: true, cortaPorcento: 30, soma: false, somaValor: 20, somaEm: 'fisico', naoDesvia: true, naoDesviaQuem: 'dono', soSe: ENQUANTO_A_FORMA }
const RESISTE_DA_FORMA: PecaResiste = { tipo: 'resiste', contra: ['deslocamento'], como: 'imune', testaSempre: { atributo: 'forca', cd: 12 }, soSe: ENQUANTO_A_FORMA }
const FORCA_DA_FORMA: PecaStatus = { ...LIMIAR_SANGRENTO, soSe: ENQUANTO_A_FORMA }

/** A passiva pelo Salvar do editor: o modelo Sangue de Ogro (passiva sem golpe) com as `pecas`. */
function passivaCom(nome: string, dono: Personagem, pecas: PecaDaMecanica[]): CartaoDaFicha {
  const mecanica = { ...mecanicaDoModeloNovo('sangueDeOgro', SISTEMA_DO_LABORATORIO), pecas }
  const montado = cartaoComAMecanica(novoCartao(nome), mecanica, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}: ${problemaNoEditor(mecanica, { personagem: dono, sistema: SISTEMA_DO_LABORATORIO }, 'tecnica') ?? ''}`)
  return montado
}

/** O Brakka com uma passiva só (as `pecas`), com a Forma Sombria ligada ou não. */
function brakkaCom(pecas: PecaDaMecanica[], ligada: boolean): Personagem {
  const passiva = passivaCom('Pele da Forma', brakka.ficha, pecas)
  const ficha = comAs(brakka.ficha, [passiva])
  return ligada ? { ...ficha, cartoesAtivos: [FORMA.id] } : ficha
}

function cenaCom(dono: Personagem): TurnosDaCena {
  const carta = novaCarta('tok-brakka', dono.id, dono.nome)
  return { cartas: [carta], vez: null, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {}, selos: [] }
}

describe('o "Enquanto a técnica X ligada" nos leitores (L4, 9b-SOS (e))', () => {
  it('(1) a raça e a Resiste da passiva valem com a Forma ligada no Dar dano do mestre, no dano da store e no teste; sem ela, não', () => {
    const lido = [true, false].map((ligada) => {
      const dono = brakkaCom([RACA_DA_FORMA, RESISTE_DA_FORMA], ligada)
      const turnos = cenaCom(dono)
      const mesa: MesaDoMestre = { cena: { turnos }, fichas: [{ id: 'tok-brakka', name: dono.nome }], personagens: [dono], equipes: undefined, sistema: SISTEMA_DO_LABORATORIO, rotulos: new Map() }
      return {
        darDano: (alvosDoDarDano(mesa, turnos, null).alvos[0]?.reducoes ?? []).map((reducao) => reducao.porcento),
        naStore: reducoesDoDanoNaCena(dono, SISTEMA_DO_LABORATORIO, turnos, 'tok-brakka').map((reducao) => reducao.porcento),
        resiste: resistenciaDaFicha(dono, undefined, 'deslocamento', SISTEMA_DO_LABORATORIO, [], turnos)?.como ?? null,
        testaSempre: testeSempreDaFicha(dono, undefined, 'deslocamento', SISTEMA_DO_LABORATORIO, [], turnos)?.cd ?? null,
      }
    })
    expect(lido).toEqual([
      { darDano: [30], naStore: [30], resiste: 'imune', testaSempre: 12 },
      { darDano: [], naStore: [], resiste: null, testaSempre: null },
    ])
  })

  it('(2) as saídas tiradas na caixa do mestre e o Muda atributo fora do golpe valem com a Forma ligada; o jogador lê os selos do recorte', () => {
    const forcaDa = (ligada: boolean): number => {
      const dono = brakkaCom([FORCA_DA_FORMA], ligada)
      return (bonusDaBatalhaNaCena(cenaCom(dono), 'tok-brakka', dono, SISTEMA_DO_LABORATORIO)['forca'] ?? []).reduce((soma, parte) => soma + parte.delta, 0)
    }
    // A Força de agora, a base da queda em % do Diminui atributo (`atributoDeAgora`, store): 20 da ficha + 20 da passiva.
    const forcaDeAgora = (ligada: boolean): number => {
      const dono = brakkaCom([FORCA_DA_FORMA], ligada)
      return atributoDeAgora(cenaCom(dono), 'tok-brakka', dono, SISTEMA_DO_LABORATORIO)('forca')
    }
    const saidasDa = (ligada: boolean) => {
      const dono = brakkaCom([RACA_DA_FORMA], ligada)
      const atacante = comAs(bastiao.ficha, [passivaCom('Olhar da Forma', bastiao.ficha, [{ ...RACA_DA_FORMA, corta: false, naoDesviaQuem: 'alvo' }])])
      const doAtacante = ligada ? { ...atacante, cartoesAtivos: [FORMA.id] } : atacante
      return saidasTiradasPelasRacas(cenaCom(dono), SISTEMA_DO_LABORATORIO, { personagem: dono, tokenId: 'tok-brakka' }, { personagem: doAtacante, tokenId: 'tok-bastiao' })
    }
    // A tela do jogador: a raça "enquanto com o selo Fúria", pelos selos que a carta traz no recorte.
    const COM_A_FURIA: SoSe = [{ id: 's1', tipo: 'selo', nome: 'Fúria' }]
    const jogador = brakkaCom([{ ...RACA_DA_FORMA, soSe: COM_A_FURIA }], false)
    const recorte = (selos: string[]): Pick<EstadoParaJogador, 'cartas' | 'meus'> => ({ cartas: [{ id: 'carta-brakka', tokenId: 'tok-brakka', nome: jogador.nome, lado: 'eu', personagemId: jogador.id, selos: selos.map((nome) => ({ nome, turnos: 2 })) }], meus: [] })
    expect({
      forca: [forcaDa(true), forcaDa(false)],
      forcaDeAgora: [forcaDeAgora(true), forcaDeAgora(false)],
      saidas: [saidasDa(true), saidasDa(false)],
      jogador: [['Fúria'], []].map((selos) => reducoesNoRecorte(jogador, SISTEMA_DO_LABORATORIO, recorte(selos), 'tok-brakka').map((reducao) => reducao.porcento)),
    }).toEqual({
      forca: [20, 0],
      forcaDeAgora: [80, 60],
      saidas: [
        { doDono: ['esquiva', 'contra'], peloAtacante: ['esquiva'] },
        { doDono: [], peloAtacante: [] },
      ],
      jogador: [[30], []],
    })
  })
})
