import { useCallback, useRef, useState } from 'react'
import { ALARGAR_POR_PONTO, ATRIBUTO_PADRAO, atributoQueAjuda, TETO_DO_ALARGAR } from '../../lib/fechaduras/atributo'
import { combinacaoLida, destravada, duracaoFalada, fechaduraPadrao, rodadasFaladas, senhaConfere, senhaLimpa } from '../../lib/fechaduras/fechadura'
import { ID_DO_ITEM_LOCK_PICK, itemDoLockPick, NOME_DO_LOCK_PICK } from '../../lib/fechaduras/lockPick'
import {
  ATRIBUTO_MAX,
  CANSA_S_PADRAO,
  CHANCE_DE_QUEBRAR,
  COMBINACAO_MAX,
  COMBINACAO_MIN,
  DICA_MAX,
  NUMEROS_NO_DISCO_DO_COFRE,
  DIFICULDADES_DA_FECHADURA,
  NOME_DA_DIFICULDADE,
  NOME_DA_PECA_MAX,
  ONDE_ESTA_A_PECA_MAX,
  SENHA_MAX,
  TIPOS_NO_EDITOR,
  type DificuldadeDaFechadura,
  type Fechadura,
  type TipoDeFechadura,
} from '../../lib/fechaduras/tipos'
import { MolduraDaFechadura } from '../../fechaduras/MolduraDaFechadura'
import { REGISTRO_DAS_FECHADURAS } from '../../fechaduras/registro'
import type { AvisoNaTela, EstadoDaMoldura, FimDaTela } from '../../fechaduras/tipos'
import { TEXTO_DA_RECUSA } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { CampoSel, CampoTexto, type OpcaoDoSel } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'
import { Toggle } from '../Toggle'

/**
 * FECHADURA NO EDITOR DA PORTA (docs/design/fechaduras/PLANO.md): o tipo, a
 * dificuldade e as opções do tipo, todas com padrão, e o "Testar a fechadura"
 * (joga ali mesmo, sem rede e sem consequência). Uma coisa, um lugar: tudo da
 * fechadura mora aqui, na ficha "Fechadura" da porta.
 */
export interface CampoDaFechaduraProps {
  fechadura: Fechadura | undefined
  /** A porta está trancada: sem isso a fechadura não vale. */
  trancada: boolean
  /** `chave`: a mesma em passos seguidos é UM Ctrl+Z (digitação). `null` tira a fechadura. */
  onChange: (fechadura: Fechadura | null, chave?: string) => void
}

type Escolha = TipoDeFechadura | 'nenhuma'

const OPCOES_DA_DIFICULDADE: readonly OpcaoDoSeg<DificuldadeDaFechadura>[] = DIFICULDADES_DA_FECHADURA.map((valor) => ({ valor, rotulo: NOME_DA_DIFICULDADE[valor] }))

const TRAVAS: readonly OpcaoDoSel<string>[] = [{ valor: '0', rotulo: 'Nunca' }, ...Array.from({ length: 10 }, (_, i) => ({ valor: String(i + 1), rotulo: i === 0 ? 'Depois de 1 erro' : `Depois de ${i + 1} erros` }))]

const FOLEGOS: readonly OpcaoDoSel<string>[] = [5, 10, 20, 30, 60].map((s) => ({ valor: String(s), rotulo: `${s} s` }))

/** O valor da trava por rodadas no campo ("r2" = 2 rodadas); o número puro é a por tempo, em segundos. */
const PREFIXO_DAS_RODADAS = 'r'

/**
 * A trava da Senha: até o mestre destravar (o de antes, padrão), por um tempo
 * ou por rodadas da batalha (G4); depois as tentativas voltam cheias.
 */
const TEMPOS_DA_TRAVA: readonly OpcaoDoSel<string>[] = [
  { valor: '0', rotulo: 'Até você destravar' },
  ...[30, 60, 300, 600, 1800].map((s) => ({ valor: String(s), rotulo: `Por ${duracaoFalada(s)}` })),
  ...[1, 2, 3, 5].map((r) => ({ valor: `${PREFIXO_DAS_RODADAS}${r}`, rotulo: `Por ${rodadasFaladas(r)} da batalha` })),
]

/** O que o campo "Trava por quanto tempo" mostra para a fechadura. */
function valorDaTrava(fechadura: Fechadura): string {
  return fechadura.travaRodadas !== undefined ? `${PREFIXO_DAS_RODADAS}${fechadura.travaRodadas}` : String(fechadura.travaS ?? 0)
}

/** A fechadura com a trava escolhida no campo; a trava que estava valendo (o fim do tempo, a rodada) sai junto. */
function comATrava(fechadura: Fechadura, valor: string): Fechadura {
  const { travaS: _s, travadaAte: _ate, travaRodadas: _r, travadaNaRodada: _na, travadaNaBatalha: _naBatalha, ...semTrava } = fechadura
  if (valor === '0') return semTrava
  if (valor.startsWith(PREFIXO_DAS_RODADAS)) return { ...semTrava, travaRodadas: Number(valor.slice(PREFIXO_DAS_RODADAS.length)) }
  return { ...semTrava, travaS: Number(valor) }
}

const PECA_PADRAO = 'Peça do mecanismo'

function opcoesDoTipo(atual: TipoDeFechadura | undefined): OpcaoDoSel<Escolha>[] {
  const tipos = atual !== undefined && !TIPOS_NO_EDITOR.includes(atual) ? [...TIPOS_NO_EDITOR, atual] : TIPOS_NO_EDITOR
  return [{ valor: 'nenhuma', rotulo: 'Sem fechadura' }, ...tipos.map((tipo) => ({ valor: tipo, rotulo: REGISTRO_DAS_FECHADURAS[tipo].nome }))]
}

/** O resumo da ficha recolhida: "Lock pick, Normal" ou "Sem fechadura". */
export function resumoDaFechadura(fechadura: Fechadura | undefined): string {
  if (fechadura === undefined) return 'Sem fechadura'
  return `${REGISTRO_DAS_FECHADURAS[fechadura.tipo].nome}, ${NOME_DA_DIFICULDADE[fechadura.dificuldade]}`
}

export function CampoDaFechadura({ fechadura, trancada, onChange }: CampoDaFechaduraProps) {
  const [testando, setTestando] = useState(false)
  const escolha: Escolha = fechadura?.tipo ?? 'nenhuma'
  return (
    <div className="lb-campo-da-fechadura">
      <CampoSel<Escolha> rotulo="Fechadura" opcoes={opcoesDoTipo(fechadura?.tipo)} valor={escolha} onChange={(valor) => onChange(valor === 'nenhuma' ? null : fechaduraPadrao(valor))} />
      {fechadura === undefined ? (
        <Nota>Sem fechadura, só você (ou a chave do "Abre com") abre a porta trancada.</Nota>
      ) : (
        <>
          <Nota>
            {REGISTRO_DAS_FECHADURAS[fechadura.tipo].resumo} Pensado para: {REGISTRO_DAS_FECHADURAS[fechadura.tipo].portaSugerida.toLocaleLowerCase('pt-BR')}.
            {!trancada && ' Só vale com a porta trancada: tranque para o jogador ver "Tentar abrir".'}
          </Nota>
          <CampoSeg rotulo="Dificuldade" opcoes={OPCOES_DA_DIFICULDADE} valor={fechadura.dificuldade} onChange={(dificuldade) => onChange({ ...fechadura, dificuldade })} />
          <OpcoesDoTipo fechadura={fechadura} onChange={onChange} />
          <OpcaoDoAtributo fechadura={fechadura} onChange={onChange} />
          <Acoes>
            <Botao variante="latao" tamanho="p" onClick={() => setTestando(true)}>
              Testar a fechadura
            </Botao>
          </Acoes>
          {testando && <TesteDaFechadura fechadura={fechadura} aoFechar={() => setTestando(false)} />}
        </>
      )}
    </div>
  )
}

/** Lock pick, Cofre e Arrombar: o atributo da ficha que alarga a janela ou a zona (`lib/fechaduras/atributo.ts`). Ligado por padrão. */
function OpcaoDoAtributo({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  const padrao = ATRIBUTO_PADRAO[fechadura.tipo]
  if (padrao === undefined) return null
  const ajuda = atributoQueAjuda(fechadura) !== null
  const { atributo: _atributo, ...comOPadrao } = fechadura
  return (
    <>
      <Toggle label="O atributo da ficha ajuda" checked={ajuda} onChange={(ligado) => onChange(ligado ? comOPadrao : { ...comOPadrao, atributo: false })} />
      {ajuda && (
        <>
          <CampoTexto
            rotulo="Qual atributo (nome ou sigla no sistema da mesa)"
            valor={typeof fechadura.atributo === 'string' ? fechadura.atributo : padrao}
            maxLength={ATRIBUTO_MAX}
            onChange={(texto) => onChange({ ...fechadura, atributo: texto }, 'atributo')}
          />
          <Nota>
            Cada ponto do atributo na ficha de quem tenta dá {Math.round(ALARGAR_POR_PONTO * 100)}% a mais de {fechadura.tipo === 'arrombar' ? 'zona' : 'janela'}, até {Math.round(TETO_DO_ALARGAR * 100)}%. Ficha sem esse atributo joga normal.
          </Nota>
        </>
      )}
    </>
  )
}

function OpcoesDoTipo({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  switch (fechadura.tipo) {
    case 'lockpick': {
      const { quebra: _quebra, ...podeQuebrar } = fechadura
      return (
        <>
          <Toggle label="O lock pick pode quebrar ao falhar" checked={fechadura.quebra !== false} onChange={(ligado) => onChange(ligado ? podeQuebrar : { ...fechadura, quebra: false })} />
          <Nota>
            O jogador precisa de um {NOME_DO_LOCK_PICK} na mochila. Chance de quebrar nesta dificuldade: {Math.round(CHANCE_DE_QUEBRAR[fechadura.dificuldade] * 100)}%.
          </Nota>
          <LockPickNoAcervo />
        </>
      )
    }
    case 'senha':
      return <OpcoesDaSenha fechadura={fechadura} onChange={onChange} />
    case 'mecanismo': {
      const { peca: _peca, ondeEstaAPeca: _onde, ...semPeca } = fechadura
      return (
        <>
          <Toggle label="Falta uma peça" checked={fechadura.peca !== undefined} onChange={(ligado) => onChange(ligado ? { ...fechadura, peca: PECA_PADRAO } : semPeca)} />
          {fechadura.peca !== undefined && (
            <>
              <CampoTexto rotulo="Nome da peça (o item que o jogador precisa ter)" valor={fechadura.peca} maxLength={NOME_DA_PECA_MAX} onChange={(peca) => onChange(peca.trim() === '' ? semPeca : { ...fechadura, peca }, 'peca')} />
              <CampoTexto rotulo="Onde ela está (só você vê)" valor={fechadura.ondeEstaAPeca ?? ''} maxLength={ONDE_ESTA_A_PECA_MAX} onChange={(onde) => onChange(onde.trim() === '' ? { ...semPeca, peca: fechadura.peca } : { ...fechadura, ondeEstaAPeca: onde }, 'onde')} />
            </>
          )}
        </>
      )
    }
    case 'arrombar': {
      const { barulho: _barulho, cansaS: _cansa, ...base } = fechadura
      const comBarulho: Pick<Fechadura, 'barulho'> = fechadura.barulho === false ? { barulho: false } : {}
      const comCansaco: Pick<Fechadura, 'cansaS'> = fechadura.cansaS === undefined ? {} : { cansaS: fechadura.cansaS }
      return (
        <>
          <Toggle label="Faz barulho (você lê no aviso)" checked={fechadura.barulho !== false} onChange={(ligado) => onChange(ligado ? { ...base, ...comCansaco } : { ...base, ...comCansaco, barulho: false })} />
          <Toggle label="Cansa (espera antes de tentar de novo)" checked={fechadura.cansaS !== undefined} onChange={(ligado) => onChange(ligado ? { ...base, ...comBarulho, cansaS: CANSA_S_PADRAO } : { ...base, ...comBarulho })} />
          {fechadura.cansaS !== undefined && (
            <CampoSel rotulo="Fôlego" opcoes={FOLEGOS} valor={String(fechadura.cansaS)} onChange={(s) => onChange({ ...fechadura, cansaS: Number(s) })} />
          )}
        </>
      )
    }
    case 'cofre':
      return <OpcoesDoCofre fechadura={fechadura} onChange={onChange} />
    case 'runas':
    case 'mentira':
      return null
  }
}

function OpcoesDaSenha({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  const { senha: _senha, ...semSenha } = fechadura
  const { dica: _dica, ...semDica } = fechadura
  const erros = fechadura.erros ?? 0
  return (
    <>
      <CampoTexto
        rotulo={`Senha (letras e números, até ${SENHA_MAX})`}
        valor={fechadura.senha ?? ''}
        maxLength={SENHA_MAX}
        onChange={(texto) => {
          // Caractere fora de letras e números não entra: o campo fica como estava.
          if (texto.trim() === '') return onChange(semSenha, 'senha')
          const senha = senhaLimpa(texto)
          if (senha !== null) onChange({ ...fechadura, senha }, 'senha')
        }}
      />
      {fechadura.senha === undefined && <Nota>Sem senha, ninguém abre esta porta pelo teclado.</Nota>}
      <CampoTexto rotulo="Dica que o jogador lê" valor={fechadura.dica ?? ''} maxLength={DICA_MAX} onChange={(dica) => onChange(dica.trim() === '' ? semDica : { ...fechadura, dica }, 'dica')} />
      <CampoSel
        rotulo="A fechadura trava"
        opcoes={TRAVAS}
        valor={String(fechadura.travaApos ?? 0)}
        onChange={(valor) => {
          const { travaApos: _antes, ...semTrava } = fechadura
          onChange(valor === '0' ? semTrava : { ...fechadura, travaApos: Number(valor) })
        }}
      />
      {fechadura.travaApos !== undefined && (
        <CampoSel rotulo="Trava por quanto tempo" opcoes={TEMPOS_DA_TRAVA} valor={valorDaTrava(fechadura)} onChange={(valor) => onChange(comATrava(fechadura, valor))} />
      )}
      {fechadura.travaApos !== undefined && fechadura.travaRodadas !== undefined && <Nota>Conta as rodadas da batalha desta cena. Fora da batalha não passam rodadas: lá a trava fica até você destravar.</Nota>}
      {erros > 0 && (
        <>
          <Nota>{erros === 1 ? 'Os jogadores erraram a senha 1 vez.' : `Os jogadores erraram a senha ${erros} vezes.`}</Nota>
          <Acoes>
            <Botao onClick={() => onChange(destravada(fechadura))}>Destravar (zerar os erros)</Botao>
          </Acoes>
        </>
      )}
    </>
  )
}

/**
 * Cofre: a "Combinação do mestre". Vazia = sorteada pela semente da porta. O
 * texto fica aqui enquanto o mestre digita; só a combinação bem formada vai à
 * porta (a torta não muda nada e a nota diz por quê).
 */
function OpcoesDoCofre({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  const externa = fechadura.combinacao?.join('-') ?? ''
  const [texto, setTexto] = useState(externa)
  const [anterior, setAnterior] = useState(externa)
  // Outra porta, ou o Ctrl+Z: a combinação mudou por fora e o campo volta a mostrá-la.
  if (anterior !== externa) {
    setAnterior(externa)
    const corresponde = texto.trim() === '' ? externa === '' : combinacaoLida(texto)?.join('-') === externa
    if (!corresponde) setTexto(externa)
  }
  const { combinacao: _combinacao, ...sorteada } = fechadura
  const lida = texto.trim() === '' ? null : combinacaoLida(texto)
  return (
    <>
      <CampoTexto
        rotulo={`Combinação do mestre (de ${COMBINACAO_MIN} a ${COMBINACAO_MAX} números de 0 a ${NUMEROS_NO_DISCO_DO_COFRE - 1})`}
        valor={texto}
        maxLength={COMBINACAO_MAX * 3}
        onChange={(novo) => {
          setTexto(novo)
          if (novo.trim() === '') return onChange(sorteada, 'combinacao')
          const numeros = combinacaoLida(novo)
          if (numeros !== null) onChange({ ...fechadura, combinacao: numeros }, 'combinacao')
        }}
      />
      <Nota>
        {texto.trim() === ''
          ? 'Vazia: a combinação é sorteada para esta porta. Escreva a sua (ex.: 5-17-30) para um bilhete no mapa poder dá-la aos jogadores.'
          : lida === null
            ? `Ainda não vale: escreva de ${COMBINACAO_MIN} a ${COMBINACAO_MAX} números de 0 a ${NUMEROS_NO_DISCO_DO_COFRE - 1}, separados por espaço ou traço. Até lá fica a ${fechadura.combinacao === undefined ? 'sorteada' : `anterior (${fechadura.combinacao.join('-')})`}.`
            : `O disco abre em ${lida.join('-')}, alternando o lado a cada número.`}
      </Nota>
    </>
  )
}

/** "Pôr o Lock pick no Acervo": o item do núcleo, com id fixo; já está lá, só diz. */
function LockPickNoAcervo() {
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const jaTem = useAcervoDeItensStore((estado) => estado.itens.some((item) => item.id === ID_DO_ITEM_LOCK_PICK || item.nome.trim().toLocaleLowerCase('pt-BR') === NOME_DO_LOCK_PICK.toLocaleLowerCase('pt-BR')))
  if (!podeGravar) return null
  if (jaTem) return <Nota>O {NOME_DO_LOCK_PICK} já está no Acervo: dê ao jogador como qualquer item.</Nota>
  return (
    <Acoes>
      <Botao onClick={() => void useAcervoDeItensStore.getState().salvarItem(itemDoLockPick())}>Pôr o {NOME_DO_LOCK_PICK} no Acervo</Botao>
    </Acoes>
  )
}

function sementeNova(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/** O que aconteceria no jogo, no fim do teste que falhou. */
function consequenciaNoJogo(fechadura: Fechadura): string {
  if (fechadura.tipo === 'lockpick' && fechadura.quebra !== false) return `No jogo, o ${NOME_DO_LOCK_PICK} quebraria com ${Math.round(CHANCE_DE_QUEBRAR[fechadura.dificuldade] * 100)}% de chance.`
  if (fechadura.tipo === 'arrombar') {
    const barulho = fechadura.barulho !== false
    // G4: o "Cansa" também é dito, com a recusa que o jogador leria se tentasse antes do fôlego voltar.
    if (fechadura.cansaS !== undefined) {
      const cansa = `a ficha ficaria sem fôlego nesta porta por ${fechadura.cansaS} s: antes disso, o jogador leria "${TEXTO_DA_RECUSA.sem_folego}"`
      return barulho ? `No jogo, faria barulho (você leria o aviso) e ${cansa}` : `No jogo, ${cansa}`
    }
    if (barulho) return 'No jogo, faria barulho: você leria o aviso.'
  }
  return 'No jogo, nada acontece: dá para tentar de novo.'
}

/** "Testar a fechadura": joga ali mesmo, sem rede e sem consequência (nada quebra, nada trava, a porta não muda). */
function TesteDaFechadura({ fechadura, aoFechar }: { fechadura: Fechadura; aoFechar: () => void }) {
  const [estado, setEstado] = useState<EstadoDaMoldura>({ fase: 'jogando' })
  const [aviso, setAviso] = useState<AvisoNaTela | null>(null)
  const [semente, setSemente] = useState(sementeNova)
  const proximoAviso = useRef(1)
  const aoTerminar = useCallback(
    (fim: FimDaTela) => setEstado(fim.tipo === 'venceu' ? { fase: 'venceu', texto: 'No jogo, a porta destrancaria e abriria. No teste, nada muda no mapa.' } : { fase: 'falhou', texto: consequenciaNoJogo(fechadura) }),
    [fechadura],
  )
  const aoTentarSenha = useCallback(
    (tentativa: string) => {
      if (senhaConfere(fechadura, tentativa)) return setEstado({ fase: 'venceu', texto: 'Senha certa. No teste, nada muda no mapa.' })
      setAviso({ id: proximoAviso.current++, texto: 'Senha errada. (No teste, o erro não conta.)' })
    },
    [fechadura],
  )
  const aoTentarDeNovo = useCallback(() => {
    setEstado({ fase: 'jogando' })
    setAviso(null)
    setSemente(sementeNova())
  }, [])
  return <MolduraDaFechadura fechadura={fechadura} semente={semente} titulo="Testar a fechadura" estado={estado} aviso={aviso} aoTerminar={aoTerminar} aoTentarSenha={aoTentarSenha} aoTentarDeNovo={aoTentarDeNovo} aoFechar={aoFechar} />
}
