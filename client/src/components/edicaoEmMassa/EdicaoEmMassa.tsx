import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { corDoMaterial } from '../../lib/edicaoEmMassa/materialDoMovel'
import { FATOR_MAX, FATOR_MIN, resumoDosVarios, type CadeadoDosVarios, type ResumoDosVarios } from '../../lib/edicaoEmMassa/mudarVarios'
import { fichasDeJogadorNoMapa } from '../../lib/npcWatch'
import type { SelectionSet } from '../../lib/selectionModel'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import type { BrilhoEscolhido } from '../../stores/ferramentaDoAbismo'
import { useMapStore } from '../../stores/mapStore'
import { MATERIAIS } from '../../texturas/meioTermo/materiais'
import type { SelectionKind } from '../../types/tools'
import { BRILHOS } from '../AbismoControls'
import { BarraDeVarios } from '../barraAPassagem/BarraAPassagem'
import { Segmentado } from '../BarrancoControls'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { paletaDoObjeto } from '../../lib/mobilia/pinturaDoObjeto'
import { lembrarCorDoObjeto } from '../../stores/corLembrada'
import { PinturaDaPeca } from '../PinturaDaPeca'
import { AmostrasDeMaterial } from './AmostrasDeMaterial'
import { CadeadoDoItem, DestravarTudo, useTravadosDoPiso } from './CadeadoDoItem'
import './edicaoEmMassa.css'

/** O nome de cada tipo no "Mudar em". */
const NOME_DO_TIPO: Readonly<Record<SelectionKind, string>> = {
  token: 'Tokens',
  prop: 'Objetos',
  carimbo: 'Carimbos',
  wall: 'Paredes',
  region: 'Salas e regiões',
  light: 'Luzes',
  stair: 'Escadas',
  drawing: 'Desenhos',
  floor: 'Pedaços de chão',
  pin: 'Pinos',
  zone: 'Zonas ocultas',
  agua: 'Águas',
  barranco: 'Barrancos',
  abismo: 'Abismos',
  trilho: 'Trilhos',
  poca: 'Poças',
  plataforma: 'Plataformas',
  gente: 'Gente da rua',
}

/** O passo dos botões de tamanho: 10% para mais ou para menos. */
const PASSO_DO_TAMANHO = 0.1
/** A amostra quando não há uma cor só para mostrar (cores diferentes, ou a de fábrica). */
const AMOSTRA_NEUTRA = '#808080'

/** "9 de 12" quando a mudança não pega em todos; vazio quando pega. */
function quantosMudam(soltos: number, quantos: number): string | null {
  return soltos === quantos ? null : `${soltos} de ${quantos}`
}

/** O que foi digitado, em porcentagem, como fator; `null` = não é um tamanho. */
function fatorDigitado(texto: string): number | null {
  const pct = Number(texto.replace(',', '.'))
  return texto.trim() === '' || !Number.isFinite(pct) || pct <= 0 ? null : Math.min(FATOR_MAX, Math.max(FATOR_MIN, pct / 100))
}

/** Os tipos com quantos de cada um, na ordem do "Mudar em". */
function tiposEscolhidos(selection: SelectionSet): readonly { readonly tipo: SelectionKind; readonly nome: string; readonly quantos: number }[] {
  const contagem = new Map<SelectionKind, number>()
  for (const { kind } of selection) contagem.set(kind, (contagem.get(kind) ?? 0) + 1)
  return [...contagem].map(([tipo, quantos]) => ({ tipo, nome: NOME_DO_TIPO[tipo], quantos }))
}

interface CampoDoTamanhoProps {
  /** Só rios e trilhos: o que muda é a largura, e o traçado fica. */
  soLargura: boolean
  soltos: number
  quantos: number
  onMudar: (fator: number) => void
}

/**
 * O tamanho de cada um vezes a porcentagem. O campo volta a 100 depois de aplicar: a conta é sempre sobre o tamanho de
 * agora. Sair do campo aplica, enquanto a seleção for a mesma de quando se digitou (o clique em outro item do mapa troca a
 * seleção ANTES de o campo perder o foco, e a conta cairia nos errados). O Enter sai do campo: com o cursor nele, o Ctrl+Z
 * seria do texto digitado, e não do mapa.
 */
function CampoDoTamanho({ soLargura, soltos, quantos, onMudar }: CampoDoTamanhoProps) {
  const id = useId()
  const [digitado, setDigitado] = useState<{ readonly texto: string; readonly selection: SelectionSet } | null>(null)
  const parado = soltos === 0

  const aplicar = (): void => {
    if (digitado === null) return
    setDigitado(null)
    const fator = fatorDigitado(digitado.texto)
    if (fator !== null && fator !== 1 && useMapStore.getState().selection === digitado.selection) onMudar(fator)
  }
  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>): void => {
    if (evento.key === 'Enter') {
      evento.preventDefault()
      evento.currentTarget.blur()
    } else if (evento.key === 'Escape' && digitado !== null) {
      // Só engole o Esc com digitação a desfazer: sem ela, ele segue e larga a seleção, como nos outros campos.
      evento.preventDefault()
      evento.stopPropagation()
      setDigitado(null)
    }
  }

  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {soLargura ? 'Largura' : 'Tamanho'}
        </label>
        <span className="lb-num lb-varios__quantos">{quantosMudam(soltos, quantos)}</span>
      </div>
      <div className="lb-rotation">
        <button type="button" className="lb-btn lb-rotation__step" disabled={parado} title="Diminuir 10%" onClick={() => onMudar(1 - PASSO_DO_TAMANHO)}>
          −10%
        </button>
        <div className="lb-inputgroup lb-rotation__value">
          <input
            id={id}
            className="lb-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={digitado?.texto ?? '100'}
            disabled={parado}
            title={`100% é ${soLargura ? 'a largura' : 'o tamanho'} de agora. Enter aplica.`}
            onFocus={(evento) => evento.target.select()}
            onChange={(evento) => setDigitado({ texto: evento.target.value, selection: useMapStore.getState().selection })}
            onKeyDown={aoTeclar}
            onBlur={aplicar}
          />
          <span className="lb-inputgroup__suffix">%</span>
        </div>
        <button type="button" className="lb-btn lb-rotation__step" disabled={parado} title="Aumentar 10%" onClick={() => onMudar(1 + PASSO_DO_TAMANHO)}>
          +10%
        </button>
      </div>
    </div>
  )
}

interface CadeadoProps {
  estado: CadeadoDosVarios
  travados: number
  quantos: number
  /** Quantos travados seguram a cor ou o tamanho; 0 = nenhum, ou não há o que segurar (só escadas). */
  seguram: number
  /** Fichas de jogador soltas entre os escolhidos: o interruptor não as trava. */
  jogadoresFora: number
  onMudar: (travado: boolean) => void
}

/**
 * O interruptor de três estados do cadeado, no molde do "Oculto para jogadores" em lote (`SelectionControls`): com uns
 * travados e outros não, o clique trava todos. O efeito roda a cada render porque o clique nativo zera o `indeterminate`
 * antes de o React devolver o `checked`. Só fichas de jogador escolhidas: fica a frase, sem o interruptor.
 */
function CadeadoDeTodos({ estado, travados, quantos, seguram, jogadoresFora, onMudar }: CadeadoProps) {
  const caixa = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (caixa.current !== null) caixa.current.indeterminate = estado === 'misturado'
  })
  return (
    <div className="lb-field">
      {quantos > 0 && (
        <label className="lb-switch">
          <span>
            Travados <span className="lb-num lb-varios__quantos">{`${travados} de ${quantos}`}</span>
          </span>
          <span className="lb-switch__track">
            <input ref={caixa} className="lb-switch__input" type="checkbox" checked={estado === 'todos'} onChange={() => onMudar(estado !== 'todos')} />
          </span>
        </label>
      )}
      {jogadoresFora > 0 && (
        <p className="lb-field__hint">
          {jogadoresFora === 1 ? '1 ficha de jogador não trava aqui: ela continua andando.' : `${jogadoresFora} fichas de jogador não travam aqui: elas continuam andando.`}
        </p>
      )}
      {seguram > 0 && (
        <p className="lb-field__hint" role="status">
          {seguram === 1 ? '1 travado: a cor e o tamanho dele não mudam.' : `${seguram} travados: a cor e o tamanho deles não mudam.`}
        </p>
      )}
    </div>
  )
}

interface CampoDaCorProps {
  resumo: ResumoDosVarios
  onCor: (cor: string | null) => void
  onMaterial: (cor: string) => void
}

/** A cor de todos: as amostras de material quando todos são móveis de material, a cor livre no resto. */
function CampoDaCor({ resumo, onCor, onMaterial }: CampoDaCorProps) {
  const id = useId()
  const parado = resumo.soltosComCor === 0
  const quantos = quantosMudam(resumo.soltosComCor, resumo.quantos)
  const { material, cor } = resumo
  if (material !== null) {
    return (
      <div className="lb-field lb-material">
        <div className="lb-material__cabeca">
          <span className="lb-label" id={id}>
            {material.lugar}
          </span>
          <span className="lb-material__escolhido">
            {material.marcado === null ? 'Misturado' : MATERIAIS[material.marcado].nome}
            {quantos !== null && <span className="lb-num lb-varios__quantos"> · {quantos}</span>}
          </span>
        </div>
        <AmostrasDeMaterial opcoes={material.opcoes} marcado={material.marcado} disabled={parado} aria-labelledby={id} onEscolher={(escolhido) => onMaterial(corDoMaterial(escolhido))} />
      </div>
    )
  }
  const dicaId = `${id}-dica`
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          Cor
        </label>
        <div className="lb-varios__cor">
          <span className="lb-num lb-varios__quantos">{quantos ?? (cor === 'misturada' ? 'Misturada' : null)}</span>
          <CampoDeCorComPipeta
            id={id}
            value={cor === null || cor === 'misturada' ? AMOSTRA_NEUTRA : cor}
            onChange={onCor}
            disabled={parado}
            aria-describedby={resumo.temMaterial ? dicaId : undefined}
          />
        </div>
      </div>
      {resumo.temMaterial && (
        <p className="lb-field__hint" id={dicaId}>
          Nos móveis entra o material mais perto desta cor.
        </p>
      )}
      {resumo.temFabrica && cor !== null && (
        <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact lb-varios__padrao" disabled={parado} onClick={() => onCor(null)}>
          Cor padrão
        </button>
      )}
    </div>
  )
}

/** As fichas de jogador do mapa: a marcada, a ligada a um personagem de jogador e a que tem dono na sala. */
function useFichasDeJogador(): ReadonlySet<string> {
  const tokens = useMapStore((state) => state.map.tokens)
  const personagens = useAdventureStore(personagensAtivos)
  const posse = useDonosDasFichasStore((state) => state.posse)
  return useMemo(() => fichasDeJogadorNoMapa(tokens, personagens, posse), [tokens, personagens, posse])
}

/**
 * MUDAR VÁRIOS DE UMA VEZ (22/12/2026, item 26): a cor, o tamanho, o "Barra a passagem" e o cadeado de todos os escolhidos, um passo do Ctrl+Z por
 * mudança. A linha que nenhum aceita não aparece; a que não pega em todos diz em quantos pega. O travado
 * só aceita o cadeado (`lib/edicaoEmMassa/mudarVarios.ts`). Sem animação: é controle de toda hora.
 */
function MudarVarios() {
  const id = useId()
  const selection = useMapStore((state) => state.selection)
  const map = useMapStore((state) => state.map)
  const mudarCor = useMapStore((state) => state.mudarCorDosVarios)
  const mudarMaterial = useMapStore((state) => state.mudarMaterialDosVarios)
  const mudarPintura = useMapStore((state) => state.mudarPinturaDosVarios)
  const mudarTamanho = useMapStore((state) => state.mudarTamanhoDosVarios)
  const mudarBrilho = useMapStore((state) => state.mudarBrilhoDosVarios)
  const travar = useMapStore((state) => state.travarOsVarios)
  // O "Mudar em" vale para a seleção em que foi escolhido: outra seleção começa em Tudo.
  const [escolha, setEscolha] = useState<{ readonly selection: SelectionSet; readonly tipo: SelectionKind } | null>(null)
  const soDoTipo = escolha !== null && escolha.selection === selection ? escolha.tipo : undefined
  const tipos = useMemo(() => tiposEscolhidos(selection), [selection])
  const fichasDeJogador = useFichasDeJogador()
  const resumo = useMemo(
    () => resumoDosVarios(map, soDoTipo === undefined ? selection : selection.filter((item) => item.kind === soDoTipo), fichasDeJogador),
    [map, selection, soDoTipo, fichasDeJogador],
  )
  const objetos = useMemo(() => (soDoTipo === undefined || soDoTipo === 'prop' ? selection.filter((item) => item.kind === 'prop').map((item) => item.id) : []), [selection, soDoTipo])
  const { todos, fora } = useTravadosDoPiso(true)
  const comInterruptor = resumo.comCadeado + resumo.jogadoresFora > 0
  const { pintura, brilho } = resumo
  if (resumo.comCor + resumo.comTamanho === 0 && brilho === null && pintura === null && !comInterruptor) return null

  return (
    <section className="lb-section" aria-label="Mudar vários">
      <h2 className="lb-eyebrow">Mudar vários</h2>
      {tipos.length > 1 && (
        <div className="lb-field">
          <label className="lb-label" htmlFor={id}>
            Mudar em
          </label>
          <select
            id={id}
            className="lb-input"
            value={soDoTipo ?? ''}
            onChange={(evento) => {
              const achado = tipos.find(({ tipo }) => tipo === evento.target.value)
              setEscolha(achado === undefined ? null : { selection, tipo: achado.tipo })
            }}
          >
            <option value="">{`Tudo (${selection.length})`}</option>
            {tipos.map(({ tipo, nome, quantos }) => (
              <option key={tipo} value={tipo}>{`${nome} (${quantos})`}</option>
            ))}
          </select>
        </div>
      )}
      {resumo.comCor > 0 && <CampoDaCor resumo={resumo} onCor={(cor) => mudarCor(cor, soDoTipo)} onMaterial={(cor) => mudarMaterial(cor, soDoTipo)} />}
      {pintura !== null && (
        <PinturaDaPeca
          pintura={pintura.agora === 'misturada' ? null : pintura.agora}
          // Famílias misturadas: as cores prontas são as do primeiro escolhido, e valem para todos.
          paleta={paletaDoObjeto(pintura.primeiro)}
          desabilitada={pintura.soltos === 0}
          quantos={quantosMudam(pintura.soltos, resumo.quantos)}
          onEscolher={(nova, tinta) => {
            lembrarCorDoObjeto(nova, pintura.primeiro)
            mudarPintura(nova, soDoTipo, tinta)
          }}
        />
      )}
      {brilho !== null && (
        <div className="lb-field">
          <span className="lb-label">Brilho no fundo</span>
          <Segmentado<BrilhoEscolhido | 'misturado'> rotulo="Brilho no fundo" opcoes={BRILHOS} valor={brilho} aoEscolher={(novo) => mudarBrilho(novo === 'brasa' || novo === 'verde' ? novo : null)} />
        </div>
      )}
      {resumo.comTamanho > 0 && <CampoDoTamanho soLargura={resumo.soLargura} soltos={resumo.soltosComTamanho} quantos={resumo.quantos} onMudar={(fator) => mudarTamanho(fator, soDoTipo)} />}
      <BarraDeVarios ids={objetos} />
      {comInterruptor && (
        <CadeadoDeTodos
          estado={resumo.cadeado}
          travados={resumo.travados}
          quantos={resumo.comCadeado}
          seguram={resumo.comCor + resumo.comTamanho > 0 ? resumo.travados : 0}
          jogadoresFora={resumo.jogadoresFora}
          onMudar={(travado) => travar(travado, soDoTipo, fichasDeJogador)}
        />
      )}
      {fora > 0 && <DestravarTudo quantos={todos} />}
    </section>
  )
}

/** Com 2 ou mais escolhidos, "Mudar vários"; com um só, o cadeado dele. */
export function EdicaoEmMassa() {
  const varios = useMapStore((state) => state.selection.length > 1)
  return varios ? <MudarVarios /> : <CadeadoDoItem />
}
