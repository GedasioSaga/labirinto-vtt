import { useId, useState } from 'react'
import { FORCA_DO_VENTO_MAX, FORCA_DO_VENTO_MIN, nomeDoVento } from '../../lib/ambiente'
import { NOME_DA_ATMOSFERA_MAX } from '../../regras/atmosfera/leitura'
import { LIMITES_DO_JOGO, RAIOS_POR_MINUTO_MAX } from '../../regras/atmosfera/limites'
import { comAjustes, comJogo, comOnde, deFabrica } from '../../regras/atmosfera/mudar'
import { RAIO_QUE_FERE_PADRAO } from '../../regras/atmosfera/jogo'
import { ventoNaCena } from '../../regras/atmosfera/noClima'
import { numerosDaEscolha, ondeCai, RECEITAS } from '../../regras/atmosfera/receitas'
import { useAdventureStore } from '../../stores/adventureStore'
import { comAtmosferaDaCampanha } from '../../stores/atmosferaDaCampanha'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { AlturaDaNevoa, AtmosferaSalva, EscolhaDaAtmosfera, NumerosDaAtmosfera, OndeCaiORaio, RaioQueFere } from '../../types/mapa/atmosfera'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { RosaDoVento } from '../RosaDoVento'
import { Toggle } from '../Toggle'
import { Regua } from './Regua'
import type { AtmosferaEmEdicao } from './usarAtmosfera'

const T = {
  resumo: 'Mais escolhas',
  vento: 'Vento da cena',
  dicaDoVento: 'É um vento só: também empurra a chuva, a neblina e a fumaça que você ligou na ferramenta Clima.',
  usarOVento: 'Usar o vento desta atmosfera',
  raios: 'Raios',
  porMinuto: 'Por minuto',
  semRaio: 'nenhum',
  onde: 'Onde caem',
  nasSalas: 'Chove também nas salas sem telhado',
  dicaDasSalas: 'O espaço fechado por paredes conta como dentro, com a porta aberta ou fechada. Vale para tudo o que vem da atmosfera; o que você liga na ferramenta Clima cai onde sempre caiu.',
  patio: 'É sala até',
  dicaDoPatio: 'Maior que isso é pátio, a céu aberto.',
  jogo: 'O que muda no jogo',
  dicaDoJogo: 'Tudo desligado de fábrica. Vale na hora, mesmo quando a troca é aos poucos.',
  visao: 'Encurtar a visão das fichas',
  sobra: 'Quanto sobra',
  escuro: 'Conta como noite, mesmo de dia',
  passo: 'Andar mais devagar a céu aberto',
  passoVale: 'Cada casa custa',
  fere: 'O raio que eu soltar machuca',
  dano: 'Dano',
  casas: 'Pega até',
  dicaDoDano: 'Abre a carta de dano: nada sai da vida sem o seu Aplicar. O raio que cai sozinho nunca machuca.',
  guardar: 'Guardar com nome',
  nome: 'Nome da atmosfera',
  guardarBotao: 'Guardar',
  dicaDeGuardar: 'Aparece em "As minhas", em toda cena desta aventura.',
  naoCoube: 'Não deu para guardar: já são muitas. Apague uma antes.',
  fabrica: 'Voltar ao de fábrica',
} as const

type CampoDeZeroAUm = Exclude<keyof NumerosDaAtmosfera, 'forca' | 'raiosPorMinuto' | 'alturaDaNevoa' | CampoDeCor>
type CampoDeCor = 'corDaLuz' | 'corDaNevoa' | 'corDaBrancura' | 'corDaVinheta'

interface GrupoDeReguas {
  readonly titulo: string
  readonly cores: readonly { readonly campo: CampoDeCor; readonly nome: string }[]
  readonly reguas: readonly { readonly campo: CampoDeZeroAUm; readonly nome: string }[]
}

const LUZ: GrupoDeReguas = {
  titulo: 'Luz e céu',
  cores: [{ campo: 'corDaLuz', nome: 'Cor da luz' }, { campo: 'corDaVinheta', nome: 'Cor das beiras' }],
  reguas: [
    { campo: 'luz', nome: 'Cor na cena' }, { campo: 'nuvens', nome: 'Nuvens' }, { campo: 'tamanhoDaNuvem', nome: 'Tamanho delas' }, { campo: 'velocidadeDaNuvem', nome: 'Velocidade' },
    { campo: 'fumacaAlta', nome: 'Fumaça no alto' }, { campo: 'sol', nome: 'Sol baixo' }, { campo: 'fachos', nome: 'Holofotes' }, { campo: 'aurora', nome: 'Aurora' }, { campo: 'eclipse', nome: 'Eclipse' },
    { campo: 'vinheta', nome: 'Beiras escuras' },
  ],
}
const NEVOA: GrupoDeReguas = {
  titulo: 'Névoa',
  cores: [{ campo: 'corDaNevoa', nome: 'Cor da névoa' }],
  reguas: [{ campo: 'nevoa', nome: 'Quantidade' }, { campo: 'densidadeDaNevoa', nome: 'Densidade' }],
}
const CAI: GrupoDeReguas = {
  titulo: 'O que cai',
  cores: [{ campo: 'corDaBrancura', nome: 'Cor do ar' }],
  reguas: [
    { campo: 'chuva', nome: 'Chuva' }, { campo: 'neve', nome: 'Neve' }, { campo: 'cinzas', nome: 'Cinzas' }, { campo: 'brasas', nome: 'Brasas' }, { campo: 'areia', nome: 'Areia' },
    { campo: 'brancura', nome: 'Ar cheio' }, { campo: 'geada', nome: 'Gelo na tela' },
  ],
}
const SOM: GrupoDeReguas = { titulo: 'Som', cores: [], reguas: [{ campo: 'som', nome: 'Quanto soa' }, { campo: 'volume', nome: 'Volume' }] }
const DO_RAIO: GrupoDeReguas['reguas'] = [{ campo: 'clarao', nome: 'Clarão' }, { campo: 'tremor', nome: 'Tremor' }]

const ALTURAS: readonly OpcaoDoSeg<AlturaDaNevoa>[] = [
  { valor: 'chao', rotulo: 'No chão' },
  { valor: 'cintura', rotulo: 'Até os telhados' },
  { valor: 'acima', rotulo: 'Por cima' },
]
const LUGARES: readonly OpcaoDoSeg<OndeCaiORaio>[] = [
  { valor: 'qualquer', rotulo: 'Qualquer lugar' },
  { valor: 'altos', rotulo: 'No que é alto' },
  { valor: 'mestre', rotulo: 'Onde eu clicar' },
]
const DICA_DO_LUGAR: Readonly<Record<OndeCaiORaio, string>> = {
  qualquer: 'Em qualquer ponto a céu aberto, com gosto pelo que é alto.',
  altos: 'Em torres, prédios e objetos altos. Com um para-raios na cena, todos caem nele.',
  mestre: 'O céu acende e troveja sozinho; o risco só aparece quando você solta um.',
}

const porCento = (v: number): number => Math.round(v * 100)

export function MaisEscolhas({ edicao, escolha }: { edicao: AtmosferaEmEdicao; escolha: EscolhaDaAtmosfera }) {
  const n = numerosDaEscolha(escolha)
  const { mudar } = edicao
  const ajustar = (ajustes: Partial<NumerosDaAtmosfera>, juntar: string): void => mudar((e) => comAjustes(e, ajustes), juntar)
  const regua = ({ campo, nome }: { campo: CampoDeZeroAUm; nome: string }) => (
    <Regua key={campo} rotulo={nome} valor={porCento(n[campo])} onChange={(v) => ajustar({ [campo]: v / 100 }, campo)} />
  )
  const grupo = ({ titulo, cores, reguas }: GrupoDeReguas) => (
    <>
      <h4 className="lb-atm__divisa">{titulo}</h4>
      {cores.map(({ campo, nome }) => <Cor key={campo} nome={nome} cor={n[campo]} onChange={(cor) => ajustar({ [campo]: cor }, campo)} />)}
      {reguas.map(regua)}
    </>
  )
  const onde = ondeCai(escolha)
  return (
    <details className="lb-atm__mais">
      <summary>{T.resumo}</summary>
      <div className="lb-atm__mais-corpo">
        <section>{grupo(LUZ)}</section>
        <section>
          {grupo(NEVOA)}
          <CampoSeg nomeAcessivel="Altura da névoa" opcoes={ALTURAS} valor={n.alturaDaNevoa} onChange={(alturaDaNevoa) => ajustar({ alturaDaNevoa }, 'altura')} />
        </section>
        <section>
          {grupo(CAI)}
          <NasSalas edicao={edicao} escolha={escolha} />
        </section>
        <Vento escolha={escolha} />
        <section>
          <h4 className="lb-atm__divisa">{T.raios}</h4>
          <Regua rotulo={T.porMinuto} valor={n.raiosPorMinuto} maximo={RAIOS_POR_MINUTO_MAX} passo={1} leitura={n.raiosPorMinuto === 0 ? T.semRaio : n.raiosPorMinuto} onChange={(raiosPorMinuto) => ajustar({ raiosPorMinuto }, 'raios')} />
          {DO_RAIO.map(regua)}
          <CampoSeg rotulo={T.onde} opcoes={LUGARES} valor={onde} onChange={(lugar) => mudar((e) => comOnde(e, lugar))} />
          <p className="lb-field__hint">{DICA_DO_LUGAR[onde]}</p>
        </section>
        <section>{grupo(SOM)}</section>
        <NoJogo edicao={edicao} escolha={escolha} />
        <Guardar escolha={escolha} />
        <button type="button" className="lb-btn lb-btn--compact lb-atm__fabrica" disabled={escolha.ajustes === undefined && escolha.onde === undefined} onClick={() => mudar(deFabrica)}>{T.fabrica}</button>
      </div>
    </details>
  )
}

function Cor({ nome, cor, onChange }: { nome: string; cor: string; onChange: (cor: string) => void }) {
  const id = useId()
  return (
    <div className="lb-atm__cor">
      <label htmlFor={id}>{nome}</label>
      <CampoDeCorComPipeta id={id} value={cor} rotuloDaPipeta={`Pegar do mapa: ${nome.toLowerCase()}`} compacto onChange={onChange} />
    </div>
  )
}

/** O vento é o da cena, o mesmo da ferramenta Clima: quem mexe aqui mexe lá. */
function Vento({ escolha }: { escolha: EscolhaDaAtmosfera }) {
  const map = useMapStore((s) => s.map)
  const setAmbiente = useMapStore((s) => s.setAmbiente)
  const vento = ventoNaCena(comAtmosferaDaCampanha(map))
  const doMestre = map.ambiente?.vento !== undefined && RECEITAS[escolha.pronta].vento !== null
  return (
    <section>
      <h4 className="lb-atm__divisa">{T.vento}</h4>
      <RosaDoVento rotulo="Direção do vento" direcao={vento.direcao} onEscolher={(direcao) => setAmbiente({ vento: { direcao, forca: vento.forca } })} />
      <Regua rotulo="Força" valor={vento.forca} minimo={FORCA_DO_VENTO_MIN} maximo={FORCA_DO_VENTO_MAX} leitura={nomeDoVento(vento.forca)} onChange={(forca) => setAmbiente({ vento: { direcao: vento.direcao, forca } }, 'vento')} />
      <p className="lb-field__hint">{T.dicaDoVento}</p>
      {doMestre && <button type="button" className="lb-btn lb-btn--compact" onClick={() => setAmbiente({ vento: null })}>{T.usarOVento}</button>}
    </section>
  )
}

/** O que conta como dentro: vale para a chuva, o véu, a névoa, o raio, o som e o passo a céu aberto. */
function NasSalas({ edicao: { mudar }, escolha: { jogo = {} } }: { edicao: AtmosferaEmEdicao; escolha: EscolhaDaAtmosfera }) {
  const { patio } = LIMITES_DO_JOGO
  const ate = jogo.patio ?? patio.padrao
  const dicaId = useId()
  const chove = jogo.nasSalas === true
  return (
    <>
      <Toggle label={T.nasSalas} checked={chove} describedBy={dicaId} onChange={(liga) => mudar((e) => comJogo(e, { nasSalas: liga ? true : undefined }))} />
      <p id={dicaId} className="lb-field__hint">{T.dicaDasSalas}</p>
      {!chove && (
        <>
          <Regua rotulo={T.patio} valor={ate} minimo={patio.minimo} maximo={patio.maximo} passo={patio.passo} leitura={`${ate} quadrados`} onChange={(v) => mudar((e) => comJogo(e, { patio: v === patio.padrao ? undefined : v }), 'patio')} />
          <p className="lb-field__hint">{T.dicaDoPatio}</p>
        </>
      )}
    </>
  )
}

function NoJogo({ edicao: { mudar }, escolha: { jogo = {} } }: { edicao: AtmosferaEmEdicao; escolha: EscolhaDaAtmosfera }) {
  const { visao, passo, dano, casas } = LIMITES_DO_JOGO
  const dicaId = useId()
  const ferir = (raioFere: RaioQueFere | undefined, juntar?: string): void => mudar((e) => comJogo(e, { raioFere }), juntar)
  return (
    <section>
      <h4 className="lb-atm__divisa">{T.jogo}</h4>
      <p className="lb-field__hint">{T.dicaDoJogo}</p>
      <Toggle label={T.visao} checked={jogo.visao !== undefined} onChange={(liga) => mudar((e) => comJogo(e, { visao: liga ? visao.padrao : undefined }))} />
      {jogo.visao !== undefined && (
        <Regua rotulo={T.sobra} valor={porCento(jogo.visao)} minimo={porCento(visao.minimo)} maximo={porCento(visao.maximo)} passo={porCento(visao.passo)} onChange={(v) => mudar((e) => comJogo(e, { visao: v / 100 }), 'visao')} />
      )}
      <Toggle label={T.escuro} checked={jogo.escuro === true} onChange={(liga) => mudar((e) => comJogo(e, { escuro: liga ? true : undefined }))} />
      <Toggle label={T.passo} checked={jogo.passo !== undefined} onChange={(liga) => mudar((e) => comJogo(e, { passo: liga ? passo.padrao : undefined }))} />
      {jogo.passo !== undefined && (
        <Regua rotulo={T.passoVale} valor={jogo.passo} minimo={passo.minimo} maximo={passo.maximo} passo={passo.passo} leitura={`${jogo.passo.toLocaleString('pt-BR')} casas`} onChange={(v) => mudar((e) => comJogo(e, { passo: v }), 'passo')} />
      )}
      <Toggle label={T.fere} checked={jogo.raioFere !== undefined} describedBy={dicaId} onChange={(liga) => ferir(liga ? RAIO_QUE_FERE_PADRAO : undefined)} />
      {jogo.raioFere !== undefined && (
        <>
          <Regua rotulo={T.dano} valor={jogo.raioFere.dano} minimo={dano.minimo} maximo={dano.maximo} passo={dano.passo} leitura={jogo.raioFere.dano} onChange={(v) => ferir({ dano: v, casas: jogo.raioFere?.casas ?? casas.padrao }, 'dano')} />
          <Regua rotulo={T.casas} valor={jogo.raioFere.casas} minimo={casas.minimo} maximo={casas.maximo} passo={casas.passo} leitura={jogo.raioFere.casas === 0 ? 'só ali' : `${jogo.raioFere.casas} casas`} onChange={(v) => ferir({ dano: jogo.raioFere?.dano ?? dano.padrao, casas: v }, 'casas')} />
        </>
      )}
      <p id={dicaId} className="lb-field__hint">{T.dicaDoDano}</p>
    </section>
  )
}

function Guardar({ escolha }: { escolha: EscolhaDaAtmosfera }) {
  const salvas = useAdventureStore((s) => s.adventure?.atmosferas)
  const guardarAtmosfera = useAdventureStore((s) => s.guardarAtmosfera)
  const apagarAtmosfera = useAdventureStore((s) => s.apagarAtmosfera)
  const [nome, setNome] = useState('')
  const campoId = useId()
  const dicaId = useId()
  const guardar = (): void => {
    if (guardarAtmosfera({ id: crypto.randomUUID(), nome, escolha })) setNome('')
    else useToastStore.getState().push('error', T.naoCoube)
  }
  const apagar = (salva: AtmosferaSalva): void => {
    apagarAtmosfera(salva.id)
    useToastStore.getState().push('info', `"${salva.nome}" saiu das suas atmosferas.`, undefined, { actions: [{ label: 'Desfazer', run: () => { useAdventureStore.getState().guardarAtmosfera(salva) } }] })
  }
  return (
    <section>
      <h4 className="lb-atm__divisa"><label htmlFor={campoId}>{T.guardar}</label></h4>
      <form className="lb-atm__guardar" onSubmit={(e) => { e.preventDefault(); if (nome.trim() !== '') guardar() }}>
        <input id={campoId} className="lb-input" value={nome} maxLength={NOME_DA_ATMOSFERA_MAX} placeholder={T.nome} aria-describedby={dicaId} onChange={(e) => setNome(e.target.value)} />
        <button type="submit" className="lb-btn lb-btn--compact" disabled={nome.trim() === ''}>{T.guardarBotao}</button>
      </form>
      <p id={dicaId} className="lb-field__hint">{T.dicaDeGuardar}</p>
      {salvas !== undefined && (
        <ul className="lb-atm__salvas">
          {salvas.map((salva) => (
            <li key={salva.id}>
              <span>{salva.nome}</span>
              <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={`Apagar ${salva.nome}`} onClick={() => apagar(salva)}>Apagar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
