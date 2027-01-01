import { useEffect, useId, useRef, useState } from 'react'
import { TETO_DA_GUARNICAO, TETO_DO_NOME_DA_BASE } from '../../lib/doMapFile/marinhaDoArquivo'
import { criarMovel } from '../../lib/mobilia'
import {
  canhoesDaBase, CORES_DA_FAIXA, CORES_DO_TELHADO_DA_BASE, MAIS_CANHOES, maisPredios, nomeDaBase, NOMES_DOS_CANHOES, NOMES_DOS_ESTADOS, NOMES_DOS_JEITOS, NOMES_DOS_PREDIOS, NOMES_DOS_TAMANHOS, NOMES_DOS_TIPOS, prediosDaBase,
} from '../../regras/marinha/escolhas'
import { SEM_ESPACO_PARA_A_BASE } from '../../regras/marinha/montar'
import { escolhasDaBase, TETO_DA_SEMENTE_DA_BASE, useFerramentaDaMarinha } from '../../stores/ferramentaDaMarinha'
import { pegarABase, porABase, refazerABase, type VoltaDoPedido } from '../../stores/marinha/fazerABase'
import type { CantoDoMapa, PontoDoMapa } from '../../stores/mapa/fatiaDosLugares'
import { useMapStore } from '../../stores/mapStore'
import { pegarParaLevar } from '../../stores/lugares/inteiroNaMao'
import { irAte, meioDaTela, mostrar } from '../../stores/lugares/naTela'
import {
  ESTADOS_DA_BASE, JEITOS_DA_BASE, LUGARES_DO_CANHAO, PREDIOS_DA_BASE, TAMANHOS_DA_BASE, TIPOS_DE_BASE,
  type BaseNoMapa, type DonoDoCanhao, type EmblemaDaBase, type EntornoDaBase, type EntradaDaBase, type HoraDaBase, type JeitoDaBase,
} from '../../types/mapa/marinha'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import { CollapsibleSection } from '../CollapsibleSection'
import { EncaixeDaPintura } from '../EncaixeDaPintura'
import { MiniaturaDaBase } from './MiniaturaDaBase'
import '../cidade/cidade.css'
import '../lugares/lugares.css'
import './marinha.css'

/**
 * BASES DA MARINHA (31/12/2026): do posto de vigia à ilha inteira, num clique. Tudo que a base põe é peça comum do mapa, e um Ctrl+Z tira de uma
 * vez. Embaixo, as que já estão no mapa: o nome, ir até lá, mudar as escolhas, refazer e tirar.
 */

const comNome = <T extends string>(ids: readonly T[], nomes: Readonly<Record<T, string>>): readonly { readonly id: T; readonly nome: string }[] => ids.map((id) => ({ id, nome: nomes[id] }))
const ENTORNOS: readonly { readonly id: EntornoDaBase; readonly nome: string }[] = [{ id: 'mar', nome: 'Mar' }, { id: 'terra', nome: 'Terra' }]
const HORAS: readonly { readonly id: HoraDaBase; readonly nome: string }[] = [{ id: 'comoEsta', nome: 'Como está' }, { id: 'dia', nome: 'Dia' }, { id: 'noite', nome: 'Noite' }]
const ENTRADAS: readonly { readonly id: EntradaDaBase; readonly nome: string }[] = [{ id: 0, nome: 'Embaixo' }, { id: 1, nome: 'À esquerda' }, { id: 2, nome: 'Em cima' }, { id: 3, nome: 'À direita' }]
const EMBLEMAS: readonly { readonly id: EmblemaDaBase; readonly nome: string }[] = [{ id: 'nosso', nome: 'O nosso' }, { id: 'imagem', nome: 'Imagem sua' }, { id: 'nenhum', nome: 'Nenhum' }]
const DONOS: readonly { readonly id: DonoDoCanhao; readonly nome: string }[] = [{ id: 'grupo', nome: 'Do grupo' }, { id: 'inimigo', nome: 'Inimigo' }, { id: 'enfeite', nome: 'Só enfeite' }]
const PRESA = 'A base está trancada, ou uma das camadas dela está presa pelo cadeado: Chão, Paredes, Salas ou Objetos.'
const PASSO_DA_GUARNICAO = 2

/** O recado de um gesto. A base que entrou é mostrada. */
function contar(volta: VoltaDoPedido, pronto: (base: BaseNoMapa) => string): string {
  if (volta === 'presa') return PRESA
  if (volta === 'semEspaco') return SEM_ESPACO_PARA_A_BASE
  if (volta === 'sumiu') return 'Esta base não está mais no mapa.'
  if (volta === 'cenaTrocada') return 'A cena mudou antes de a base ficar pronta, e ela não entrou.'
  mostrar(volta.base)
  return [pronto(volta.base), ...volta.avisos].join(' ')
}

export function BasesDaMarinha() {
  const { escolhas, nome, pedido, mudando, mudar, trocarTipo, nomear, sortearOutra, largarABase } = useFerramentaDaMarinha()
  const bases = useMapStore((s) => s.map.basesDaMarinha)
  const [recado, setRecado] = useState('')
  const [fazendo, setFazendo] = useState(false)
  /** A que acabou de entrar: a lista a mostra marcada. */
  const [nova, setNova] = useState<string | null>(null)
  /** A base que espera a resposta: trocar de base desfaz a pergunta. */
  const [perguntando, setPerguntando] = useState<string | null>(null)
  const [idDaSemente, idDoNome, idDaGente] = [useId(), useId(), useId()]
  const { tipo } = escolhas
  const daVez = bases?.find((b) => b.id === mudando)
  const jeitos: readonly JeitoDaBase[] = JEITOS_DA_BASE[tipo]

  /** Um pedido por vez: o botão espera o de antes. */
  async function fazer(pedir: () => Promise<VoltaDoPedido>, pronto: (base: BaseNoMapa) => string): Promise<void> {
    setFazendo(true)
    setRecado('Fazendo a base…')
    const volta = await pedir()
    setFazendo(false)
    setRecado(contar(volta, pronto))
    if (typeof volta === 'string') return
    setNova(volta.base.id)
    // A próxima do mesmo tipo já sai diferente.
    largarABase()
  }

  function refazerComAsEscolhas(id: string): void {
    setPerguntando(null)
    void fazer(() => refazerABase(id, escolhas, nome), (base) => `${base.nome} refeita com as escolhas novas.`)
  }
  /** Com a sombra na mão, põe a que está desenhada: `estas` são as escolhas dela. */
  function por(onde: PontoDoMapa | CantoDoMapa, estas = escolhas): void {
    const { nome: doNome } = useFerramentaDaMarinha.getState()
    void fazer(() => porABase(estas, onde, doNome), (base) => `${base.nome} no mapa. Ctrl+Z tira tudo.`)
  }
  function refazerADaVez(): void {
    if (daVez === undefined) return
    if (useMapStore.getState().baseMexida(daVez.id)) setPerguntando(daVez.id)
    else refazerComAsEscolhas(daVez.id)
  }

  return (
    <CollapsibleSection id="bases-da-marinha" title="Bases da Marinha" defaultOpen={false} headingLevel={3} lazy openRequest={pedido} contagem={bases?.length}>
      {daVez !== undefined && (
        <div className="lb-marinha__mudando">
          <p className="lb-field__hint">As escolhas abaixo são de {nomeNaTela(daVez)}. Refazer põe a base de novo no mesmo lugar; maior que antes, ela vai para o terreno livre mais perto.</p>
          <button type="button" className="lb-btn" onClick={largarABase}>Voltar a uma base nova</button>
        </div>
      )}
      <div className="lb-field">
        <GrupoDeEscolha
          rotulo="Base"
          className="lb-marinha__cartoes"
          opcaoClassName="lb-lugares__cartao"
          opcoes={TIPOS_DE_BASE.map((t) => ({ valor: t, nome: NOMES_DOS_TIPOS[t].nome }))}
          valor={tipo}
          aoEscolher={trocarTipo}
          desenhar={(t) => <><MiniaturaDaBase tipo={t} /><span>{NOMES_DOS_TIPOS[t].nome}</span></>}
        />
        <p className="lb-field__hint">{NOMES_DOS_TIPOS[tipo].oQueE}</p>
      </div>
      <Escolha rotulo="Jeito" opcoes={comNome(jeitos, NOMES_DOS_JEITOS)} valor={escolhas.jeito} aoEscolher={(jeito) => mudar({ jeito, predios: undefined, canhoes: undefined })} />
      <Escolha rotulo="Tamanho" opcoes={comNome(TAMANHOS_DA_BASE, NOMES_DOS_TAMANHOS)} valor={escolhas.tamanho} aoEscolher={(tamanho) => mudar({ tamanho })} />
      <Escolha rotulo="Estado" opcoes={comNome(ESTADOS_DA_BASE, NOMES_DOS_ESTADOS)} valor={escolhas.estado} aoEscolher={(estado) => mudar({ estado })} />
      {tipo !== 'ilha' && <Escolha rotulo="Em volta" opcoes={ENTORNOS} valor={escolhas.entorno} aoEscolher={(entorno) => mudar({ entorno })} />}
      <Escolha rotulo="Hora da cena" opcoes={HORAS} valor={escolhas.hora} aoEscolher={(hora) => mudar({ hora })} />
      <CorDaBase rotulo="Cor da faixa" prontas={CORES_DA_FAIXA} valor={escolhas.faixa} aoEscolher={(faixa) => mudar({ faixa })} />
      <CorDaBase rotulo="Cor do telhado" prontas={CORES_DO_TELHADO_DA_BASE} valor={escolhas.telhado} aoEscolher={(telhado) => mudar({ telhado })} />
      <Emblema />
      <Contagens
        titulo="Prédios"
        linhas={PREDIOS_DA_BASE.filter((p) => maisPredios(tipo, p) > 0).map((p) => ({ id: p, nome: NOMES_DOS_PREDIOS[p], n: prediosDaBase(escolhas)[p], ate: maisPredios(tipo, p) }))}
        mudarPara={(id, n) => mudar({ predios: { ...escolhas.predios, [id]: n } })}
        deFabrica={escolhas.predios === undefined ? null : () => mudar({ predios: undefined })}
      />
      <Contagens
        titulo="Canhões"
        linhas={LUGARES_DO_CANHAO.filter((l) => MAIS_CANHOES[tipo][l] > 0).map((l) => ({ id: l, nome: NOMES_DOS_CANHOES[l], n: canhoesDaBase(escolhas)[l], ate: MAIS_CANHOES[tipo][l] }))}
        mudarPara={(id, n) => mudar({ canhoes: { ...escolhas.canhoes, [id]: n } })}
        deFabrica={escolhas.canhoes === undefined ? null : () => mudar({ canhoes: undefined })}
      />
      <Escolha rotulo="Canhões de quem" opcoes={DONOS} valor={escolhas.canhoesDeQuem} aoEscolher={(canhoesDeQuem) => mudar({ canhoesDeQuem })} />
      <Regua id={idDaGente} rotulo="Guarnição" limites={[0, TETO_DA_GUARNICAO]} passo={PASSO_DA_GUARNICAO} dizer={(n) => (n === 0 ? 'Ninguém' : `${n} pessoas`)} valor={escolhas.guarnicao} aoMudar={(guarnicao) => mudar({ guarnicao })} />
      <Escolha rotulo="Portão" opcoes={ENTRADAS} valor={escolhas.entrada} aoEscolher={(entrada) => mudar({ entrada })} />
      <div className="lb-field">
        <label className="lb-label" htmlFor={idDoNome}>Nome da base</label>
        <input id={idDoNome} className="lb-input" type="text" autoComplete="off" maxLength={TETO_DO_NOME_DA_BASE} placeholder={nomeDaBase(escolhas)} value={nome} onChange={(evento) => nomear(evento.target.value)} />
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
            onChange={(evento) => mudar({ semente: Number(evento.target.value.replace(/[^0-9]/g, '').slice(0, String(TETO_DA_SEMENTE_DA_BASE - 1).length)) })}
          />
          <button type="button" className="lb-btn" onClick={sortearOutra}>Sortear</button>
        </div>
        <p className="lb-field__hint">O mesmo número repete a mesma base, com as mesmas escolhas.</p>
      </div>
      {daVez !== undefined && perguntando === daVez.id
        ? <PerguntaDoRefazer nome={nomeNaTela(daVez)} aoRefazer={() => refazerComAsEscolhas(daVez.id)} aoDeixar={() => setPerguntando(null)} />
        : daVez !== undefined
          ? <button type="button" className="lb-btn lb-btn--primary lb-btn--block" disabled={fazendo} onClick={refazerADaVez}>Refazer com estas escolhas</button>
          : (
              <>
                <button type="button" className="lb-btn lb-btn--primary lb-btn--block" disabled={fazendo} onClick={() => void pegarABase(por)}>Pôr no mapa</button>
                <p className="lb-field__hint">A sombra dela anda com o mouse: clique onde ela vai ficar. Vermelha, não cabe ali. O que já está no mapa fica como está.</p>
                <button type="button" className="lb-btn lb-btn--block" disabled={fazendo} onClick={() => por(meioDaTela())}>Pôr no lugar livre mais perto</button>
              </>
            )}
      <p className="lb-field__hint" role="status">{recado}</p>
      {bases !== undefined && bases.length > 0 && (
        <ul className="lb-lugares__lista" aria-label="Bases neste mapa">
          {bases.map((base) => <BaseDoMapa key={base.id} base={base} nova={nova === base.id} ocupada={fazendo} fazer={fazer} dizer={setRecado} />)}
        </ul>
      )}
    </CollapsibleSection>
  )
}

function CorDaBase({ rotulo, prontas, valor, aoEscolher }: { readonly rotulo: string; readonly prontas: readonly { readonly cor: string; readonly nome: string }[]; readonly valor: string; readonly aoEscolher: (cor: string) => void }) {
  const idDaCor = useId()
  const pronta = prontas.find((c) => c.cor === valor.toLowerCase())
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">
        {rotulo}
        <output>{pronta?.nome ?? 'Sua cor'}</output>
      </p>
      <GrupoDeEscolha
        rotulo={rotulo}
        className="lb-lugares__cores"
        opcaoClassName="lb-cidade-cor"
        opcoes={prontas.map((c) => ({ valor: c.cor, nome: c.nome }))}
        valor={pronta?.cor ?? ''}
        aoEscolher={aoEscolher}
        desenhar={(cor) => <span className="lb-cidade-cor__tons"><span style={{ background: cor }} /></span>}
      />
      <div className="lb-marinha__sua">
        <CampoDeCorComPipeta id={idDaCor} value={valor} onChange={aoEscolher} aria-label={`${rotulo}: sua cor`} compacto />
        <label htmlFor={idDaCor}>Sua cor</label>
      </div>
    </div>
  )
}

/** O emblema do pátio, da torre-farol, das bandeiras e dos tapetes. A imagem do mestre passa pelo mesmo encaixe do círculo de pouso. */
function Emblema() {
  const { escolhas, mudar } = useFerramentaDaMarinha()
  const grade = useMapStore((s) => s.map.grid)
  const [encaixando, setEncaixando] = useState(false)
  const { emblema, imagem } = escolhas
  function escolher(novo: EmblemaDaBase): void {
    if (novo === 'imagem' && imagem === undefined) setEncaixando(true)
    else mudar({ emblema: novo })
  }
  return (
    <>
      <Escolha rotulo="Emblema" opcoes={EMBLEMAS} valor={emblema} aoEscolher={escolher} />
      <p className="lb-field__hint">Vai no pátio, no farol, nas bandeiras e nos tapetes.</p>
      {emblema === 'imagem' && <button type="button" className="lb-btn" onClick={() => setEncaixando(true)}>Trocar ou encaixar a imagem…</button>}
      {encaixando && (
        <EncaixeDaPintura
          prop={{ ...criarMovel('circuloDePouso', { x: 0, y: 0 }, grade, 'emblema-da-base'), mobiliaVersao: 'imagemSua', ...(imagem === undefined ? {} : { mobiliaImagem: imagem }) }}
          aoEncaixar={(nova) => {
            mudar({ emblema: 'imagem', imagem: nova })
            setEncaixando(false)
          }}
          aoFechar={() => setEncaixando(false)}
        />
      )}
    </>
  )
}

interface Linha<T extends string> {
  readonly id: T
  readonly nome: string
  readonly n: number
  readonly ate: number
}

/** Quantos de cada um, com menos e mais. `deFabrica` = volta às contagens do jeito; `null` = já são elas. */
function Contagens<T extends string>({ titulo, linhas, mudarPara, deFabrica }: { readonly titulo: string; readonly linhas: readonly Linha<T>[]; readonly mudarPara: (id: T, n: number) => void; readonly deFabrica: (() => void) | null }) {
  const idDoTitulo = useId()
  if (linhas.length === 0) return null
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo" id={idDoTitulo}>
        {titulo}
        <output>{linhas.reduce((s, l) => s + l.n, 0)}</output>
      </p>
      <ul className="lb-marinha__contagens" aria-labelledby={idDoTitulo}>
        {linhas.map(({ id, nome, n, ate }) => (
          <li key={id} className="lb-marinha__contagem">
            <span>{nome}</span>
            <button type="button" className="lb-marinha__passo" aria-label={`Menos: ${nome}`} disabled={n <= 0} onClick={() => mudarPara(id, n - 1)}>−</button>
            <output aria-label={nome}>{n}</output>
            <button type="button" className="lb-marinha__passo" aria-label={`Mais: ${nome}`} disabled={n >= ate} onClick={() => mudarPara(id, n + 1)}>+</button>
          </li>
        ))}
      </ul>
      {deFabrica !== null && <button type="button" className="lb-btn" onClick={deFabrica}>Voltar às quantidades do jeito</button>}
    </div>
  )
}

/** O nome apagado pelo mestre mostra o que a semente dá: é o que a base terá ao reabrir o mapa. */
const nomeNaTela = (base: BaseNoMapa): string => (base.nome.trim() === '' ? nomeDaBase(base) : base.nome)

function PerguntaDoRefazer({ nome, aoRefazer, aoDeixar }: { readonly nome: string; readonly aoRefazer: () => void; readonly aoDeixar: () => void }) {
  return (
    <div className="lb-lugares__pergunta" role="alertdialog" aria-label={`Refazer ${nome}`}>
      <p className="lb-field__hint">Você mudou algo nesta base, e refazer apaga essas mudanças.</p>
      <div className="lb-lugares__botoes lb-marinha__resposta">
        <button type="button" className="lb-btn" onClick={aoRefazer}>Refazer assim mesmo</button>
        <button type="button" className="lb-btn" autoFocus onClick={aoDeixar}>Deixar</button>
      </div>
    </div>
  )
}

/** O que aconteceu com o mapa que tinha crescido para a base que saiu agora. */
function oTamanho({ cresceu }: BaseNoMapa): string {
  if (cresceu === undefined) return ''
  const { width, height } = useMapStore.getState().map
  return width < cresceu.para[0] || height < cresceu.para[1] ? ` O mapa voltou a ${width} por ${height}.` : ' O mapa ficou do tamanho em que está, porque há mais coisa na parte nova.'
}

type Fazer = (pedir: () => Promise<VoltaDoPedido>, pronto: (base: BaseNoMapa) => string) => Promise<void>

function BaseDoMapa({ base, nova, ocupada, fazer, dizer }: { readonly base: BaseNoMapa; readonly nova: boolean; readonly ocupada: boolean; readonly fazer: Fazer; readonly dizer: (recado: string) => void }) {
  const { tirarBase, renomearBase, baseMexida } = useMapStore.getState()
  const mudarABase = useFerramentaDaMarinha((s) => s.mudarABase)
  const [pergunta, setPergunta] = useState(false)
  const item = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (nova) item.current?.scrollIntoView({ block: 'nearest' })
  }, [nova])
  const nome = nomeNaTela(base)
  function refazer(): void {
    setPergunta(false)
    // Cada Refazer sorteia outra planta, no mesmo terreno e com as mesmas escolhas.
    void fazer(() => refazerABase(base.id, { ...escolhasDaBase(base), semente: Math.floor(Math.random() * TETO_DA_SEMENTE_DA_BASE) }), () => `${nome} de novo, com outra planta.`)
  }
  function tirar(): void {
    if (!tirarBase(base.id)) dizer(PRESA)
    else dizer(`${nome} saiu do mapa.${oTamanho(base)} Ctrl+Z traz de volta.`)
  }
  return (
    <li ref={item} className="lb-lugares__item" data-escolhido={nova || undefined}>
      <input className="lb-input" type="text" aria-label={`Nome da base ${NOMES_DOS_TIPOS[base.tipo].nome}`} maxLength={TETO_DO_NOME_DA_BASE} placeholder={nome} value={base.nome} onChange={(evento) => renomearBase(base.id, evento.target.value)} />
      {pergunta ? (
        <PerguntaDoRefazer nome={nome} aoRefazer={refazer} aoDeixar={() => setPergunta(false)} />
      ) : (
        <div className="lb-lugares__botoes">
          <button type="button" className="lb-btn" aria-label={`Ir até ${nome}`} onClick={() => irAte(base)}>Ir</button>
          <button type="button" className="lb-btn" aria-label={`Mudar as escolhas de ${nome}`} onClick={() => mudarABase(base)}>Mudar</button>
          <button type="button" className="lb-btn" aria-label={`Refazer ${nome}`} disabled={ocupada} onClick={() => (baseMexida(base.id) ? setPergunta(true) : refazer())}>Refazer</button>
          <button type="button" className="lb-btn" aria-label={`Tirar ${nome}`} disabled={ocupada} onClick={tirar}>Tirar</button>
          <button type="button" className="lb-btn lb-lugares__levar" aria-label={`Levar ${nome} para outro canto`} title="Vai inteira, com tudo o que você mexeu nela" disabled={ocupada} onClick={() => pegarParaLevar({ qual: 'base', id: base.id })}>Levar para outro canto</button>
        </div>
      )}
    </li>
  )
}
