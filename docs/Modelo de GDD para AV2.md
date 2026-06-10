# **Eletiva de Game Design**

# **Documento de Game Design**

# ***One More Hand***

**Equipe:**  
**Caio Cesar Bertarelli Hirata**  
**Diogo Henrique de Melo Correia**  
**Virna Fernanda Pereira Amaral**  

**Índice:**

* Game Concept:  
  * Premissa;  
  * História;  
  * Gênero do jogo;  
  * Plataforma(s) do jogo.  
  * Concept art.  
* Elementos do Jogo:  
  * Jogador;  
  * Objetivo(s) do jogador;  
  * Procedimento(s) do jogador;  
  * Controle do jogador;  
  * Personagens;  
  * Recursos;  
  * Conflitos;  
  * Desafios;  
  * Limites;  
  * Possíveis resultados do jogo;  
  * Regras;  
  * Loop principal do jogo;  
  * Interface do jogo;  
  * Câmera do jogo (Ponto de vista).  
* Processo de desenvolvimento:  
  * Etapa de ideação;  
  * Etapa de prototipação física;  
  * Etapa de prototipação digital;  
  * Etapa de playtesting.

**Game Concept:**

**Premissa:**  
A história se passa nos fundos de um cassino clandestino em uma metrópole cyberpunk (limite). Você é um competidor ciborgue (jogador) que não tem muito a perder e utiliza o seu raciocínio e a gestão de cartas e apostas (procedimentos) na mesa de Blackjack. A história começa (ponto de ataque) quando você decide apostar sua ultima reserva de creditos ($1200) na perigosa "Mesa 21". O seu maior desejo é enriquecer o suficiente para pagar dividas que tem com agiotas que te ameaçam constantemente e ter uma vida melhor (objetivo).

Para conseguir isso, você pode apostar desde dinheiro até os seus próprios órgãos e partes do corpo biológicas (recursos) enfrentando a agressividade dos outros apostadores e as injustiças da roleta da vida (conflitos) para se tornar o grande vencedor, ou acabar sem braços, cego, e com a própria vida confiscada pelo casino (resultados).

**História:**

Em um futuro dominado por megacorporações, a medicina avançou ao ponto de quase qualquer parte do corpo poder ser substituída por próteses, órgãos sintéticos e implantes cibernéticos. Porém, essa tecnologia não tornou a sociedade mais justa ou um lugar melhor para se viver: criou um mercado brutal onde o corpo virou moeda. Quem tem dinheiro compra upgrades de luxo; quem não tem, vende partes de si para sobreviver.

Nas regiões abandonadas das grandes cidades, cassinos clandestinos funcionam escondidos entre becos iluminados por neon. Neles acontece a **Mesa 21**, um local de apostas underground ilegal de blackjack onde várias pessoas disputam simultaneamente por dinheiro, partes do corpo, implantes e até mesmo a própria vida. 

Os jogadores são competidores dessa mesa ilegal. Seu objetivo é superar os outros participantes, administrar seus recursos e decidir até onde vale a pena modificar o próprio corpo para permanecer no jogo. A cada rodada, não basta vencer a mão, é preciso observar os adversários, prever riscos, adaptar estratégias e lidar com o fato de que todos estão tentando sobreviver à mesma máquina bruta que é o mundo de One more hand.

**Arco dramático:**

O arco principal acompanha a transformação dos jogadores ao longo da partida. No início, todos entram relativamente iguais: com dinheiro inicial, corpo completo e a esperança de vencer usando sorte e estratégia. Conforme as rodadas avançam, alguns apostam de forma cautelosa, outros se arriscam mais, e alguns começam a vender partes do corpo para ganhar vantagem imediata.

No desenvolvimento, a competição se torna mais agressiva. Cada jogador passa a construir sua própria estratégia corporal: preservar partes, vender órgãos, comprar próteses, remover debuffs ou buscar buffs. O conflito dramático surge da disputa entre jogadores reais, pois cada escolha individual altera o equilíbrio da mesa e força os outros a reagirem.

No clímax, os jogadores restantes já estão modificados pelas escolhas feitas durante a partida. Alguns podem estar enfraquecidos, outros aprimorados, e outros próximos da falência, que significa morte. A rodada final representa o confronto entre diferentes formas de sobreviver ao sistema: cautela, ganância, sacrifício ou aprimoramento.

O desfecho depende da performance dos participantes. Um jogador pode vencer rico e modificado, outro pode perder tudo tentando se manter na disputa, e outro pode sobreviver com menos dinheiro, mas com mais integridade corporal. Como o jogo é multiplayer, cada partida gera uma narrativa própria, construída pelas decisões, riscos e estratégias dos jogadores.

**Gênero do jogo:**  
Blackjack, Competição Multilateral

**Plataforma(s) do jogo:**  
Web (Navegadores desktop e mobile)

**Concept art:**  
\[A ser incluído após o desenvolvimento das artes de interface e avatares\]

**Elementos do Jogo:**

**Jogador:**

**Quantidade de Jogadores:** 2-4

**Padrão de Interação:** Seguindo a taxonomia de Avedon para interação, o jogo se classifica como **Competição Multilateral** (3 ou mais jogadores competindo entre si em tempo real). A interação ocorre de forma indireta através do gerenciamento do baralho de Blackjack e de forma direta na observação do estado de degradação física dos oponentes. 

**Público-alvo e Perfil Quantic Foundry:** O público-alvo é composto por entusiastas de jogos de cartas estratégicos, party games competitivos e ambientação cyberpunk. Com base nos perfis da Quantic Foundry, o jogo foca em dois arquétipos principais: 

* **Gladiador / Competidor:** Jogadores motivados pela disputa direta e pela destruição psicológica dos adversários na mesa. Eles jogam para ver a falência dos outros competidores. 
* **Arquiteto / Estrategista:** Jogadores que encontram prazer no gerenciamento minucioso de recursos. Para eles, o corpo do ciborgue é um quebra-cabeça de otimização, onde a perda de um membro é apenas uma variável matemática aceitável para alcançar a vitória financeira. 

**Objetivo(s) do Jogador:**  
O objetivo primário é vencer as mãos de blackjack aproximando-se de 21 pontos (sem estourar) para ganhar dinheiro.
O objetivo principal na partida é atingir a **Meta Financeira (Cash Out)** estipulada em `(0.9 * dinheiro_inicial * numero_jogadores)` para pagar os agiotas e vencer o jogo. Caso não atinja a meta rapidamente, o objetivo secundário se torna sobreviver às rodadas e tentar ser o último jogador vivo na mesa.

**Procedimento(s) do Jogador:**  
* **Na mesa de cartas:** Pedir Carta (Hit), Manter (Stand/Stay).
* **Nas apostas:** Aumentar (Raise), Passar (Check), Cobrir (Call), Desistir (Fold).
* **Na gestão do corpo (Mercado Negro):** Vender partes orgânicas (Olhos, Braço, Cordas Vocais, Tímpanos) para obter dinheiro; Comprar próteses para anular debuffs; Comprar upgrades (módulos cibernéticos) para obter vantagens.

**Controle do Jogador:**  
Interação inteiramente baseada em interface point-and-click (mouse no desktop, toque no mobile). O jogador seleciona botões na interface de usuário (UI) para tomar ações no próprio turno e navega pelo menu do Mercado Negro entre as rodadas.

**Personagens:**  
* **Os Protagonistas:** Não há personagens fixos ou "heróis". Os jogadores são avatares ciborgues anônimos e customizáveis. O protagonista é o próprio jogador.
* **O Antagonista:** O sistema cruel do mundo cyberpunk, representado pelo Dealer/Cassino que exige o "Ante" e arranca as partes corporais apostadas, além dos próprios adversários na mesa que querem sua ruína.

**Recursos:**  
**Fluxo de Recursos**

O dinheiro é utilizado para apostas em cada rodada do jogo, além de possibilitar a compra de upgrades, que por sua vez consegue manipular as cartas de uma maneira específica, em sua contra parte traz um risco ao jogador.

**1\. Recursos Financeiros**
* **Dinheiro:** É a moeda de troca da mesa. Cada jogador começa com $1200 e o utiliza para fazer apostas, comprar próteses ou remover penalidades. É o recurso que dita quem está rico ou à beira da falência.

**2\. Recursos de Jogo (Mecânicos)**
* **Cartas / Baralho:** São o recurso tático básico. O jogador gerencia a pontuação das cartas na mão para tentar vencer sem estourar o limite de 21 pontos.

**3\. Recursos Biológicos (O Sacrifício)**
* **Partes do Corpo e Órgãos (Não Vitais):** Seus braços, olhos, cordas vocais e tímpanos originais são recursos limitados. Podem ser apostados diretamente na mesa ou vendidos voluntariamente, gerando dinheiro mas causando penalidades (debuffs visuais ou mecânicos, como a interface escurecer ou a chance de deixar cair a carta secreta).
* **Vida (All-in):** Pode ser apostada uma vez por partida, equivalendo a $1000. Se perder, a eliminação e a morte são instantâneas.

**4\. Recursos Tecnológicos (Os Upgrades)**
* **Próteses e Implantes:** Upgrades cibernéticos comprados para anular efeitos de membros perdidos ou garantir vantagens injustas (buffs), como visão de raio-x, compartimentos secretos para trocar cartas e sintetizadores de voz para forçar ações adversárias.

**Conflitos:**  
* **Obstáculos:** O sistema gera pressão contínua, com a "Taxa da Mesa (Ante)" consumindo fundos passivamente e as probabilidades do baralho. Os *debuffs* gerados ao perder um membro tornam a percepção e o controle do jogo muito mais difíceis (ex: interface escurecida, forçar o "Call"). Há também os riscos de falhas cibernéticas (glitches).
* **Oponentes:** Os demais jogadores, que podem utilizar implantes para interferir no seu turno (ex: Módulo Hacker que desativa suas próteses ou Sintetizador de Voz que o obriga a dar Check).
* **Dilemas:** "Devo vender meu olho agora para ter dinheiro suficiente para esse All-in, sabendo que metade da minha tela ficará preta para o resto do jogo se eu não puder comprar a prótese depois?"

**Desafios:**  
O desafio central foca em manter o jogador no estado de ***flow*** (teoria de Mihalyi Csikszentmihalyi), equilibrando a habilidade de calcular probabilidades do Blackjack contra o alto risco dramático de perdas corporais. O jogador não cai na monotonia por conta do limite de tempo (60s) e não cai na frustração absoluta devido aos objetivos claros e ao feedback imediato a cada rodada. O *flow* se sustenta pela injeção contínua de escolhas significativas (risco vs. recompensa).

**Limites:**  
* **Tempo:** O jogador possui um limite rigoroso de 60 segundos (1 minuto) para agir em seu turno. A inação força o jogador a "Cobrir" nas apostas ou a "Manter" nas cartas.
* **Corpo:** Há um limite de quantas partes podem ser vendidas. Quanto mais partes são vendidas, maior a "Chance de Morte por Carne Faltando".
* **Upgrades:** Existe um limite do quanto se confia em tecnologia, pois cada prótese aumenta a chance de "Glitch" (falhas repentinas) e "Instabilidade Vital" (espasmos forçados).

**Possíveis resultados do jogo:**  
* **Vitória por Cash Out (Opcional):** O jogador atinge a meta financeira de `(0.9 * $1200 * numero_jogadores)`, paga o agiota, levanta da mesa e vence a sessão.
* **Vitória por Sobrevivência Absoluta:** O jogador ganha o pote sobrevivendo e eliminando os oponentes, tornando-se extremamente rico e aprimorado ciberneticamente.
* **Sobrevivência Precária:** O jogador se mantém vivo ao final da sessão por limite de tempo, mas cheio de sequelas.
* **Eliminação/Morte (Game Over):** O jogador perde a aposta da própria vida ou sucumbe às altas taxas de chance de morte por estar muito fatiado.

**Regras:**  
* **Regras do Blackjack:** O objetivo é somar cartas para se aproximar de 21 sem passar.
* **Regras do Dealer/Sistema:** A taxa de mesa ($100) é obrigatória toda rodada. Cartas são distribuídas 1 visível e 1 secreta.
* **Regras de Apostas:** O jogador pode Cobrir, Aumentar, Passar ou Desistir. Se a vida for apostada e a rodada perdida, a morte é instantânea.
* **Regras de Tempo (Timeout):** O timeout não significa Fold. Se não houver aposta, o jogador dá Check. Se houver, o jogador dá Call cobrindo o necessário para não sair da mão. Na fase de cartas, o timeout força o Stand.
* **Regras do Corpo Faltando:** Valores de venda são fixos. Olhos $150, Cordas $200, Tímpanos $200, Braço $300. A falta causa debuffs imediatos no turno.

**Loop principal do jogo:**  
1. **Taxa da Mesa (Ante):** Pagamento obrigatório ($100) por jogador.
2. **Distribuição e Apostas Iniciais:** O jogador recebe as duas cartas (1 aberta, 1 fechada) e ocorrem os lances e blefes. A carta secreta não pode ser vista ainda.
3. **Blackjack e Segundas Apostas:** O jogador revela sua própria carta secreta (podendo ter complicações se estiver sem braço) e decide as ações (Hit/Stand). Apostas correm em paralelo.
4. **Resolução (Showdown):** Vencedor leva o pote; membros/vidas apostadas são extraídos dos perdedores.
5. **Mercado Negro (Shop Phase):** Janela entre rodadas para vender o próprio corpo, comprar upgrades, ou executar o "Cash Out" (se o saldo `> 0.9 * $1200 * numero_jogadores`), alterando a condição para o próximo loop ou encerrando o jogo.
6. **Repetição:** O ciclo se repete até sobrar apenas um jogador com vida/recursos ou o limite estipulado da sessão acabar.

**Interface do jogo:**  
A UI apresenta uma estética Cyberpunk distópica, com predominância de cores neon e metálicas escuras.
* **Tela da Mesa:** Visão em Primeira Pessoa. A câmera aponta para a mesa de jogo, exibindo os avatares dos outros jogadores sentados, e uma área central indicando as cartas públicas e o valor do pote. No rodapé, encontram-se os botões de ação (Hit, Stand, Fold, Call, Raise) com o temporizador visual (60s) e os indicadores do status vital do jogador.
* **HUD Interativo (Debuffs):** A interface se adapta fisicamente aos danos do jogador. Se o jogador perde um olho direito, o lado direito da tela recebe uma máscara preta (overlay) que prejudica a visão. Se perde o braço, ocorrem oscilações (glitches visuais) ao interagir com as cartas.
* **Tela do Mercado Negro:** Uma interface estilo "loja de rua digital" que se sobrepõe entre as rodadas, exibindo o corpo do jogador em um diagrama esquemático 2D que permite clicar e selecionar partes para extração (venda) ou instalação de implantes cibernéticos.

**Câmera do jogo (Ponto de vista):**
Câmera em Primeira Pessoa (First-Person). O jogador enxerga o jogo diretamente do ponto de vista do seu avatar ciborgue, focado na mesa e encarando os avatares dos oponentes. Essa escolha maximiza a imersão pois coloca o jogador "nos sapatos do personagem" e acrescenta nos elementos dramáticos limitando o acesso a informações globais. O sentimento de "body horror" é amplificado em primeira pessoa quando o jogador sofre *debuffs* diretos em sua própria visão (ex: metade da tela preta), além de gerar surpresa e tensão na jogabilidade.

**Processo de Desenvolvimento:**

**Etapa de ideação:**  
A ideação começou através de um *brainstorming* voltado para a criação de um jogo que desafiasse a noção tradicional de risco nas apostas. Utilizou-se o método de cruzamento de gêneros (Mashup), misturando a matemática e a familiaridade do Blackjack com elementos de horror de sobrevivência (*Body Horror*) e ambientação *Cyberpunk*. A ideia foi validada pela pergunta-chave: "O que acontece se o dinheiro acabar, mas você precisar desesperadamente continuar apostando?". A partir disso, o foco convergiu para o uso do próprio corpo humano como recurso financeiro (moeda) e na tensão psicológica gerada pelas punições mecânicas no gameplay.

**Etapa de prototipação física:**  
Foi desenvolvido um protótipo físico rápido (*paper prototype*) utilizando um baralho tradicional de pôquer e fichas de plástico. As partes do corpo foram representadas por post-its grudados na mesa de cada jogador. Isso permitiu validar rapidamente:
* Se os valores de conversão econômica (ex: um braço valendo mais que um olho) estavam bem equilibrados.
* O impacto perceptivo das penalidades na "vida real" (ex: forçar o jogador a jogar com um olho fechado, ou não poder usar a mão dominante).
O teste comprovou que o sacrifício corpóreo em troca de vantagens econômicas gerava fortes momentos de tensão.

**Etapa de prototipação digital:**  
Na prototipação digital, o foco principal foi estabelecer a infraestrutura para o multiplayer. Foi utilizado Node.js com WebSockets no backend para garantir a sincronização da "Mesa 21" em tempo real. Ferramentas de Inteligência Artificial Generativa atuaram como assistentes de codificação, ajudando a digitalizar e traduzir as regras do GDD para a lógica do backend de forma rápida (especialmente o controle das Fases e do cronômetro global de 60s). 
A interface inicial consistia em botões HTML e informações transmitidas via JSON (permitindo testar o "Ante" obrigatório, o loop de apostas, a compra e venda no mercado, e atestar as punições de UI no frontend web).

**Etapa de playtesting:**  
O playtest do protótipo utilizou a metodologia de **Teste em Grupo** focando no balanço e na experiência de usuário sob estresse. Sessões com 4 jogadores simultâneos revelaram pontos cruciais do design iterativo.
* **Coleta de Feedbacks:** Utilizou-se **observação direta durante o teste**, seguida de uma **discussão aberta (entrevista)** e um **formulário de feedback** para colher tanto dados qualitativos (frustrações com a UI) quanto dados quantitativos (tempo de tomada de decisão nos 60s).
* **Insights Relevantes:** O feedback mais significativo abordou a punição por falta de tempo. Inicialmente, o jogador desistia (Fold) se não clicasse a tempo, o que se mostrou desanimador; a mudança iterativa forçou o "Call" (Cobrir a aposta), mantendo o jogador engajado e gerando um risco punitivo mais dramático. 
* Além disso, a revisão das métricas demonstrou que as vantagens cibernéticas (Upgrades) estavam desbalanceadas, resultando na introdução de sistemas de "Glitches" e "Instabilidade Vital" para recalcular a rota do balanceamento do sistema.