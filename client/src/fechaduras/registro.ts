import { lazy } from 'react'
import { NOME_DA_FECHADURA, type TipoDeFechadura } from '../lib/fechaduras/tipos'
import { METAS as METAS_DO_ARROMBAR } from './arrombar/logica'
import { ROBO as ROBO_DO_ARROMBAR } from './arrombar/robo'
import { METAS as METAS_DO_COFRE } from './cofre/logica'
import { ROBO as ROBO_DO_COFRE } from './cofre/robo'
import { METAS as METAS_DO_LOCK_PICK } from './lockpick/logica'
import { ROBO as ROBO_DO_LOCK_PICK } from './lockpick/robo'
import { METAS as METAS_DO_MECANISMO } from './mecanismo/logica'
import { ROBO as ROBO_DO_MECANISMO } from './mecanismo/robo'
import { METAS as METAS_DAS_RUNAS } from './runas/logica'
import { ROBO as ROBO_DAS_RUNAS } from './runas/robo'
import { METAS as METAS_DA_SENHA } from './senha/logica'
import { ROBO as ROBO_DA_SENHA } from './senha/robo'
import type { DefinicaoDaFechadura } from './tipos'

/**
 * REGISTRO ÚNICO DAS FECHADURAS (docs/design/fechaduras/PLANO.md): cada tipo
 * declara aqui o nome, o que o jogador faz, a tela (carregada só quando abre),
 * o robô e as metas. O editor do mestre, o "Testar a fechadura" e o "Tentar
 * abrir" do jogador leem daqui; cada tipo mora na sua pasta.
 */
export const REGISTRO_DAS_FECHADURAS: Readonly<Record<TipoDeFechadura, DefinicaoDaFechadura>> = {
  lockpick: {
    tipo: 'lockpick',
    nome: NOME_DA_FECHADURA.lockpick,
    resumo: 'Acha o ponto de cada pino com a tensão certa. Exige um Lock pick na mochila; falhar pode quebrá-lo.',
    portaSugerida: 'Porta simples de madeira',
    Tela: lazy(() => import('./lockpick/Tela')),
    robo: ROBO_DO_LOCK_PICK,
    metas: METAS_DO_LOCK_PICK,
  },
  mecanismo: {
    tipo: 'mecanismo',
    nome: NOME_DA_FECHADURA.mecanismo,
    resumo: 'Põe engrenagens e alavancas na forma certa. Pode faltar uma peça, que o jogador precisa achar.',
    portaSugerida: 'Porta de ferro',
    Tela: lazy(() => import('./mecanismo/Tela')),
    robo: ROBO_DO_MECANISMO,
    metas: METAS_DO_MECANISMO,
  },
  senha: {
    tipo: 'senha',
    nome: NOME_DA_FECHADURA.senha,
    resumo: 'Digita a senha no teclado. Pode travar depois de alguns erros.',
    portaSugerida: 'Porta de tecnologia',
    Tela: lazy(() => import('./senha/Tela')),
    robo: ROBO_DA_SENHA,
    metas: METAS_DA_SENHA,
  },
  cofre: {
    tipo: 'cofre',
    nome: NOME_DA_FECHADURA.cofre,
    resumo: 'Gira o disco e sente o clique de cada número da combinação.',
    portaSugerida: 'Porta de cofre',
    Tela: lazy(() => import('./cofre/Tela')),
    robo: ROBO_DO_COFRE,
    metas: METAS_DO_COFRE,
  },
  runas: {
    tipo: 'runas',
    nome: NOME_DA_FECHADURA.runas,
    resumo: 'Gira anéis de pedra que giram juntos até alinhar os símbolos.',
    portaSugerida: 'Porta de pedra antiga',
    Tela: lazy(() => import('./runas/Tela')),
    robo: ROBO_DAS_RUNAS,
    metas: METAS_DAS_RUNAS,
  },
  arrombar: {
    tipo: 'arrombar',
    nome: NOME_DA_FECHADURA.arrombar,
    resumo: 'Sem ferramenta: segura a força na hora certa. Faz barulho que o mestre ouve e pode cansar.',
    portaSugerida: 'Qualquer porta',
    Tela: lazy(() => import('./arrombar/Tela')),
    robo: ROBO_DO_ARROMBAR,
    metas: METAS_DO_ARROMBAR,
  },
  mentira: {
    tipo: 'mentira',
    nome: NOME_DA_FECHADURA.mentira,
    resumo: 'Só para as provas do núcleo: abre ou falha num clique.',
    portaSugerida: 'Nenhuma',
    Tela: lazy(() => import('./TelaProvisoria')),
    robo: null,
    metas: null,
  },
}
