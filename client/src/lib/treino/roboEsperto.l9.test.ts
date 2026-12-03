// @vitest-environment node
/**
 * L9 DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, "L9. O robô esperto: o que falta"; linha 16 da
 * tabela do §4, ROB): os 3 casos de robô do plano, Esperta contra Simples:
 *  (1) o papel pelas PEÇAS: a técnica montada que só põe Lento no inimigo, com o Tipo "Ativa" escrito, sai como Debuff na
 *      Esperta; a Simples segue pelo Tipo escrito e não a usa;
 *  (2) o custo que derruba soma o "ao usar", o "depois" e o "paga vida", nas duas estratégias (é conserto): o Brakka com 50
 *      de vida não usa o Golpe Sangrento (60 "depois") nem o Pacto (20 ao usar + paga 30 de vida);
 *  (3) a cura pelo recurso e o preparo: a Lyra sem SP para o Raio usa o Ritual de Mana; a Rosa usa o Mirar antes do Tiro
 *      Certeiro quando ele vale 2x o melhor golpe de agora, e não usa quando vale menos.
 * Sem mapa: os casos medem a escolha, não o andar.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { CAMPO_DO_TIPO } from '../batalha/tiposDaHabilidade'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, lutaContada, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo, type OpcoesDoRobo } from './opcoesDoRobo'
import { tecnicasNoMenu } from '../batalha/acoes'
import { PULOS_DO_ROBO } from './coberturaDoRobo'
import { motivoDoPulo } from './robo'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import type { EscolhaDaVaga } from './mesaEmMemoria'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'

const SEMENTE = 9
/** Passos de sobra para a 1ª vez de alguém e o golpe dela se resolver. */
const PASSOS_MAX = 400
const opcoesCom = (estrategia: EstrategiaDoRobo): OpcoesDoRobo => ({ ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia })

/** A ficha com as técnicas dadas. */
function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

/** O golpe de Ação Simples, sem custo, no inimigo, com `dano`; `mudar` acerta o resto (custo, requisito). */
const golpeDe = (nome: string, dano: number, mudar: (golpe: MecanicaV1) => MecanicaV1 = (golpe) => golpe) => (dono: Personagem): CartaoDaFicha =>
  tecnica(nome, dono, (golpe): MecanicaV1 => mudar({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

/** O cartão com o bloco de requisitos para usar (o `requisitos` que o editor grava). */
const comRequisito = (cartao: CartaoDaFicha, requisito: Record<string, unknown>): CartaoDaFicha => ({ ...cartao, requisitos: { v: 1, usar: { todos: [{ id: 'req_l9', ...requisito }] } } })

/** O boneco do outro lado: muita vida e um golpe fraco, para a luta durar. */
const boneco = (): Personagem => comTecnicas(ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 2000, sp: 0, escudo: 0 }, {}), (dono) => [golpeDe('Cutucada', 1)(dono)])

/** Os usos de cada cartão de `nome` (pelo nome do cartão) nas lutas contadas. */
function usosPorNome(quem: Personagem, estrategia: EstrategiaDoRobo, nomes: readonly string[]): number[] {
  const pedido: PedidoDeLuta = { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: quem, lado: 'a' }, { ficha: boneco(), lado: 'b' }]), semente: SEMENTE, opcoes: opcoesCom(estrategia) }
  const luta = comecarLuta(pedido)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === quem.nome)
  const vaga = luta.mesa().vagas().find((uma) => uma.personagemId === copia?.id)
  if (vaga === undefined) throw new Error(`sem vaga para ${quem.nome}`)
  const usos = lutaContada(pedido).contadores.find((contador) => contador.vaga === vaga.id)?.usos ?? {}
  return nomes.map((nome) => usos[quem.abas.habilidades?.find((cartao) => cartao.nome === nome)?.id ?? '?'] ?? 0)
}

describe('L9: o robô esperto, o que falta', () => {
  it('(1) o papel pelas peças: a montada que só põe Lento, com o Tipo "Ativa" escrito, sai como Debuff na Esperta', () => {
    const lentidao = (dono: Personagem): CartaoDaFicha => {
      const cartao = tecnica('Lentidão', dono, (debuff): MecanicaV1 => ({ ...debuff, custos: [], limite: {}, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Lento', duracao: 2 }] }), 'debuff')
      return { ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TIPO]: 'Ativa' } }
    }
    const quem = comTecnicas(ficha('Feiticeira', { forca: 10, agilidade: 90 }, { hp: 500, sp: 100, escudo: 0 }, {}), (dono) => [lentidao(dono), golpeDe('Toque', 5)(dono)])
    const [naEsperta = 0] = usosPorNome(quem, 'esperta', ['Lentidão'])
    // O inventário da B4 (`motivoDoPulo`) deixa de listá-la como pulada na Esperta; na Simples segue "sem papel".
    const noMenu = tecnicasNoMenu(quem, SISTEMA_DO_TESTE, undefined, null, null).find((uma) => uma.cartao.nome === 'Lentidão')
    const pulos = noMenu === undefined ? [] : [motivoDoPulo(noMenu, quem, SISTEMA_DO_TESTE, true), motivoDoPulo(noMenu, quem, SISTEMA_DO_TESTE, false)]
    expect([naEsperta > 0, usosPorNome(quem, 'simples', ['Lentidão']), pulos]).toEqual([true, [0], [null, PULOS_DO_ROBO.semPapel]])
  })

  it('(2) o custo que derruba: com 50 de vida, nem o Golpe Sangrento (60 "depois") nem o Pacto (20 ao usar + paga 30), nas duas estratégias', () => {
    const sangrento = golpeDe('Golpe Sangrento', 70, (golpe) => ({ ...golpe, custos: [{ recurso: 'hp', quanto: { fixo: 60 }, quando: 'depois' }] }))
    const pacto = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe('Pacto', 70, (golpe) => ({ ...golpe, custos: [{ recurso: 'hp', quanto: { fixo: 20 }, quando: 'aoUsar' }] }))(dono), { tipo: 'pagaVida', hp: 30 })
    const brakka = (especial: (dono: Personagem) => CartaoDaFicha): Personagem => comTecnicas(ficha('Brakka', { forca: 10, agilidade: 90 }, { hp: 50, sp: 0, escudo: 0 }, {}), (dono) => [especial(dono), golpeDe('Soco', 10)(dono)])
    const estrategias: readonly EstrategiaDoRobo[] = ['esperta', 'simples']
    const usos = estrategias.flatMap((estrategia) => [...usosPorNome(brakka(sangrento), estrategia, ['Golpe Sangrento']), ...usosPorNome(brakka(pacto), estrategia, ['Pacto'])])
    expect(usos).toEqual([0, 0, 0, 0])
  })

  it('(3) a Lyra sem SP usa o Ritual de Mana; a Rosa usa o Mirar antes do Tiro Certeiro só quando ele vale 2x o melhor golpe', () => {
    const ritual = (dono: Personagem): CartaoDaFicha =>
      tecnica('Ritual de Mana', dono, (cura): MecanicaV1 => ({ ...cura, custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'sp', quanto: { fixo: 40 }, emQuem: 'alvo' }] }), 'cura')
    const raio = golpeDe('Raio', 90, (golpe) => ({ ...golpe, custos: [{ recurso: 'sp', quanto: { fixo: 40 }, quando: 'aoUsar' }] }))
    const lyraBase = ficha('Lyra', { espirito: 60, agilidade: 90 }, { hp: 450, sp: 0, escudo: 0 }, {})
    const lyra = comTecnicas({ ...lyraBase, maximos: { ...lyraBase.maximos, sp: 100 } }, (dono) => [raio(dono), ritual(dono), golpeDe('Faísca', 10)(dono)])
    const mirar = (dono: Personagem): CartaoDaFicha =>
      // O Mirar custa a Ação Simples (o golpe da vez) e o "Mirando" dura 2 turnos: o Tiro Certeiro sai na vez seguinte.
      tecnica('Mirar', dono, (buff): MecanicaV1 => ({ ...buff, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'selo', nome: 'Mirando', duracao: 2 }] }), 'buff')
    const certeiro = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe('Tiro Certeiro', 100)(dono), { tipo: 'selo', nome: 'Mirando' })
    const rosa = (tiro: number): Personagem => comTecnicas(ficha('Rosa', { percepcao: 60, agilidade: 90 }, { hp: 450, sp: 0, escudo: 0 }, {}), (dono) => [certeiro(dono), mirar(dono), golpeDe('Tiro', tiro)(dono)])
    const [ritualNaEsperta = 0] = usosPorNome(lyra, 'esperta', ['Ritual de Mana'])
    const [mirarAntes = 0, certeiroDepois = 0] = usosPorNome(rosa(40), 'esperta', ['Mirar', 'Tiro Certeiro'])
    // Com o Tiro de 60 (100 < 2x 60), bater vale mais que mirar: nem o Mirar nem o Tiro Certeiro saem.
    expect([ritualNaEsperta > 0, mirarAntes > 0, certeiroDepois > 0, usosPorNome(rosa(60), 'esperta', ['Mirar', 'Tiro Certeiro'])]).toEqual([true, true, true, [0, 0]])
  })
})

/** A vida de agora de `nome` na luta. */
function vidaNaLuta(luta: ReturnType<typeof comecarLuta>, nome: string): number | null {
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const recurso = recursoDeVida(SISTEMA_DO_TESTE)
  return copia === undefined || recurso === null ? null : (vidaDoPersonagem(copia, recurso)?.atual ?? null)
}

/** Anda a luta até o 1º golpe aceito de `tokenId` se resolver. */
function ateOPrimeiroGolpe(luta: ReturnType<typeof comecarLuta>, tokenId: string): void {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
    const passo = luta.passo()
    if (passo === null) return
    if (passo.tipo === 'agir' && passo.tokenId === tokenId) break
  }
  for (let passos = 0; passos < PASSOS_MAX && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
}

describe('B10b (o que o laboratório mandou): "Ficou da L9"', () => {
  it('(e) o golpe barrado por requisito não conta no abate: a Esperta bate no Ferido (o sugerido), não no Robusto que só o barrado derrubaria', () => {
    // O Golpe Final (100) pede a condição "Fúria" em si, que a Feiticeira não tem e nada lhe dá; o Toque (10) sai sempre.
    const final = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe('Golpe Final', 100)(dono), { tipo: 'selo', nome: 'Fúria' })
    const quem = comTecnicas(ficha('Feiticeira', { forca: 1, agilidade: 90 }, { hp: 500, sp: 100, escudo: 0 }, {}), (dono) => [final(dono), golpeDe('Toque', 10)(dono)])
    const ferido = ficha('Ferido', { forca: 1, agilidade: 1 }, { hp: 1000, sp: 0, escudo: 0 }, {})
    const escolhas: EscolhaDaVaga[] = [
      { ficha: quem, lado: 'a' },
      { ficha: { ...ferido, recursos: { ...ferido.recursos, hp: 300 } }, lado: 'b' },
      { ficha: ficha('Robusto', { forca: 1, agilidade: 1 }, { hp: 90, sp: 0, escudo: 0 }, {}), lado: 'b' },
    ]
    const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: opcoesCom('esperta') })
    ateOPrimeiroGolpe(luta, 'treino_tok_a1')
    const ferida = vidaNaLuta(luta, 'Ferido')
    expect([ferida !== null && ferida < 300, vidaNaLuta(luta, 'Robusto')]).toEqual([true, 90])
  })

  it('(d) a condição criada na técnica, positiva e sem natureza escrita, não faz a técnica virar Debuff no inimigo', () => {
    const folego: CondicaoNaHabilidade = { nome: 'Fôlego Roubado', cor: '#d9a441', simbolo: 'gota', tipo: 'positiva', pecas: [{ tipo: 'acoes', simples: 1 }], prazo: { modo: 'turnos', n: 2, deNovo: 'renova' }, saidas: [] }
    const errada = (dono: Personagem): CartaoDaFicha => {
      const cartao = tecnica('Bênção Torta', dono, (debuff): MecanicaV1 => ({ ...debuff, custos: [], limite: {}, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: folego.nome, duracao: 2, propria: folego }] }), 'debuff')
      return { ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TIPO]: 'Ativa' } }
    }
    const quem = comTecnicas(ficha('Feiticeira', { forca: 10, agilidade: 90 }, { hp: 500, sp: 100, escudo: 0 }, {}), (dono) => [errada(dono), golpeDe('Toque', 5)(dono)])
    // O papel pelas peças (`motivoDoPulo` na Esperta, o mesmo `papelDaTecnica` da vez): sem papel, como na Simples.
    const noMenu = tecnicasNoMenu(quem, SISTEMA_DO_TESTE, undefined, null, null).find((uma) => uma.cartao.nome === 'Bênção Torta')
    const pulos = noMenu === undefined ? [] : [motivoDoPulo(noMenu, quem, SISTEMA_DO_TESTE, true), motivoDoPulo(noMenu, quem, SISTEMA_DO_TESTE, false)]
    expect([usosPorNome(quem, 'esperta', ['Bênção Torta']), pulos]).toEqual([[0], [PULOS_DO_ROBO.semPapel, PULOS_DO_ROBO.semPapel]])
  })

  it('(f) o Escudo que sobra conta: o aliado com 1 de Escudo recebe a Barreira de 40 (1 de Escudo não é "com Escudo")', () => {
    const barreira = (dono: Personagem): CartaoDaFicha =>
      tecnica('Barreira', dono, (cura): MecanicaV1 => ({ ...cura, custos: [], limite: {}, alvo: { quem: 'aliados', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'escudo', quanto: { fixo: 40 }, emQuem: 'alvo' }] }), 'cura')
    const clériga = comTecnicas(ficha('Clériga', { espirito: 60, agilidade: 90 }, { hp: 450, sp: 100, escudo: 100 }, {}), (dono) => [barreira(dono), golpeDe('Toque', 5)(dono)])
    const fino = ficha('Escudo Fino', { forca: 1, agilidade: 1 }, { hp: 450, sp: 0, escudo: 1 }, {})
    const pedido: PedidoDeLuta = { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: clériga, lado: 'a' }, { ficha: fino, lado: 'a' }, { ficha: boneco(), lado: 'b' }]), semente: SEMENTE, opcoes: opcoesCom('esperta') }
    const luta = comecarLuta(pedido)
    const vaga = luta.mesa().vagas().find((uma) => luta.mesa().personagens().find((personagem) => personagem.id === uma.personagemId)?.nome === 'Clériga')
    const usos = lutaContada(pedido).contadores.find((contador) => contador.vaga === vaga?.id)?.usos ?? {}
    expect((usos[clériga.abas.habilidades?.find((cartao) => cartao.nome === 'Barreira')?.id ?? '?'] ?? 0) > 0).toBe(true)
  })

  it('(b) B10c: a postura (o golpe no inimigo que põe o "Mirando" em quem usa) vai na frente e libera o Tiro Certeiro na Esperta', () => {
    const postura = golpeDe('Golpe Postural', 30, (golpe) => ({ ...golpe, efeitos: [{ tipo: 'selo', nome: 'Mirando', duracao: 2, em: 'quemUsa' }] }))
    const certeiro = (dono: Personagem): CartaoDaFicha => comRequisito(golpeDe('Tiro Certeiro', 100)(dono), { tipo: 'selo', nome: 'Mirando' })
    const rosa = comTecnicas(ficha('Rosa', { percepcao: 60, agilidade: 70 }, { hp: 450, sp: 0, escudo: 0 }, {}), (dono) => [certeiro(dono), postura(dono), golpeDe('Tiro', 40)(dono)])
    const [comPostura = 0, certeiros = 0] = usosPorNome(rosa, 'esperta', ['Golpe Postural', 'Tiro Certeiro'])
    expect([comPostura > 0, certeiros > 0]).toEqual([true, true])
  })

  it('(c) B10c: o "Um destes" em que toda opção paga vida conta a menor: com 50 de vida, o Pacto que paga 50 ou 60 não sai, nas duas estratégias', () => {
    const umDestes = (nome: string, opcoes: readonly Record<string, unknown>[]) => (dono: Personagem): CartaoDaFicha => ({
      ...golpeDe(nome, 70)(dono),
      requisitos: { v: 1, usar: { todos: [{ id: 'req_c', umDestes: opcoes.map((opcao, indice) => ({ id: `req_c${indice}`, ...opcao })) }] } },
    })
    const pacto = umDestes('Pacto', [{ tipo: 'pagaVida', hp: 50 }, { tipo: 'pagaVida', hp: 60 }])
    const brakka = (especial: (dono: Personagem) => CartaoDaFicha): Personagem => comTecnicas(ficha('Brakka', { forca: 10, agilidade: 90 }, { hp: 50, sp: 0, escudo: 0 }, {}), (dono) => [especial(dono), golpeDe('Soco', 10)(dono)])
    const estrategias: readonly EstrategiaDoRobo[] = ['esperta', 'simples']
    const pagaVida = estrategias.flatMap((estrategia) => usosPorNome(brakka(pacto), estrategia, ['Pacto']))
    expect(pagaVida).toEqual([0, 0])
  })
})
