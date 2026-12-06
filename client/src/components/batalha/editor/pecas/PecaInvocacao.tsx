import { useId, useState } from 'react'
import {
  CONDICOES_AO_NASCER_MAX,
  MOD_DO_DESVIO_MAX,
  NOME_CURTO_MAX,
  POR_USO_MAX,
  TECNICAS_DO_MOLDE_MAX,
  VEZES_DO_INVOCADO_MAX,
  VEZES_DO_ULTRA_MAX,
  CASAS_DO_INVOCADO_MAX,
  type CondicaoDaPeca,
  type DuracaoDoInvocado,
  type ForcaDoUltra,
  type MoldeDoInvocado,
  type NumeroDaInvocacao,
  type PecaInvocacao,
} from '../../../../lib/batalha/mecanica/pecas'
import { NOME_DO_SELO_MAX, type NumerosDoInvocado } from '../../../../lib/batalha/combate'
import { ficaNoMolde, previaDaInvocacao } from '../../../../lib/batalha/invocacao'
import { ABA_DAS_TECNICAS } from '../../../../lib/batalha/leituraDaFicha'
import type { Personagem } from '../../../../lib/personagem'
import { buildTokenPhotoData, fitsTokenPhotoSend, TOKEN_PHOTO_TOO_BIG_MESSAGE } from '../../../../lib/tokenPhoto'
import { SeletorDeCondicao } from '../../blocos/SeletorDeCondicao'
import { useNpcsDoMolde, type TecnicaDoMolde } from './bestiarioNoEditor'
import { Caixa, Escolher, Frase, Nota, Numero, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import { useCatalogoDoSeletor, type OpcaoDeCondicao } from './condicoesNoSeletor'
import type { PropsDaPeca } from './registro'
import { ATRIBUTOS_DAS_PECAS } from './vocabulario'

/**
 * INVOCAÇÃO (`corpoInvocacao` do protótipo; laboratório de mecânicas §3.1, L2): as frases da peça. Quem é (o nome e a
 * imagem do token), os números (vida e dano fixos ou por fórmula da ficha de quem invoca, quanto anda e o tamanho),
 * quantas, como age (o desvio sozinho e as condições ao nascer), quanto dura e o Ultra (a força, o nome, a imagem e o
 * tamanho próprios). Cada opção nova é uma chave opcional da peça: ausente = o de antes (§3.4), e o editor mostra o de
 * antes como ele roda ("anda N casas", Concentração no máximo 3).
 */

/** O que o motor lê da Concentração (`CARGA_MAX`): a peça de antes com 4 ou 5 (carga até 10) lê 3, e o editor mostra 3. */
const CARGA_NA_TELA_MAX = 3

/** As chaves opcionais da v8 (tirar uma = voltar ao de antes). */
type ChaveOpcional =
  | 'imagem'
  | 'tamanho'
  | 'porUso'
  | 'gastaCarga'
  | 'reage'
  | 'aoNascer'
  | 'someComODono'
  | 'ultraForca'
  | 'ultraNome'
  | 'ultraImagem'
  | 'ultraTamanho'
  | 'ultraTiraComuns'
  | 'ultraGastaCarga'
  | 'molde'
  | 'tecnicas'
  | 'comanda'
  | 'nasce'
  | 'dura'
  | 'porAtaque'
  | 'primeiroDano'

/** A peça sem a chave opcional. */
function sem(peca: PecaInvocacao, ...chaves: readonly ChaveOpcional[]): PecaInvocacao {
  const copia: PecaInvocacao = { ...peca }
  for (const chave of chaves) delete copia[chave]
  return copia
}

type ModoDoNumero = 'numero' | 'formula'

const MODOS_DO_NUMERO = [
  { valor: 'numero', rotulo: 'número' },
  { valor: 'formula', rotulo: 'fórmula' },
] as const satisfies readonly { valor: ModoDoNumero; rotulo: string }[]

/** A fórmula do número (o "por carga" mostra a da carga 0, a de sempre). */
function formulaDe(numero: NumeroDaInvocacao): string | null {
  if (typeof numero === 'number') return null
  const simples = 'porCarga' in numero ? numero.porCarga[0] : numero
  return 'formula' in simples ? simples.formula : String(simples.fixo)
}

/** Vida ou dano: o número fixo de antes, ou a fórmula da ficha de quem invoca ("Espírito x 5"), lida ao invocar. */
function NumeroOuFormula({ rotulo, valor, minimo, maximo, partida, onChange }: { rotulo: string; valor: NumeroDaInvocacao; minimo: number; maximo: number; partida: number; onChange: (valor: NumeroDaInvocacao) => void }) {
  const formula = formulaDe(valor)
  return (
    <>
      <Segmentos<ModoDoNumero> rotulo={`${rotulo}: como conta`} valor={formula === null ? 'numero' : 'formula'} opcoes={MODOS_DO_NUMERO} onChange={(modo) => onChange(modo === 'numero' ? partida : { formula: '' })} />
      {typeof valor === 'number' ? (
        <Numero rotulo={rotulo} valor={valor} minimo={minimo} maximo={maximo} onChange={onChange} />
      ) : (
        <TextoCurto rotulo={`${rotulo}: fórmula`} valor={formula ?? ''} maximo={200} largo placeholder="Espírito x 5" vazioVale onChange={(texto) => onChange({ formula: texto })} />
      )}
    </>
  )
}

/** A imagem do token: escolher um arquivo (reduzido como a foto do token que sai na rede) ou voltar à do cartão. */
function ImagemDoToken({ rotulo, valor, vazio, onChange }: { rotulo: string; valor: string | undefined; vazio: string; onChange: (imagem: string | undefined) => void }) {
  const id = useId()
  const [erro, setErro] = useState<string | null>(null)
  return (
    <>
      {valor !== undefined && <img className="lb-pc__imagem" src={valor} alt="" width={28} height={28} />}
      <label className="lb-ed__bt lb-ed__bt--p" htmlFor={id}>
        {valor === undefined ? 'Escolher imagem' : 'Trocar imagem'}
      </label>
      <input
        id={id}
        className="lb-sr-only"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        aria-label={rotulo}
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0]
          evento.target.value = ''
          if (arquivo === undefined) return
          buildTokenPhotoData(arquivo)
            .then((imagem) => {
              if (!fitsTokenPhotoSend(imagem)) throw new Error(TOKEN_PHOTO_TOO_BIG_MESSAGE)
              setErro(null)
              onChange(imagem)
            })
            .catch((falha: unknown) => setErro(falha instanceof Error ? falha.message : TOKEN_PHOTO_TOO_BIG_MESSAGE))
        }}
      />
      {valor === undefined ? <Texto>{vazio}</Texto> : <Tirar rotulo={`Tirar ${rotulo.toLowerCase()}`} onClick={() => onChange(undefined)} />}
      {erro !== null && <Nota>{erro}</Nota>}
    </>
  )
}

const TAMANHOS = [
  { valor: '1', rotulo: '1x1' },
  { valor: '2', rotulo: '2x2' },
  { valor: '3', rotulo: '3x3' },
] as const satisfies readonly { valor: '1' | '2' | '3'; rotulo: string }[]

const TAMANHOS_DO_ULTRA = [{ valor: 'comum', rotulo: 'o do comum' }, ...TAMANHOS] as const satisfies readonly { valor: 'comum' | '1' | '2' | '3'; rotulo: string }[]

type ModoDoDesvio = 'nao' | 'sozinho'
const MODOS_DO_DESVIO = [
  { valor: 'nao', rotulo: 'não reage' },
  { valor: 'sozinho', rotulo: 'sozinho, d20 + N' },
] as const satisfies readonly { valor: ModoDoDesvio; rotulo: string }[]

/** G1: de onde vem o N do desvio na peça com molde: o número da peça, ou o modificador de um atributo da ficha do molde. */
type OrigemDoN = 'peca' | 'molde'
const ORIGENS_DO_N = [
  { valor: 'peca', rotulo: 'número' },
  { valor: 'molde', rotulo: 'atributo do molde' },
] as const satisfies readonly { valor: OrigemDoN; rotulo: string }[]
/** O atributo que o "atributo do molde" começa marcado (o do desvio de quem esquiva). */
const ATRIBUTO_DO_DESVIO_DE_PARTIDA = 'agilidade'

type ModoDaForca = 'juntos' | 'vezes' | 'proprios'
const MODOS_DA_FORCA = [
  { valor: 'juntos', rotulo: 'os comuns juntos + 1' },
  { valor: 'vezes', rotulo: 'N vezes o comum' },
  { valor: 'proprios', rotulo: 'números próprios' },
] as const satisfies readonly { valor: ModoDaForca; rotulo: string }[]

function modoDaForca(forca: ForcaDoUltra | undefined): ModoDaForca {
  if (forca === undefined) return 'juntos'
  return 'vezes' in forca ? 'vezes' : 'proprios'
}

/** "Ao nascer, ganha": a condição do catálogo (a aura do totem, o estandarte), que vale enquanto ele estiver em campo. */
function CondicoesAoNascer({ peca, aoMudar }: { peca: PecaInvocacao; aoMudar: (peca: PecaInvocacao) => void }) {
  const catalogo = useCatalogoDoSeletor()
  const id = useId()
  const condicoes = peca.aoNascer ?? []
  const trocar = (novas: readonly CondicaoDaPeca[]) => aoMudar(novas.length === 0 ? sem(peca, 'aoNascer') : { ...peca, aoNascer: novas })
  return (
    <Frase sub>
      <Texto>Ao nascer, ganha</Texto>
      {condicoes.map((condicao, indice) => (
        <span key={`${condicao.nome}-${indice}`} className="lb-pc__grupo">
          <Texto forte>{condicao.nome}</Texto>
          <Tirar rotulo={`Tirar ${condicao.nome}`} onClick={() => trocar(condicoes.filter((_, outro) => outro !== indice))} />
        </span>
      ))}
      {condicoes.length < CONDICOES_AO_NASCER_MAX && (
        <>
          <span className="lb-sr-only" id={`${id}-rotulo`}>
            Condição ao nascer
          </span>
          {/* Pedido de 29/11: o seletor com as pastilhas (o do selo da técnica), no lugar do select. */}
          <SeletorDeCondicao
            id={id}
            rotuloId={`${id}-rotulo`}
            catalogo={catalogo}
            escolhida={undefined}
            propria={undefined}
            foraDaLista={condicoes.length === 0 ? 'nenhuma condição' : '+ condição'}
            classeDoCampo="lb-pc__sel"
            onEscolher={(opcao: OpcaoDeCondicao) => {
              if (opcao.nome.length > NOME_DO_SELO_MAX) return
              // O prazo é o tempo em campo (o selo nasce sem turnos); o número da peça só cumpre a forma da condição.
              trocar([...condicoes, { nome: opcao.nome, turnos: 1 }])
            }}
          />
        </>
      )}
      <Texto>(enquanto estiver em campo)</Texto>
    </Frase>
  )
}

type ModoDoMolde = 'simples' | 'bestiario' | 'copia'
const MODOS_DO_MOLDE = [
  { valor: 'simples', rotulo: 'criatura simples' },
  { valor: 'bestiario', rotulo: 'NPC do bestiário' },
  { valor: 'copia', rotulo: 'cópia de quem invoca' },
] as const satisfies readonly { valor: ModoDoMolde; rotulo: string }[]

function modoDoMolde(molde: MoldeDoInvocado | undefined): ModoDoMolde {
  if (molde === undefined) return 'simples'
  return 'copia' in molde ? 'copia' : 'bestiario'
}

type ModoDasTecnicas = 'todas' | 'estas'
const MODOS_DAS_TECNICAS = [
  { valor: 'todas', rotulo: 'todas as técnicas dela' },
  { valor: 'estas', rotulo: 'só estas' },
] as const satisfies readonly { valor: ModoDasTecnicas; rotulo: string }[]

/** As técnicas da ficha aberta (a de quem invoca) que a cópia pode levar: nunca outra invocação. */
function tecnicasDaFicha(personagem: Pick<Personagem, 'abas'> | undefined): TecnicaDoMolde[] {
  return (personagem?.abas[ABA_DAS_TECNICAS] ?? []).filter(ficaNoMolde(undefined)).map((cartao) => ({ id: cartao.id, nome: cartao.nome.trim() || 'Técnica sem nome' }))
}

/**
 * "Molde [criatura simples, NPC do bestiário ou cópia de quem invoca] · Leva [todas as técnicas dela, ou só estas, até 3]"
 * (§3.1, frase 1). Os NPCs vêm do bestiário do app do mestre (`bestiarioDoApp.ts`); no site e no jogador da LAN a lista
 * é vazia, e o NPC que o mestre escolheu fica como está.
 */
function FraseDoMolde({ peca, aoMudar, personagem }: { peca: PecaInvocacao; aoMudar: (peca: PecaInvocacao) => void; personagem: Pick<Personagem, 'abas'> | undefined }) {
  const npcs = useNpcsDoMolde()
  const { molde } = peca
  const modo = modoDoMolde(molde)
  const idDoNpc = molde !== undefined && 'bestiario' in molde ? molde.bestiario : null
  const npc = idDoNpc === null ? undefined : npcs.find((candidato) => candidato.id === idDoNpc)
  const tecnicas = modo === 'copia' ? tecnicasDaFicha(personagem) : (npc?.tecnicas ?? [])
  const escolhidas = peca.tecnicas
  const trocarModo = (novo: ModoDoMolde) => {
    if (novo === 'simples') aoMudar(sem(peca, 'molde', 'tecnicas'))
    else if (novo === 'copia') aoMudar({ ...sem(peca, 'tecnicas'), molde: { copia: true } })
    else {
      // Sem NPC no bestiário (o site, o jogador): nada a escolher, fica como está.
      const primeiro = npcs[0]
      if (primeiro !== undefined) aoMudar({ ...sem(peca, 'tecnicas'), molde: { bestiario: primeiro.id } })
    }
  }
  const marcar = (id: string, marcado: boolean) => {
    const atuais = escolhidas ?? []
    if (marcado && atuais.length >= TECNICAS_DO_MOLDE_MAX) return
    aoMudar({ ...peca, tecnicas: marcado ? [...atuais, id] : atuais.filter((outra) => outra !== id) })
  }
  return (
    <>
      <Frase>
        <Texto>Molde:</Texto>
        <Segmentos<ModoDoMolde> rotulo="Molde" valor={modo} opcoes={MODOS_DO_MOLDE} onChange={trocarModo} />
        {modo === 'bestiario' &&
          (npcs.length === 0 ? (
            <Texto>(o NPC que o mestre escolheu)</Texto>
          ) : (
            <select className="lb-pc__sel" aria-label="NPC do molde" value={npc?.id ?? ''} onChange={(evento) => evento.target.value !== '' && aoMudar({ ...sem(peca, 'tecnicas'), molde: { bestiario: evento.target.value } })}>
              {npc === undefined && <option value="">(o NPC saiu do bestiário)</option>}
              {npcs.map((candidato) => (
                <option key={candidato.id} value={candidato.id}>
                  {candidato.nome}
                </option>
              ))}
            </select>
          ))}
      </Frase>
      {modo !== 'simples' && (
        <Frase sub>
          <Texto>Leva</Texto>
          <Segmentos<ModoDasTecnicas> rotulo="Técnicas do molde" valor={escolhidas === undefined ? 'todas' : 'estas'} opcoes={MODOS_DAS_TECNICAS} onChange={(novo) => aoMudar(novo === 'todas' ? sem(peca, 'tecnicas') : { ...peca, tecnicas: [] })} />
          {escolhidas !== undefined && tecnicas.map((tecnica) => <Caixa key={tecnica.id} rotulo={tecnica.nome} marcado={escolhidas.includes(tecnica.id)} onChange={(marcado) => marcar(tecnica.id, marcado)} />)}
          {escolhidas !== undefined && <Texto>{`(até ${TECNICAS_DO_MOLDE_MAX}; nenhuma = só o Atacar com a arma da ficha)`}</Texto>}
          {escolhidas !== undefined && tecnicas.length === 0 && <Nota>A ficha do molde não tem técnica para levar (outra invocação não entra).</Nota>}
        </Frase>
      )}
    </>
  )
}

type QuemComanda = 'mestre' | 'dono'
const QUEM_COMANDA = [
  { valor: 'mestre', rotulo: 'o mestre' },
  { valor: 'dono', rotulo: 'o dono' },
] as const satisfies readonly { valor: QuemComanda; rotulo: string }[]

type OndeNasce = 'clique' | 'colado'
const ONDE_NASCE = [
  { valor: 'clique', rotulo: 'onde o mestre clicar' },
  { valor: 'colado', rotulo: 'colado no dono' },
] as const satisfies readonly { valor: OndeNasce; rotulo: string }[]

type ModoDaDuracao = 'fim' | 'vezes' | 'ligada' | 'forma'
const MODOS_DA_DURACAO = [
  { valor: 'fim', rotulo: 'até o fim da batalha' },
  { valor: 'vezes', rotulo: 'N vezes do dono' },
  { valor: 'ligada', rotulo: 'enquanto a técnica estiver ligada' },
  // M3 (D4): só com a peça Transformação na mesma mecânica (o portão do uso diz o motivo).
  { valor: 'forma', rotulo: 'enquanto a forma estiver ligada' },
] as const satisfies readonly { valor: ModoDaDuracao; rotulo: string }[]

function modoDaDuracao(dura: DuracaoDoInvocado | undefined): ModoDaDuracao {
  if (dura === undefined) return 'fim'
  return dura === 'ligada' || dura === 'forma' ? dura : 'vezes'
}

/** M3 (D4): troca a duração; o "a cada ataque" só fica com o "enquanto a forma". */
function comADuracao(peca: PecaInvocacao, modo: ModoDaDuracao): PecaInvocacao {
  const semPorAtaque = modo === 'forma' ? peca : sem(peca, 'porAtaque')
  if (modo === 'fim') return sem(semPorAtaque, 'dura')
  return modo === 'vezes' ? { ...semPorAtaque, dura: { vezes: 3 } } : { ...semPorAtaque, dura: modo }
}

/** "Dura [até o fim, N vezes do dono, ou enquanto ligada] · ou até a vida acabar · [ ] some quando o dono cai" (§3.1, frase 5). */
function FraseDeQuantoDura({ peca, aoMudar }: { peca: PecaInvocacao; aoMudar: (peca: PecaInvocacao) => void }) {
  const { dura } = peca
  return (
    <Frase>
      <Texto>Dura</Texto>
      <Segmentos<ModoDaDuracao> rotulo="Quanto dura" valor={modoDaDuracao(dura)} opcoes={MODOS_DA_DURACAO} onChange={(novo) => aoMudar(comADuracao(peca, novo))} />
      {dura !== undefined && dura !== 'ligada' && dura !== 'forma' && (
        <>
          <Numero rotulo="Quantas vezes do dono" valor={dura.vezes} minimo={1} maximo={VEZES_DO_INVOCADO_MAX} onChange={(vezes) => aoMudar({ ...peca, dura: { vezes } })} />
          <Texto>{dura.vezes === 1 ? 'vez do dono depois da vez em que nasceu' : 'vezes do dono depois da vez em que nasceu'}</Texto>
        </>
      )}
      {dura === 'ligada' && <Texto>(só na técnica "Ligar e manter": sai quando ela para)</Texto>}
      {dura === 'forma' && (
        <>
          <Texto>(só com a peça Transformação: todos somem quando a forma acaba)</Texto>
          <Caixa rotulo="chama um a cada ataque com a forma ligada (até o máximo)" marcado={peca.porAtaque === true} onChange={(marcado) => aoMudar(marcado ? { ...peca, porAtaque: true } : sem(peca, 'porAtaque'))} />
        </>
      )}
      <Texto>· ou até a vida acabar ·</Texto>
      <Caixa rotulo="some quando o dono cai" marcado={peca.someComODono === true} onChange={(some) => aoMudar(some ? { ...peca, someComODono: true } : sem(peca, 'someComODono'))} />
    </Frase>
  )
}

/** As frases do Ultra (§3.1, frase 6). */
function FrasesDoUltra({ peca, aoMudar }: { peca: PecaInvocacao; aoMudar: (peca: PecaInvocacao) => void }) {
  const forca = peca.ultraForca
  const modo = modoDaForca(forca)
  const tamanho = peca.ultraTamanho === undefined ? 'comum' : peca.ultraTamanho === 3 ? '3' : peca.ultraTamanho === 2 ? '2' : '1'
  return (
    <>
      <Frase sub>
        <Texto>O Ultra exige Concentração</Texto>
        <Numero rotulo="Carga do Ultra" valor={Math.min(CARGA_NA_TELA_MAX, peca.carga)} minimo={1} maximo={CARGA_NA_TELA_MAX} onChange={(carga) => aoMudar({ ...peca, carga })} />
        <Caixa rotulo="gasta toda" marcado={peca.ultraGastaCarga !== false} onChange={(gasta) => aoMudar(gasta ? sem(peca, 'ultraGastaCarga') : { ...peca, ultraGastaCarga: false })} />
        <Texto>· no máximo 1</Texto>
      </Frase>
      <Frase sub>
        <Texto>Força:</Texto>
        <Segmentos<ModoDaForca>
          rotulo="Força do Ultra"
          valor={modo}
          opcoes={MODOS_DA_FORCA}
          onChange={(novo) => aoMudar(novo === 'juntos' ? sem(peca, 'ultraForca') : novo === 'vezes' ? { ...peca, ultraForca: { vezes: 3 } } : { ...peca, ultraForca: { vida: typeof peca.vida === 'number' ? Math.min(999, peca.vida * 3) : 300, dano: typeof peca.dano === 'number' ? Math.min(300, peca.dano * 3) : 90, casas: peca.casas } })}
        />
        {forca !== undefined && 'vezes' in forca && (
          <>
            <Numero rotulo="Quantas vezes o comum" valor={forca.vezes} minimo={2} maximo={VEZES_DO_ULTRA_MAX} onChange={(vezes) => aoMudar({ ...peca, ultraForca: { vezes } })} />
            <Texto>vezes a vida e o dano do comum</Texto>
          </>
        )}
      </Frase>
      {forca !== undefined && !('vezes' in forca) && (
        <Frase sub>
          <Texto>com</Texto>
          <NumeroOuFormula rotulo="Vida do Ultra" valor={forca.vida} minimo={1} maximo={999} partida={300} onChange={(vida) => aoMudar({ ...peca, ultraForca: { ...forca, vida } })} />
          <Texto>de vida e</Texto>
          <NumeroOuFormula rotulo="Dano do Ultra" valor={forca.dano} minimo={0} maximo={300} partida={90} onChange={(dano) => aoMudar({ ...peca, ultraForca: { ...forca, dano } })} />
          <Texto>de dano; anda</Texto>
          <Numero rotulo="Quanto o Ultra anda" valor={forca.casas} minimo={0} maximo={CASAS_DO_INVOCADO_MAX} onChange={(casas) => aoMudar({ ...peca, ultraForca: { ...forca, casas } })} />
          <Texto>{forca.casas === 1 ? 'casa' : 'casas'}</Texto>
        </Frase>
      )}
      <Frase sub>
        <Texto>Chama</Texto>
        <TextoCurto rotulo="Nome do Ultra" valor={peca.ultraNome ?? ''} maximo={NOME_CURTO_MAX} placeholder={`Ultra ${peca.nome}`} vazioVale onChange={(nome) => aoMudar(nome.trim() === '' ? sem(peca, 'ultraNome') : { ...peca, ultraNome: nome })} />
        <Texto>· imagem</Texto>
        <ImagemDoToken rotulo="Imagem do Ultra" valor={peca.ultraImagem} vazio="(a do comum)" onChange={(imagem) => aoMudar(imagem === undefined ? sem(peca, 'ultraImagem') : { ...peca, ultraImagem: imagem })} />
        <Texto>· ocupa</Texto>
        <Segmentos<'comum' | '1' | '2' | '3'> rotulo="Tamanho do Ultra" valor={tamanho} opcoes={TAMANHOS_DO_ULTRA} onChange={(lado) => aoMudar(lado === 'comum' ? sem(peca, 'ultraTamanho') : { ...peca, ultraTamanho: lado === '3' ? 3 : lado === '2' ? 2 : 1 })} />
      </Frase>
      <Frase sub>
        <Caixa rotulo="ao entrar, os comuns saem" marcado={peca.ultraTiraComuns !== false} onChange={(tira) => aoMudar(tira ? sem(peca, 'ultraTiraComuns') : { ...peca, ultraTiraComuns: false })} />
      </Frase>
    </>
  )
}

/** "150 de vida e 50 de dano": os números da prévia; `null` = a fórmula não fecha na ficha aberta. */
function textoDaPrevia(numeros: NumerosDoInvocado | null): string {
  return numeros === null ? 'a fórmula não fecha nesta ficha' : `${numeros.hp} de vida, ${numeros.dano} de dano`
}

export function PecaInvocacao({ peca, aoMudar, arredores }: PropsDaPeca<'invocacao'>) {
  // §3.1: ao lado dos números com fórmula, o resultado na ficha aberta; o Ultra sempre (ele sai da conta do comum).
  const ficha = arredores?.fichaAberta
  const previa = ficha === undefined ? null : previaDaInvocacao(peca, { personagem: ficha.personagem, sistema: ficha.sistema, carga: 0 })
  const comFormula = typeof peca.vida !== 'number' || typeof peca.dano !== 'number'
  const tamanho = peca.tamanho === 3 ? '3' : peca.tamanho === 2 ? '2' : '1'
  const desvio: ModoDoDesvio = peca.reage === undefined ? 'nao' : 'sozinho'
  const { reage } = peca
  return (
    <>
      <Frase>
        <Texto forte>Chama</Texto>
        <TextoCurto rotulo="Nome da criatura" valor={peca.nome} maximo={NOME_CURTO_MAX} placeholder="Lobo" onChange={(nome) => aoMudar({ ...peca, nome })} />
        <Texto>· imagem do token</Texto>
        <ImagemDoToken rotulo="Imagem do token" valor={peca.imagem} vazio="(a do cartão)" onChange={(imagem) => aoMudar(imagem === undefined ? sem(peca, 'imagem') : { ...peca, imagem })} />
      </Frase>
      <FraseDoMolde peca={peca} aoMudar={aoMudar} personagem={ficha?.personagem ?? arredores?.personagem} />
      <Frase>
        <Texto>com</Texto>
        <NumeroOuFormula rotulo="Vida" valor={peca.vida} minimo={1} maximo={999} partida={80} onChange={(vida) => aoMudar({ ...peca, vida })} />
        <Texto>de vida e</Texto>
        <NumeroOuFormula rotulo="Dano" valor={peca.dano} minimo={0} maximo={300} partida={20} onChange={(dano) => aoMudar({ ...peca, dano })} />
        <Texto>{peca.molde === undefined ? 'de dano · anda' : 'de dano (o Golpe; 0 = só as técnicas do molde) · anda'}</Texto>
        <Numero rotulo="Quanto anda" valor={peca.casas} minimo={0} maximo={CASAS_DO_INVOCADO_MAX} onChange={(casas) => aoMudar({ ...peca, casas })} />
        <Texto>{peca.casas === 0 ? 'casas (fica parado)' : peca.casas === 1 ? 'casa' : 'casas'} · ocupa</Texto>
        <Segmentos<'1' | '2' | '3'> rotulo="Tamanho do token" valor={tamanho} opcoes={TAMANHOS} onChange={(lado) => aoMudar(lado === '1' ? sem(peca, 'tamanho') : { ...peca, tamanho: lado === '3' ? 3 : 2 })} />
        {previa !== null && comFormula && ficha !== undefined && <Nota>{`Na ficha de ${ficha.personagem.nome}: ${textoDaPrevia(previa.comum)}`}</Nota>}
      </Frase>
      {/* M3b (D4): o dano do 1º golpe de cada um (o Lobo da Caçada: a Percepção de quem invoca); desligado = o de antes. */}
      <Frase sub>
        <Caixa rotulo="O 1º golpe de cada um dá outro dano" marcado={peca.primeiroDano !== undefined} onChange={(marcado) => aoMudar(marcado ? { ...peca, primeiroDano: peca.dano } : sem(peca, 'primeiroDano'))} />
        {peca.primeiroDano !== undefined && (
          <>
            <NumeroOuFormula rotulo="Dano do 1º golpe" valor={peca.primeiroDano} minimo={0} maximo={300} partida={20} onChange={(primeiroDano) => aoMudar({ ...peca, primeiroDano })} />
            <Texto>no 1º golpe; depois, o dano de cima</Texto>
          </>
        )}
      </Frase>
      <Frase>
        <Texto>Nascem</Texto>
        <Numero rotulo="Quantas nascem por uso" valor={peca.porUso ?? 1} minimo={1} maximo={POR_USO_MAX} onChange={(porUso) => aoMudar(porUso <= 1 ? sem(peca, 'porUso') : { ...peca, porUso })} />
        <Texto>por uso · no máximo</Texto>
        <Numero rotulo="Quantas ao mesmo tempo" valor={peca.max} minimo={1} maximo={6} onChange={(max) => aoMudar({ ...peca, max })} />
        <Texto>ao mesmo tempo · exige Concentração</Texto>
        <Numero rotulo="Concentração" valor={Math.min(CARGA_NA_TELA_MAX, peca.concentracao)} minimo={0} maximo={CARGA_NA_TELA_MAX} onChange={(concentracao) => aoMudar({ ...peca, concentracao })} />
        {peca.concentracao > 0 ? <Caixa rotulo="gasta toda" marcado={peca.gastaCarga !== false} onChange={(gasta) => aoMudar(gasta ? sem(peca, 'gastaCarga') : { ...peca, gastaCarga: false })} /> : <Texto>(0 = não usa)</Texto>}
      </Frase>
      <Frase>
        <Texto>Desvia:</Texto>
        <Segmentos<ModoDoDesvio> rotulo="Como desvia" valor={desvio} opcoes={MODOS_DO_DESVIO} onChange={(modo) => aoMudar(modo === 'nao' ? sem(peca, 'reage') : { ...peca, reage: { mod: 5 } })} />
        {reage !== undefined && (
          <>
            <Texto>d20 +</Texto>
            {/* G1: com molde, o N pode ser o modificador de um atributo da ficha do molde (lido no Colocar); sem molde, o número. */}
            {peca.molde !== undefined && (
              <Segmentos<OrigemDoN>
                rotulo="De onde vem o N"
                valor={reage.atributo === undefined ? 'peca' : 'molde'}
                opcoes={ORIGENS_DO_N}
                onChange={(origem) => aoMudar({ ...peca, reage: origem === 'molde' ? { mod: reage.mod, atributo: reage.atributo ?? ATRIBUTO_DO_DESVIO_DE_PARTIDA } : { mod: reage.mod } })}
              />
            )}
            {peca.molde !== undefined && reage.atributo !== undefined ? (
              <Escolher rotulo="O atributo do molde no desvio" valor={reage.atributo} opcoes={ATRIBUTOS_DAS_PECAS} onChange={(atributo) => aoMudar({ ...peca, reage: { mod: reage.mod, atributo } })} />
            ) : (
              <Numero rotulo="O N do d20 + N" valor={reage.mod} minimo={-MOD_DO_DESVIO_MAX} maximo={MOD_DO_DESVIO_MAX} onChange={(mod) => aoMudar({ ...peca, reage: { ...reage, mod } })} />
            )}
          </>
        )}
      </Frase>
      <Frase>
        <Texto>Quem comanda:</Texto>
        <Segmentos<QuemComanda> rotulo="Quem comanda" valor={peca.comanda === 'dono' ? 'dono' : 'mestre'} opcoes={QUEM_COMANDA} onChange={(quem) => aoMudar(quem === 'dono' ? { ...peca, comanda: 'dono' } : sem(peca, 'comanda'))} />
        <Texto>· nasce</Texto>
        <Segmentos<OndeNasce> rotulo="Onde nasce" valor={peca.nasce === 'colado' ? 'colado' : 'clique'} opcoes={ONDE_NASCE} onChange={(onde) => aoMudar(onde === 'colado' ? { ...peca, nasce: 'colado' } : sem(peca, 'nasce'))} />
      </Frase>
      <CondicoesAoNascer peca={peca} aoMudar={aoMudar} />
      <FraseDeQuantoDura peca={peca} aoMudar={aoMudar} />
      <Frase>
        <Caixa rotulo="Tem Ultra" marcado={peca.ultra} onChange={(ultra) => aoMudar({ ...peca, ultra })} />
      </Frase>
      {peca.ultra && <FrasesDoUltra peca={peca} aoMudar={aoMudar} />}
      {peca.ultra && previa !== null && (
        <Frase sub>
          <Nota>{`Ultra: ${textoDaPrevia(previa.ultra)}`}</Nota>
        </Frase>
      )}
    </>
  )
}
