import { OLHAR_ANTES_MS, type JogoSemTela, type Mao } from '../demonstracao/mao'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { avancar, confirmar, criarPartida, responder, simularOHost, teclar, terminou, type PartidaDaSenha } from './logica'

const ENTRE_TECLAS_MS = 600

/** Inventada para o exemplo e escrita na dica dele: a senha do mestre não chega aqui (nem à tela do jogador). */
export const SENHA_DO_EXEMPLO = '2580'
export const EXEMPLO_DA_SENHA: Fechadura = { tipo: 'senha', dificuldade: 'facil', senha: SENHA_DO_EXEMPLO, dica: `Só de exemplo, a senha é ${SENHA_DO_EXEMPLO}.` }

/** Uma tecla do painel, ou o OK. */
export type GestoDaSenha = string

/** Digita a senha do exemplo, tecla por tecla, e confirma. */
export function maoDaSenha(): Mao<PartidaDaSenha, GestoDaSenha> {
  let espera = OLHAR_ANTES_MS
  return (p, dt) => {
    espera -= dt
    if (p.fase !== 'digitando' || espera > 0) return null
    espera = ENTRE_TECLAS_MS
    return SENHA_DO_EXEMPLO[p.entrada.length] ?? 'ok'
  }
}

export const SENHA_SEM_TELA: JogoSemTela<PartidaDaSenha, GestoDaSenha> = {
  comecar: () => criarPartida(EXEMPLO_DA_SENHA),
  andar: (p, ms) => avancar(p, ms).partida,
  fazer: (p, tecla) => {
    if (tecla !== 'ok') return teclar(p, tecla).partida
    const { partida, tentativa } = confirmar(p)
    return tentativa === null ? partida : responder(partida, simularOHost(EXEMPLO_DA_SENHA, tentativa).resposta).partida
  },
  fim: (p) => (terminou(p) ? (p.fase === 'aberta' ? 'venceu' : 'falhou') : null),
}
