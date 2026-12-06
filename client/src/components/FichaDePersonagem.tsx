import { useId, useState, type ReactNode } from 'react'
import type { Ajuste } from '../lib/ajusteDaFicha'
import type { Caracteristica } from '../lib/caracteristicas/tipos'
import { CaracteristicasDaFicha } from './caracteristicas/CaracteristicasDaFicha'
import { PaginaDaCaracteristica } from './caracteristicas/PaginaDaCaracteristica'
import type { Personagem, TipoDePersonagem } from '../lib/personagem'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import type { CarriedItem } from '../types/map'
import { HistoricoDaFicha } from './AjusteRapido'
import { CampoQueColaImagem } from './CampoQueColaImagem'
import type { LivroDaFicha } from './EscolherDoLivro'
import type { QuemEditaAMecanica } from './batalha/MecanicaDaTecnica'
import { FichaAbas } from './FichaAbas'
import type { AcoesDoPente } from './EquipamentoDaFicha'
import { ABA_DOS_ITENS } from '../lib/livros/coisaERegra'
import { ABA_DAS_ARMAS } from '../lib/batalha/leituraDaFicha'
import { ImagemOuIniciais } from './FichaPecas'
import { AtributosDaFicha, AtributosEditaveis, RecursosDaFicha, RecursosEditaveis } from './FichaNumeros'
import { CampoDeEtiquetas } from './SugestoesDeEtiqueta'
import './FichaDePersonagem.css'

/**
 * FICHA DE PERSONAGEM — o desenho de referência do usuário é a ficha do
 * projeto-rpg-v2 (CharacterSheet + StatBlock): as escolhas (raça, ofício) em
 * chips no topo; à esquerda o cartão do personagem com retrato, nome e o selo
 * JOGADOR/NPC, a descrição, os quadrinhos dos recursos e a lista de
 * atributos com o rank; à direita as abas de cartões.
 *
 * A mesma tela lê e edita (`editando`): o mestre vê a ficha como ela é e,
 * em edição, cada número e texto vira campo no mesmo lugar. Quem guarda o
 * rascunho e decide quando gravar é a janela (`FichaDePersonagemDialog`).
 */

export interface FichaDePersonagemProps {
  personagem: Personagem
  sistema: SistemaDeRpg
  editando: boolean
  onChange: (personagem: Personagem) => void
  /** Pede uma imagem ao disco (retrato e imagem do cartão); `null` = cancelou. */
  escolherImagem: () => Promise<string | null>
  /** Id do título com o nome: a janela se nomeia por ele. */
  tituloId?: string
  /** Jogador/NPC é decisão do mestre: a ficha do jogador edita sem o campo (`false`). Padrão: com. */
  tipoEditavel?: boolean
  /** O livro de regras que vem à parte, para o "Escolher do livro" do jogador; o mestre não passa (o sistema dele tem os catálogos). */
  livro?: LivroDaFicha
  /**
   * AJUSTE RÁPIDO (−/+ do HP, a Força, a transformação que liga), fora da
   * edição: vai na hora para quem passou, sem Salvar. Na edição não vale —
   * lá tudo é campo e espera o Salvar. Ausente = a ficha só lê.
   */
  onAjustar?: (ajuste: Ajuste) => void
  /** Transformações, rodada 2 (rede-1): na ordem da batalha, a forma vai só pelo menu da batalha (`FichaAbas`, sem o "Ativar"). */
  formasPeloMenu?: boolean
  /**
   * O INVENTÁRIO do personagem (`InventarioDaFicha`: a mochila do token ligado
   * a ele), sob o bloco do personagem fora da edição. Quem olha monta: o mestre
   * e o jogador oferecem ações diferentes. Ausente = sem a seção.
   */
  inventario?: ReactNode
  /** A mochila do boneco quando ELE é o dono dela (antes da migração): a aba Itens conta esta e não troca o `inventario` pelo rascunho na edição (`FichaAbas`). */
  mochilaDoBoneco?: readonly CarriedItem[]
  /** Na edição: o que o Salvar vai deixar na mochila do dono, para a aba Itens contar e mostrar (`FichaAbas`). Ausente = a do rascunho. */
  mochilaDaEdicao?: readonly CarriedItem[]
  /** Construtor de mecânicas C2: quem monta a mecânica da técnica. O mestre grava; o dono propõe. Padrão: mestre. */
  quemEditaAMecanica?: QuemEditaAMecanica
  /**
   * HABILIDADE OCULTA (fatia C7): só a janela do mestre no app passa. Fora da
   * edição, o "Revelar" do cartão oculto grava na hora; na edição, o mestre
   * marca e desmarca "Esconder dos jogadores". Ausente = nem um nem outro.
   */
  onRevelar?: (cartaoId: string) => void
  /**
   * As fichas da mesma pasta (jogadores e NPCs), para o "Trazer de outra ficha"
   * das Habilidades em edição. Só o app do mestre passa. Ausente = sem o botão.
   */
  outrasFichas?: readonly Personagem[]
  /**
   * CARACTERÍSTICAS ESPECIAIS (Companion, Cegueira): só a janela do mestre
   * passa. Grava a lista nova na hora, fora da edição; o "+ Característica" e a
   * página de cada uma só existem com ele. Ausente = os chips só leem.
   */
  onCaracteristicas?: (lista: Caracteristica[]) => void
  /** Itens refeitos (E4b): o "Armas por batalha" da aba "Mochila e equipamento", gravado na hora. Só o mestre. Ausente = só lê. */
  onLimiteDeArmas?: (limite: number | null) => void
  /** O pente da arma equipada (Recarregar fora da batalha; do mestre, o ajuste à mão e o "Editar arma"). Ausente = só lê. */
  penteDoEquipado?: AcoesDoPente
}

export function FichaDePersonagem({
  personagem,
  sistema,
  editando,
  onChange,
  escolherImagem,
  tituloId,
  tipoEditavel = true,
  livro,
  onAjustar,
  formasPeloMenu,
  inventario,
  mochilaDoBoneco,
  mochilaDaEdicao,
  quemEditaAMecanica,
  onRevelar,
  outrasFichas,
  onCaracteristicas,
  onLimiteDeArmas,
  penteDoEquipado,
}: FichaDePersonagemProps) {
  const ajustar = editando ? undefined : onAjustar
  // Fase 5 (um inventário só): com a aba Itens no sistema, a mochila mora DENTRO dela; sem a aba, fica sob o bloco, como antes.
  // E4b: com Armas OU Itens, a mochila mora na aba "Mochila e equipamento" (FichaAbas), que troca as duas.
  const mochilaNaAba = sistema.abas.some((aba) => aba.id === ABA_DOS_ITENS || aba.id === ABA_DAS_ARMAS)
  // A característica aberta no lugar das abas (só o mestre abre; na edição, as abas voltam).
  const [aberta, setAberta] = useState<string | null>(null)
  const mudarCaracteristicas = editando ? undefined : onCaracteristicas
  // O "Recupera por turno" é um campo no bloco, sem página própria.
  const caracteristicaAberta = mudarCaracteristicas === undefined ? undefined : personagem.caracteristicas?.find((caracteristica) => caracteristica.id === aberta && caracteristica.tipo !== 'recuperacao')
  const voltarAsAbas = () => {
    const id = aberta
    setAberta(null)
    // O foco volta ao chip que abriu a página (NOTAS: "Esc volta às abas, com o foco no chip").
    if (id !== null) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-caracteristica="${CSS.escape(id)}"]`)?.focus())
  }
  return (
    <div className="lb-ficha">
      <div className="lb-ficha__lado">
        <EscolhasDoPersonagem personagem={personagem} sistema={sistema} editando={editando} onChange={onChange} />
        {editando ? (
          <BlocoEditavel personagem={personagem} sistema={sistema} onChange={onChange} escolherImagem={escolherImagem} tituloId={tituloId} tipoEditavel={tipoEditavel} />
        ) : (
          <BlocoLido personagem={personagem} sistema={sistema} tituloId={tituloId} onAjustar={ajustar} />
        )}
        <CaracteristicasDaFicha personagem={personagem} sistema={sistema} aberta={caracteristicaAberta === undefined ? null : aberta} onAbrir={setAberta} onMudar={mudarCaracteristicas} />
        {!editando && !mochilaNaAba && inventario}
      </div>
      <div className="lb-ficha__principal">
        {caracteristicaAberta !== undefined && mudarCaracteristicas !== undefined ? (
          <PaginaDaCaracteristica
            key={caracteristicaAberta.id}
            personagem={personagem}
            caracteristica={caracteristicaAberta}
            sistema={sistema}
            fichas={outrasFichas ?? []}
            onMudar={mudarCaracteristicas}
            onVoltar={voltarAsAbas}
          />
        ) : (
        <FichaAbas
          personagem={personagem}
          sistema={sistema}
          editando={editando}
          onChange={onChange}
          escolherImagem={escolherImagem}
          livro={livro}
          onAjustar={ajustar}
          formasPeloMenu={formasPeloMenu}
          quemEditaAMecanica={quemEditaAMecanica}
          onRevelar={onRevelar}
          outrasFichas={outrasFichas}
          inventario={inventario}
          mochilaDoBoneco={mochilaDoBoneco}
          mochilaDaEdicao={mochilaDaEdicao}
          onLimiteDeArmas={onLimiteDeArmas}
          penteDoEquipado={penteDoEquipado}
        />
        )}
      </div>
    </div>
  )
}

const TEXTO_DO_TIPO: Record<TipoDePersonagem, string> = { jogador: 'Jogador', npc: 'NPC' }

function SeloDoTipo({ tipo }: { tipo: TipoDePersonagem }) {
  return (
    <span className="lb-ficha__selo" data-tipo={tipo}>
      {TEXTO_DO_TIPO[tipo]}
    </span>
  )
}

/** Descrição longa (ficha importada traz parágrafos) abre em 3 linhas, com "Mostrar tudo". */
const DESCRICAO_CURTA_MAX = 160

function Descricao({ texto }: { texto: string }) {
  const [inteira, setInteira] = useState(false)
  const limpo = texto.trim()
  if (limpo.length === 0) return null
  const longa = limpo.length > DESCRICAO_CURTA_MAX || limpo.split('\n').length > 3
  return (
    <div className="lb-ficha__descricao-bloco">
      <p className="lb-ficha__descricao" data-cortada={longa && !inteira ? 'true' : undefined}>
        {limpo}
      </p>
      {longa && (
        <button type="button" className="lb-ficha__mais" aria-expanded={inteira} onClick={() => setInteira(!inteira)}>
          {inteira ? 'Mostrar menos' : 'Mostrar tudo'}
        </button>
      )}
    </div>
  )
}

function EscolhasDoPersonagem({ personagem, sistema, editando, onChange }: { personagem: Personagem; sistema: SistemaDeRpg; editando: boolean; onChange: (personagem: Personagem) => void }) {
  const idBase = useId()
  if (!editando) {
    const valores = sistema.escolhas.map((escolha) => ({ id: escolha.id, rotulo: escolha.rotulo, valor: (personagem.escolhas[escolha.id] ?? '').trim() })).filter((escolha) => escolha.valor.length > 0)
    if (valores.length === 0 && personagem.etiquetas.length === 0) return null
    return (
      <ul className="lb-ficha__chips" aria-label="Escolhas e etiquetas">
        {valores.map((escolha) => (
          <li key={escolha.id} className="lb-ficha__chip" title={escolha.rotulo}>
            {escolha.valor}
          </li>
        ))}
        {personagem.etiquetas.map((etiqueta) => (
          <li key={`etiqueta-${etiqueta}`} className="lb-ficha__chip lb-ficha__chip--etiqueta">
            {etiqueta}
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="lb-ficha__escolhas-edit">
      {sistema.escolhas.map((escolha) => {
        const atual = personagem.escolhas[escolha.id] ?? ''
        // Valor fora da lista (ficha importada: "Mink (Raposa)") continua escolhível: trocar o select não pode apagá-lo.
        const opcoes = atual.length > 0 && !escolha.opcoes.includes(atual) ? [...escolha.opcoes, atual] : escolha.opcoes
        return (
          <label key={escolha.id} className="lb-field" htmlFor={`${idBase}-${escolha.id}`}>
            <span className="lb-label">{escolha.rotulo}</span>
            <select
              id={`${idBase}-${escolha.id}`}
              className="lb-input"
              value={atual}
              onChange={(event) => onChange({ ...personagem, escolhas: { ...personagem.escolhas, [escolha.id]: event.target.value } })}
            >
              <option value="">— nenhuma</option>
              {opcoes.map((opcao) => (
                <option key={opcao} value={opcao}>
                  {opcao}
                </option>
              ))}
            </select>
          </label>
        )
      })}
      {/* Kit magnético (D5): o mesmo campo das etiquetas do item, com as do Acervo de sugestão. */}
      <CampoDeEtiquetas
        idBase={`${idBase}-etiquetas`}
        etiquetas={personagem.etiquetas}
        dica="O que a ficha é (Metálico, Voador). As regras «só em quem é…» leem daqui e dos itens equipados."
        onMudar={(etiquetas) => onChange({ ...personagem, etiquetas })}
      />
    </div>
  )
}

function Retrato({ personagem }: { personagem: Personagem }) {
  return <div className="lb-ficha__retrato"><ImagemOuIniciais imagem={personagem.retrato} nome={personagem.nome} alt={`Retrato de ${personagem.nome}`} /></div>
}

function BlocoLido({ personagem, sistema, tituloId, onAjustar }: { personagem: Personagem; sistema: SistemaDeRpg; tituloId?: string; onAjustar?: (ajuste: Ajuste) => void }) {
  return (
    <section className="lb-ficha__bloco" aria-label="Personagem">
      <Retrato personagem={personagem} />
      <div className="lb-ficha__identidade">
        <h2 id={tituloId} className="lb-ficha__nome">
          {personagem.nome}
        </h2>
        <SeloDoTipo tipo={personagem.tipo} />
      </div>
      <Descricao texto={personagem.descricao} />
      <RecursosDaFicha personagem={personagem} sistema={sistema} onAjustar={onAjustar} />
      <AtributosDaFicha personagem={personagem} sistema={sistema} onAjustar={onAjustar} />
      <HistoricoDaFicha historico={personagem.historico} />
    </section>
  )
}

interface BlocoEditavelProps {
  personagem: Personagem
  sistema: SistemaDeRpg
  onChange: (personagem: Personagem) => void
  escolherImagem: () => Promise<string | null>
  tituloId?: string
  tipoEditavel: boolean
}

function BlocoEditavel({ personagem, sistema, onChange, escolherImagem, tituloId, tipoEditavel }: BlocoEditavelProps) {
  const idBase = useId()
  const [erroDoRetrato, setErroDoRetrato] = useState<string | null>(null)
  const pedirRetrato = async () => {
    setErroDoRetrato(null)
    try {
      const retrato = await escolherImagem()
      if (retrato !== null) onChange({ ...personagem, retrato })
    } catch (erro) {
      setErroDoRetrato(erro instanceof Error ? erro.message : String(erro))
    }
  }
  return (
    <section className="lb-ficha__bloco lb-ficha__bloco--edit" aria-label="Personagem">
      <h2 id={tituloId} className="lb-sr-only">
        {personagem.nome}
      </h2>
      <CampoQueColaImagem
        className="lb-ficha__retrato-cola"
        rotulo={`Retrato de ${personagem.nome}: clique e cole com Ctrl+V`}
        onImagem={(retrato) => onChange({ ...personagem, retrato })}
        onAviso={setErroDoRetrato}
      >
        <Retrato personagem={personagem} />
        <div className="lb-ficha__retrato-acoes">
          <button type="button" className="lb-btn lb-btn--compact" onClick={() => void pedirRetrato()}>
            {personagem.retrato === null ? 'Escolher retrato…' : 'Trocar retrato…'}
          </button>
          {personagem.retrato !== null && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => onChange({ ...personagem, retrato: null })}>
              Tirar retrato
            </button>
          )}
        </div>
      </CampoQueColaImagem>
      {erroDoRetrato !== null && (
        <p className="lb-field__error" role="alert">
          {erroDoRetrato}
        </p>
      )}
      <label className="lb-field" htmlFor={`${idBase}-nome`}>
        <span className="lb-label">Nome</span>
        <input id={`${idBase}-nome`} className="lb-input" value={personagem.nome} onChange={(event) => onChange({ ...personagem, nome: event.target.value })} />
      </label>
      {tipoEditavel && (
        <label className="lb-field" htmlFor={`${idBase}-tipo`}>
          <span className="lb-label">Tipo</span>
          <select
            id={`${idBase}-tipo`}
            className="lb-input"
            value={personagem.tipo}
            onChange={(event) => onChange({ ...personagem, tipo: event.target.value === 'jogador' ? 'jogador' : 'npc' })}
          >
            <option value="jogador">Jogador</option>
            <option value="npc">NPC</option>
          </select>
        </label>
      )}
      <label className="lb-field" htmlFor={`${idBase}-descricao`}>
        <span className="lb-label">Descrição</span>
        <textarea
          id={`${idBase}-descricao`}
          className="lb-input lb-textarea"
          value={personagem.descricao}
          onChange={(event) => onChange({ ...personagem, descricao: event.target.value })}
        />
      </label>
      <RecursosEditaveis personagem={personagem} sistema={sistema} onChange={onChange} />
      <AtributosEditaveis personagem={personagem} sistema={sistema} onChange={onChange} />
    </section>
  )
}
