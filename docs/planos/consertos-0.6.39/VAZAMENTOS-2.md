Auditoria de vazamentos da 0.6.39, só leitura, no HEAD 1a32073d6. Nada foi editado nem executado (sem suíte, tsc, navegador ou semgrep). CONFIRMADO = li o caminho inteiro no código; nenhum caso foi reproduzido rodando. Caminhos relativos a C:\dev\labirinto\client\src\.

**VEREDITO POR ITEM**
1. **Zona oculta: fechado no essencial.** `concealed` sai vazio em snapshot, patch, TV, andares, espiada e piso de baixo. O mapa é cortado antes das fases (`mapaSemOQueMoraNaZona`), o explorado não tem buraco e sinal, laser e marca passam por cima da zona. Resta o limite F.
2. **Aba de outro andar: NÃO fechado.** Funciona na mesma sessão; volta a mostrar o presente em 3 situações (A).
3. **Colega em vulto ou disfarçado: NÃO fechado.** Grupo, trocas, `batalha.aliados`, efeitos e selos estão certos. Sobram B, C, D, E, G, H, I e J.
4. **Nome de trabalho do NPC: quase.** Registro (inclusive nome cortado em "…") e recusas lidas estão certos nos dois sistemas. Sobra um caminho no One Piece (K); L é vizinho.
5. **Desenho, luz e sobras: fechado.** Saem por lista do que pode ir, e `idOpaco` tem sal de 128 bits por processo.

**ACHADOS NOVOS, por gravidade (todos CONFIRMADOS)**
| Grav. | Achado | Onde | Conserto mínimo |
|---|---|---|---|
| MÉDIA/ALTA | A. Aba mostra o andar de agora | net/sessao/vistaECadernoNaSessao.ts:419 | usar `memory.plan` para o que já foi visto; sem planta lembrada, não mandar a aba até ele voltar lá |
| MÉDIA/ALTA | K. "companion de X" com o nome de trabalho, na tela, sem DevTools | lib/caracteristicas/naBatalha.ts:150 | nome do token do dono em `tokensNoRecorte`; dono fora da tela = sem selo |
| MÉDIA | B. Vulto e disfarce saem com o `id` real da ficha | lib/nevoa/fichasParaJogador.ts:167, lib/tokenVulto.ts:52 | id opaco para `fichasSemDono`, traduzido nos pedidos, ou registrar como limite aceito |
| MÉDIA | C. Colega no escuro em outro piso sai com nome, cor e marca | lib/fogFilter.ts:628 e 664 | passar as fichas de jogador só para a regra do vulto |
| MÉDIA | D. `tokens[].fotoDaForma` da ficha com outro nome | lib/nevoa/faseDasFichasELuzes.ts:357 | `own \|\| !disfarcada ? formas?.get(t.id) : undefined` |
| MÉDIA/BAIXA | E. Carta disfarçada leva o `ladoNaLuta` real | lib/batalha/daVista/cartas.ts:233 | tirar o campo na disfarçada; o host confere a mira |
| MÉDIA/BAIXA | L. Aviso de queda, escrito para o mestre, vai a todos | stores/batalha/nucleo.ts:554 | mandar `tokenIds` e `personagemIds` na linha, ou não mandar ao jogador |
| BAIXA/MÉDIA | G. Disfarçado que sai da luta: o registro volta a dizer quem joga | lib/batalha/vistaDoJogador.ts:104, lib/dbt/batalha/vista.ts:529 | somar as cartas removidas, como `nomesDeTrabalho` faz |
| BAIXA/MÉDIA | H. Marca de destino junta nome do jogador e cor da ficha | net/sessao/sinaisNaSessao.ts:368 | `signalColor(ownerId)` quando a ficha está sem dono para quem recebe |
| BAIXA/MÉDIA | I. Eco do sinal responde diferente para jogador e NPC | net/sessao/sinaisNaSessao.ts:151 | tirar `fichasSemDono` de `inSight` |
| BAIXA | J. `signal`/`laser` com `from: 'Mercador'`: só jogador sinaliza | net/sessao/sinaisNaSessao.ts:90 | origem vazia e cor neutra nesse caso |
| BAIXA | M. Recusa `abismo` sem olhar se ele vê o buraco | lib/moveValidation.ts:437 e 455 | responder `wall`, como `objetoAVista` já faz |

**Cenários**
- **A:** (1) mesa retomada: `restoredMemoryOf` (net/memoriaNoHost.ts:225) devolve planta vazia, e o que o mestre mudou no porão entre sessões aparece na aba; (2) mapa do outro andar redimensionado (memoriaNaSessao.ts:43-49 cria outro objeto); (3) mapa de papel dado num andar já visitado. O comentário do código assume só o caso 3. Teste: variante de `hostSession.andarLembrado.test.ts` que salva e retoma a mesa antes de mudar a parede.
- **K:** o NPC "Estranho" (ficha "Capitão X") leva um companion. A carta do companion diz "companion de Capitão X", até com o dono fora da vista. `batalhaNoHost.ts:307` só tira dono disfarçado, e NPC com outro nome não conta como disfarce.
- **B:** Ana já recebeu a ficha de Bruno de rosto à mostra, com o id em `party.update` e `partyTokens`. No escuro, o vulto chega com o mesmo id.
- **E:** "outro", mesmo número de lado que o meu e sem `vida` só acontece com jogador. No DBT, `mesmoLado: true` (vista.ts:382) é parecido e mais fraco.
- **L:** um NPC fora da vista cai a 0 e todos leem "Alguém fora da vista: Recuperação Espantosa: caiu a 0. Mestre, decida em quantos turnos volta…". A linha nasce sem `tokenIds`, então passa em `linhaVisivel`, e `escondeOAutor` não age.
- **I:** Ana, só com o "Mercador" à vista, sinaliza. Eco sem `unheard` = é jogador; NPC daria `unheard: true`.
- **C, D:** o vulto no mesmo piso está certo; D só vale para disfarce por nome.

**Limites a registrar (BAIXA)**
- **F:** a peça de chão que entra na zona vira `kind: 'poly'`, com o mesmo id e a borda recortada (lib/nevoa/recorteNaZona.ts:421-437). Quem lê o JSON vê o desenho da borda. ZONA-OCULTA.md só aceita a ponta da parede.
- `idOpaco` usa hash reversível. Um `Map<origem, id aleatório>` por processo resolve; não vi exploração prática.

**REGRESSÕES em mapa sem zona oculta**
- **R1:** em mapa sem luz, colega além de metade do raio de visão é vulto (fichasParaJogador.ts:61-74). Agora, na batalha, esse aliado vira "outro", sem retrato, vida, escudo, equipe nem ficha, e `batalha.aliados` é reenviada a cada vez que ele cruza o limite. É deliberado no 9e66e7079, mas vai aparecer em luta de mapa aberto: vale o dono decidir.
- **R2:** usar item de cura em aliado em vulto agora é recusado (net/sessao/fichaNaSessao.ts:345). Antes funcionava à distância.
- Sem zona ativa, o corte é nulo e o mapa sai igual.

**NÃO COBERTO**
- Cada `Wall`/`Stair`/`Region` campo a campo contra o tipo; em `Region` e `Drawing`, o que não está na lista de retirada segue por `...drawn`.
- net/viewPatch.ts; recusas de pino e porta perto da zona; nomes nos minijogos; a pasta da campanha no Lobby.
- A cobertura de `hostSession.zonaOculta.test.ts` caso a caso, e a interface dos achados (menos K, que `CartaDaOrdem.tsx:168` escreve na carta).

**Sugestão de ordem:** A, K, D e L antes de publicar (consertos pequenos, menos A). B e R1 pedem decisão do dono.
