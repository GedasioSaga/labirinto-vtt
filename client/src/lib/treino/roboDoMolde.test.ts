/**
 * L2, o resto da §3.1 da Invocação (docs/design/laboratorio-de-mecanicas/PLANO.md): o molde (a cópia de quem invoca), as
 * técnicas que o invocado leva, quem comanda, o "nasce colado" e o "dura N vezes do dono". O primeiro caso é a peça
 * (a leitura, o texto da carta e o uso); o segundo, a luta de treino de verdade (a store, o motor e o robô do bando).
 */
import { describe, expect, it } from 'vitest'
import type { InvocadoNaBatalha } from '../batalha/combate'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { invocacaoDaVersao8, lerPecas, motivoDasPecasComOUso, type PecaInvocacao } from '../batalha/mecanica/pecas'
import { fraseDaPeca } from '../batalha/mecanica/resumo'
import { mecanicaDoModelo } from '../batalha/mecanica/modelos'
import { camposComTextoGerado } from '../batalha/mecanica/textoGerado'
import { comDano, kael, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_TREINO } from './opcoesDoRobo'

/** O teto de passos do caso da luta (a luta de teste para sozinha bem antes, pelo fim ou pelo teto de rodadas). */
const PASSOS_MAX = 3000

const LAMINA: CartaoDaFicha = tecnica('Lâmina do Reflexo', kael.ficha, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 30) }))
const OUTRA: CartaoDaFicha = tecnica('Golpe que fica', kael.ficha, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 10) }))

/** O Reflexo: a cópia de Kael com só a Lâmina, 900 de vida (não cai antes do tempo), colado, do dono, 2 vezes do dono. */
const REFLEXO: PecaInvocacao = {
  tipo: 'invocacao',
  nome: 'Reflexo',
  vida: 900,
  dano: 0,
  casas: 2,
  max: 1,
  concentracao: 0,
  ultra: false,
  carga: 3,
  molde: { copia: true },
  tecnicas: [LAMINA.id],
  comanda: 'dono',
  nasce: 'colado',
  dura: { vezes: 2 },
}

const ESPELHO_V8: MecanicaGuardada = { versao: 8, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [REFLEXO] }
const ESPELHO: CartaoDaFicha = {
  id: 'tec_espelho_do_robo',
  nome: 'Espelho',
  campos: camposComTextoGerado({}, ESPELHO_V8, SISTEMA_DO_TESTE, 'tecnica'),
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
  mecanica: ESPELHO_V8,
}
const KAEL_DO_ESPELHO: Personagem = { ...kael.ficha, abas: { ...kael.ficha.abas, [ABA_DAS_TECNICAS]: [ESPELHO, LAMINA, OUTRA] } }

describe('o resto da Invocação (L2, §3.1): molde, técnicas, quem comanda, onde nasce e quanto dura', () => {
  it('a peça lê as 5 chaves (versão 8), recusa o torto e a carta diz cada uma; a de antes segue igual', () => {
    const lidas = lerPecas([REFLEXO])
    expect(lidas).toEqual({ ok: true, pecas: [REFLEXO] })
    expect(invocacaoDaVersao8(REFLEXO)).toBe(true)
    // Técnicas sem molde (não há ficha de onde tirar) e o "dura enquanto ligada" fora da "Ligar e manter" (nada a parar).
    const { molde: _molde, ...semMolde } = REFLEXO
    expect(lerPecas([semMolde])).toMatchObject({ ok: false, motivo: expect.stringContaining('só com molde') })
    expect(lerPecas([{ ...REFLEXO, tecnicas: ['a', 'b', 'c', 'd'] }])).toMatchObject({ ok: false })
    expect(lerPecas([{ ...REFLEXO, dura: { vezes: 0 } }])).toMatchObject({ ok: false })
    expect(motivoDasPecasComOUso([{ ...REFLEXO, dura: 'ligada' }], { overload: false })).toContain('Ligar e manter')
    expect(motivoDasPecasComOUso([{ ...REFLEXO, dura: 'ligada' }], { uso: 'manter', overload: false })).toBeNull()
    const mecanica = mecanicaDoModelo('golpe', SISTEMA_DO_TESTE)
    expect(fraseDaPeca(REFLEXO, mecanica)).toBe(
      'Chama Reflexo com a ficha de quem invoca, com 1 técnica dela: 900 de vida, 0 de dano, anda 2 casas; no máximo 1 ao mesmo tempo; não reage; o dono comanda; nasce colado no dono; dura 2 vezes do dono.',
    )
    // A peça de antes (sem as chaves) diz o mesmo de sempre.
    const { tecnicas: _t, comanda: _c, nasce: _n, dura: _d, ...antes } = semMolde
    expect(fraseDaPeca(antes, mecanica)).toBe('Chama Reflexo: 900 de vida, 0 de dano, anda 2 casas; no máximo 1 ao mesmo tempo; não reage.')
  })

  it('na luta de treino: Kael invoca a cópia dele com só a Lâmina e 900 de vida, e ela sai no começo da 2ª vez dele depois de entrar', () => {
    const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: KAEL_DO_ESPELHO, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }, { ficha: MARINHEIRO, lado: 'b' }]), semente: 7, opcoes: OPCOES_DO_TREINO })
    let invocado: InvocadoNaBatalha | null = null
    let rodadaDaSaida: number | null = null
    for (let passo = 0; passo < PASSOS_MAX && luta.fim() === null && rodadaDaSaida === null; passo += 1) {
      luta.passo()
      const turnos = luta.cena().turnos
      const agora = (turnos.invocados ?? []).find((candidato) => candidato.nome.startsWith('Reflexo')) ?? null
      if (invocado === null && agora !== null) invocado = agora
      if (invocado !== null && !(turnos.invocados ?? []).some((candidato) => candidato.tokenId === invocado?.tokenId)) rodadaDaSaida = turnos.rodada
      if (invocado === null || agora === null || agora.tokenId !== invocado.tokenId) continue
      // A ficha do Reflexo: a cópia de Kael, só com a Lâmina (nem o Espelho, nem a outra técnica), com a vida da peça.
      const ficha = luta.mesa().personagens().find((personagem) => personagem.id === agora.personagemId)
      expect(ficha?.abas[ABA_DAS_TECNICAS]?.map((cartao) => cartao.nome)).toEqual(['Lâmina do Reflexo'])
      const recurso = recursoDeVida(luta.mesa().sistema())
      expect(ficha === undefined || recurso === null ? null : vidaDoPersonagem(ficha, recurso)?.atual).toBe(900)
    }
    expect(invocado).not.toBeNull()
    expect(invocado?.comanda).toBe('dono')
    const dura = invocado?.dura
    expect(dura !== undefined && dura !== 'ligada' ? dura.vezes : null).toBe(2)
    const desde = dura !== undefined && dura !== 'ligada' ? dura.desde : -1
    expect(rodadaDaSaida).toBe(desde + 2)
    // O nome ganha número no mapa ("Reflexo 1"); a linha da saída é a do motor, com Desfazer.
    expect(luta.cena().registro.some((linha) => /^Kael: acabou o tempo da invocação · Reflexo 1 saiu do mapa$/.test(linha.texto))).toBe(true)
  })
})
