// Copiado do Grimório: src/lib/simbolosMapa.ts
/**
 * Símbolos desenhados do mapa (família "sólida", escolhida pelo usuário em 15/08/2026
 * depois de ver as peças genéricas no app: "isso tá horrível"). Aqui ficam o porquê da
 * família e o tamanho do pino de item; a lista dos símbolos são os `case` de
 * `desenhoSimbolo.tsx`.
 *
 * Por que símbolo desenhado e não forma do tldraw pintada: um triângulo vermelho vazio
 * não é uma armadilha, é um triângulo vermelho. Peça de mapa precisa de desenho próprio —
 * losango com "!", parede com "S", cama com travesseiro. Isso é impossível com
 * `setStyleForNextShapes` numa forma `geo`, que só troca cor/traço/preenchimento.
 *
 * Todos os símbolos vivem num ShapeUtil só (`SimboloMapaShape.tsx`) parametrizado por
 * `simbolo`, em vez de um ShapeUtil por peça: o comportamento é idêntico (caixa que
 * redimensiona e gira), só o desenho muda. Peça nova = mais um `case` no desenho.
 *
 * As cores são FIXAS por símbolo, não vêm do painel de estilos do tldraw. É deliberado:
 * a liberdade de cor foi justamente o que produziu o resultado genérico que o usuário
 * rejeitou. Vermelho é perigo, amarelo é referência numerada, violeta é segredo — a cor
 * carrega significado e não deve variar por acidente.
 */

/**
 * Tamanho de nascença do PINO de item — mais alto que largo, de propósito: é a mesma
 * silhueta de gota das referências (`14.png`), não mais um ícone quadrado. Ver o porquê
 * inteiro (família de pino em vez de dez ilustrações) no cabeçalho de `desenhoSimbolo.tsx`.
 */
export const PINO_ITEM_LARGURA = 18
export const PINO_ITEM_ALTURA = 24
