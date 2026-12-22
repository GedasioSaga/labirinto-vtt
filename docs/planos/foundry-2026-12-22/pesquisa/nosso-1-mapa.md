Raiz dos caminhos: C:\dev\labirinto\client\src\ . Tudo saiu de leitura de código, nada foi visto na tela. "Não tem" = busquei por sinônimos em português e não achei.

## Mapa
| Recurso | Estado | Onde e o que há |
|---|---|---|
| Raio claro e fraco | NÃO TEM | types/mapa/luzes.ts:27: um raio só, com queda fixa (pixi/mapaDeLuz.ts:62) |
| Cone, ângulo e rotação da luz | PARCIAL | só o farol tem facho que gira (lib/fachoDoFarol.ts:13); a luz comum é redonda |
| Animação de luz | TEM (4) | crepita, pulsa, sirene, falha; 3 velocidades, mínimo, "juntas" (luzes.ts:9; lib/ritmoDaLuz.ts:27) |
| Cor e intensidade | TEM | luzes.ts:28; o raio muda pela alça no mapa |
| Saturação, contraste, luminosidade por luz | NÃO TEM | nenhum campo em luzes.ts:23-89 |
| Escuridão mágica | PARCIAL | cena escura (types/map.ts:197) e sala escura (types/mapa/salas.ts:117); não há fonte com raio que apaga luz |
| Escuridão da cena | PARCIAL | força 0 a 1 por período (lib/luzDaCena.ts:20) e tema com força e cor; a hora tem só 3 passos (types/mapa/ambiente.ts:12) |
| Transição gradual dia/noite | NÃO TEM | não achei interpolação em mapaDeLuz.ts nem periodo.ts |
| Tinta em cena interior | TEM | o comentário em mapaDeLuz.ts:30 está velho. O tema tinge até de dia (:137-146), e o período fixo vale no interior (lib/periodo.ts:38). Sem os dois: sem tinta, só o halo |
| Luz por janela e porta aberta | TEM | mesmo raio da visão (lib/visibility.ts:214-218; mapaDeLuz.ts:219). Sol entrando pela janela: não; só o carimbo "clarão de janela" (lib/luzDoFogo.ts:204) |
| Sombra da parede | PARCIAL | com material: anda 3,5 px + 0,16 da espessura, macia 4 px, mais oclusão de 2,6 px (pixi/paredeEmPecas.ts:56-58); no Desenhado, borrada. Parede de linha: nenhuma |
| Sombra de objeto e telhado | TEM, fixa | direção única (lib/sombra.ts:23); no Meio-Termo vem pintada na peça (texturas/meioTermo/moveis/motor.ts:349) |
| Sombra da ficha | NÃO TEM | nada em pixi/tokensRenderer.ts nem pixi/fichas/; o boneco da gente de fundo tem |
| Sombra muda com a hora | PARCIAL | só a força: 1 / 0,7 / 0,4 (sombra.ts:33); direção e tamanho não. Móvel do Meio-Termo e parede com material ficam de fora |
| Sombra a partir da luz | NÃO TEM | a luz é cortada pela parede, mas objeto e ficha não projetam sombra dela |
| Bloom | NÃO TEM | há brilho aditivo em carimbo, estrela e aura (pixi/brilhoDosCarimbos.ts:161) |
| Luz soma ou multiplica | PARCIAL | as luzes somam entre si e o resultado MULTIPLICA o mapa (mapaDeLuz.ts:554,566): devolve a cor do dia, não clareia além dela |
| Visão no escuro e modos por ficha | PARCIAL | 1 casa fixa no escuro (lib/darkness.ts:28); raio por jogador, sala e período; Cegueira = metade do raio + ondas (lib/nevoa/raio.ts:61). Sem infravisão |
| Visão por parede, névoa por jogador, memória | TEM | visibility.ts:73; lib/exploration.ts; lib/nevoa/memoriaDaPlanta.ts; borda macia (pixi/mapaDePenumbra.ts) |
| Reiniciar névoa | PARCIAL | forgetPlayerMemory (net/ponte/metodosDasRevelacoesNaPonte.ts:135) só é chamado pela janela de teste; não achei botão para jogador real |
| Zona oculta; ver de longe | TEM | types/mapa/regioesEAreas.ts:28 + pincel de revelar; luzes.ts:48 |
| Telhado que some | TEM | por Sala (salas.ts:60; pixi/telhadosRenderer.ts) |
| Peça por cima com oclusão | PARCIAL | só construção em 3/4 fica meio transparente (lib/mobilia/construcaoComFichaAtras.ts:17); copa de árvore não |
| Tipos de parede | TEM | invisível, janela, grade, "deixa passar", "deixa ver" (components/WallStyleControls.tsx:226-234). Um lado só: apenas na porta (types/mapa/portas.ts:50). Som: por sala e porta (regras/somPelaPorta.ts), não por parede |
| Portas | TEM | secreta, trancada, chave, fechadura; 7 sons e 2 animações embutidas + pacote (portas/animacoesDePorta.ts:106,350) |
| Parede curva / altura de parede | PARCIAL / NÃO TEM | curva via desenho com "Paredes ao redor" (types/mapa/desenhos.ts:79); altura não existe |
| Andares; altura da ficha | TEM / NÃO TEM | types/mapa/pisos.ts:10 e vista do piso de baixo (lib/terrenoAlto.ts); ficha não tem elevação (types/mapa/fichas.ts:235) |
| Região com gatilho | PARCIAL | entrar só avisa o mestre: armadilha ou alarme (lib/areaTriggers.ts:14); há texto ao entrar (salas.ts:106), esteira e perigo. Não achei gatilho de saída nem região que dispare a automação |
| Teletransporte; alavancas | TEM | pino de viagem (lib/pinTravel.ts); 13 efeitos, até 12 por lista (types/mapa/automacao.ts:40) |
| Clima, água, gás, relevo, barranco, mar, abismo | TEM | types/mapa/ambiente.ts:105; chaoEAgua.ts:103; regras/gas.ts; terreno.ts:16-109 |
| Texturas | TEM (90 + importadas) | texturas/embutidas.ts:1438; borda esfumada (lib/planoDasTexturas.ts:57), sem mistura com relevo entre duas |
| Carimbos e spray | TEM (~107) | 12 embutidos + 95 novos; spray com largura e densidade (components/CarimbosControls.tsx:323) |
| Mobília | TEM (665 tipos) | lib/mobilia/pecasNovas.test.ts:1324, com construções |
| Grupos / modelo salvo | TEM / PARCIAL | Ctrl+G fica no mapa (map.ts:128); só a receita da sala se guarda ("Meus arranjos"). Não achei biblioteca de conjuntos |
| Copiar entre cenas, camadas, desfazer | TEM | stores/mapClipboard.ts:18; 13 camadas + livres; 50 passos (stores/mapa/historico.ts:28) |
| Edição em massa | PARCIAL | mover, alinhar, ocultar, camada, piso, ordem, vista 3/4; sem cor, tamanho nem travar |
| Fundo e exportar imagem; planta de casa | TEM | lib/imageImport.ts; lib/mapImageExport.ts; regras/interior/planta/gerador.ts (tela: só casa de família) |
| Masmorra gerada; importar uvtt/dd2vtt; vídeo no mapa | NÃO TEM | vídeo só no chat e na cutscene |

**Mobiliar:** 15 modelos + Casa inteira (regras/interior/modelos.ts:327) e 69 variantes (regras/CLAUDE.md:98). 8 cômodos usam arrumação de referência (arrumacoes.ts); o resto é sorteio peça a peça. Pouca/Média/Muita = 0,5 / 1 / 1,6 das peças a mais (quantidade.ts:13); enfeites liga/desliga. Decidem a posição: parede, faixa livre da porta, chegada a pé, face da parede, sem sobrepor. Limites: teto de 8 a 40 peças, padrão 24 (limites.ts:11); a arrumação da taverna só vale no salão medieval retangular de 7x9 para cima; Casa inteira recusa sala com parede dentro. docs/design/interiores só tem 1 folha PNG.
**Bordas: PARCIAL.** Caminho com material já tem beira ondulada, e calçamento e cascalho soltam pedras (lib/terrenoDoChao.ts:19,42,454); rio e lago têm tufos de grama pintados no shader (pixi/agua/shaderDaAgua.ts:456). Pé da parede: nada, só sombra. Encaixe (opinião minha): terrenoDoChao.ts no caminho, shader ou lib/agua/entorno.ts no rio, camada "baixo" de paredeEmPecas.ts na parede.

## Fila do Foundry (PEDIDOS.md:272-283)
Nenhum item começou: nos títulos e assuntos dos commits desde 17/12 não há nenhum da fila, e HANDOFF.md:60 a põe depois da cidade viva. O que já existia:
- **5** altura e tipo de movimento: nada na ficha; só andares e terreno alto.
- **7** efeito que muda a ficha: Cegueira corta a visão; item acende luz (lib/luzDoItem.ts); encolher não achei.
- **8** área presa à ficha: só DENTRO da batalha (lib/batalha/aura.ts; zona.ts:3 anda com quem usou); fora, nada. Casas a dedo e furos: não achei.
- **10** luz na música: nada. **11** editar vários: ver a tabela. **13** ping por jogador: só o batimento da conexão (desktop/src-tauri/src/net/server.rs:57), nada na tela.
- **14** 2ª tela: janelas de batalha, sons, prelúdio e visão de jogador (desktop/src-tauri/src/) e tela da TV; mapa do mestre, ficha e chat soltos, não.

## Pontas soltas
- stores/mapa/fatiaDoTerreno.ts:298  suspeita: "Apagar todos os objetos" ainda apaga o travado um a um (bug de 17/12 sem conserto).
- A fachada do prédio tem só a regra (regras/predio.ts); nenhum desenho a chama.
- Não confirmei: som por parede além de porta e sala, "encolher" nas transformações, limites dos outros 7 cômodos com arrumação, e o visual de cada item.
