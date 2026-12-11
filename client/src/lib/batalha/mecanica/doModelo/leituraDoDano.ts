import { DANO_MAX, NOME_DO_SELO_MAX } from '../../combate'
import { lerSoSe } from '../../requisitos/soSe'
import { type DanoDaMecanica, EXTRAS_MAX, type MultiplicadorExtra, SALTO_CASAS_MAX, type SaltoDoGolpe, SALTOS_MAX, type SegundoGolpeDaPeca, SOMA_DO_EXTRA_MAX, VEZES_MAX } from './tipos'
import { inteiro, LADOS_DO_EFEITO, lista, numeroSimples, porcentoDaBase, registro, soChaves, texto, torta, umDe } from './leitor'

/** A leitura do dano: os multiplicadores extras, o 2º golpe e o salto. */


function multiplicador(valor: unknown, indice: number): MultiplicadorExtra {
  const onde = `multiplicador ${indice + 1}`
  const peca = registro(valor, onde)
  soChaves(peca, ['nome', 'vezes', 'soSe', 'soma'], onde)
  const vezes = peca.vezes
  if (typeof vezes !== 'number' || !Number.isFinite(vezes) || vezes <= 0 || vezes > VEZES_MAX) torta(`${onde}: vezes de 0 a ${VEZES_MAX}`)
  const lido: MultiplicadorExtra = { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${onde} (nome)`), vezes }
  // L4 (SOS): o "só se" de cada alvo e o "soma +N".
  if (peca.soSe !== undefined) {
    const soSe = lerSoSe(peca.soSe, 'golpe')
    if (!soSe.ok) torta(`${onde}: ${soSe.motivo}`)
    lido.soSe = soSe.soSe
  }
  if (peca.soma !== undefined) lido.soma = inteiro(peca.soma, 1, SOMA_DO_EXTRA_MAX, `${onde} (soma)`)
  return lido
}

/** L4: o multiplicador extra com "só se" ou "soma +N" (só a versão 10 os entende). */
export function extraDaVersao10(extra: MultiplicadorExtra): boolean {
  return extra.soSe !== undefined || extra.soma !== undefined
}

export function dano(valor: unknown): DanoDaMecanica {
  const peca = registro(valor, 'dano')
  soChaves(peca, ['base', 'arma', 'perfurante', 'perfuracao', 'segundoGolpe', 'multiplicadores', 'lado'], 'dano', 'dano')
  const mult = registro(peca.multiplicadores ?? {}, 'multiplicadores')
  soChaves(mult, ['concentracao', 'surpresa', 'extra'], 'multiplicadores')
  const base = registro(peca.base, 'dano base')
  const lido: DanoDaMecanica = {
    base: 'porcento' in base ? porcentoDaBase(base) : numeroSimples(base, DANO_MAX, 'dano base'),
    multiplicadores: { concentracao: mult.concentracao !== false, surpresa: mult.surpresa !== false },
  }
  if (mult.extra !== undefined) lido.multiplicadores.extra = lista(mult.extra, EXTRAS_MAX, 'multiplicadores extras').map(multiplicador)
  if (peca.arma !== undefined) lido.arma = umDe(peca.arma, ['nenhuma', 'padrao', 'perguntar'] as const, 'arma')
  if (peca.lado !== undefined) lido.lado = umDe(peca.lado, LADOS_DO_EFEITO, 'dano (em quem)')
  if (peca.perfurante !== undefined) {
    if (typeof peca.perfurante !== 'boolean') torta('perfurante só aceita sim ou não')
    lido.perfurante = peca.perfurante
  }
  // Fase 5 (B13): "Perfurante 50%"; a parte que perfura só existe no golpe perfurante.
  if (peca.perfuracao !== undefined) {
    if (lido.perfurante === false) torta('perfuração parcial só no golpe perfurante')
    lido.perfuracao = inteiro(peca.perfuracao, 1, 99, 'a parte que vai direto ao HP (%)')
  }
  if (peca.segundoGolpe !== undefined) lido.segundoGolpe = segundoGolpeDaPeca(peca.segundoGolpe)
  return lido
}

/** Fase 5 (B17): a fração do 2º golpe, acima de 0 e até 1 (o inteiro do dano sai para baixo na hora). */
function segundoGolpeDaPeca(valor: unknown): SegundoGolpeDaPeca {
  const peca = registro(valor, '2º golpe')
  soChaves(peca, ['fracao', 'perfurante', 'salta'], '2º golpe')
  const { fracao } = peca
  if (typeof fracao !== 'number' || !Number.isFinite(fracao) || fracao <= 0 || fracao > 1) torta('2º golpe: a parte do dano vai de 0,01 a 1')
  if (peca.perfurante !== undefined && typeof peca.perfurante !== 'boolean') torta('2º golpe: perfurante só aceita sim ou não')
  const lido: SegundoGolpeDaPeca = { fracao, perfurante: peca.perfurante === true }
  if (peca.salta !== undefined) lido.salta = saltoDaPeca(peca.salta)
  return lido
}

/** L8 (SAL): o salto do 2º golpe, as casas e os saltos inteiros nos tetos; o "para se errar" só como sim. */
function saltoDaPeca(valor: unknown): SaltoDoGolpe {
  const peca = registro(valor, 'salto do 2º golpe')
  soChaves(peca, ['casas', 'saltos', 'paraSeErrar', 'escolhe'], 'salto do 2º golpe')
  const salto: SaltoDoGolpe = { casas: inteiro(peca.casas, 1, SALTO_CASAS_MAX, 'as casas do salto'), saltos: inteiro(peca.saltos, 1, SALTOS_MAX, 'os saltos') }
  if (peca.paraSeErrar !== undefined) {
    if (peca.paraSeErrar !== true) torta('salto do 2º golpe: "para se errar" só aceita sim')
    salto.paraSeErrar = true
  }
  if (peca.escolhe !== undefined) {
    if (peca.escolhe !== true) torta('salto do 2º golpe: "quem usa escolhe" só aceita sim')
    salto.escolhe = true
  }
  return salto
}
