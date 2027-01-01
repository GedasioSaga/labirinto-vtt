/**
 * CONFERIR UM REGISTRO QUE VEIO DE FORA: campo por campo, antes de ele entrar na mesa. Cada tabela diz aqui o que aceita em cada campo, e o
 * campo novo de `tipos.ts` que faltar nesta lista não compila. Pura.
 */
import { CHAOS, ESTILOS, OBRAS, PLANTAS, PONTES, TELHADOS, TRACADOS, ZONAS } from './catalogo'
import { MATERIAIS_GUARDADOS } from '../cidade/modelos'
import { LADOS, MAIS_LUGARES_NA_CASA, type AguaDaCidade, type Area, type Casa, type Muro, type Npc, type Obra, type Planta, type Registros, type Rua, type Tabela, type Zona } from './tipos'

/** Mais longe que isto, em casas da grade, não há mapa nenhum. */
const MAIOR_LUGAR = 20_000
/** O maior lado de uma casa e a maior largura de rua, muro e cais, em casas da grade. */
const MAIOR_LADO = 100
const MAIOR_ALTURA = 60
const [MAIOR_NOME, MAIOR_CHAVE] = [200, 60]
/** Num contorno só. Ele puxa dezenas; a margem de um mar de hoje tem centenas. */
const MAIS_PONTOS = 4000
const [MAIS_OFICIOS, MAIS_PESSOAS] = [200, 400]

type Confere = (v: unknown) => boolean
type Ficha = Readonly<Record<string, unknown>>
type Campos<R> = { readonly [K in keyof R]-?: Confere }

export const ehFicha = (v: unknown): v is Ficha => typeof v === 'object' && v !== null && !Array.isArray(v)
export const ehNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const entre = (de: number, ate: number): Confere => (v) => ehNumero(v) && v >= de && v <= ate
const inteiro = (de: number): Confere => (v) => Number.isSafeInteger(v) && ehNumero(v) && v >= de
const booleano: Confere = (v) => typeof v === 'boolean'
const texto: Confere = (v) => typeof v === 'string' && v.length <= MAIOR_NOME
/** O texto que se procura num catálogo. `constructor` e os outros nomes de todo objeto não são chave de nenhum. */
const chave: Confere = (v) => typeof v === 'string' && v.length <= MAIOR_CHAVE && !(v in Object.prototype)
const cor: Confere = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const talvez = (confere: Confere): Confere => (v) => v === undefined || confere(v)
const ouNulo = (confere: Confere): Confere => (v) => v === null || confere(v)
const umDe = (ids: readonly string[]): Confere => (v) => typeof v === 'string' && ids.includes(v)
const opcaoDe = (opcoes: readonly (readonly [id: string, nome: string])[]): Confere => umDe(opcoes.map(([id]) => id))
const lista = (confere: Confere, menos: number, mais: number): Confere => (v) => Array.isArray(v) && v.length >= menos && v.length <= mais && v.every(confere)
const par = (confere: Confere): Confere => lista(confere, 2, 2)
const ficha = (campos: Readonly<Record<string, Confere>>): Confere => (v) => ehFicha(v) && Object.entries(campos).every(([campo, confere]) => confere(v[campo]))
const registro = (nome: Confere, confere: Confere, mais: number): Confere => (v) => ehFicha(v) && Object.keys(v).length <= mais && Object.entries(v).every(([k, r]) => nome(k) && confere(r))

const lugar = entre(-MAIOR_LUGAR, MAIOR_LUGAR)
const pontos = (menos: number): Confere => lista(par(lugar), menos, MAIS_PONTOS)
const numero: Confere = ehNumero
/** As réguas do cartão vão de 0 a 1, e algumas passam um pouco. */
const regua = entre(0, 10)
const largura = entre(0.05, MAIOR_LADO)
const faixas = lista(lista(numero, 4, 4), 0, MAIS_PONTOS)
const tipoDeZona = umDe(Object.keys(ZONAS))
/** Do que o mestre põe à mão num muro só. */
const MAIS_NO_MURO = 400
const noMuro: Confere = (v) => Array.isArray(v) && v.length === 2 && inteiro(0)(v[0]) && entre(0, 1)(v[1])
const lugaresNoMuro = talvez(lista(noMuro, 0, MAIS_NO_MURO))

const genteDaZona = ficha({ porCasa: talvez(par(entre(0, 1000))), contava: talvez(entre(0, 1000)), oficios: talvez(registro(chave, numero, MAIS_OFICIOS)), sai: talvez(numero), volta: talvez(numero), movimento: talvez(numero), riqueza: talvez(numero), perigo: talvez(numero) })
const telhado = ficha({ forma: opcaoDe(TELHADOS), cor, material: umDe(MATERIAIS_GUARDADOS), atraves: booleano, chamine: booleano, mansarda: booleano, parede: talvez(lista(entre(0, 255), 3, 3)), h: numero })
/** As horas em que alguém sai e volta passam da meia-noite: 25 é uma da manhã do outro dia. */
const [idade, hora] = [entre(0, 200), entre(-12, 48)]
const pessoa = ficha({ nome: talvez(texto), ela: talvez(booleano), oficio: talvez(chave), jeito: talvez(texto), idade: talvez(idade), sai: talvez(hora), volta: talvez(hora), nota: talvez(texto) })
const pessoaPosta = ficha({ nome: texto, ela: booleano, oficio: chave, jeito: texto, idade, sai: hora, volta: hora, nota: talvez(texto) })
const pessoas = ficha({
  semente: talvez(numero), quantos: talvez(entre(0, MAIS_LUGARES_NA_CASA)), mudou: talvez(registro(chave, pessoa, MAIS_LUGARES_NA_CASA)), fora: talvez(lista(chave, 0, MAIS_LUGARES_NA_CASA)), vieram: talvez(registro(chave, pessoaPosta, MAIS_PESSOAS)),
  familia: talvez(ficha({ zona: texto, moram: lista(inteiro(0), 0, MAIS_PESSOAS), fora: talvez(lista(inteiro(0), 0, MAIS_LUGARES_NA_CASA)) })),
})

const CAMPOS: Readonly<Record<Tabela, Readonly<Record<string, Confere>>>> = {
  ruas: { id: inteiro(1), p: pontos(2), tipo: chave, largura, chao: opcaoDe(CHAOS), reta: talvez(booleano), travessia: opcaoDe(PONTES), faixas: ficha({ e: faixas, d: faixas }), da: talvez(inteiro(0)), grande: talvez(booleano), semLotes: talvez(booleano), nome: talvez(texto), conhecida: talvez(booleano) } satisfies Campos<Rua>,
  zonas: {
    id: inteiro(1), tipo: tipoDeZona, nome: texto, estilo: umDe(Object.keys(ESTILOS)), cores: chave, andares: ouNulo(par(entre(0, MAIOR_ALTURA))), tamanho: regua, aperto: regua, quintal: regua, semente: numero, gente: ouNulo(genteDaZona),
    verde: talvez(regua), torto: talvez(regua), p: talvez(pontos(3)), curva: talvez(booleano), tracado: talvez(umDe(TRACADOS.map(([id]) => id))), ordem: talvez(numero), conhecida: talvez(booleano),
  } satisfies Campos<Zona>,
  casas: {
    id: inteiro(1), rua: inteiro(0), lado: umDe(LADOS), t: numero, x: lugar, y: lugar, giro: numero, w: entre(0.5, MAIOR_LADO), d: entre(0.5, MAIOR_LADO), q: entre(0, MAIOR_LADO), zona: inteiro(0), uso: tipoDeZona, semente: numero, mao: booleano, trancada: booleano, aberta: booleano,
    verde: talvez(regua), andares: entre(0, MAIOR_ALTURA), telhado, loja: talvez(chave), nome: talvez(texto), pessoas: talvez(pessoas), ponto: talvez(texto), solta: talvez(booleano), caminho: talvez(ouNulo(pontos(2))), semRua: talvez(booleano),
  } satisfies Campos<Casa>,
  areas: { id: inteiro(1), tipo: umDe(['praca', 'plantacao']), p: pontos(3), semente: numero, meio: talvez(chave), barracas: talvez(booleano), arvores: talvez(booleano), lavoura: talvez(chave), giro: talvez(numero), cerca: talvez(booleano), nome: talvez(texto), conhecida: talvez(booleano) } satisfies Campos<Area>,
  aguas: { id: inteiro(1), qual: umDe(['mar', 'rio', 'lago', 'terra']), faz: umDe(['agua', 'terra']), p: pontos(2), raio: talvez(entre(0, MAIOR_LUGAR)), folga: talvez(numero), beira: umDe(['praia', 'falesia', 'cais']), ordem: numero, nome: talvez(texto), conhecida: talvez(booleano), trancada: talvez(booleano) } satisfies Campos<AguaDaCidade>,
  obras: { id: inteiro(1), feitio: umDe(Object.keys(OBRAS)), p: pontos(2), largura, chao: opcaoDe(CHAOS), reta: booleano, nome: talvez(texto), conhecida: talvez(booleano), trancada: talvez(booleano) } satisfies Campos<Obra>,
  muros: {
    id: inteiro(1), p: pontos(2), fechada: booleano, largura, cadaTorre: entre(0, MAIOR_LUGAR), quina: entre(0, 360), nome: texto, conhecida: talvez(booleano), trancada: talvez(booleano), paraNaAgua: talvez(booleano),
    tiradas: lugaresNoMuro, postas: lugaresNoMuro, portoes: lugaresNoMuro, canhoes: talvez(lista(ficha({ peca: chave, em: noMuro, lado: (v) => v === 1 || v === -1 }), 0, MAIS_NO_MURO)),
  } satisfies Campos<Muro>,
  plantas: { id: inteiro(1), grupo: umDe([...Object.keys(PLANTAS), 'solta']), qual: talvez(chave), peca: chave, x: lugar, y: lugar, giro: numero, tam: entre(0.05, 20), r: entre(0, MAIOR_LADO), mao: booleano } satisfies Campos<Planta>,
  npcs: { id: inteiro(1), nome: texto, oficio: chave, ela: booleano, jeito: texto, casa: inteiro(0), ficha: talvez(texto) } satisfies Campos<Npc>,
}

/** Este registro serve nesta tabela, campo por campo? */
export const serveNaTabela = <T extends Tabela>(tabela: T, v: unknown): v is Registros[T] => ficha(CAMPOS[tabela])(v)
