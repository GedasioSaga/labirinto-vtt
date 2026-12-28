import { useEffect, useId, useState } from 'react'
import { applyItemsInScene, useAdventureStore } from '../../stores/adventureStore'
import { lerOAcervoSeFaltar, useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { ponteDoCassino, useCassinoDoMestreStore, type OQueJaSeViu, type PuxadaEscondida } from '../../stores/cassinoDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { BotaoVerOBingo } from '../../minigames/cassino/bingo/VerOBingo'
import { BotaoVerOKeno } from '../../minigames/cassino/keno/VerOKeno'
import { BotoesVerOPachinko } from '../../minigames/cassino/pachinko/VerOPachinko'
import { BotaoVerOPremioGrande } from '../../minigames/cassino/tela/VerOPremioGrande'
import { APOSTAS_MINIMAS, ehNomeDaPeca, FALA_MAX_LENGTH, FORCA_CHEIA, NOME_DA_PECA, NPC_MAX_LENGTH, type MinigameCassino } from '../../minigames/cassino/tipos'
import { RELAMPAGO } from '../../regras/cassino/bingo/cartela'
import { MESTRE_NO_BINGO } from '../../regras/cassino/bingo/casa'
import { COMECA, comecaCom, contaComSaldo, contaDaFicha, COTACAO, cotacaoDe, modoDasFichas, premioNoAr, saldoDaConta } from '../../regras/cassino/fichas'
import { NOME_DA_PARTE, PARTES_DA_FESTA, type ParteDaFesta } from '../../regras/cassino/festa'
import { custoDaAposta, ehMaquina, FRENTE_DA_MAQUINA, GRANDE_VEZES, PECAS_DO_CASSINO, type MaquinaDoCassino, type PecaDoCassino, type TamanhoDaFesta } from '../../regras/cassino/maquinas'
import { NIVEIS_DO_CASSINO, type NivelDoCassino } from '../../regras/cassino/niveis'
import { GIROS_DA_NOITE } from '../../regras/cassino/noites'
import { CENTESIMOS, devolucaoMedia } from '../../regras/cassino/rolos'
import { verbeteDoItemDoAcervo } from '../../regras/itemDoAcervoParaElas'
import type { CassinoAoVivo } from '../../tipos/rede'
import type { ContaDoCassino, ModoDasFichas } from '../../types/mapa/cassino'
import { NumeroComPassos } from '../aoAcionar/LinhaDoEfeito'
import { CasaDoBingo, PlacarDoBingo, RegrasDoBingo } from '../cassino/PainelDoBingo'
import { CasaDoKeno, PlacarDoKeno } from '../cassino/PainelDoKeno'
import { CasaDoPachinko, EfeitosDoPachinko } from '../cassino/PainelDoPachinko'
import { Botao } from '../grimorio/Botao'
import { GrupoAvancado } from '../grimorio/Nota'
import { Deslizante } from '../livro/BrilhoESomDoObjetoFicha'
import { NomeDoPreludio } from '../livro/NomeDoPreludio'
import { CampoDeTexto, Pastilhas } from './campos'
import { useNoitesNoLucro } from './useNoitesNoLucro'

/**
 * O PAINEL DO MESTRE de uma peça do cassino. Só aqui aparecem o nível, a vantagem da casa e as fichas de todos: a jogadora vê
 * a tabela de prêmios e o próprio saldo.
 */

const NOME_DO_NIVEL: Readonly<Record<NivelDoCassino, string>> = { amigavel: 'Amigável', normal: 'Normal', cassino: 'Cassino', impiedoso: 'Impiedoso' }
const NIVEIS = NIVEIS_DO_CASSINO.map((valor) => ({ valor, rotulo: NOME_DO_NIVEL[valor] }))
const PECAS = PECAS_DO_CASSINO.map((valor) => ({ valor, rotulo: NOME_DA_PECA[valor] }))
const APOSTAS = APOSTAS_MINIMAS.map((valor) => ({ valor: String(valor), rotulo: String(valor) }))
const MODOS: readonly { valor: ModoDasFichas; rotulo: string }[] = [
  { valor: 'mentira', rotulo: 'De mentira' },
  { valor: 'moedas', rotulo: 'Com moedas' },
]
const O_QUE_SAIU: Readonly<Record<TamanhoDaFesta, string>> = { nada: 'perdeu a última', devolveu: 'empatou a última', pequeno: 'ganhou um pouco', bom: 'ganhou bem', otimo: 'ganhou muito', grande: 'levou o prêmio grande' }
const numero = (n: number): string => n.toLocaleString('pt-BR')

interface PainelDoCassinoProps {
  pinId: string
  minigame: MinigameCassino
  onChange(minigame: MinigameCassino): void
  naFicha?: boolean
  /** Na ficha do objeto a peça é a do objeto: não se escolhe. */
  pecaFixa?: boolean
}

export function PainelDoCassino({ pinId, minigame, onChange, naFicha = false, pecaFixa = false }: PainelDoCassinoProps) {
  const baseId = useId()
  const id = (nome: string) => `${baseId}-${nome}`
  const mudar = (patch: Partial<MinigameCassino>) => onChange({ ...minigame, ...patch })
  const { peca, nivel, apostaMinima } = minigame
  // O bingo de graça não tem casa, preço nem prêmio: o que não muda nada não aparece.
  const deGraca = peca === 'bingo' && minigame.bingo?.deGraca === true
  const trocarDePeca = (nova: PecaDoCassino) => {
    const { bingo: _bingo, pachinko: _pachinko, ...resto } = minigame
    onChange({ ...resto, peca: nova, ...(ehNomeDaPeca(minigame.npc, peca) ? { npc: NOME_DA_PECA[nova] } : {}) })
  }
  const fichas = useFichasDeQuemChega()
  return (
    <>
      {!naFicha && (
        <>
          <div className="lb-field">
            <label className="lb-label" htmlFor={id('npc')}>Nome no convite</label>
            <CampoDeTexto id={id('npc')} valor={minigame.npc} max={NPC_MAX_LENGTH} onCommit={(npc) => mudar({ npc })} />
          </div>
          <div className="lb-field">
            <label className="lb-label" htmlFor={id('fala')}>Fala</label>
            <CampoDeTexto id={id('fala')} valor={minigame.fala} max={FALA_MAX_LENGTH} linhas={2} onCommit={(fala) => mudar({ fala })} />
          </div>
        </>
      )}
      {!pecaFixa && (
        <fieldset className="lb-minigame__grupo">
          <legend className="lb-label">Peça</legend>
          <Pastilhas rotulo="Peça" opcoes={PECAS} classe="lb-seg--grid" valor={peca} onChange={trocarDePeca} />
        </fieldset>
      )}
      {peca !== 'balcao' && (
        <>
          {peca === 'bingo' && <RegrasDoBingo minigame={minigame} onChange={onChange} />}
          {!deGraca && (
            <>
              <fieldset className="lb-minigame__grupo">
                <legend className="lb-label">Quanto a casa leva</legend>
                <Pastilhas rotulo="Quanto a casa leva" opcoes={NIVEIS} classe="lb-seg--pairs" valor={nivel} onChange={(novo) => mudar({ nivel: novo })} />
                {ehMaquina(peca) ? (
                  <>
                    <span className="lb-label">
                      Só você vê: de cada 100 fichas apostadas, a casa fica com {Math.round((1 - devolucaoMedia(peca, nivel)) * 100)}. O prêmio grande sai em cerca de 1 a cada 5.000 giros.
                    </span>
                    <NoitesNoLucro maquina={peca} nivel={nivel} apostaMinima={apostaMinima} fichas={fichas} />
                  </>
                ) : peca === 'keno' ? (
                  <CasaDoKeno nivel={nivel} apostaMinima={apostaMinima} fichas={fichas} />
                ) : peca === 'pachinko' ? (
                  <CasaDoPachinko minigame={minigame} onChange={onChange} fichas={fichas} />
                ) : (
                  <CasaDoBingo minigame={minigame} fichas={fichas} />
                )}
              </fieldset>
              <fieldset className="lb-minigame__grupo">
                <legend className="lb-label">{peca === 'bingo' ? 'Preço da cartela, em fichas' : 'Aposta mínima, em fichas'}</legend>
                <Pastilhas rotulo={peca === 'bingo' ? 'Preço da cartela' : 'Aposta mínima'} opcoes={APOSTAS} valor={String(apostaMinima)} onChange={(valor) => mudar({ apostaMinima: Number(valor) })} />
              </fieldset>
              <PremioDoAcervo id={id('premio')} minigame={minigame} onChange={onChange} />
            </>
          )}
          <fieldset className="lb-minigame__grupo">
            <legend className="lb-label">{`Som e festa ${peca === 'keno' ? 'deste painel' : peca === 'bingo' ? 'deste globo' : 'desta máquina'}`}</legend>
            <Deslizante rotulo="Som" valor={minigame.som ?? FORCA_CHEIA} mostra={forca(minigame.som)} min={0} max={100} passo={5} onChange={(som) => mudar({ som })} />
            <Deslizante rotulo="Festa" valor={minigame.festa ?? FORCA_CHEIA} mostra={forca(minigame.festa)} min={0} max={100} passo={5} onChange={(festa) => mudar({ festa })} />
            <VerComoE minigame={minigame} />
            {peca === 'pachinko' && <EfeitosDoPachinko minigame={minigame} onChange={onChange} />}
            <PartesDaFesta minigame={minigame} onChange={onChange} />
          </fieldset>
        </>
      )}
      <QuemJoga pinId={pinId} minigame={minigame} />
      {!deGraca && <FichasDaCena comPote={ehMaquina(peca) || peca === 'balcao'} />}
    </>
  )
}

/** A mostra de cada peça, só na tela dele: nada dela toca a cena nem as fichas. */
function VerComoE({ minigame }: { minigame: MinigameCassino }) {
  const { peca } = minigame
  const className = 'lb-btn lb-btn--sm'
  if (ehMaquina(peca)) return <BotaoVerOPremioGrande maquina={peca} minigame={minigame} className={className} />
  if (peca === 'keno') return <BotaoVerOKeno minigame={minigame} className={className} />
  return peca === 'pachinko' ? <BotoesVerOPachinko minigame={minigame} className={className} /> : <BotaoVerOBingo minigame={minigame} className={className} />
}

/** Com moedas, quem compra decide com quanto chega: a conta das noites é a do começo de fábrica. */
function useFichasDeQuemChega(): number {
  const cassino = useMapStore((s) => s.map.cassino)
  return modoDasFichas(cassino) === 'moedas' ? COMECA.padrao : comecaCom(cassino)
}

/** Quantas noites acabam no lucro com o que está escolhido agora; no moderno, com cada quantidade de linhas, porque ela escolhe. */
function NoitesNoLucro({ maquina, nivel, apostaMinima, fichas }: { maquina: MaquinaDoCassino; nivel: NivelDoCassino; apostaMinima: number; fichas: number }) {
  const { opcoesDeLinhas } = FRENTE_DA_MAQUINA[maquina]
  const medidas = useNoitesNoLucro(maquina, nivel, apostaMinima, fichas)
  const comLinhas = (linhas: number) => `com ${linhas === 1 ? '1 linha' : `${linhas} linhas`}`
  return (
    <span className="lb-label">
      Uma noite são {GIROS_DA_NOITE} giros de {numero(apostaMinima)}{opcoesDeLinhas.length > 1 ? ' por linha' : ''}, chegando com {numero(fichas)} fichas. De cada 100 noites, acabam no lucro:{' '}
      {medidas === null ? (
        'contando.'
      ) : opcoesDeLinhas.length === 1 ? (
        <b>{medidas[0]}.</b>
      ) : (
        opcoesDeLinhas.map((linhas, i) => (
          <span key={linhas}>
            {i === 0 ? '' : i === opcoesDeLinhas.length - 1 ? ' e ' : ', '}
            {fichas < custoDaAposta(maquina, { valor: apostaMinima, linhas }) ? 'nem um giro' : <b>{medidas[i]}</b>} {comLinhas(linhas)}
          </span>
        ))
      )}
      {medidas !== null && opcoesDeLinhas.length > 1 && `. A máquina abre ${comLinhas(opcoesDeLinhas[opcoesDeLinhas.length - 1])}.`}
    </span>
  )
}

const forca = (valor = FORCA_CHEIA): string => (valor === 0 ? 'Desligado' : `${valor}%`)

/** Cada parte da festa, com a força dela: zero desliga só aquela. */
function PartesDaFesta({ minigame, onChange }: Pick<PainelDoCassinoProps, 'minigame' | 'onChange'>) {
  const { partes, ...semPartes } = minigame
  const mudar = (parte: ParteDaFesta, valor: number) => {
    const { [parte]: _antes, ...outras } = partes ?? {}
    const novas = valor === FORCA_CHEIA ? outras : { ...outras, [parte]: valor }
    onChange(Object.keys(novas).length === 0 ? semPartes : { ...semPartes, partes: novas })
  }
  return (
    <GrupoAvancado rotulo="As partes da festa">
      {PARTES_DA_FESTA.map((parte) => (
        <Deslizante key={parte} rotulo={NOME_DA_PARTE[parte]} valor={partes?.[parte] ?? FORCA_CHEIA} mostra={forca(partes?.[parte])} min={0} max={100} passo={5} onChange={(valor) => mudar(parte, valor)} />
      ))}
    </GrupoAvancado>
  )
}

/** Quando o item sai, e o que se ganha sem ele. */
interface QuandoSaiOItem {
  quando: string
  semItem: string
}
const PREMIO_DA_MAQUINA: QuandoSaiOItem = { quando: 'Junto com o prêmio grande', semItem: `Só fichas (${GRANDE_VEZES} vezes a aposta e o que a mesa juntou)` }
const PREMIO_DA_PECA: Readonly<Partial<Record<PecaDoCassino, QuandoSaiOItem>>> = {
  keno: { quando: 'Ao acertar tudo com 7 números ou mais', semItem: 'Só as fichas da tabela' },
  bingo: { quando: `Ao fazer bingo até a bola ${RELAMPAGO.ate}`, semItem: `Só fichas (${numero(RELAMPAGO.paga)} vezes a cartela, além do bingo)` },
  pachinko: { quando: 'Quando a festa grande começa (777)', semItem: 'Só as fichas da festa' },
}

function PremioDoAcervo({ id, minigame, onChange }: { id: string } & Pick<PainelDoCassinoProps, 'minigame' | 'onChange'>) {
  const itens = useAcervoDeItensStore((s) => s.itens)
  useEffect(() => void lerOAcervoSeFaltar(), [])
  const { premioItemId, ...semPremio } = minigame
  const { quando, semItem } = PREMIO_DA_PECA[minigame.peca] ?? PREMIO_DA_MAQUINA
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>{quando}</label>
      <select id={id} className="lb-select" value={premioItemId ?? ''} onChange={(e) => onChange(e.target.value === '' ? semPremio : { ...semPremio, premioItemId: e.target.value })}>
        <option value="">{semItem}</option>
        {premioItemId !== undefined && !itens.some((item) => item.id === premioItemId) && <option value={premioItemId}>Item que saiu do Acervo</option>}
        {itens.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
      </select>
      <NomeDoPreludio verbeteId={premioItemId === undefined ? null : verbeteDoItemDoAcervo(premioItemId)} />
    </div>
  )
}

/** A linha de quem joga conta só o que a tela dela já mostrou. */
function oQueSeSabe({ giros, keno, bingo, pachinko }: Pick<CassinoAoVivo, 'giros' | 'keno' | 'bingo' | 'pachinko'>, visto: OQueJaSeViu = { giros: 0, ultima: null }): string {
  if (pachinko !== undefined) return pachinko.bolas === 0 ? 'ainda não lançou' : `${pachinko.bolas === 1 ? '1 bola' : `${numero(pachinko.bolas)} bolas`}, ${numero(pachinko.noMeio)} no meio${pachinko.naFesta ? ', na festa' : ''}`
  if (giros > visto.giros && bingo === undefined) return keno === undefined ? 'os rolos estão girando' : 'as bolas estão caindo'
  const vezes = keno === undefined && bingo === undefined ? (giros === 1 ? '1 giro' : `${giros} giros`) : giros === 1 ? '1 rodada' : `${giros} rodadas`
  return `${keno?.confirmou === true || bingo?.confirmou === true ? 'cartela na mesa, ' : ''}${vezes}${visto.ultima === null ? '' : `, ${O_QUE_SAIU[visto.ultima]}`}`
}

const SOZINHO = 'Ninguém. Quem encosta a ficha na peça joga sozinho, sem você chamar.'
const NINGUEM: Readonly<Partial<Record<PecaDoCassino, string>>> = {
  keno: 'Ninguém. Quem encosta a ficha no painel joga sem você chamar, e quem está nele divide a mesma rodada.',
  bingo: 'Ninguém. Quem encosta a ficha no globo joga sem você chamar, e quem está nele divide a mesma rodada.',
}

function QuemJoga({ pinId, minigame }: Pick<PainelDoCassinoProps, 'pinId' | 'minigame'>) {
  const { peca } = minigame
  const cena = useMapStore((s) => s.map.id)
  const pecas = useCassinoDoMestreStore((s) => s.pecas).filter((mesa) => mesa.pinId === pinId && mesa.mapId === cena)
  // A linha do assento dele só traz a mesa do bingo: não é alguém que ele chamou.
  const gente = pecas.filter(({ playerId }) => playerId !== MESTRE_NO_BINGO)
  const vistas = useCassinoDoMestreStore((s) => s.vistas)
  const [recado, setRecado] = useState('')
  const chamar = () => {
    const ponte = ponteDoCassino()
    if (ponte === null) {
      setRecado('Abra a sala para chamar alguém.')
      return
    }
    const feito = ponte.chamarParaOCassino(pinId)
    if (feito === null) return
    setRecado(feito.ok ? `${feito.chamadas === 1 ? '1 pessoa chamada' : `${feito.chamadas} pessoas chamadas`}. Cada uma escolhe se entra.` : feito.motivo === 'pino' ? 'Ninguém com ficha nesta cena.' : 'Ninguém para chamar agora.')
  }
  return (
    <>
      {peca === 'keno' && <PlacarDoKeno mesas={pecas} />}
      {peca === 'bingo' && <PlacarDoBingo pinId={pinId} minigame={minigame} mesas={pecas} />}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Quem está aqui</legend>
        {gente.length === 0 && <span className="lb-label">{NINGUEM[peca] ?? SOZINHO}</span>}
        {gente.map((mesa) => (
          <span key={mesa.sessao} className="lb-label">
            {mesa.nome}: {mesa.status === 'jogando' ? oQueSeSabe(mesa, vistas[mesa.sessao]) : 'chamada, ainda não entrou'}
          </span>
        ))}
        <Botao onClick={chamar}>Chamar quem está na sala</Botao>
        {recado !== '' && <span className="lb-label" role="status">{recado}</span>}
      </fieldset>
    </>
  )
}

/** As fichas valem para a cena inteira: mudar aqui muda em todas as máquinas dela. `comPote`: só as máquinas de rolos juntam e pagam o prêmio da mesa. */
function FichasDaCena({ comPote }: { comPote: boolean }) {
  const cassino = useMapStore((s) => s.map.cassino)
  const tokens = useMapStore((s) => s.map.tokens)
  const { ajustarCassino } = useMapStore.getState()
  const modo = modoDasFichas(cassino)
  const noAr = usePuxadasNoAr()
  const pote = Math.floor((noAr[0]?.poteAntes ?? cassino?.pote ?? 0) / CENTESIMOS)
  // Quem já jogou aqui, e os personagens que estão na cena.
  const contas = new Map<string, ContaDoCassino>((cassino?.contas ?? []).map((conta) => [conta.de, conta]))
  for (const token of tokens) {
    if (token.characterId === null) continue
    const conta = contaDaFicha(cassino, token)
    if (!contas.has(conta.de)) contas.set(conta.de, conta)
  }
  return (
    <fieldset className="lb-minigame__grupo">
      <legend className="lb-label">Fichas desta cena</legend>
      <Pastilhas rotulo="Como valem as fichas" opcoes={MODOS} valor={modo} onChange={(novo) => ajustarCassino({ modo: novo })} />
      <span className="lb-label">
        {modo === 'mentira' ? 'Cada um começa com o mesmo tanto, e nada vira moeda.' : 'Compram com as moedas da bolsa no balcão, e trocam de volta. As fichas de mentira ficam guardadas à parte.'}
      </span>
      <div className="lb-field">
        <span className="lb-label" aria-hidden="true">{modo === 'mentira' ? 'Cada um começa com' : '1 moeda vale'}</span>
        {modo === 'mentira' ? (
          <NumeroComPassos rotulo="Cada um começa com" valor={comecaCom(cassino)} faixa={COMECA} passo={10} mostrar={(n) => `${numero(n)} fichas`} onChange={(comeca) => ajustarCassino({ comeca })} />
        ) : (
          <NumeroComPassos rotulo="1 moeda vale" valor={cotacaoDe(cassino)} faixa={COTACAO} passo={1} mostrar={(n) => (n === 1 ? '1 ficha' : `${numero(n)} fichas`)} onChange={(cotacao) => ajustarCassino({ cotacao })} />
        )}
      </div>
      {comPote && <span className="lb-label">A mesa já juntou {numero(pote)} para o prêmio grande.</span>}
      {contas.size === 0 ? <span className="lb-label">Nenhum personagem nesta cena ainda.</span> : [...contas.values()].map((conta) => <LinhaDaConta key={conta.de} conta={conta} />)}
    </fieldset>
  )
}

/** As puxadas desta cena que ainda rodam na tela de alguém, a mais antiga primeiro. */
function usePuxadasNoAr(): PuxadaEscondida[] {
  const cena = useAdventureStore((s) => s.activeSceneId)
  return useCassinoDoMestreStore((s) => s.escondidas).filter((puxada) => puxada.cena === cena)
}

function LinhaDaConta({ conta }: { conta: ContaDoCassino }) {
  const id = useId()
  const cassino = useMapStore((s) => s.map.cassino)
  // O prêmio que os rolos dela ainda não mostraram fica fora do número, e entra de volta no que o mestre escrever aqui.
  const guardado = premioNoAr(conta.de, modoDasFichas(cassino), usePuxadasNoAr())
  const saldo = Math.max(0, saldoDaConta(cassino, conta) - guardado)
  const gravar = (texto: string) => {
    const novo = Math.trunc(Number(texto.replaceAll('.', '')))
    if (!Number.isSafeInteger(novo) || novo < 0 || novo === saldo) return
    // Pela mesma porta do jogo: dar ficha não entra no desfazer, e um Ctrl+Z não some com o que ela já ganhou.
    applyItemsInScene({ mochilas: [], cassino: { contas: [contaComSaldo(cassino, conta, novo + guardado)] } })
  }
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>{conta.nome}{conta.pilhas === undefined ? '' : `, ${conta.pilhas === 1 ? '1 pilha nova' : `${conta.pilhas} pilhas novas`}`}</label>
      <CampoDeTexto key={saldo} id={id} valor={String(saldo)} max={9} onCommit={gravar} />
    </div>
  )
}
