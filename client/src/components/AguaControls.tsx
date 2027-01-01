import { useMapStore } from '../stores/mapStore'
import { TAMANHO_DO_PINCEL_DA_AGUA, useFerramentaDaAgua, type CorPronta } from '../stores/ferramentaDaAgua'
import type { Agua, TipoDeAgua } from '../types/map'
import {
  AJUSTE_PADRAO,
  COR_PRONTA_DA_LAVA,
  COR_PRONTA_DO_TIPO,
  CORES_DA_AGUA,
  CORES_DA_LAVA,
  LARGURA_DO_RIO,
  NOME_DO_TIPO_DE_AGUA,
  corProntaDaAgua,
  corProntaDaLava,
  corProntaDaLavaPelaCor,
  larguraDoRio,
  liquidoDa,
  nomeDaAgua,
  type Liquido,
} from '../lib/agua/dados'
import { fundoComAreia } from '../lib/agua/areiaDoFundo'
import { mapaDoPiso } from '../lib/pisos'
import { escolhaParaGravar, matoDaAguaNova, matoQueVale, motivoSemMato } from '../regras/bordas/escolhaDoMato'
import { AguaVivaNoCartao } from './AguaViva'
import { LavaQueFereNoCartao } from './LavaQueFere'
import { Toggle } from './Toggle'
import { EscolhaDaForma, type FormaAMais } from './formaDoTraco/EscolhaDaForma'
import { FORMAS } from './formaDoTraco/dicas'
import type { FormaDoTraco } from '../regras/formaDoTraco/formaDoTraco'
import { MovidaPor } from './aoAcionar/MovidaPor'
import { EditarNaCidade } from './construtor/agua/EditarNaCidade'
import { MatoDaBeiraControls } from './bordas/MatoDaBeiraControls'
import { umPassoPorEscolha } from './umPassoPorEscolha'

/**
 * Painel da ferramenta ÁGUA (pedido de 12/11/2026, protótipo
 * `docs/design/agua/`): sem água escolhida, o que o PRÓXIMO traço faz (tipo,
 * líquido, cor, largura do rio, ajustes e a forma: à mão, retângulo (lago e
 * mar) ou ponto a ponto); com uma água escolhida (clique nela), a própria
 * água: como mexer na forma (bolinhas, pincel de água, pincel de areia no
 * mar), "Barra a passagem", Apagar e Soltar. O que não vale para o tipo fica
 * desligado, com o motivo escrito embaixo.
 *
 * AREIA (28/12/2026): o mesmo pincel pinta no mar escolhido e no mar do fundo da
 * cena (`AreiaDoFundo`), que não é peça de água e por isso não dá para escolher.
 *
 * LAVA (pedido de 15/11/2026): "Líquido: Água | Lava" logo depois do Tipo.
 * A lava não tem espuma nem areia (some o deslizador e o pincel de areia), as
 * cores são as da lava e as "Ondas" viram "Borbulhas" (as bolhas que estouram,
 * também no rio). Ela nasce barrando a passagem.
 *
 * MATO NA BEIRA (24/12/2026): o último bloco, da próxima água ou da escolhida.
 * A lava não o mostra: nada nasce na beira dela.
 */

const TIPOS: readonly TipoDeAgua[] = ['rio', 'lago', 'mar']

const LIQUIDOS: readonly { id: Liquido; nome: string }[] = [
  { id: 'agua', nome: 'Água' },
  { id: 'lava', nome: 'Lava' },
]

/** O lago e o mar nascem com as formas de toda ferramenta (o "Ponto a ponto" deles virou Polígono em 31/12/2026). */
const FORMAS_DA_AREA: readonly FormaDoTraco[] = ['mao', 'retangulo', 'circulo', 'poligono', 'pincel']

/** O rio não é área: nasce de um caminho, à mão ou ponto a ponto, ou em anel. */
const FORMAS_DO_RIO: readonly FormaAMais<'mao' | 'pontos' | 'circulo'>[] = [
  { valor: 'mao', nome: 'À mão', traco: 'M4 18c4-10 7 2 10-5s3-8 6-8', dica: 'Arraste o traço no sentido da correnteza. Segure Ctrl para o traço sair reto.' },
  { valor: 'pontos', nome: 'Ponto a ponto', traco: FORMAS.linha.traco, dica: 'Clique cada ponto do rio, no sentido da correnteza. Duplo clique ou Enter termina; Esc cancela.' },
  { valor: 'circulo', nome: 'Círculo', traco: FORMAS.circulo.traco, dica: 'Arraste do centro para fora: o rio fecha em anel, e a correnteza dá a volta.' },
]

const NENHUMA_FORMA: readonly FormaDoTraco[] = []
/** Lista vazia fixa: o seletor da store não pode devolver um array novo a cada leitura. */
const NENHUMA: readonly Agua[] = []

function casas(v: number): string {
  return `${v.toLocaleString('pt-BR')} ${v === 1 ? 'casa' : 'casas'}`
}

/** "Líquido: Água | Lava", do próximo traço ou da água escolhida. */
function SeletorDeLiquido({ id, liquido, dica, onChange }: { id: string; liquido: Liquido; dica?: string; onChange: (liquido: Liquido) => void }) {
  return (
    <div className="lb-field">
      <span className="lb-label" id={id}>
        Líquido
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={id}>
        {LIQUIDOS.map((l) => (
          <button key={l.id} type="button" role="radio" aria-checked={liquido === l.id} className="lb-seg__option" onClick={() => onChange(l.id)}>
            {l.nome}
          </button>
        ))}
      </div>
      {dica !== undefined && <p className="lb-field__hint">{dica}</p>}
    </div>
  )
}

export interface SeletorDeCorProps {
  id: string
  liquido: Liquido
  cor: string
  corPronta: CorPronta | null
  onChange: (cor: string, corPronta: CorPronta | null) => void
}

/** As cores prontas em botões com amostra (as da água ou as da lava), mais a cor livre (o raso e o fundo saem dela). */
export function SeletorDeCor({ id, liquido, cor, corPronta, onChange }: SeletorDeCorProps) {
  const cores: readonly { id: CorPronta; nome: string; cor: string }[] = liquido === 'lava' ? CORES_DA_LAVA : CORES_DA_AGUA
  return (
    <div className="lb-field">
      <span className="lb-label" id={`${id}-rotulo`}>
        {liquido === 'lava' ? 'Cor da lava' : 'Cor da água'}
      </span>
      <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={`${id}-rotulo`}>
        {cores.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={corPronta === c.id} className="lb-seg__option" onClick={() => onChange(c.cor, c.id)}>
            <span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, marginRight: 6, background: c.cor, verticalAlign: 'middle' }} />
            {c.nome}
          </button>
        ))}
      </div>
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={`${id}-livre`}>
          Cor livre
        </label>
        <input ref={umPassoPorEscolha} id={`${id}-livre`} type="color" value={cor} onChange={(event) => onChange(event.target.value, null)} />
      </div>
    </div>
  )
}

interface DeslizadorProps {
  id: string
  rotulo: string
  valor: number
  min: number
  max: number
  passo: number
  texto: string
  desligado?: string
  onChange: (valor: number) => void
}

function Deslizador({ id, rotulo, valor, min, max, passo, texto, desligado, onChange }: DeslizadorProps) {
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{texto}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        disabled={desligado !== undefined}
        aria-describedby={desligado === undefined ? undefined : `${id}-motivo`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {desligado !== undefined && (
        <p className="lb-field__hint" id={`${id}-motivo`}>
          {desligado}
        </p>
      )}
    </div>
  )
}

const SEM_CORRENTEZA = 'Só o rio tem correnteza.'
const SEM_ONDAS = 'O rio não tem ondas: a correnteza é o movimento dele.'

/** Os três ajustes e a largura, do próximo traço ou da água escolhida. Na lava: as bolhas no lugar das ondas, sem espuma. */
function Medidas(props: {
  prefixo: string
  tipo: TipoDeAgua
  liquido: Liquido
  largura: number
  velocidade: number
  ondas: number
  espuma: number
  onLargura: (v: number) => void
  onAjuste: (qual: 'velocidade' | 'ondas' | 'espuma', v: number) => void
}) {
  const { prefixo, tipo } = props
  const lava = props.liquido === 'lava'
  return (
    <>
      {tipo === 'rio' && (
        <Deslizador
          id={`${prefixo}-largura`}
          rotulo="Largura do rio"
          valor={props.largura}
          min={LARGURA_DO_RIO.min}
          // O rio feito no Construtor pode ser mais largo: a régua vai até onde ele está.
          max={Math.max(LARGURA_DO_RIO.max, props.largura)}
          passo={0.25}
          texto={casas(props.largura)}
          onChange={props.onLargura}
        />
      )}
      <Deslizador
        id={`${prefixo}-velocidade`}
        rotulo="Correnteza"
        valor={props.velocidade}
        min={0}
        max={100}
        passo={5}
        texto={`${props.velocidade}%`}
        desligado={tipo === 'rio' ? undefined : SEM_CORRENTEZA}
        onChange={(v) => props.onAjuste('velocidade', v)}
      />
      <Deslizador
        id={`${prefixo}-ondas`}
        rotulo={lava ? 'Borbulhas' : 'Ondas'}
        valor={props.ondas}
        min={0}
        max={100}
        passo={5}
        texto={`${props.ondas}%`}
        desligado={tipo === 'rio' && !lava ? SEM_ONDAS : undefined}
        onChange={(v) => props.onAjuste('ondas', v)}
      />
      {!lava && (
        <Deslizador id={`${prefixo}-espuma`} rotulo="Espuma" valor={props.espuma} min={0} max={100} passo={5} texto={`${props.espuma}%`} onChange={(v) => props.onAjuste('espuma', v)} />
      )}
    </>
  )
}

const AREIA_SOZINHA = 'O mar ganha areia sozinho na beira, menos junto de sala, de chão liso e na borda do mapa.'
const ESGOTO_SEM_MATO = 'A água de esgoto nasce sem mato. Ligue aqui se quiser.'
const LAVA_BARRA = 'A lava nasce com "Barra a passagem" ligada.'

const DICA_DAS_BOLINHAS = 'Arraste uma bolinha para mudar a forma. Arraste a linha para criar outra. Alt+clique tira. Arraste por dentro para mover tudo.'

const DICA_DA_AREIA = {
  por: 'Pinte em qualquer lugar do mar: vira ilha, banco de areia ou praia mais larga. Alt tira só neste traço.',
  tirar: 'Pinte por cima da areia para o mar voltar. Na beira, a água encosta direto no chão. Alt põe só neste traço.',
} as const

/** O tamanho dos dois pincéis. */
function TamanhoDoPincel() {
  const tamanho = useFerramentaDaAgua((s) => s.tamanho)
  const setTamanho = useFerramentaDaAgua((s) => s.setTamanho)
  return (
    <Deslizador
      id="lb-agua-pincel-tamanho"
      rotulo="Tamanho do pincel"
      valor={tamanho}
      min={TAMANHO_DO_PINCEL_DA_AGUA.min}
      max={TAMANHO_DO_PINCEL_DA_AGUA.max}
      passo={0.5}
      texto={casas(tamanho)}
      onChange={setTamanho}
    />
  )
}

/** O que o pincel de areia faz: o mesmo no mar escolhido e no mar do fundo da cena. */
function ModoDaAreia() {
  const modo = useFerramentaDaAgua((s) => s.modoDaAreia)
  const setModo = useFerramentaDaAgua((s) => s.setModoDaAreia)
  return (
    <>
      <div className="lb-seg" role="radiogroup" aria-label="O que o pincel de areia faz">
        <button type="button" role="radio" aria-checked={modo === 'por'} className="lb-seg__option" onClick={() => setModo('por')}>
          Pôr areia
        </button>
        <button type="button" role="radio" aria-checked={modo === 'tirar'} className="lb-seg__option" onClick={() => setModo('tirar')}>
          Tirar areia
        </button>
      </div>
      <p className="lb-field__hint">{DICA_DA_AREIA[modo]}</p>
    </>
  )
}

/** O mar do FUNDO DA CENA não é peça de água: o pincel de areia dele mora aqui, sem escolher nada antes. */
function AreiaDoFundo({ pintando }: { pintando: boolean }) {
  const setAreiaNoFundo = useFerramentaDaAgua((s) => s.setAreiaNoFundo)
  return (
    <section className="lb-section" aria-label="Areia no mar do fundo">
      <h2 className="lb-eyebrow">Areia no mar do fundo</h2>
      {pintando ? (
        <div className="lb-field">
          <ModoDaAreia />
          <TamanhoDoPincel />
        </div>
      ) : (
        <p className="lb-field__hint">O fundo desta cena é mar. Pinte ilhas e bancos de areia nele: a ficha anda na areia.</p>
      )}
      <div className="lb-section__row">
        <button type="button" className="lb-btn" onClick={() => setAreiaNoFundo(!pintando)}>
          {pintando ? 'Parar de pintar' : 'Pintar areia no mar'}
        </button>
      </div>
    </section>
  )
}

/** Como mexer na forma da escolhida: as bolinhas do contorno ou um pincel (lago e mar). */
function MexerNaForma({ agua }: { agua: Agua }) {
  const f = useFerramentaDaAgua()
  if (agua.tipo === 'rio') return <p className="lb-field__hint">{DICA_DAS_BOLINHAS}</p>
  // O pincel de areia é só do mar de água: no lago (o mar que virou lago) e na lava ficam as bolinhas.
  const comAreia = agua.tipo === 'mar' && agua.liquido !== 'lava'
  const pincel = f.pincel === 'areia' && !comAreia ? null : f.pincel
  const palavra = agua.liquido === 'lava' ? 'lava' : 'água'
  return (
    <div className="lb-field">
      <span className="lb-label" id="lb-agua-mexer">
        Mexer na forma
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby="lb-agua-mexer">
        <button type="button" role="radio" aria-checked={pincel === null} className="lb-seg__option" onClick={() => f.setPincel(null)}>
          Bolinhas
        </button>
        <button type="button" role="radio" aria-checked={pincel === 'agua'} className="lb-seg__option" onClick={() => f.setPincel('agua')}>
          Pincel de {palavra}
        </button>
        {comAreia && (
          <button type="button" role="radio" aria-checked={pincel === 'areia'} className="lb-seg__option" onClick={() => f.setPincel('areia')}>
            Pincel de areia
          </button>
        )}
      </div>
      {pincel === null && <p className="lb-field__hint">{DICA_DAS_BOLINHAS}</p>}
      {pincel === 'agua' && (
        <>
          <div className="lb-seg" role="radiogroup" aria-label={`O que o pincel de ${palavra} faz`}>
            <button type="button" role="radio" aria-checked={f.modoDaAgua === 'mais'} className="lb-seg__option" onClick={() => f.setModoDaAgua('mais')}>
              Mais {palavra}
            </button>
            <button type="button" role="radio" aria-checked={f.modoDaAgua === 'menos'} className="lb-seg__option" onClick={() => f.setModoDaAgua('menos')}>
              Menos {palavra}
            </button>
          </div>
          <p className="lb-field__hint">Pinte na beira para a {palavra} crescer ou encolher. Alt troca só neste traço.</p>
        </>
      )}
      {pincel === 'areia' && <ModoDaAreia />}
      {pincel !== null && <TamanhoDoPincel />}
    </div>
  )
}

/** Um "A | B" do painel: dois botões de rádio; o primeiro é o padrão (ausente no arquivo). */
function DuasOpcoes<T extends string>({ id, rotulo, opcoes, valor, onChange }: { id: string; rotulo: string; opcoes: readonly { id: T; nome: string }[]; valor: T; onChange: (v: T) => void }) {
  return (
    <>
      <span className="lb-label" id={id}>
        {rotulo}
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={id}>
        {opcoes.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className="lb-seg__option" onClick={() => onChange(o.id)}>
            {o.nome}
          </button>
        ))}
      </div>
    </>
  )
}

const NIVEIS = [
  { id: 'baixa', nome: 'Baixa' },
  { id: 'alta', nome: 'Alta' },
] as const
const BEIRAS = [
  { id: 'natural', nome: 'Natural' },
  { id: 'pedra', nome: 'Pedra' },
] as const

/** A frase do nível: o que a Alta e a Baixa fazem com a ponte, e o aviso da água que não barra. */
function dicaDoNivel(agua: Pick<Agua, 'nivel' | 'barra'>): string {
  if (agua.nivel !== 'alta') return 'A ponte e os degraus aparecem e dá para passar.'
  return agua.barra === true
    ? 'A água cobre a ponte e os degraus: o jogador não passa por cima.'
    : 'Sem "Barra a passagem", a Alta só cobre a ponte no desenho: a ficha entra na água como sempre.'
}

/**
 * NÍVEL, MARGEM E PARADA (pedido de 08/12/2026): Baixa | Alta em toda água; a
 * margem do canal só no rio; "Parada" só no lago. Cada clique é um passo do
 * Ctrl+Z. O desenho da água coberta, do canal de pedra e da água parada vem
 * depois (`docs/design/agua-niveis/PLANO.md` §5-7).
 */
function OpcoesDoNivel({ agua }: { agua: Agua }) {
  const mudarAgua = useMapStore((s) => s.mudarAgua)
  return (
    <>
      <div className="lb-field">
        <DuasOpcoes
          id="lb-agua-escolhida-nivel"
          rotulo="Nível"
          opcoes={NIVEIS}
          valor={agua.nivel === 'alta' ? 'alta' : 'baixa'}
          onChange={(v) => mudarAgua(agua.id, { nivel: v === 'alta' ? 'alta' : undefined })}
        />
        <p className="lb-field__hint">{dicaDoNivel(agua)}</p>
      </div>
      {agua.tipo === 'rio' && (
        <div className="lb-field">
          <DuasOpcoes
            id="lb-agua-escolhida-beira"
            rotulo="Margem"
            opcoes={BEIRAS}
            valor={agua.beira === 'pedra' ? 'pedra' : 'natural'}
            onChange={(v) => mudarAgua(agua.id, { beira: v === 'pedra' ? 'pedra' : undefined })}
          />
        </div>
      )}
      {agua.tipo === 'lago' && <Toggle label="Parada" checked={agua.parada === true} onChange={(liga) => mudarAgua(agua.id, { parada: liga ? true : undefined })} />}
    </>
  )
}

/**
 * ÁGUAS DESTA CENA (09/12/2026, sobra do W1 da água): cada água do piso da
 * tela com o seu "Baixa | Alta", para trocar o nível num clique sem escolher a
 * água antes. Cada troca é um passo do Ctrl+Z; clicar no nível que já vale não
 * cria passo.
 */
function AguasDaCena({ todas }: { todas: readonly Agua[] }) {
  const mudarAgua = useMapStore((s) => s.mudarAgua)
  if (todas.length === 0) return null
  return (
    <section className="lb-section" aria-label="Águas desta cena">
      <h2 className="lb-eyebrow">Águas desta cena</h2>
      {todas.map((agua) => {
        const atual = agua.nivel === 'alta' ? 'alta' : 'baixa'
        return (
          <div className="lb-field" key={agua.id}>
            <DuasOpcoes
              id={`lb-agua-cena-${agua.id}`}
              rotulo={nomeDaAgua(agua, todas)}
              opcoes={NIVEIS}
              valor={atual}
              onChange={(v) => {
                if (v !== atual) mudarAgua(agua.id, { nivel: v === 'alta' ? 'alta' : undefined })
              }}
            />
          </div>
        )
      })}
    </section>
  )
}

/** A água escolhida no mapa. */
function AguaEscolhida({ agua, todas }: { agua: Agua; todas: readonly Agua[] }) {
  const mudarAgua = useMapStore((s) => s.mudarAgua)
  const apagarAgua = useMapStore((s) => s.apagarAgua)
  const escolher = useFerramentaDaAgua((s) => s.escolher)
  const pincel = useFerramentaDaAgua((s) => s.pincel)
  const setPincel = useFerramentaDaAgua((s) => s.setPincel)
  const bordas = useMapStore((s) => s.map.bordas)
  const nome = nomeDaAgua(agua, todas)
  const liquido = liquidoDa(agua)
  const lava = liquido === 'lava'
  // Um passo do desfazer só: o líquido, a cor e (na lava nova) "Barra a passagem", que `mudarAgua` liga.
  const trocarLiquido = (novo: Liquido): void => {
    if (novo === liquido) return
    if (novo === 'lava') {
      // A lava não tem pincel de areia: a mão volta às bolinhas em vez de pintar sem efeito.
      if (pincel === 'areia') setPincel(null)
      mudarAgua(agua.id, { liquido: 'lava', cor: corProntaDaLava(COR_PRONTA_DA_LAVA), corPronta: undefined })
      return
    }
    const doTipo = COR_PRONTA_DO_TIPO[agua.tipo]
    mudarAgua(agua.id, { liquido: undefined, cor: corProntaDaAgua(doTipo), corPronta: doTipo })
  }
  const mudarCor = (cor: string, corPronta: CorPronta | null): void => {
    // A lava guarda só a cor (o arquivo não conhece as cores prontas dela): a amostra é achada pela cor.
    const pronta = lava || corPronta === null ? undefined : CORES_DA_AGUA.find((c) => c.id === corPronta)?.id
    mudarAgua(agua.id, { cor, corPronta: pronta }, 'cor')
  }
  return (
    <section className="lb-section" aria-label={`Água escolhida: ${nome}`}>
      <h2 className="lb-eyebrow">{nome}</h2>
      <MovidaPor alvo={{ tipo: 'agua', id: agua.id }} />
      <EditarNaCidade peca={{ peca: agua.id }} />
      <MexerNaForma agua={agua} />
      {agua.tipo !== 'rio' && (
        <div className="lb-field">
          <span className="lb-label" id="lb-agua-escolhida-tipo">
            Tipo
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby="lb-agua-escolhida-tipo">
            {(['lago', 'mar'] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={agua.tipo === t} className="lb-seg__option" onClick={() => mudarAgua(agua.id, { tipo: t })}>
                {NOME_DO_TIPO_DE_AGUA[t]}
              </button>
            ))}
          </div>
          {agua.tipo === 'mar' && !lava && <p className="lb-field__hint">{AREIA_SOZINHA}</p>}
        </div>
      )}
      <SeletorDeLiquido id="lb-agua-escolhida-liquido" liquido={liquido} onChange={trocarLiquido} />
      <SeletorDeCor
        id="lb-agua-escolhida-cor"
        liquido={liquido}
        cor={agua.cor}
        corPronta={lava ? corProntaDaLavaPelaCor(agua.cor) : (agua.corPronta ?? null)}
        onChange={mudarCor}
      />
      <Toggle label="Barra a passagem" checked={agua.barra === true} onChange={(liga) => mudarAgua(agua.id, { barra: liga ? true : undefined })} />
      <p className="lb-field__hint">
        {agua.barra === true ? 'A ficha do jogador não entra; a visão passa por cima.' : lava ? 'Desligada, a ficha entra na lava.' : 'Desligada, a ficha entra na água.'}
      </p>
      <OpcoesDoNivel agua={agua} />
      <Medidas
        prefixo="lb-agua-escolhida"
        tipo={agua.tipo}
        liquido={liquido}
        largura={larguraDoRio(agua)}
        velocidade={agua.velocidade ?? AJUSTE_PADRAO.velocidade}
        ondas={agua.ondas ?? AJUSTE_PADRAO.ondas}
        espuma={agua.espuma ?? AJUSTE_PADRAO.espuma}
        onLargura={(v) => mudarAgua(agua.id, { largura: v }, 'largura')}
        onAjuste={(qual, v) => mudarAgua(agua.id, qual === 'velocidade' ? { velocidade: v } : qual === 'ondas' ? { ondas: v } : { espuma: v }, qual)}
      />
      <AguaVivaNoCartao prefixo="lb-agua-escolhida" viva={agua} tipo={agua.tipo} liquido={liquido} aoMudar={(muda, juntar) => mudarAgua(agua.id, muda, juntar)} />
      {lava && <LavaQueFereNoCartao prefixo="lb-agua-escolhida" dano={agua.dano} aoMudar={(dano, juntar) => mudarAgua(agua.id, { dano }, juntar)} />}
      {!lava && (
        <MatoDaBeiraControls
          mato={matoQueVale(bordas, agua.mato)}
          deQuem="agua"
          motivo={motivoSemMato(agua)}
          aoMudar={(mato, arrastando) => mudarAgua(agua.id, { mato: escolhaParaGravar(bordas, mato) }, arrastando ? 'mato' : undefined)}
        />
      )}
      <div className="lb-section__row">
        <button type="button" className="lb-btn" onClick={() => escolher(null)}>
          Soltar
        </button>
        <button
          type="button"
          className="lb-btn lb-btn--danger"
          onClick={() => {
            apagarAgua(agua.id)
            escolher(null)
          }}
        >
          Apagar
        </button>
      </div>
    </section>
  )
}

/**
 * COM QUE FORMA NASCE A PRÓXIMA ÁGUA. À vista também com uma água escolhida (01/01/2027): a que acabou de nascer fica com as bolinhas, e arrastar
 * no vazio faz outra. Com um dos pincéis da escolhida na mão, nenhuma forma fica marcada; clicar numa larga o pincel.
 */
function ComoNasce({ comEscolhida = false }: { comEscolhida?: boolean }) {
  const { tipo, liquido, forma, pincel, setForma } = useFerramentaDaAgua()
  const lava = liquido === 'lava'
  const rotulo = comEscolhida ? `Fazer o próximo ${NOME_DO_TIPO_DE_AGUA[tipo].toLowerCase()}${lava ? ' de lava' : ''} com` : undefined
  const escolher = (v: FormaDoTraco | 'pontos'): void => setForma(v === 'poligono' ? 'pontos' : v)
  if (tipo === 'rio') {
    // O rio não tem retângulo nem pincel: com um deles na preferência, o rio traça à mão (o mesmo de `aguaNoEditor.ts`).
    const doRio = forma === 'retangulo' || forma === 'pincel' ? 'mao' : forma
    return <EscolhaDaForma<'mao' | 'pontos' | 'circulo'> rotulo={rotulo} valor={pincel === null ? doRio : null} formas={NENHUMA_FORMA} extras={FORMAS_DO_RIO} aoEscolher={escolher} />
  }
  const daArea = forma === 'pontos' ? 'poligono' : forma
  return (
    <EscolhaDaForma rotulo={rotulo} valor={pincel === null ? daArea : null} formas={FORMAS_DA_AREA} aoEscolher={escolher}>
      {forma === 'pincel' && pincel === null && <TamanhoDoPincel />}
      {!comEscolhida && tipo === 'mar' && !lava && <p className="lb-field__hint">{AREIA_SOZINHA}</p>}
    </EscolhaDaForma>
  )
}

/** O painel inteiro da ferramenta Água. */
export function AguaControls() {
  const f = useFerramentaDaAgua()
  const todas = useMapStore((s) => mapaDoPiso(s.map, s.pisoAtivo).aguas ?? NENHUMA)
  const bordas = useMapStore((s) => s.map.bordas)
  // A areia do fundo mora no térreo.
  const fundoDeMar = useMapStore((s) => s.pisoAtivo === 0 && fundoComAreia(s.map.ladoDeFora))
  const escolhida = f.escolhida === null ? undefined : todas.find((a) => a.id === f.escolhida)
  // Com uma água escolhida, só ela (dono, 09/12/2026: "quando eu selecionar deveria aparecer só o selecionado") e com que
  // forma nasce a próxima; a lista "Águas desta cena" fica para quando nenhuma está escolhida.
  if (escolhida !== undefined) {
    return (
      <>
        <section className="lb-section" aria-label="Próxima água">
          <ComoNasce comEscolhida />
        </section>
        <AguaEscolhida agua={escolhida} todas={todas} />
      </>
    )
  }
  // Com o pincel do fundo na mão, o traço pinta areia: o resto do painel não teria efeito.
  if (fundoDeMar && f.areiaNoFundo) return <AreiaDoFundo pintando />

  const lava = f.liquido === 'lava'
  return (
    <>
      {fundoDeMar && <AreiaDoFundo pintando={false} />}
      <section className="lb-section" aria-label="Próxima água">
        <h2 className="lb-eyebrow">Próxima água</h2>
        <div className="lb-field">
          <span className="lb-label" id="lb-agua-tipo">
            Tipo
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby="lb-agua-tipo">
            {TIPOS.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={f.tipo === t} className="lb-seg__option" onClick={() => f.setTipo(t)}>
                {NOME_DO_TIPO_DE_AGUA[t]}
              </button>
            ))}
          </div>
        </div>
        <SeletorDeLiquido id="lb-agua-liquido" liquido={f.liquido} dica={lava ? LAVA_BARRA : undefined} onChange={f.setLiquido} />
        <ComoNasce />
        <SeletorDeCor id="lb-agua-cor" liquido={f.liquido} cor={f.cor} corPronta={f.corPronta} onChange={f.setCor} />
        <Medidas
          prefixo="lb-agua"
          tipo={f.tipo}
          liquido={f.liquido}
          largura={f.largura}
          velocidade={f.velocidade}
          ondas={f.ondas}
          espuma={f.espuma}
          onLargura={f.setLargura}
          onAjuste={f.setAjuste}
        />
        <AguaVivaNoCartao prefixo="lb-agua" viva={f.viva} tipo={f.tipo} liquido={f.liquido} aoMudar={f.setViva} />
        {lava && <LavaQueFereNoCartao prefixo="lb-agua" dano={f.dano} aoMudar={f.setDano} />}
        {!lava && (
          <MatoDaBeiraControls
            mato={matoDaAguaNova(bordas, f.mato, f.corPronta)}
            deQuem="proxima"
            nota={f.mato === undefined && f.corPronta === 'esgoto' && matoQueVale(bordas, undefined) !== null ? ESGOTO_SEM_MATO : undefined}
            aoMudar={f.setMato}
          />
        )}
        <p className="lb-field__hint">Clique numa água para escolher e mexer nela: forma, cor e "Barra a passagem".</p>
      </section>
      <AguasDaCena todas={todas} />
    </>
  )
}
