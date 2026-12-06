import { useId } from 'react'
import { DANO_MAX, NOME_DO_GOLPE_MAX, NOME_DO_SELO_MAX } from '../../../lib/batalha/combate'
import { centroDaArea, CURAS_NO_ALVO_MAX, DANO_CONTRA_O_SELO_MAX, EFEITOS_MAX, FORMULA_MAX, MAXIMO_DA_CURA, NOMES_QUE_TIRA_MAX, SELOS_NO_GOLPE_MAX, TEXTO_A_MAO_MAX, type Efeito, type Numero, type NumeroSimples, type Recurso } from '../../../lib/batalha/mecanica/modelo'
import { ehAjuda } from '../../../lib/batalha/mecanica/modelos'
import { CASAS_DO_INVOCADO_MAX } from '../../../lib/batalha/mecanica/pecas'
import { fraseDoEfeito } from '../../../lib/batalha/mecanica/resumo'
import { Bloco, CampoInteiro, Escolha, Marcar, numeroDoTexto, semEspaco, Texto, textoDoNumero, type BlocosProps, type Opcao } from './controles'
import { comLado, EscolhaDoLado } from './EscolhaDoLado'
import { PecasDoSelo, type SeloDaPeca } from './PecasDoSelo'
import { MOVER_DE_PARTIDA, PecasDoMover, type MoverDaPeca } from './PecasDoMover'
import { PecasDaZona, zonaDePartida, type ZonaDaPeca } from './PecasDaZona'

/**
 * O bloco 7 da mecânica: o que deixa. Fase 5 (SISTEMA.md §2 e §3): até 3
 * selos no mesmo golpe (um só em quem usa), a cura de HP, SP ou Escudo no
 * alvo e outra em quem usa, tirar as negativas, as positivas, todas ou pelo
 * nome (o antídoto), o roubo de vida e os lembretes à mão.
 */

type CuraDaPeca = Extract<Efeito, { tipo: 'cura' }>
type QuaisTira = 'negativos' | 'positivos' | 'todos' | 'nomes'

const RECURSOS_DA_CURA: readonly Opcao<Recurso>[] = [
  { valor: 'hp', rotulo: 'HP' },
  { valor: 'sp', rotulo: 'SP' },
  { valor: 'escudo', rotulo: 'Escudo' },
]

const QUAIS_TIRA: readonly Opcao<QuaisTira>[] = [
  { valor: 'negativos', rotulo: 'As negativas' },
  { valor: 'positivos', rotulo: 'As positivas' },
  { valor: 'todos', rotulo: 'Todas' },
  { valor: 'nomes', rotulo: 'Pelo nome' },
]

/** A ordem fixa dos efeitos (a ficha gravada sai sempre igual; os selos guardam a ordem entre eles). */
const ORDEM: readonly Efeito['tipo'][] = ['selo', 'cura', 'tirarSelos', 'dreno', 'reviver', 'mover', 'zona', 'foraDaVez', 'sobeDeParte', 'aMao']

type ForaDaPeca = Extract<Efeito, { tipo: 'foraDaVez' }>
type PodeForaDaVez = 'qualquer' | 'atacar' | 'tecnica'

const PODE_FORA_DA_VEZ: readonly Opcao<PodeForaDaVez>[] = [
  { valor: 'atacar', rotulo: 'Só Atacar' },
  { valor: 'tecnica', rotulo: 'Só uma técnica' },
  { valor: 'qualquer', rotulo: 'Qualquer (Atacar, Habilidade ou Mover)' },
]

/** L3 (FORA): o "Comando: Ataque!" de partida: o aliado ataca na hora, de graça (sem aliado, quem usa). */
function foraDaVezDePartida(noAliado: boolean): ForaDaPeca {
  return { tipo: 'foraDaVez', acao: 'atacar', deGraca: true, de: noAliado ? 'alvo' : 'quemUsa' }
}

/** L3 (FORA): quem age, o que pode (só Atacar, só a técnica X pelo nome, qualquer) e se é de graça. */
function PecasDoForaDaVez({ fora, noAliado, onChange }: { fora: ForaDaPeca; noAliado: boolean; onChange: (fora: ForaDaPeca) => void }) {
  const pode: PodeForaDaVez = typeof fora.acao === 'object' ? 'tecnica' : fora.acao
  const quem: readonly Opcao<ForaDaPeca['de']>[] = [
    { valor: 'alvo', rotulo: 'O alvo (o aliado ou a criatura)', bloqueio: noAliado ? null : 'Só com a técnica num aliado (bloco 4).' },
    { valor: 'quemUsa', rotulo: 'Quem usa' },
  ]
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo">
      <Escolha legenda="Quem age" opcoes={quem} valor={fora.de} onChange={(de) => onChange({ ...fora, de })} />
      <Escolha legenda="O que pode" opcoes={PODE_FORA_DA_VEZ} valor={pode} onChange={(nova) => onChange({ ...fora, acao: nova === 'tecnica' ? { tecnica: '' } : nova })} />
      {typeof fora.acao === 'object' && (
        <Texto rotulo="Nome da técnica (na ficha de quem age)" valor={fora.acao.tecnica} maximo={NOME_DO_GOLPE_MAX} placeholder="Ex.: Mordida" onChange={(tecnica) => onChange({ ...fora, acao: { tecnica } })} />
      )}
      <Marcar rotulo="De graça (sem pagar o custo)" marcado={fora.deGraca} onChange={(deGraca) => onChange({ ...fora, deGraca })} />
      <p className="lb-field__hint">Uma ação por golpe, na hora, sem gastar a vez; o golpe fora da vez não gera outro, e o Desfazer da linha tira a ação.</p>
    </div>
  )
}

/** Fase 6 (H14): a parte do HP máximo com que o caído volta, de partida. */
const REVIVER_DE_PARTIDA = 25

/** L6g (LAD): as casas por vez no bando de quem ergueu, de partida, ao marcar o "número fixo" (o comum de uma carta). */
const CASAS_NO_BANDO_DE_PARTIDA = 6

/** L6g (LAD): o reviver sem o `bando` (ausente = entra no bando de quem ergueu, andando o que a carta dele anda). */
function semOBando(reviver: Extract<Efeito, { tipo: 'reviver' }>): Extract<Efeito, { tipo: 'reviver' }> {
  return { tipo: 'reviver', volta: reviver.volta }
}

/** A parte do dano que volta em vida, de partida (o H17). */
const DRENO_DE_PARTIDA = 50

function textoDaCura(quanto: Numero, carga: 0 | 1 | 2 | 3): string {
  if ('porCarga' in quanto) return textoDoNumero(quanto.porCarga[carga])
  return carga === 0 ? textoDoNumero(quanto) : ''
}

/** A cura com o número de uma carga trocado (ou o número de sempre). */
function curaComTexto(cura: CuraDaPeca, carga: 0 | 1 | 2 | 3, texto: string): CuraDaPeca {
  const numero = numeroDoTexto(texto, DANO_MAX)
  if (!('porCarga' in cura.quanto)) return { ...cura, quanto: numero }
  const cargas: [NumeroSimples, NumeroSimples, NumeroSimples, NumeroSimples] = [...cura.quanto.porCarga]
  cargas[carga] = numero
  return { ...cura, quanto: { porCarga: cargas } }
}

/** Fase 7: a parte do máximo de partida (a Poção Suprema). */
const PARTE_DO_MAXIMO_DE_PARTIDA = 50

/** Fase 7 (itens): a cura pela parte do máximo do alvo, do recurso que ela recupera (o Escudo não tem máximo). */
function PecasDaParte({ cura, onChange }: { cura: CuraDaPeca; onChange: (cura: CuraDaPeca) => void }) {
  const { quanto } = cura
  const recurso = cura.recurso === 'escudo' ? null : cura.recurso
  if (recurso === null) return null
  return (
    <>
      <Marcar
        rotulo="Pela parte do máximo do alvo (%)"
        marcado={'porcento' in quanto}
        bloqueio={cura.em === 'quemUsa' ? 'Em quem usa, só número ou fórmula.' : null}
        onChange={(sim) => onChange({ ...cura, quanto: sim ? { porcento: PARTE_DO_MAXIMO_DE_PARTIDA, de: MAXIMO_DA_CURA[recurso], deQuem: 'alvo' } : { fixo: 100 } })}
      />
      {'porcento' in quanto && <CampoInteiro rotulo="Parte do máximo" valor={quanto.porcento} minimo={1} maximo={100} depois="%" onChange={(porcento) => onChange({ ...cura, quanto: { ...quanto, porcento } })} />}
    </>
  )
}

/** Uma cura (no alvo ou em quem usa): o recurso, quanto (com a Concentração, só no alvo) e a frase. */
function PecasDaCura({ cura, comConcentracao, onChange }: { cura: CuraDaPeca; comConcentracao: boolean; onChange: (cura: CuraDaPeca) => void }) {
  const { quanto } = cura
  // Fase 7: trocar o recurso de uma cura pela parte leva a parte junto (o SP pelo SP máximo); o Escudo volta a número.
  const trocarRecurso = (recurso: Recurso) => onChange({ ...cura, recurso, quanto: 'porcento' in quanto ? (recurso === 'escudo' ? { fixo: 100 } : { ...quanto, de: MAXIMO_DA_CURA[recurso] }) : quanto })
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo">
      <Escolha legenda="Recupera" opcoes={RECURSOS_DA_CURA} valor={cura.recurso} onChange={trocarRecurso} />
      <PecasDaParte cura={cura} onChange={onChange} />
      {'porcento' in quanto ? null : (
        <>
          <Texto rotulo={'porCarga' in quanto ? 'Sem carga' : 'Quanto'} valor={textoDaCura(quanto, 0)} maximo={FORMULA_MAX} placeholder="Ex.: 100 ou Espírito × 2" onChange={(texto) => onChange(curaComTexto(cura, 0, texto))} />
          {'porCarga' in quanto && ([1, 2, 3] as const).map((carga) => <Texto key={carga} rotulo={`Carga ${carga}`} valor={textoDaCura(quanto, carga)} maximo={FORMULA_MAX} onChange={(texto) => onChange(curaComTexto(cura, carga, texto))} />)}
        </>
      )}
      {comConcentracao && !('porcento' in quanto) && (
        <Marcar
          rotulo="Muda com a Concentração"
          marcado={'porCarga' in quanto}
          onChange={(sim) => {
            const zero = 'porCarga' in quanto ? quanto.porCarga[0] : quanto
            onChange({ ...cura, quanto: sim ? { porCarga: [zero, zero, zero, zero] } : zero })
          }}
        />
      )}
      {cura.recurso === 'escudo' && <p className="lb-field__hint">O Escudo soma por cima, sem teto: é a camada que o próximo golpe gasta primeiro.</p>}
    </div>
  )
}

/** P9 (migração das habilidades): o dreno no fim de cada vez de quem tem o selo (SP do alvo, SP e % do HP máximo de quem pôs). */
const DRENO_DO_SELO_DE_PARTIDA: NonNullable<SeloDaPeca['drenoNoFimDaVez']> = { alvoSp: 10, donoSp: 10, donoHpPorcento: 0 }
function DrenoDoSelo({ selo, onChange }: { selo: SeloDaPeca; onChange: (selo: SeloDaPeca) => void }) {
  const dreno = selo.drenoNoFimDaVez
  const trocar = (sim: boolean) => {
    const { drenoNoFimDaVez: _antes, ...sem } = selo
    onChange(sim ? { ...sem, drenoNoFimDaVez: DRENO_DO_SELO_DE_PARTIDA } : sem)
  }
  return (
    <div className="lb-mec__linha--recuo">
      <Marcar rotulo="Dreno no fim de cada vez de quem tem o selo" marcado={dreno !== undefined} onChange={trocar} />
      {dreno !== undefined && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <CampoInteiro rotulo="Quem tem o selo perde" valor={dreno.alvoSp} minimo={0} maximo={DANO_MAX} depois="SP" onChange={(alvoSp) => onChange({ ...selo, drenoNoFimDaVez: { ...dreno, alvoSp } })} />
          <CampoInteiro rotulo="Quem pôs ganha" valor={dreno.donoSp} minimo={0} maximo={DANO_MAX} depois="SP" onChange={(donoSp) => onChange({ ...selo, drenoNoFimDaVez: { ...dreno, donoSp } })} />
          <CampoInteiro rotulo="Quem pôs perde" valor={dreno.donoHpPorcento} minimo={0} maximo={100} depois="% do HP máximo" onChange={(donoHpPorcento) => onChange({ ...selo, drenoNoFimDaVez: { ...dreno, donoHpPorcento } })} />
        </div>
      )}
    </div>
  )
}

/** P11 (migração das habilidades): o dano a mais de todo golpe do dono em quem tem o selo da passiva (na opção principal). */
const REFORCO_DO_SELO_DE_PARTIDA = 20
const ROTULO_DO_REFORCO = 'Todo golpe do dono em quem tem o selo soma dano'
/** M4 (P11): o selo que a caixa do reforço cria junto na passiva sem selo (o Ativar o deixa no alvo até tirar). */
const SELO_DO_REFORCO: SeloDaPeca = { tipo: 'selo', nome: 'Visado', duracao: 'ateTirar', natureza: 'debuff', danoDoDonoContra: REFORCO_DO_SELO_DE_PARTIDA }
function ReforcoDoSelo({ selo, onChange }: { selo: SeloDaPeca; onChange: (selo: SeloDaPeca) => void }) {
  const reforco = selo.danoDoDonoContra
  const trocar = (sim: boolean) => {
    const { danoDoDonoContra: _antes, ...sem } = selo
    onChange(sim ? { ...sem, danoDoDonoContra: REFORCO_DO_SELO_DE_PARTIDA } : sem)
  }
  return (
    <div className="lb-mec__linha--recuo">
      <Marcar rotulo={ROTULO_DO_REFORCO} marcado={reforco !== undefined} onChange={trocar} />
      {reforco !== undefined && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <CampoInteiro rotulo="Dano a mais do dono" valor={reforco} minimo={1} maximo={DANO_CONTRA_O_SELO_MAX} depois="de dano" onChange={(danoDoDonoContra) => onChange({ ...selo, danoDoDonoContra })} />
        </div>
      )}
    </div>
  )
}

export function BlocoDosEfeitos({ mecanica, ficha, onChange }: Pick<BlocosProps, 'mecanica' | 'ficha' | 'onChange'>) {
  const listaId = useId()
  const { efeitos } = mecanica
  const ajuda = ehAjuda(mecanica.alvo.quem)
  const cheio = efeitos.length >= EFEITOS_MAX
  const trocarEfeitos = (novos: readonly Efeito[]) => onChange({ ...mecanica, efeitos: [...novos].sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo)) })
  /** Troca (ou tira, com `null`) o efeito que `achar` aponta; sem ele, põe no fim. */
  const trocarUm = (achar: (efeito: Efeito) => boolean, novo: Efeito | null) => {
    const indice = efeitos.findIndex(achar)
    if (indice < 0) {
      if (novo !== null) trocarEfeitos([...efeitos, novo])
      return
    }
    trocarEfeitos(novo === null ? efeitos.filter((_, j) => j !== indice) : efeitos.map((efeito, j) => (j === indice ? novo : efeito)))
  }
  const selos = efeitos.flatMap((efeito, indice) => (efeito.tipo === 'selo' ? [{ indice, selo: efeito }] : []))
  const curasNoAlvo = efeitos.filter((efeito): efeito is CuraDaPeca => efeito.tipo === 'cura' && efeito.em === undefined)
  const [curaNoAlvo, segundaCura] = curasNoAlvo
  const curaEmQuemUsa = efeitos.find((efeito): efeito is CuraDaPeca => efeito.tipo === 'cura' && efeito.em === 'quemUsa')
  const tira = efeitos.find((efeito) => efeito.tipo === 'tirarSelos')
  const dreno = efeitos.find((efeito) => efeito.tipo === 'dreno')
  const revive = efeitos.find((efeito) => efeito.tipo === 'reviver')
  const lembretes = efeitos.flatMap((efeito, indice) => (efeito.tipo === 'aMao' ? [{ indice, texto: efeito.texto }] : []))
  const mover = efeitos.find((efeito): efeito is MoverDaPeca => efeito.tipo === 'mover')
  const zona = efeitos.find((efeito): efeito is ZonaDaPeca => efeito.tipo === 'zona')
  const fora = efeitos.find((efeito): efeito is ForaDaPeca => efeito.tipo === 'foraDaVez')
  const noAliado = mecanica.alvo.quem === 'aliados'
  const { forma } = mecanica.alvo
  // Kit magnético (E4): a zona é a área da própria técnica (a leitura recusa sem área, `conferirZona`).
  const semArea = forma.tipo === 'um' || forma.tipo === 'varios' ? 'A zona é a área da técnica: escolha uma área (bloco 4).' : null
  // Fase 4: só no lugar da reação, o selo vai em quem atacou e a cura e o "tira selos" (efeitos da vez) não existem.
  const soReacao = mecanica.uso === 'reacao'
  const tambemReacao = mecanica.uso === 'ativaOuReacao'
  // L4 (EMQ): a cura e o tirar condições valem também no inimigo; só no lugar da reação não há em quem pegar.
  const semAjuda = soReacao ? 'Só no lugar da reação a técnica não roda na vez: o efeito não teria em quem pegar.' : null
  // L4 (EMQ): na técnica que pega todos (área ou vários), cada efeito escolhe o lado dele.
  const pegaTodos = mecanica.alvo.quem === 'todos'
  const daVez = soReacao ? 'Só no lugar da reação a técnica não roda na vez.' : null
  const cheioOu = (outro: string | null): string | null => outro ?? semEspaco(cheio, EFEITOS_MAX)
  const umEmQuemUsa = selos.some(({ selo }) => selo.em === 'quemUsa') ? 'Já há um selo em quem usa.' : null
  // P9: o selo com dreno no fim da vez fica sozinho na técnica (a leitura recusa o 2º: o motor drenaria uma vez por selo).
  const seloComDreno = selos.some(({ selo }) => selo.drenoNoFimDaVez !== undefined) ? 'O selo com dreno no fim da vez fica sozinho na técnica: com dois, drenaria duas vezes.' : null
  const emQuemPode = soReacao ? (['atacante'] as const) : tambemReacao ? (['alvo', 'quemUsa', 'atacante'] as const) : (['alvo', 'quemUsa'] as const)
  const seloNovo = (): SeloDaPeca => (soReacao ? { tipo: 'selo', nome: 'Marcado', duracao: 1, natureza: 'debuff', em: 'atacante' } : { tipo: 'selo', nome: ajuda ? 'Fortalecido' : 'Atordoado', duracao: 1, natureza: ajuda ? 'buff' : 'debuff' })
  const nomesQueTira = tira !== undefined && typeof tira.quais === 'object' ? tira.quais.nomes : null
  const frases = efeitos.map((efeito) => fraseDoEfeito(efeito, mecanica, ficha))
  return (
    <Bloco numero={7} titulo="O que deixa" frase={frases.length === 0 ? (mecanica.uso === 'passiva' ? 'Nada: a passiva não deixa selo.' : 'Nada além do dano.') : frases.join(' ')} abertoAoMontar={efeitos.length > 0}>
      {selos.map(({ indice, selo }, numero) => (
        <div key={indice} className="lb-mec__efeito">
          <div className="lb-mec__efeito-cab">
            <span className="lb-mec__legenda">{selos.length === 1 ? 'Selo' : `Selo ${numero + 1}`}</span>
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={`Tirar o selo ${selo.nome.trim() || numero + 1}`} onClick={() => trocarEfeitos(efeitos.filter((_, j) => j !== indice))}>
              Tirar
            </button>
          </div>
          <PecasDoSelo
            selo={selo}
            ajuda={ajuda && selo.em === undefined}
            emQuemPode={emQuemPode}
            bloqueioEmQuemUsa={umEmQuemUsa}
            listaId={listaId}
            ficha={ficha}
            onChange={(novo) => trocarEfeitos(efeitos.map((efeito, j) => (j === indice ? novo : efeito)))}
          />
          {/* P9 (migração das habilidades): o dreno no fim da vez de quem tem o selo; só no selo do alvo e na técnica de um selo só. */}
          {selo.em === undefined && (selos.length === 1 || selo.drenoNoFimDaVez !== undefined) && (
            <DrenoDoSelo selo={selo} onChange={(novo) => trocarEfeitos(efeitos.map((efeito, j) => (j === indice ? novo : efeito)))} />
          )}
          {/* P11 (migração das habilidades): na passiva, o selo do alvo reforça todo golpe do dono em quem o tem. */}
          {selo.em === undefined && mecanica.uso === 'passiva' && (
            <ReforcoDoSelo selo={selo} onChange={(novo) => trocarEfeitos(efeitos.map((efeito, j) => (j === indice ? novo : efeito)))} />
          )}
          {/* L4 (EMQ, nº 9b): o selo do alvo também escolhe o lado, como a cura e o tirar condições. */}
          {pegaTodos && selo.em === undefined && (
            <div className="lb-mec__linha lb-mec__linha--recuo">
              <EscolhaDoLado lado={selo.lado} onChange={(lado) => trocarEfeitos(efeitos.map((efeito, j) => (j === indice ? comLado(selo, lado) : efeito)))} />
            </div>
          )}
        </div>
      ))}
      <button
        type="button"
        className="lb-btn lb-btn--compact lb-mec__mais"
        disabled={selos.length >= SELOS_NO_GOLPE_MAX || cheio || seloComDreno !== null}
        title={selos.length >= SELOS_NO_GOLPE_MAX ? `Até ${SELOS_NO_GOLPE_MAX} selos no mesmo golpe` : cheio ? `Já tem ${EFEITOS_MAX} efeitos` : (seloComDreno ?? undefined)}
        onClick={() => trocarEfeitos([...efeitos, seloNovo()])}
      >
        {soReacao ? '+ Selo em quem atacou' : selos.length === 0 ? (ajuda ? '+ Dá um selo' : '+ Se acertar, deixa um selo') : '+ Outro selo'}
      </button>
      {/* M4 (P11): na passiva sem selo no alvo, a caixa do reforço já aparece e cria o selo junto (o nome e o tempo ficam no selo). */}
      {mecanica.uso === 'passiva' && !selos.some(({ selo }) => selo.em === undefined) && (
        <div className="lb-mec__linha--recuo">
          <Marcar rotulo={ROTULO_DO_REFORCO} marcado={false} bloqueio={semEspaco(cheio, EFEITOS_MAX)} onChange={(sim) => sim && trocarEfeitos([...efeitos, SELO_DO_REFORCO])} />
          <p className="lb-field__hint">Marcar põe o selo que o Ativar deixa no alvo, com o dano a mais; o nome e o tempo você muda no selo.</p>
        </div>
      )}
      <Marcar rotulo="Cura ou recupera (no alvo)" marcado={curaNoAlvo !== undefined} bloqueio={curaNoAlvo === undefined ? cheioOu(semAjuda) : null} onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'cura' && efeito.em === undefined, sim ? { tipo: 'cura', recurso: 'hp', quanto: { fixo: 100 }, emQuem: 'alvo' } : null)} />
      {curaNoAlvo !== undefined && <PecasDaCura cura={curaNoAlvo} comConcentracao onChange={(nova) => trocarUm((efeito) => efeito === curaNoAlvo, nova)} />}
      {curaNoAlvo !== undefined && pegaTodos && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <EscolhaDoLado lado={curaNoAlvo.lado} onChange={(lado) => trocarUm((efeito) => efeito === curaNoAlvo, comLado(curaNoAlvo, lado))} />
        </div>
      )}
      {/* Fase 7 (o Elixir): o mesmo alvo recupera também outro recurso (HP e SP), cada um uma vez. */}
      {curaNoAlvo !== undefined && curaNoAlvo.recurso !== 'escudo' && (
        <Marcar
          rotulo={`Também recupera ${curaNoAlvo.recurso === 'hp' ? 'SP' : 'HP'} (no alvo)`}
          marcado={segundaCura !== undefined}
          bloqueio={segundaCura === undefined ? cheioOu(curasNoAlvo.length >= CURAS_NO_ALVO_MAX ? 'Já há duas curas no alvo.' : null) : null}
          onChange={(sim) => trocarUm((efeito) => efeito === segundaCura, sim ? { tipo: 'cura', recurso: curaNoAlvo.recurso === 'hp' ? 'sp' : 'hp', quanto: { fixo: 50 }, emQuem: 'alvo' } : null)}
        />
      )}
      {segundaCura !== undefined && <PecasDaCura cura={segundaCura} comConcentracao={false} onChange={(nova) => trocarUm((efeito) => efeito === segundaCura, nova)} />}
      <Marcar rotulo="Quem usa também recupera" marcado={curaEmQuemUsa !== undefined} bloqueio={curaEmQuemUsa === undefined ? cheioOu(daVez) : null} onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'cura' && efeito.em === 'quemUsa', sim ? { tipo: 'cura', recurso: 'sp', quanto: { fixo: 10 }, emQuem: 'alvo', em: 'quemUsa' } : null)} />
      {curaEmQuemUsa !== undefined && <PecasDaCura cura={curaEmQuemUsa} comConcentracao={false} onChange={(nova) => trocarUm((efeito) => efeito.tipo === 'cura' && efeito.em === 'quemUsa', nova)} />}
      <Marcar rotulo="Tira selos" marcado={tira !== undefined} bloqueio={tira === undefined ? cheioOu(semAjuda) : null} onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'tirarSelos', sim ? { tipo: 'tirarSelos', quais: 'negativos' } : null)} />
      {tira !== undefined && tira.tipo === 'tirarSelos' && pegaTodos && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <EscolhaDoLado lado={tira.lado} onChange={(lado) => trocarUm((efeito) => efeito.tipo === 'tirarSelos', comLado(tira, lado))} />
        </div>
      )}
      {tira !== undefined && tira.tipo === 'tirarSelos' && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <Escolha<QuaisTira>
            legenda="Quais"
            opcoes={QUAIS_TIRA}
            valor={typeof tira.quais === 'object' ? 'nomes' : tira.quais}
            onChange={(quais) => trocarUm((efeito) => efeito.tipo === 'tirarSelos', { tipo: 'tirarSelos', quais: quais === 'nomes' ? { nomes: ['Envenenado'] } : quais })}
          />
          {nomesQueTira !== null && (
            <Texto
              rotulo={`Os nomes (até ${NOMES_QUE_TIRA_MAX}, separados por vírgula)`}
              valor={nomesQueTira.join(', ')}
              maximo={(NOME_DO_SELO_MAX + 2) * NOMES_QUE_TIRA_MAX}
              placeholder="Ex.: Envenenado"
              onChange={(texto) => trocarUm((efeito) => efeito.tipo === 'tirarSelos', { tipo: 'tirarSelos', quais: { nomes: texto.split(',').map((nome) => nome.trim()).filter((nome) => nome !== '').slice(0, NOMES_QUE_TIRA_MAX) } })}
            />
          )}
          {tira.quais !== 'negativos' && <p className="lb-field__hint">O contador, a marca, os ajustes do mestre e os selos das passivas nunca saem.</p>}
        </div>
      )}
      <Marcar
        rotulo="Rouba vida: quem usa recupera parte do dano que causar"
        marcado={dreno !== undefined}
        bloqueio={dreno === undefined ? cheioOu(mecanica.dano === undefined ? 'Precisa de dano (bloco 6).' : daVez) : null}
        onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'dreno', sim ? { tipo: 'dreno', recurso: 'hp', porcentoDoDano: DRENO_DE_PARTIDA } : null)}
      />
      {dreno !== undefined && dreno.tipo === 'dreno' && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <CampoInteiro rotulo="Recupera" valor={dreno.porcentoDoDano} minimo={1} maximo={100} depois="% do dano causado, em HP" onChange={(porcentoDoDano) => trocarUm((efeito) => efeito.tipo === 'dreno', { ...dreno, porcentoDoDano })} />
        </div>
      )}
      {/* Fase 6 (H14): reviver liga o alvo caído (um aliado escolhido); tirar volta ao alvo de pé. */}
      <Marcar
        rotulo="Revive: quem caiu (0 de vida) levanta"
        marcado={revive !== undefined}
        bloqueio={revive === undefined ? cheioOu(mecanica.alvo.quem !== 'aliados' ? 'Só num aliado (bloco 4).' : mecanica.dano !== undefined || curaNoAlvo !== undefined || tira !== undefined || dreno !== undefined ? 'Reviver não junta com dano, cura nem tirar condições.' : daVez) : null}
        onChange={(sim) => {
          const { estado: _antes, ...alvoDePe } = mecanica.alvo
          const forma = mecanica.alvo.forma.tipo === 'varios' ? mecanica.alvo.forma : { tipo: 'um' as const }
          const outros = efeitos.filter((efeito) => efeito.tipo !== 'reviver')
          const reviver: Efeito = { tipo: 'reviver', volta: { porcento: REVIVER_DE_PARTIDA, de: 'hpMaximo', deQuem: 'alvo' } }
          onChange(sim ? { ...mecanica, alvo: { ...alvoDePe, forma, estado: 'caido' }, efeitos: [...outros, reviver].sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo)) } : { ...mecanica, alvo: alvoDePe, efeitos: outros })
        }}
      />
      {revive !== undefined && revive.tipo === 'reviver' && 'porcento' in revive.volta && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <CampoInteiro rotulo="Levanta com" valor={revive.volta.porcento} minimo={1} maximo={100} depois="% do HP máximo dele" onChange={(porcento) => trocarUm((efeito) => efeito.tipo === 'reviver', { ...revive, volta: { porcento, de: 'hpMaximo', deQuem: 'alvo' } })} />
        </div>
      )}
      {/* L6g (LAD, decisão 17 (a)): com o "Luta por quem pôs" (o Erguer), o erguido entra no bando de quem ergueu; liga/desliga, com as casas. */}
      {revive !== undefined && revive.tipo === 'reviver' && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <Marcar
            rotulo='Entra no bando de quem ergueu (se a técnica põe o "Luta por quem pôs")'
            marcado={revive.bando !== false}
            onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'reviver', sim ? semOBando(revive) : { ...revive, bando: false })}
          />
          {revive.bando !== false && (
            <Marcar
              rotulo="Anda um número fixo de casas no bando (sem marcar: o que a carta dele anda)"
              marcado={revive.bando !== undefined}
              onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'reviver', sim ? { ...revive, bando: { casas: CASAS_NO_BANDO_DE_PARTIDA } } : semOBando(revive))}
            />
          )}
          {revive.bando !== undefined && revive.bando !== false && (
            <CampoInteiro rotulo="Anda" valor={revive.bando.casas} minimo={0} maximo={CASAS_DO_INVOCADO_MAX} depois="casas por vez no bando" onChange={(casas) => trocarUm((efeito) => efeito.tipo === 'reviver', { ...revive, bando: { casas } })} />
          )}
        </div>
      )}
      {/* Kit magnético (E3): puxa, empurra ou leva quem usa até o alvo (um por técnica). */}
      <Marcar
        rotulo="Move: puxa, empurra, quem usa anda ou recua, troca de lugar ou vai até a casa escolhida"
        marcado={mover !== undefined}
        bloqueio={mover === undefined ? cheioOu(soReacao ? daVez : null) : null}
        onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'mover', sim ? MOVER_DE_PARTIDA : null)}
      />
      {/* L7 (MOV): vale em aliado (o Resgate); o "a partir do centro" pede área, e a casa escolhida, a área "em volta de uma casa". */}
      {mover !== undefined && <PecasDoMover mover={mover} ficha={ficha} comArea={semArea === null} areaNumaCasa={centroDaArea(forma) === 'ponto'} onChange={(novo) => trocarUm((efeito) => efeito.tipo === 'mover', novo)} />}
      {/* Kit magnético (E4): a área fica no chão (ou anda com quem usa) por rodadas, com 1 ou 2 pegas (uma por técnica). */}
      <Marcar
        rotulo="Zona no chão: a área fica por rodadas"
        marcado={zona !== undefined}
        bloqueio={zona === undefined ? cheioOu(daVez ?? semArea) : null}
        onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'zona', sim ? zonaDePartida(ficha) : null)}
      />
      {zona !== undefined && <PecasDaZona zona={zona} ficha={ficha} longe={centroDaArea(forma) !== null} onChange={(nova) => trocarUm((efeito) => efeito.tipo === 'zona', nova)} />}
      {/* L3 do laboratório (FORA): o contra-ataque de hoje, generalizado (o "Comando: Ataque!" da Mira). No lugar da reação é o "revida" do Devolve. */}
      <Marcar
        rotulo="Age fora da vez: uma ação na hora, sem gastar a vez"
        marcado={fora !== undefined}
        bloqueio={fora === undefined ? cheioOu(soReacao ? 'No lugar da reação, use o "revida com um golpe" do Devolve o golpe.' : null) : null}
        onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'foraDaVez', sim ? foraDaVezDePartida(noAliado) : null)}
      />
      {fora !== undefined && <PecasDoForaDaVez fora={fora} noAliado={noAliado} onChange={(novo) => trocarUm((efeito) => efeito.tipo === 'foraDaVez', novo)} />}
      {/* Migração das habilidades (P4): a técnica da Parte da forma que liga a Parte seguinte (sem dano nem outro efeito, como a
          leitura confere em `conferirEfeitos`: a caixa apaga com o motivo em vez de o "não" vir só no Salvar). */}
      <Marcar
        rotulo="Sobe a Parte da forma: liga a Parte seguinte do grupo"
        marcado={efeitos.some((efeito) => efeito.tipo === 'sobeDeParte')}
        bloqueio={efeitos.some((efeito) => efeito.tipo === 'sobeDeParte') ? null : cheioOu(soReacao || mecanica.uso === 'passiva' ? 'Só na técnica usada na vez.' : mecanica.dano !== undefined ? 'Liga a Parte seguinte no lugar do golpe: tire o dano antes.' : efeitos.length > 0 ? 'Liga a Parte seguinte no lugar do golpe: não junta com outro efeito.' : null)}
        onChange={(sim) => trocarUm((efeito) => efeito.tipo === 'sobeDeParte', sim ? { tipo: 'sobeDeParte' } : null)}
      />
      <div className="lb-mec__lembretes">
        {lembretes.map((lembrete, numero) => (
          <div key={lembrete.indice} className="lb-mec__linha">
            <Texto
              rotulo={`Lembrete ${numero + 1}`}
              valor={lembrete.texto}
              maximo={TEXTO_A_MAO_MAX}
              placeholder="O que o app não faz e o mestre confere"
              onChange={(texto) => trocarEfeitos(efeitos.map((efeito, j) => (j === lembrete.indice ? { tipo: 'aMao', texto } : efeito)))}
            />
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={`Tirar o lembrete ${numero + 1}`} onClick={() => trocarEfeitos(efeitos.filter((_, j) => j !== lembrete.indice))}>
              ×
            </button>
          </div>
        ))}
        <button type="button" className="lb-btn lb-btn--compact lb-mec__mais" disabled={cheio} title={cheio ? `Já tem ${EFEITOS_MAX} efeitos` : undefined} onClick={() => trocarEfeitos([...efeitos, { tipo: 'aMao', texto: '' }])}>
          + Lembrete à mão
        </button>
        <p className="lb-field__hint">O lembrete não executa nada: aparece na mira e no registro para o mestre conferir.</p>
      </div>
    </Bloco>
  )
}
