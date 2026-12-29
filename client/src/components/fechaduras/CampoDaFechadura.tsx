import { useCallback, useEffect, useRef, useState } from 'react'
import { ALARGAR_POR_PONTO, ATRIBUTO_PADRAO, atributoQueAjuda, TETO_DO_ALARGAR } from '../../lib/fechaduras/atributo'
import { combinacaoLida, fechaduraPadrao, senhaConfere } from '../../lib/fechaduras/fechadura'
import { lockPickProntoNoAcervo, NOME_DO_LOCK_PICK } from '../../lib/fechaduras/lockPick'
import {
  ATRIBUTO_MAX,
  CANSA_S_PADRAO,
  CHANCE_DE_QUEBRAR,
  COMBINACAO_MAX,
  COMBINACAO_MIN,
  NUMEROS_NO_DISCO_DO_COFRE,
  DIFICULDADES_DA_FECHADURA,
  NOME_DA_DIFICULDADE,
  ONDE_ESTA_A_PECA_MAX,
  TIPOS_NO_EDITOR,
  type DificuldadeDaFechadura,
  type Fechadura,
  type NumerosDoCofre,
  type TipoDeFechadura,
} from '../../lib/fechaduras/tipos'
import { numerosDaSorteada } from '../../fechaduras/cofre/logica'
import { demonstracaoDe } from '../../fechaduras/demonstracao/demonstracoes'
import { VER_COMO_E } from '../../fechaduras/demonstracao/rotulos'
import { VerComoEDaFechadura } from '../../fechaduras/demonstracao/VerComoEDaFechadura'
import { MolduraDaFechadura } from '../../fechaduras/MolduraDaFechadura'
import { REGISTRO_DAS_FECHADURAS } from '../../fechaduras/registro'
import type { AvisoNaTela, EstadoDaMoldura, FimDaTela } from '../../fechaduras/tipos'
import { TEXTO_DA_RECUSA } from '../../puzzles/tipos'
import { lerOAcervoSeFaltar, useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { usePecasDoEditor } from '../puzzles/pecasDoEditor'
import { EscolhaDaPeca, escolherAPeca, primeiraPronta } from './EscolhaDaPeca'
import { garantirLockPickNoAcervo } from './lockPickNoAcervo'
import { combinacaoNova } from './combinacaoNova'
import { OpcoesDaSenha } from './OpcoesDaSenha'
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

const FOLEGOS: readonly OpcaoDoSel<string>[] = [5, 10, 20, 30, 60].map((s) => ({ valor: String(s), rotulo: `${s} s` }))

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
  const [vendo, setVendo] = useState(false)
  const fecharOExemplo = useCallback(() => setVendo(false), [])
  const escolha: Escolha = fechadura?.tipo ?? 'nenhuma'
  return (
    <div className="lb-campo-da-fechadura">
      <CampoSel<Escolha> rotulo="Fechadura" opcoes={opcoesDoTipo(fechadura?.tipo)} valor={escolha} onChange={(valor) => onChange(valor === 'nenhuma' ? null : fechaduraDoTipo(valor, fechadura))} />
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
          <OpcaoDeChamar fechadura={fechadura} onChange={onChange} />
          <Acoes>
            <Botao variante="latao" tamanho="p" onClick={() => setTestando(true)}>
              Testar a fechadura
            </Botao>
            {demonstracaoDe(fechadura) !== null && (
              <Botao tamanho="p" onClick={() => setVendo(true)}>
                {VER_COMO_E}
              </Botao>
            )}
          </Acoes>
          {testando && <TesteDaFechadura fechadura={fechadura} aoFechar={() => setTestando(false)} />}
          {vendo && <VerComoEDaFechadura fechadura={fechadura} aoFechar={fecharOExemplo} />}
        </>
      )}
    </div>
  )
}

/** A fechadura do tipo escolhido: a primeira da porta já nasce chamando ao encostar; trocar o tipo mantém o que o mestre deixou. */
function fechaduraDoTipo(tipo: TipoDeFechadura, antes: Fechadura | undefined): Fechadura {
  const nova = fechaduraPadrao(tipo)
  return antes === undefined || antes.chamaAoEncostar === true ? { ...nova, chamaAoEncostar: true } : nova
}

function OpcaoDeChamar({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  const { chamaAoEncostar, ...semChamar } = fechadura
  const chama = chamaAoEncostar === true
  return (
    <>
      <Toggle label="Chama o minigame ao encostar" checked={chama} onChange={(ligado) => onChange(ligado ? { ...semChamar, chamaAoEncostar: true } : semChamar)} />
      {chama && <Nota>A ficha encosta na porta trancada e o convite para tentar abrir aparece sozinho, uma vez a cada encostada. Em batalha, não.</Nota>}
    </>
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
            Cada ponto do atributo na ficha de quem tenta dá {Math.round(ALARGAR_POR_PONTO * 100)}% a mais de {margemQueOAtributoAlarga(fechadura)}, até {Math.round(TETO_DO_ALARGAR * 100)}%. Ficha sem esse atributo joga normal.
          </Nota>
        </>
      )}
    </>
  )
}

/** O que o atributo alarga: a zona do Arrombar, a margem no número do Cofre sem o clique, a janela no resto. */
function margemQueOAtributoAlarga(fechadura: Fechadura): string {
  if (fechadura.tipo === 'arrombar') return 'zona'
  return fechadura.tipo === 'cofre' && fechadura.clique === false ? 'margem no número' : 'janela'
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
    case 'mecanismo':
      return <OpcoesDoMecanismo fechadura={fechadura} onChange={onChange} />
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

/**
 * Cofre: a "Combinação do mestre". Vazia = sorteada pela semente da porta. O
 * texto fica aqui enquanto o mestre digita; só a combinação bem formada vai à
 * porta (a torta não muda nada e a nota diz por quê).
 */
function OpcoesDoCofre({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  const externa = fechadura.combinacao?.join('-') ?? ''
  const [texto, setTexto] = useState(externa)
  const [anterior, setAnterior] = useState(externa)
  /** A combinação que o editor sorteou ao desligar o clique (a nota diz qual foi). */
  const [sorteei, setSorteei] = useState<string | null>(null)
  // Outra porta, ou o Ctrl+Z: a combinação mudou por fora e o campo volta a mostrá-la.
  if (anterior !== externa) {
    setAnterior(externa)
    const corresponde = texto.trim() === '' ? externa === '' : combinacaoLida(texto)?.join('-') === externa
    if (!corresponde) setTexto(externa)
  }
  const { combinacao: _combinacao, ...sorteada } = fechadura
  const { clique: _clique, ...comClique } = fechadura
  const semClique = fechadura.clique === false
  const lida = texto.trim() === '' ? null : combinacaoLida(texto)
  const ligarOClique = (ligado: boolean) => {
    if (ligado) return onChange(comClique)
    if (fechadura.combinacao !== undefined) return onChange({ ...fechadura, clique: false })
    // Sem o clique a combinação do mestre é obrigatória (a sorteada muda a cada tentativa): sorteia uma e escreve no campo.
    const nova = combinacaoNova(numerosDaSorteada(fechadura))
    setTexto(nova.join('-'))
    setSorteei(nova.join('-'))
    onChange({ ...fechadura, combinacao: nova, clique: false })
  }
  return (
    <>
      <CampoTexto
        rotulo={`Combinação do mestre (de ${COMBINACAO_MIN} a ${COMBINACAO_MAX} números de 0 a ${NUMEROS_NO_DISCO_DO_COFRE - 1})`}
        valor={texto}
        maxLength={COMBINACAO_MAX * 3}
        onChange={(novo) => {
          setTexto(novo)
          if (novo.trim() === '') {
            // Sem o clique, apagar não tira a combinação: fica a anterior, e a nota diz qual.
            if (!semClique) onChange(sorteada, 'combinacao')
            return
          }
          const numeros = combinacaoLida(novo)
          if (numeros !== null) onChange({ ...fechadura, combinacao: numeros }, 'combinacao')
        }}
      />
      <Nota>{notaDaCombinacao(fechadura, texto, lida, sorteei)}</Nota>
      {fechadura.combinacao === undefined && (
        <>
          <CampoSeg
            rotulo="Quantos números"
            opcoes={OPCOES_DE_QUANTOS_NUMEROS}
            valor={fechadura.numerosDoCofre === undefined ? 'dificuldade' : fechadura.numerosDoCofre === 2 ? '2' : '3'}
            onChange={(valor) => {
              const { numerosDoCofre: _antes, ...semNumeros } = fechadura
              const numeros = NUMEROS_DA_OPCAO[valor]
              onChange(numeros === undefined ? semNumeros : { ...semNumeros, numerosDoCofre: numeros })
            }}
          />
          <Nota>Pela dificuldade: 3 números; 4 no Difícil.</Nota>
        </>
      )}
      <Toggle label="O disco dá o clique (som, tremor e luz)" checked={!semClique} onChange={ligarOClique} />
      <Nota>
        {semClique
          ? 'Sem o clique, o jogador só acha os números pela dica que você der (um bilhete, uma fala). Ele para o disco no número e solta; número errado gasta uma folga.'
          : 'O jogador acha cada número pelo clique.'}
      </Nota>
    </>
  )
}

type QuantosNumeros = 'dificuldade' | '2' | '3'

const OPCOES_DE_QUANTOS_NUMEROS: readonly OpcaoDoSeg<QuantosNumeros>[] = [
  { valor: 'dificuldade', rotulo: 'Pela dificuldade' },
  { valor: '2', rotulo: '2' },
  { valor: '3', rotulo: '3' },
]

const NUMEROS_DA_OPCAO: Readonly<Record<QuantosNumeros, NumerosDoCofre | undefined>> = { dificuldade: undefined, '2': 2, '3': 3 }

/** O que a nota da "Combinação do mestre" diz: vazia, torta, a que vale, e o que muda sem o clique. */
function notaDaCombinacao(fechadura: Fechadura, texto: string, lida: number[] | null, sorteei: string | null): string {
  const vale = fechadura.combinacao?.join('-')
  if (texto.trim() === '') {
    return vale !== undefined && fechadura.clique === false
      ? `Sem o clique a combinação é obrigatória: fica a anterior (${vale}).`
      : 'Vazia: a combinação é sorteada para esta porta. Escreva a sua (ex.: 5-17-30) para um bilhete no mapa poder dá-la aos jogadores.'
  }
  if (lida === null) {
    return `Ainda não vale: escreva de ${COMBINACAO_MIN} a ${COMBINACAO_MAX} números de 0 a ${NUMEROS_NO_DISCO_DO_COFRE - 1}, separados por espaço ou traço. Até lá fica a ${vale === undefined ? 'sorteada' : `anterior (${vale})`}.`
  }
  if (sorteei !== null && sorteei === vale && fechadura.clique === false) return `Sorteei ${sorteei} para você poder dar a dica. Troque se quiser.`
  return `O disco abre em ${lida.join('-')}, alternando o lado a cada número. Tem ${lida.length} números: os da sua combinação.`
}

/**
 * Mecanismo: "Falta uma peça" escolhe a peça numa lista visual (as prontas do
 * mecanismo e as do Acervo, `EscolhaDaPeca`); ligar já escolhe a primeira
 * pronta. "Onde ela está" é nota do mestre e não vai ao jogador.
 */
function OpcoesDoMecanismo({ fechadura, onChange }: { fechadura: Fechadura; onChange: CampoDaFechaduraProps['onChange'] }) {
  const pecas = usePecasDoEditor()
  const [erro, setErro] = useState<string | null>(null)
  // A porta de agora: a imagem da peça chega depois de ela entrar no Acervo.
  const atual = useRef(fechadura)
  atual.current = fechadura
  const { peca: _peca, pecaItemId: _item, pecaImagem: _imagem, ondeEstaAPeca: _onde, ...semPeca } = fechadura
  const { ondeEstaAPeca: _semOnde, ...semOnde } = fechadura
  const ligar = (ligado: boolean) => {
    setErro(null)
    const primeira = primeiraPronta(pecas)
    if (!ligado || primeira === null) return onChange(semPeca)
    escolherAPeca(primeira, () => atual.current, onChange).catch((falha: unknown) => setErro(falha instanceof Error ? falha.message : String(falha)))
  }
  return (
    <>
      <Toggle label="Falta uma peça" checked={fechadura.peca !== undefined} onChange={ligar} />
      {fechadura.peca !== undefined && (
        <>
          <EscolhaDaPeca fechadura={fechadura} onChange={onChange} />
          <CampoTexto rotulo="Onde ela está (só você vê)" valor={fechadura.ondeEstaAPeca ?? ''} maxLength={ONDE_ESTA_A_PECA_MAX} onChange={(onde) => onChange(onde.trim() === '' ? semOnde : { ...fechadura, ondeEstaAPeca: onde }, 'onde')} />
        </>
      )}
      {erro !== null && <Nota>Não deu para pôr a peça no Acervo: {erro}</Nota>}
    </>
  )
}

/**
 * O Lock pick no Acervo, sozinho (pedido de 01/12/2026: "Sozinho + desenho"):
 * a porta de Lock pick, escolhida agora ou aberta no editor, põe o item no
 * Acervo com o desenho, na pasta Ferramentas (ou só dá o desenho ao que já
 * está lá sem imagem). Depois, só diz que está lá.
 */
function LockPickNoAcervo() {
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const avisoDoAcervo = useAcervoDeItensStore((estado) => estado.aviso)
  const pronto = useAcervoDeItensStore((estado) => lockPickProntoNoAcervo(estado.itens))
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    lerOAcervoSeFaltar()
  }, [])

  useEffect(() => {
    if (!podeGravar || pronto) return
    let viva = true
    garantirLockPickNoAcervo().catch((falha: unknown) => {
      if (viva) setErro(falha instanceof Error ? falha.message : String(falha))
    })
    return () => {
      viva = false
    }
  }, [podeGravar, pronto, tentativa])

  if (!podeGravar) return <Nota>{avisoDoAcervo ?? `O Acervo de itens não abriu aqui: o ${NOME_DO_LOCK_PICK} entra nele quando abrir no app.`}</Nota>
  if (erro !== null) {
    return (
      <>
        <Nota>Não deu para pôr o {NOME_DO_LOCK_PICK} no Acervo: {erro}</Nota>
        <Acoes>
          <Botao
            tamanho="p"
            onClick={() => {
              setErro(null)
              setTentativa((n) => n + 1)
            }}
          >
            Tentar de novo
          </Botao>
        </Acoes>
      </>
    )
  }
  if (!pronto) return <Nota>Pondo o {NOME_DO_LOCK_PICK} no Acervo…</Nota>
  return <Nota>O {NOME_DO_LOCK_PICK} está no Acervo: dê ao jogador como qualquer item.</Nota>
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
