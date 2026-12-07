// @vitest-environment node
/**
 * Transformações (docs/design/transformacoes/PLANO.md; regra 2: toda mecânica nova no balanceador na mesma etapa): as
 * partes novas da forma na luta de teste. O robô liga a forma pela opção `formas` (`formasNoMenu`) e o motor faz o resto.
 * Sem hash novo no guarda (lutaAutomatica.igual.test.ts): os casos novos moram aqui.
 *
 * M1 (a) D1: a forma de 1 vez com a Fadiga em 50%: quando ela acaba, a Agilidade do robô cai pela metade (40 -> 20), contada
 *        sem o bônus da forma.
 * M1 (b) D12: a forma travada com custo por vez que tiraria o SP do golpe: o robô Esperto não a desfaz (o motor recusaria).
 * M2 (c) D5: sem SP para a Parte 3, a forma com "desce e cobra" fica na Parte 2 e paga o custo dela na mesma vez.
 * M2 (d): a técnica trancada pela forma (B3 com "não") não sai da vez do robô enquanto a forma está ligada.
 * M3 (e) D4: A Caçada (2 vezes, ataca 2 vezes por vez) com o Lobo "enquanto a forma", um a cada ataque: o robô chama 3 Lobos
 *        no máximo, e todos somem quando a forma acaba.
 * M3 (g) D6: a Pele com "liga sozinha" ("Ao ser atingido", antes do dano), salva pelo editor: a Passiva por baixo liga a forma
 *        pelo gatilho, sem a opção `formas` (só o motor).
 * M3 (f) D3: a Resiliente com o Escudo da forma pela Resistência (40): o robô liga, o Escudo vale 40, e o Escudo que zera
 *        acaba a forma.
 * M2b (i) D1: a Fadiga em 50% com "também o máximo de HP e SP": o máximo de HP do robô cai pela metade enquanto ela dura.
 * M3b (j) D4: o Lobo da Caçada com o 1º dano pela Percepção: o Golpe dele nasce na Percepção (35) e fica em 20 depois do 1º golpe.
 * M3b (k) D6: o Despertar com "liga sozinha" pela vida abaixo de 50%: a Passiva por baixo liga a forma na hora ("liga Despertar")
 *        quando o golpe deixa o Kael abaixo da metade (400 -> menos de 200), sem a opção `formas`.
 * Rodada 2 (l) motor-5: a forma com "Vida: Multiplica 150%" (o editor oferece Vida e SP na linha do atributo): ligada pelo
 *        robô (opção `formas`), o HP máximo do Kael vai de 900 a 1350 (antes ficava em 900: a chave 'vida' e o `vezes` ignorado).
 * M4 (h) D7: a Fúria no controle do mestre (na luta de teste o robô a joga como "robô": ataca o mais perto). Com o mapa, o
 *        aliado colado é o mais perto: com "pode atacar aliados" o golpe vai nele; sem, vai no inimigo.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { comATecnicaTrancada } from '../../components/batalha/editor/pecas/ligacoes'
import { comOCartaoGravado } from '../../components/habilidades/listaDaFicha'
import { maximoComposto } from '../ajusteDaFicha'
import { ABA_DAS_TRANSFORMACOES } from '../livros/catalogo'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { mecanicaDoModeloNovo } from '../batalha/mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaInvocacao, type PecaTransformacao } from '../batalha/mecanica/pecas'
import { cartaoComTextoGerado } from '../batalha/mecanica/textoGerado'
import { comAs, comDano, formaMontada, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, retomarLuta, type LutaEmAndamento } from './lutaAutomatica'
import type { PosicoesDaLuta } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const SEM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: false, formas: true }
const SEMENTE = 7
const PASSOS_MAX = 600

function lutador(nome: string, hp: number, sp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp, escudo: 0 }, {})
}

function comAForma(dono: Personagem, forma: CartaoDaFicha): Personagem {
  return { ...dono, abas: { ...dono.abas, transformacoes: [forma] } }
}

function andarAte(luta: LutaEmAndamento, ate: () => boolean): void {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null && !ate(); passos++) {
    if (luta.passo() === null) break
  }
}

const textos = (luta: LutaEmAndamento): string[] => luta.cena().registro.map((linha) => linha.texto)
const escudoDe = (luta: LutaEmAndamento, nome: string): number => numeroDaFicha(luta.mesa().personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'escudo')
const fadigaDe = (luta: LutaEmAndamento, nome: string) => {
  const tokenId = luta.cena().turnos.cartas.find((carta) => carta.nome === nome)?.tokenId
  return (luta.cena().turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId && selo.nome === 'Fadiga')
}

/** A "Ligar e manter" montada pelo Salvar do editor, com `sp` SP por vez (10 de partida) e a peça pedida. */
function formaComCustoPorVez(nome: string, dono: Personagem, partes: Partial<PecaTransformacao>, sp = 10): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const peca: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 0, mods: [], naoErra: false, fadiga: false, ...partes }
  const montado = cartaoComAMecanica(novoCartao(nome), { ...base, uso: 'manter', acao: 'livre', custos: [{ recurso: 'sp', quanto: { fixo: sp }, quando: 'porTurno' }], limite: {}, pecas: [peca] }, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

describe('Transformações na luta de teste', () => {
  it('M1 (a) D1: a forma de 1 vez acaba e a Fadiga em 50% tira metade da Agilidade sem o bônus da forma (40 -> 20)', () => {
    const base = lutador('Kael', 900, 200, 40)
    const furia = formaMontada('Fúria', base, { dura: 1, mods: [{ atributo: 'agilidade', valor: 20 }], fadiga: true, fadigaTurnos: 2, fadigaPorcento: 50 })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, furia), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    andarAte(luta, () => fadigaDe(luta, 'Kael').length > 0)
    const agilidade = fadigaDe(luta, 'Kael').flatMap((selo) => selo.mods ?? []).filter((mod) => mod.alvo === 'agilidade').reduce((soma, mod) => soma + mod.delta, 0)
    expect(agilidade).toBe(-20)
  })

  it('M1 (b) D12: o robô Esperto não desfaz a forma travada mesmo quando o custo por vez tiraria o SP do golpe', () => {
    // SP 45: Corte (20) na 1ª vez; na 2ª, com 25, pagar os 10 da Brasa deixaria 15, abaixo do Corte: a Esperta desfaria.
    const base = lutador('Kael', 900, 45)
    const corte = tecnica('Corte', base, (golpe) => ({ ...golpe, custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }], dano: comDano(golpe, 30) }))
    const brasa = formaComCustoPorVez('Brasa', base, { travada: true })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAs(comAForma(base, brasa), [corte]), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, estrategia: 'esperta' } })
    andarAte(luta, () => false)
    expect([textos(luta).some((texto) => texto.includes('ativa Brasa')), textos(luta).filter((texto) => texto.includes('desfaz Brasa'))]).toEqual([true, []])
  })

  it('M2 (c) D5: grupo 0/10/20 SP por vez, "desce e cobra": com 15 SP na Parte 3 o robô fica na Parte 2 e paga 10', () => {
    const base = lutador('Kael', 900, 15)
    const pecaDoGrupo: Partial<PecaTransformacao> = { grupo: 'Dragão', semRecurso: 'desceECobra' }
    const grupo = [formaMontada('Parte 1', base, pecaDoGrupo), formaComCustoPorVez('Parte 2', base, pecaDoGrupo, 10), formaComCustoPorVez('Parte 3', base, pecaDoGrupo, 20)]
    const naParte3: Personagem = { ...base, abas: { ...base.abas, transformacoes: grupo }, cartoesAtivos: [grupo[2]?.id ?? ''] }
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: naParte3, lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    andarAte(luta, () => textos(luta).some((texto) => texto.includes('para manter Parte 3')))
    expect(textos(luta).find((texto) => texto.includes('para manter Parte 3'))).toContain('volta para Parte 2 (paga 10 SP)')
  })

  it('M2 (d): a técnica trancada pela forma não sai na vez do robô com a forma ligada (sem a tranca, sai)', () => {
    const base = lutador('Kael', 900, 200)
    const brasa = formaMontada('Brasa', base, {})
    const corte = tecnica('Corte', base, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 60) }))
    const soco = tecnica('Soco', base, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 10) }))
    const usouOCorte = (comCorte: CartaoDaFicha): boolean => {
      const naBrasa: Personagem = { ...comAs(comAForma(base, brasa), [comCorte, soco]), cartoesAtivos: [brasa.id] }
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: naBrasa, lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
      andarAte(luta, () => textos(luta).filter((texto) => texto.includes('Soco') || texto.includes('Corte')).length >= 3)
      return textos(luta).some((texto) => texto.includes('Corte'))
    }
    expect([usouOCorte(corte), usouOCorte(comATecnicaTrancada(corte, { id: brasa.id, nome: brasa.nome }, true))]).toEqual([true, false])
  })

  it('M3 (f) D3: a Resiliente liga com o Escudo da Resistência (40), e o Escudo que zera acaba a forma', () => {
    const base = ficha('Kael', { forca: 20, agilidade: 20, percepcao: 20, resistencia: 40, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 900, sp: 200, escudo: 0 }, {})
    const resiliente = formaMontada('Resiliente', base, { escudoDe: 'resistencia', acabaQuando: { escudoZerou: true } })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, resiliente), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    andarAte(luta, () => escudoDe(luta, 'Kael') > 0)
    expect(escudoDe(luta, 'Kael')).toBe(40)
    andarAte(luta, () => textos(luta).some((texto) => texto.includes('acabou (o Escudo da forma zerou)')))
    expect(textos(luta).filter((texto) => texto.includes('Resiliente de Kael acabou (o Escudo da forma zerou)'))).toHaveLength(1)
  })

  it('M3b (j) D4: o Lobo da Caçada com o 1º dano pela Percepção (35): nasce com o Golpe em 35 e, depois do 1º golpe, fica em 20', () => {
    const base = ficha('Alexei', { forca: 20, agilidade: 20, percepcao: 35, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 900, sp: 200, escudo: 0 }, {})
    const mecanica = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
    const forma: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 3, acoes: 1, mods: [], naoErra: false, fadiga: false }
    const lobo: PecaInvocacao = { ...PECA_DE_PARTIDA.invocacao, nome: 'Lobo', vida: 40, dano: 20, casas: 3, max: 3, dura: 'forma', porAtaque: true, primeiroDano: { formula: 'Percepção' } }
    const cacada = cartaoComAMecanica(novoCartao('A Caçada'), { ...mecanica, uso: 'manter', acao: 'livre', custos: [], limite: {}, pecas: [forma, lobo] }, 'mestre', { personagem: base, sistema: SISTEMA_DO_LABORATORIO })
    if (cacada === null) throw new Error('o editor recusou A Caçada')
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, cacada), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, invocacao: true } })
    const danoDoGolpe = (personagemId: string): unknown => luta.mesa().personagens().find((personagem) => personagem.id === personagemId)?.abas[ABA_DAS_TECNICAS]?.[0]?.campos.dano
    const antes = new Set<unknown>()
    const depois = new Set<unknown>()
    andarAte(luta, () => {
      for (const invocado of luta.cena().turnos.invocados ?? []) (invocado.jaBateu === true ? depois : antes).add(`${String(invocado.jaBateu)}:${String(danoDoGolpe(invocado.personagemId))}`)
      return depois.size > 0 && antes.size > 0
    })
    expect([[...antes], [...depois]]).toEqual([['false:35'], ['true:20']])
  })

  it('M3 (e) D4: na Caçada cada ataque chama um Lobo, no máximo 3 ao mesmo tempo, e todos somem quando a forma acaba', () => {
    const base = lutador('Alexei', 900, 200)
    const mecanica = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
    const forma: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 2, acoes: 1, mods: [], naoErra: false, fadiga: false }
    const lobo: PecaInvocacao = { ...PECA_DE_PARTIDA.invocacao, nome: 'Lobo', vida: 40, dano: 20, casas: 3, max: 3, dura: 'forma', porAtaque: true }
    const cacada = cartaoComAMecanica(novoCartao('A Caçada'), { ...mecanica, uso: 'manter', acao: 'livre', custos: [], limite: {}, pecas: [forma, lobo] }, 'mestre', { personagem: base, sistema: SISTEMA_DO_LABORATORIO })
    if (cacada === null) throw new Error('o editor recusou A Caçada')
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, cacada), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, invocacao: true } })
    const alexei = (): string | undefined => luta.cena().turnos.cartas.find((carta) => carta.nome === 'Alexei')?.personagemId ?? undefined
    const lobos = (): number => (luta.cena().turnos.invocados ?? []).filter((invocado) => invocado.nome.startsWith('Lobo')).length
    const ligada = (): boolean => { const id = alexei(); return id !== undefined && luta.cena().turnos.formas?.[id] !== undefined }
    let maximo = 0
    let ligou = false
    andarAte(luta, () => {
      maximo = Math.max(maximo, lobos())
      ligou = ligou || ligada()
      return ligou && !ligada()
    })
    expect([ligou, maximo, lobos()]).toEqual([true, 3, 0])
  })

  it('M3 (g) D6: a forma salva com "liga sozinha" (ao ser atingido) liga pela Passiva por baixo, sem a opção formas', () => {
    const base = lutador('Kael', 400, 200)
    const despertar = formaMontada('Despertar', base, { ligaSozinha: { quando: 'aoSerAtingido', n: 1, vezes: 'sempre', pergunta: false }, escudo: 50 })
    const salvo = comOCartaoGravado(comAForma(base, despertar), { abaId: ABA_DAS_TRANSFORMACOES, paiId: null }, despertar)
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: salvo, lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, formas: false } })
    andarAte(luta, () => textos(luta).some((texto) => texto.includes('Despertar ligou')))
    expect(textos(luta).some((texto) => texto.includes('Despertar: liga sozinha: Despertar ligou'))).toBe(true)
  })

  it('M3b (k) D6: o Despertar com "liga sozinha" pela vida (abaixo de 50%) liga pela Passiva por baixo, sem a opção formas', () => {
    const base = lutador('Kael', 400, 200)
    const despertar = formaMontada('Despertar', base, { ligaSozinha: { quando: 'vidaAbaixo', n: 50, vezes: 'sempre', pergunta: false }, escudo: 50 })
    const salvo = comOCartaoGravado(comAForma(base, despertar), { abaId: ABA_DAS_TRANSFORMACOES, paiId: null }, despertar)
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: salvo, lado: 'a' }, { ficha: lutador('Alvo', 3000, 200, 40), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, formas: false } })
    const hpDoKael = (): number => numeroDaFicha(luta.mesa().personagens().find((personagem) => personagem.nome === 'Kael')?.recursos ?? {}, 'hp')
    let hpAoLigar: number | null = null
    andarAte(luta, () => {
      if (textos(luta).some((texto) => texto.includes('· liga Despertar'))) hpAoLigar = hpDoKael()
      return hpAoLigar !== null
    })
    const linha = textos(luta).find((texto) => texto.includes('· liga Despertar'))
    expect([linha?.startsWith('Kael: Despertar: liga sozinha (Vida abaixo de 50%)'), hpAoLigar !== null && hpAoLigar < 200]).toEqual([true, true])
  })

  it('M4 (h) D7: a Fúria no controle do mestre bate no mais perto: o aliado com "pode atacar aliados", o inimigo sem', () => {
    const golpeDoKael = (atacaAliados: boolean): string | undefined => {
      const base = lutador('Kael', 900, 200)
      const furia = formaMontada('Fúria', base, atacaAliados ? { controle: 'mestre', atacaAliados: true } : { controle: 'mestre' })
      const naFuria: Personagem = { ...comAForma(base, furia), cartoesAtivos: [furia.id] }
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: naFuria, lado: 'a' }, { ficha: lutador('Lia', 900, 200), lado: 'a' }, { ficha: lutador('Zumbi', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, mapa: true } })
      const doKael = (texto: string): boolean => texto.startsWith('Kael') && (texto.includes('Lia') || texto.includes('Zumbi'))
      andarAte(luta, () => textos(luta).some(doKael))
      return textos(luta).find(doKael)
    }
    expect([golpeDoKael(true)?.includes('Lia'), golpeDoKael(false)?.includes('Zumbi')]).toEqual([true, true])
  })

  it('M2b (i) D1: a Fadiga com "também o máximo de HP e SP" deixa o robô com metade do máximo de HP (900 -> 450) e o HP atual dentro dele', () => {
    const base = lutador('Kael', 900, 200, 40)
    const furia = formaMontada('Fúria', base, { dura: 1, fadiga: true, fadigaTurnos: 2, fadigaPorcento: 50, fadigaMaximos: true })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, furia), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    andarAte(luta, () => fadigaDe(luta, 'Kael').length > 0)
    const kael = luta.mesa().personagens().find((personagem) => personagem.nome === 'Kael')
    const hp = kael === undefined ? null : [maximoComposto(kael, 'hp').total, numeroDaFicha(kael.recursos, 'hp') <= 450]
    expect(hp).toEqual([450, true])
  })

  it('Rodada 2 (l) motor-5: a forma com Vida Multiplica 150% ligada pelo robô leva o HP máximo do Kael de 900 a 1350', () => {
    const base = lutador('Kael', 900, 200)
    // Salva pelo editor: o texto gerado grava os modificadores do cartão (os que a forma ligada aplica).
    const gigante = cartaoComTextoGerado(novoCartao('Gigante'), formaMontada('Gigante', base, { mods: [{ atributo: 'vida', valor: 150, modo: 'multiplica' }] }), SISTEMA_DO_LABORATORIO, 'tecnica')
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, gigante), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    const kael = () => luta.mesa().personagens().find((personagem) => personagem.nome === 'Kael')
    andarAte(luta, () => kael()?.cartoesAtivos.includes(gigante.id) === true)
    const ligado = kael()
    expect(ligado === undefined ? null : [ligado.cartoesAtivos.includes(gigante.id), maximoComposto(ligado, 'hp').total]).toEqual([true, 1350])
  })

  it('Item 35 (m): com a forma "Dano +20" ligada, o Golpe de 40 do robô tira 60 do Alvo', () => {
    const base = lutador('Ruan', 900, 200)
    const golpe = tecnica('Golpe', base, (montado) => ({ ...montado, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(montado, 40) }))
    const furia = cartaoComTextoGerado(novoCartao('Fúria'), formaMontada('Fúria', base, { mods: [{ atributo: 'dano', valor: 20 }] }), SISTEMA_DO_LABORATORIO, 'tecnica')
    const ruan: Personagem = { ...comAForma(comAs(base, [golpe]), furia), cartoesAtivos: [furia.id] }
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: ruan, lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    const hpDoAlvo = () => numeroDaFicha(luta.mesa().personagens().find((personagem) => personagem.nome === 'Alvo')?.recursos ?? {}, 'hp')
    andarAte(luta, () => hpDoAlvo() < 3000)
    expect(3000 - hpDoAlvo()).toBe(60)
  })

  it('Item 35 (n): com a forma "Alcance +2" ligada, o Disparo de alcance 3 sai a 5 casas sem andar', () => {
    const base = lutador('Ruan', 900, 200)
    const disparo = tecnica('Disparo', base, (montado) => ({ ...montado, custos: [], alvo: { ...montado.alvo, alcance: 3 }, teste: { tipo: 'naoErra' }, dano: comDano(montado, 40) }))
    const longe = cartaoComTextoGerado(novoCartao('Longe'), formaMontada('Longe', base, { mods: [{ atributo: 'alcance', valor: 2 }] }), SISTEMA_DO_LABORATORIO, 'tecnica')
    const ruan: Personagem = { ...comAForma(comAs(base, [disparo]), longe), cartoesAtivos: [longe.id] }
    const comMapa: OpcoesDoRobo = { ...SEM_MAPA, mapa: true }
    const comecada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: ruan, lado: 'a' }, { ficha: lutador('Saco', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: comMapa })
    const gravada = comecada.gravar()
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 1, row: 3 }, treino_tok_b1: { col: 6, row: 3 } }
    gravada.posicoes = posicoes
    const luta = retomarLuta(gravada, SISTEMA_DO_LABORATORIO, comMapa)
    let primeiro: string | null = null
    for (let passos = 0; passos < PASSOS_MAX && primeiro === null && luta.resumo() === null; passos++) {
      const passo = luta.passo()
      if (passo === null) break
      if ((passo.tipo === 'agir' || passo.tipo === 'andar') && passo.tokenId === 'treino_tok_a1') primeiro = passo.tipo === 'agir' ? passo.pedido.tipo : 'andar'
    }
    expect(primeiro).toBe('habilidade')
  })
})
