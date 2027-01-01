import { useEffect, useId, useRef, useState } from 'react'
import { TETO_DO_NOME_DA_MEGA } from '../../lib/doMapFile/megaestruturasDoArquivo'
import {
  CORES_DA_MEGA, LIMITES_DA_MEGA, LIMITES_DAS_COMPORTAS, LIMITES_DO_QUE_SE_MEXE, nomeDaMega, NOMES_DAS_BASES, NOMES_DAS_HORAS_DA_MEGA, NOMES_DAS_MEGAS, NOMES_DOS_BRILHOS, NOMES_DOS_ESTADOS_DA_MEGA, NOMES_DOS_MATERIAIS_DA_MEGA, NOMES_DOS_TAMANHOS_DA_MEGA,
  TETO_DA_GENTE_DA_MEGA,
} from '../../regras/megaestruturas/escolhas'
import { SEM_ESPACO_PARA_A_MEGA } from '../../regras/megaestruturas/montar'
import { escolhasDaMega, sortearSemente, TETO_DA_SEMENTE_DA_MEGA, useFerramentaDasMegas } from '../../stores/ferramentaDasMegas'
import type { CantoDoMapa, PontoDoMapa } from '../../stores/mapa/fatiaDosLugares'
import { useMapStore } from '../../stores/mapStore'
import { pegarParaLevar } from '../../stores/lugares/inteiroNaMao'
import { irAte, meioDaTela, mostrar } from '../../stores/lugares/naTela'
import { pegarAMega, porACidade, porAMega, refazerAMega, type VoltaDaCidade, type VoltaDoPedidoDaMega } from '../../stores/megaestruturas/fazerAMega'
import {
  BASES_DA_CIDADE, BRILHOS_DO_POCO, ESTADOS_DA_MEGA, HORAS_DA_MEGA, MATERIAIS_DA_MEGA, TAMANHOS_DA_MEGA, TIPOS_DE_MEGA,
  type DonoDoCanhaoDaMega, type EntradaDaMega, type EscolhasDaMega, type MegaNoMapa, type MudancaNaMega,
} from '../../types/mapa/megaestruturas'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { Chave, Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import { CollapsibleSection } from '../CollapsibleSection'
import { MiniaturaDaMega } from './MiniaturaDaMega'
import '../cidade/cidade.css'
import '../lugares/lugares.css'
import '../marinha/marinha.css'
import './megaestruturas.css'

/**
 * MEGAESTRUTURAS (31/12/2026): a construção colossal em que se entra, num clique. Tudo que ela põe é peça comum do mapa, e um Ctrl+Z tira de uma
 * vez. Embaixo, as que já estão no mapa: o nome, ir até lá, o que se mexe, mudar as escolhas, refazer e tirar.
 */

const comNome = <T extends string>(ids: readonly T[], nomes: Readonly<Record<T, string>>): readonly { readonly id: T; readonly nome: string }[] => ids.map((id) => ({ id, nome: nomes[id] }))
const ENTRADAS: readonly { readonly id: EntradaDaMega; readonly nome: string }[] = [{ id: 0, nome: 'Embaixo' }, { id: 1, nome: 'À esquerda' }, { id: 2, nome: 'Em cima' }, { id: 3, nome: 'À direita' }]
/** Na cidade que anda, o giro é para onde ela anda: a frente do veículo e a do convés. */
const FRENTES: readonly { readonly id: EntradaDaMega; readonly nome: string }[] = [{ id: 0, nome: 'À direita' }, { id: 1, nome: 'Embaixo' }, { id: 2, nome: 'À esquerda' }, { id: 3, nome: 'Em cima' }]
const DONOS: readonly { readonly id: DonoDoCanhaoDaMega; readonly nome: string }[] = [{ id: 'grupo', nome: 'Do grupo' }, { id: 'inimigo', nome: 'Inimigo' }, { id: 'enfeite', nome: 'Só enfeite' }]
const PRESA = 'Ela está trancada, ou uma das camadas dela está presa pelo cadeado: Chão, Paredes, Salas ou Objetos.'
const PASSO_DA_GENTE = 2
const porCento = (n: number): string => `${Math.round(n * 100)}%`

function porQueNao(volta: Extract<VoltaDoPedidoDaMega, string>): string {
  if (volta === 'presa') return PRESA
  if (volta === 'semEspaco') return SEM_ESPACO_PARA_A_MEGA
  return volta === 'sumiu' ? 'Ela não está mais no mapa.' : 'A cena mudou antes de ela ficar pronta, e ela não entrou.'
}

/** O recado de um gesto. A que entrou é mostrada. */
function contar(volta: VoltaDoPedidoDaMega, pronto: (mega: MegaNoMapa) => string): string {
  if (typeof volta === 'string') return porQueNao(volta)
  mostrar(volta.mega)
  return [pronto(volta.mega), ...volta.avisos].join(' ')
}

function contarACidade(volta: VoltaDaCidade): string {
  if (typeof volta === 'string') return volta === 'presa' ? 'A camada Fichas está presa pelo cadeado.' : porQueNao(volta)
  mostrar(volta.terreno)
  const { nome, comConves, cresceu } = volta
  const dela = comConves
    ? `${nome} no mapa, e a cena "${nome} por dentro" criada com o convés. Os jogadores entram pela porta presa nela. Para tirar, apague o veículo; a cena fica em Cenas.`
    : `${nome} no mapa. Falta o convés: selecione o veículo e use Criar o convés pronto na ficha dele.`
  return cresceu ? `${dela} O mapa cresceu para ela caber.` : dela
}

/** O nome apagado pelo mestre mostra o que a semente dá: é o que ela terá ao reabrir o mapa. */
const nomeNaTela = (mega: MegaNoMapa): string => (mega.nome.trim() === '' ? nomeDaMega(mega) : mega.nome)

export function Megaestruturas() {
  const { escolhas, nome, pedido, mudando, mudar, trocarTipo, nomear, sortearOutra, largarAMega } = useFerramentaDasMegas()
  const megas = useMapStore((s) => s.map.megaestruturas)
  const [recado, setRecado] = useState('')
  const [fazendo, setFazendo] = useState(false)
  /** A que acabou de entrar: a lista a mostra marcada. */
  const [nova, setNova] = useState<string | null>(null)
  /** A que espera a resposta: trocar de uma para outra desfaz a pergunta. */
  const [perguntando, setPerguntando] = useState<string | null>(null)
  const [idDaSemente, idDoNome, idDaGente, idDaCor, idDosAndares, idDosCanhoes, idDasChamines, idDasComportas] = [useId(), useId(), useId(), useId(), useId(), useId(), useId(), useId()]
  const { tipo } = escolhas
  const limites = LIMITES_DA_MEGA[tipo]
  const daVez = megas?.find((m) => m.id === mudando)
  const ehCidade = tipo === 'cidadeQueAnda'
  // A cidade que anda é um veículo com o convés dentro: uma parada não vira ela, nem o convés vira outra.
  const tipos = TIPOS_DE_MEGA.filter((t) => daVez === undefined || (t === 'cidadeQueAnda') === (daVez.tipo === 'cidadeQueAnda'))
  const pronta = CORES_DA_MEGA.find((c) => c.cor === escolhas.cor.toLowerCase())

  /** Um pedido por vez: o botão espera o de antes. */
  async function fazer(pedir: () => Promise<VoltaDoPedidoDaMega>, pronto: (mega: MegaNoMapa) => string): Promise<void> {
    setFazendo(true)
    setRecado('Levantando…')
    const volta = await pedir()
    setFazendo(false)
    setRecado(contar(volta, pronto))
    if (typeof volta === 'string') return
    setNova(volta.mega.id)
    // A próxima do mesmo tipo já sai diferente.
    largarAMega()
  }

  async function porCidade(onde: PontoDoMapa | CantoDoMapa, estas: EscolhasDaMega): Promise<void> {
    const { nome: doNome } = useFerramentaDasMegas.getState()
    setFazendo(true)
    setRecado('Levantando…')
    const volta = await porACidade(estas, onde, doNome)
    setFazendo(false)
    setRecado(contarACidade(volta))
    if (typeof volta !== 'string') largarAMega()
  }

  function refazerComAsEscolhas(id: string): void {
    setPerguntando(null)
    void fazer(() => refazerAMega(id, escolhas, nome), (mega) => `${mega.nome} refeita com as escolhas novas.`)
  }
  /** Com a sombra na mão, põe a que está desenhada: `estas` são as escolhas dela. */
  function por(onde: PontoDoMapa | CantoDoMapa, estas = escolhas): void {
    const { nome: doNome } = useFerramentaDasMegas.getState()
    if (estas.tipo === 'cidadeQueAnda') void porCidade(onde, estas)
    else void fazer(() => porAMega(estas, onde, doNome), (mega) => `${mega.nome} no mapa. Ctrl+Z tira tudo.`)
  }
  function refazerADaVez(): void {
    if (daVez === undefined) return
    if (useMapStore.getState().megaMexida(daVez.id)) setPerguntando(daVez.id)
    else refazerComAsEscolhas(daVez.id)
  }

  return (
    <CollapsibleSection id="megaestruturas" title="Megaestruturas" defaultOpen={false} headingLevel={3} lazy openRequest={pedido} contagem={megas?.length}>
      {daVez !== undefined && (
        <div className="lb-marinha__mudando">
          <p className="lb-field__hint">As escolhas abaixo são de {nomeNaTela(daVez)}. Refazer a põe de novo no mesmo lugar; maior que antes, ela vai para o terreno livre mais perto.</p>
          <button type="button" className="lb-btn" onClick={largarAMega}>Voltar a uma nova</button>
        </div>
      )}
      <div className="lb-field">
        <GrupoDeEscolha
          rotulo="Megaestrutura"
          className="lb-megas__cartoes"
          opcaoClassName="lb-lugares__cartao"
          opcoes={tipos.map((t) => ({ valor: t, nome: NOMES_DAS_MEGAS[t].nome }))}
          valor={tipo}
          aoEscolher={trocarTipo}
          desenhar={(t) => <><MiniaturaDaMega tipo={t} /><span>{NOMES_DAS_MEGAS[t].nome}</span></>}
        />
        <p className="lb-field__hint">{NOMES_DAS_MEGAS[tipo].oQueE}</p>
      </div>
      {/* O convés que já está no mapa não anda: em que ela anda é do veículo, na versão dele. */}
      {escolhas.base !== undefined && daVez === undefined && <Escolha rotulo="Anda sobre" opcoes={comNome(BASES_DA_CIDADE, NOMES_DAS_BASES)} valor={escolhas.base} aoEscolher={(base) => mudar({ base })} />}
      <Escolha rotulo="Tamanho" opcoes={comNome(TAMANHOS_DA_MEGA, NOMES_DOS_TAMANHOS_DA_MEGA)} valor={escolhas.tamanho} aoEscolher={(tamanho) => mudar({ tamanho })} />
      <Regua id={idDosAndares} rotulo="Andares" limites={limites.andares} passo={1} dizer={(n) => `${n} andares`} valor={escolhas.andares} aoMudar={(andares) => mudar({ andares })} />
      <Escolha rotulo="Material" opcoes={comNome(MATERIAIS_DA_MEGA, NOMES_DOS_MATERIAIS_DA_MEGA)} valor={escolhas.material} aoEscolher={(material) => mudar({ material })} />
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">
          Cor
          <output>{pronta?.nome ?? 'Sua cor'}</output>
        </p>
        <GrupoDeEscolha
          rotulo="Cor"
          className="lb-lugares__cores"
          opcaoClassName="lb-cidade-cor"
          opcoes={CORES_DA_MEGA.map((c) => ({ valor: c.cor, nome: c.nome }))}
          valor={pronta?.cor ?? ''}
          aoEscolher={(cor) => mudar({ cor })}
          desenhar={(cor) => <span className="lb-cidade-cor__tons"><span style={{ background: cor }} /></span>}
        />
        <div className="lb-marinha__sua">
          <CampoDeCorComPipeta id={idDaCor} value={escolhas.cor} onChange={(cor) => mudar({ cor })} aria-label="Cor: sua cor" compacto />
          <label htmlFor={idDaCor}>Sua cor</label>
        </div>
      </div>
      <Escolha rotulo="Estado" opcoes={comNome(ESTADOS_DA_MEGA, NOMES_DOS_ESTADOS_DA_MEGA)} valor={escolhas.estado} aoEscolher={(estado) => mudar({ estado })} />
      {escolhas.brilho !== undefined && <Escolha rotulo="Fundo do poço" opcoes={comNome(BRILHOS_DO_POCO, NOMES_DOS_BRILHOS)} valor={escolhas.brilho} aoEscolher={(brilho) => mudar({ brilho })} />}
      <OQueSeMexeNela escolhas={escolhas} aoMudar={({ mexe = escolhas.mexe, respira = escolhas.respira, acordado = escolhas.acordado }) => mudar({ mexe, respira: respira === true ? true : undefined, acordado: acordado === true ? true : undefined })} />
      {limites.chamines !== null && <Regua id={idDasChamines} rotulo="Chaminés grandes" limites={limites.chamines} passo={1} dizer={(n) => (n === 0 ? 'Nenhuma' : String(n))} valor={escolhas.chamines} aoMudar={(chamines) => mudar({ chamines })} />}
      {escolhas.comportas !== undefined && <Regua id={idDasComportas} rotulo="Comportas" limites={LIMITES_DAS_COMPORTAS} passo={1} dizer={String} valor={escolhas.comportas} aoMudar={(comportas) => mudar({ comportas })} />}
      {limites.canhoes !== null && <Regua id={idDosCanhoes} rotulo="Canhões" limites={limites.canhoes} passo={1} dizer={(n) => (n === 0 ? 'Nenhum' : String(n))} valor={escolhas.canhoes} aoMudar={(canhoes) => mudar({ canhoes })} />}
      {escolhas.canhoes > 0 && <Escolha rotulo="Canhões de quem" opcoes={DONOS} valor={escolhas.canhoesDeQuem} aoEscolher={(canhoesDeQuem) => mudar({ canhoesDeQuem })} />}
      <Escolha rotulo="Hora da cena" opcoes={comNome(HORAS_DA_MEGA, NOMES_DAS_HORAS_DA_MEGA)} valor={escolhas.hora} aoEscolher={(hora) => mudar({ hora })} />
      <Regua id={idDaGente} rotulo="Gente de fundo" limites={[0, TETO_DA_GENTE_DA_MEGA]} passo={PASSO_DA_GENTE} dizer={(n) => (n === 0 ? 'Ninguém' : `${n} pessoas`)} valor={escolhas.gente} aoMudar={(gente) => mudar({ gente })} />
      {/* Virar só o convés deixaria o chão passando para o lado errado: a frente dele é a do veículo. */}
      {(!ehCidade || daVez === undefined) && <Escolha rotulo={ehCidade ? 'Frente' : 'Entrada'} opcoes={ehCidade ? FRENTES : ENTRADAS} valor={escolhas.entrada} aoEscolher={(entrada) => mudar({ entrada })} />}
      <div className="lb-field">
        <label className="lb-label" htmlFor={idDoNome}>Nome</label>
        <input id={idDoNome} className="lb-input" type="text" autoComplete="off" maxLength={TETO_DO_NOME_DA_MEGA} placeholder={nomeDaMega(escolhas)} value={nome} onChange={(evento) => nomear(evento.target.value)} />
      </div>
      <div className="lb-field">
        <label className="lb-label" htmlFor={idDaSemente}>Semente</label>
        <div className="lb-lugares__semente">
          <input
            id={idDaSemente}
            className="lb-input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={escolhas.semente}
            onChange={(evento) => mudar({ semente: Number(evento.target.value.replace(/[^0-9]/g, '').slice(0, String(TETO_DA_SEMENTE_DA_MEGA - 1).length)) })}
          />
          <button type="button" className="lb-btn" onClick={sortearOutra}>Sortear</button>
        </div>
        <p className="lb-field__hint">O mesmo número repete a mesma, com as mesmas escolhas.</p>
      </div>
      {daVez !== undefined && perguntando === daVez.id
        ? <PerguntaDoRefazer nome={nomeNaTela(daVez)} aoRefazer={() => refazerComAsEscolhas(daVez.id)} aoDeixar={() => setPerguntando(null)} />
        : daVez !== undefined
          ? <button type="button" className="lb-btn lb-btn--primary lb-btn--block" disabled={fazendo} onClick={refazerADaVez}>Refazer com estas escolhas</button>
          : (
              <>
                <button type="button" className="lb-btn lb-btn--primary lb-btn--block" disabled={fazendo} onClick={() => void pegarAMega(por)}>Pôr no mapa</button>
                <p className="lb-field__hint">A sombra dela anda com o mouse: clique onde ela vai ficar. Vermelha, não cabe ali. O que já está no mapa fica como está.</p>
                <button type="button" className="lb-btn lb-btn--block" disabled={fazendo} onClick={() => por(meioDaTela())}>Pôr no lugar livre mais perto</button>
              </>
            )}
      <p className="lb-field__hint" role="status">{recado}</p>
      {megas !== undefined && megas.length > 0 && (
        <ul className="lb-lugares__lista" aria-label="Megaestruturas neste mapa">
          {megas.map((mega) => <MegaDoMapa key={mega.id} mega={mega} nova={nova === mega.id} ocupada={fazendo} fazer={fazer} dizer={setRecado} />)}
        </ul>
      )}
    </CollapsibleSection>
  )
}

/** A chave, a força e a velocidade de tudo que se mexe nela. Fora de funcionamento nada se mexe, e as réguas dizem o porquê. */
function OQueSeMexeNela({ escolhas, aoMudar }: { readonly escolhas: EscolhasDaMega; readonly aoMudar: (muda: MudancaNaMega, juntar?: string) => void }) {
  const [idDaForca, idDaVelocidade] = [useId(), useId()]
  const { tipo, mexe, estado, respira, acordado } = escolhas
  if (estado !== 'funcionando') return <p className="lb-field__hint">Nela nada se mexe nem acende: só no estado Funcionando.</p>
  return (
    <div className="lb-megas__mexe">
      <Chave nome="O que se mexe" ajuda="As máquinas, o vapor e a fumaça de todas as peças dela." valor={mexe.ligado} aoMudar={(ligado) => aoMudar({ mexe: { ...mexe, ligado } })} />
      {mexe.ligado && <Regua id={idDaVelocidade} rotulo="Velocidade" limites={LIMITES_DO_QUE_SE_MEXE.velocidade} passo={0.25} dizer={porCento} valor={mexe.velocidade} aoMudar={(velocidade, juntar) => aoMudar({ mexe: { ...mexe, velocidade } }, juntar)} />}
      <Regua id={idDaForca} rotulo="Força do vapor e das luzes" limites={LIMITES_DO_QUE_SE_MEXE.forca} passo={0.1} dizer={porCento} valor={mexe.forca} aoMudar={(forca, juntar) => aoMudar({ mexe: { ...mexe, forca } }, juntar)} />
      {tipo === 'casteloGigante' && (
        <>
          <Chave nome="O gigante respira" ajuda="A boca do rosto mexe devagar e solta um bafo." valor={respira === true} aoMudar={(ligado) => aoMudar({ respira: ligado })} />
          <Chave nome="O gigante está acordado" ajuda="Os olhos brilham forte, e o chão treme de tempo em tempo para quem vê o rosto. Com menos movimento, a tela não treme." valor={acordado === true} aoMudar={(ligado) => aoMudar({ acordado: ligado })} />
        </>
      )}
    </div>
  )
}

function PerguntaDoRefazer({ nome, aoRefazer, aoDeixar }: { readonly nome: string; readonly aoRefazer: () => void; readonly aoDeixar: () => void }) {
  return (
    <div className="lb-lugares__pergunta" role="alertdialog" aria-label={`Refazer ${nome}`}>
      <p className="lb-field__hint">Você mudou algo nela, e refazer apaga essas mudanças.</p>
      <div className="lb-lugares__botoes lb-marinha__resposta">
        <button type="button" className="lb-btn" onClick={aoRefazer}>Refazer assim mesmo</button>
        <button type="button" className="lb-btn" autoFocus onClick={aoDeixar}>Deixar</button>
      </div>
    </div>
  )
}

/** O que aconteceu com o mapa que tinha crescido para a que saiu agora. */
function oTamanho({ cresceu }: MegaNoMapa): string {
  if (cresceu === undefined) return ''
  const { width, height } = useMapStore.getState().map
  return width < cresceu.para[0] || height < cresceu.para[1] ? ` O mapa voltou a ${width} por ${height}.` : ' O mapa ficou do tamanho em que está, porque há mais coisa na parte nova.'
}

type Fazer = (pedir: () => Promise<VoltaDoPedidoDaMega>, pronto: (mega: MegaNoMapa) => string) => Promise<void>

function MegaDoMapa({ mega, nova, ocupada, fazer, dizer }: { readonly mega: MegaNoMapa; readonly nova: boolean; readonly ocupada: boolean; readonly fazer: Fazer; readonly dizer: (recado: string) => void }) {
  const { tirarMega, renomearMega, megaMexida, mexerMega } = useMapStore.getState()
  const mudarAMega = useFerramentaDasMegas((s) => s.mudarAMega)
  const [pergunta, setPergunta] = useState(false)
  const item = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (nova) item.current?.scrollIntoView({ block: 'nearest' })
  }, [nova])
  const nome = nomeNaTela(mega)
  function refazer(): void {
    setPergunta(false)
    // Cada Refazer sorteia outra planta, no mesmo terreno e com as mesmas escolhas.
    void fazer(() => refazerAMega(mega.id, { ...escolhasDaMega(mega), semente: sortearSemente() }), () => `${nome} de novo, com outra planta.`)
  }
  return (
    <li ref={item} className="lb-lugares__item" data-escolhido={nova || undefined}>
      <input className="lb-input" type="text" aria-label={`Nome de ${NOMES_DAS_MEGAS[mega.tipo].nome}`} maxLength={TETO_DO_NOME_DA_MEGA} placeholder={nome} value={mega.nome} onChange={(evento) => renomearMega(mega.id, evento.target.value)} />
      {pergunta ? (
        <PerguntaDoRefazer nome={nome} aoRefazer={refazer} aoDeixar={() => setPergunta(false)} />
      ) : (
        <div className="lb-lugares__botoes">
          <button type="button" className="lb-btn" aria-label={`Ir até ${nome}`} onClick={() => irAte(mega)}>Ir</button>
          <button type="button" className="lb-btn" aria-label={`Mudar as escolhas de ${nome}`} onClick={() => mudarAMega(mega)}>Mudar</button>
          <button type="button" className="lb-btn" aria-label={`Refazer ${nome}`} disabled={ocupada} onClick={() => (megaMexida(mega.id) ? setPergunta(true) : refazer())}>Refazer</button>
          <button type="button" className="lb-btn" aria-label={`Tirar ${nome}`} disabled={ocupada} onClick={() => dizer(tirarMega(mega.id) ? `${nome} saiu do mapa.${oTamanho(mega)} Ctrl+Z traz de volta.` : PRESA)}>Tirar</button>
          <button type="button" className="lb-btn lb-lugares__levar" aria-label={`Levar ${nome} para outro canto`} title="Vai inteira, com tudo o que você mexeu nela" disabled={ocupada} onClick={() => pegarParaLevar({ qual: 'mega', id: mega.id })}>Levar para outro canto</button>
        </div>
      )}
      <details className="lb-megas__mexe">
        <summary>O que se mexe nela</summary>
        <OQueSeMexeNela escolhas={mega} aoMudar={(muda, juntar) => mexerMega(mega.id, muda, juntar)} />
      </details>
    </li>
  )
}
