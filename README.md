# One More Hand

> *"Você tem uma dívida impagável com o Sindicato. A única saída é uma mesa de cartas nos porões de Neo-Kowloon. Dinheiro não é a única moeda aceita. Se as fichas acabarem, você sempre pode apostar um braço, ou os próprios olhos."*

**One More Hand** é um jogo multiplayer web de cartas com temática Cyberpunk que mescla mecânicas clássicas de **Poker (Texas Hold'em)** com **Blackjack (21)**, envolvido em um sistema brutal de sobrevivência corporal.

---

## 🎲 Visão Geral do Jogo

O jogo funciona em um sistema contínuo de rodadas (Mãos), onde de 2 a 4 jogadores competem para acumular dinheiro e pagar sua dívida com o agiota antes que percam a vida.

A partida progride em **Fases**:
1. **Ante (Taxa da Mesa):** Todos pagam uma pequena taxa obrigatória.
2. **Distribuição & Apostas às Cegas:** Os jogadores recebem duas cartas (uma virada para cima, outra para baixo). A rodada 1 possui **apenas mecânicas de Poker** (Passar, Cobrir, Aumentar, Desistir).
3. **Revelação e Blackjack (Rounds 2 ao 5):** Os jogadores olham sua carta oculta. A partir daqui, além das apostas, os jogadores devem tomar decisões de **Blackjack** (`Hit` para comprar mais uma carta ou `Stand` para manter a mão). O objetivo é chegar o mais perto possível de **21 pontos** sem estourar.
4. **Showdown:** As cartas são reveladas. O jogador mais próximo de 21 sem estourar ganha o pote.
5. **Mercado Negro (Shop):** O submundo abre suas portas. Jogadores podem **vender partes do corpo** para continuar no jogo, comprar próteses (caso tenham perdido órgãos originais) ou instalar melhorias neurais para trapacear.

---

## 🦾 Sistema de Apostas Corporais & Debuffs

Quando o dinheiro acaba (ou para intimidar os oponentes), os jogadores podem apostar **Partes do Corpo**. Se perderem a mão, o Sindicato vem fazer a cobrança. A perda de uma parte orgânica não é apenas cosmética — ela impacta severamente a jogabilidade:

- 👁️ **Olhos:** O jogador fica cego. A interface fica coberta por trevas e ele **não pode mais ver suas próprias cartas ocultas** (mas ainda pode jogar às cegas).
- 🗣️ **Cordas Vocais:** O jogador perde a capacidade de falar, sendo **impedido de Aumentar (Raise)** as apostas. Ele só pode Passar, Cobrir ou Desistir.
- 👂 **Tímpanos:** O jogador fica surdo. Seus oponentes podem realizar apostas furtivas.
- 🦾 **Braço (Esquerdo/Direito):** O jogador fica com dificuldades motoras. Há uma **chance de 25% de derrubar a carta virada para cima** na mesa, revelando acidentalmente seu valor antes da hora.

*Como último recurso, o jogador pode realizar a Aposta de Vida (`Life Bet`). Se perder, a morte é permanente e ele é expulso da partida.*

---

## 💻 Mercado Negro e Implantes Neurais

Durante a Fase do Mercado, é possível recuperar suas capacidades motoras comprando **Próteses Cibernéticas** (que anulam os debuffs da perda de órgãos originais, mas estão sujeitas a *Glitchs* e falhas) ou adquirir **Upgrades Neurais**:

- **Módulo Visão-X:** Permite ver uma carta oculta de um adversário aleatório a cada rodada.
- **Audição Ultrassônica:** O HUD notifica você automaticamente quando um oponente pedir carta e estiver perigosamente perto de 21 (entre 12-16) ou estourar.
- **Módulo Hacker:** Permite sabotar uma prótese de um oponente, desativando-a para o próximo turno.
- **Injetor de Adrenalina:** Imunidade a travamentos cibernéticos (*spasms*).

---

## 🛠️ Tecnologias Utilizadas

Este projeto foi construído do zero, sem uso de frameworks pesados, garantindo máxima performance e entendimento do fluxo do jogo.

* **Backend:** Node.js puro utilizando a biblioteca `ws` para WebSockets nativos de alta performance.
* **Frontend (Lógica):** JavaScript (Vanilla ES6) estruturado modularmente (`GameEngine`, `PhaseManager`, `GameRoom`, `ShopManager`).
* **Frontend (UI/UX):** HTML5 Semântico e CSS3 puro. Design Cyberpunk criado com gradientes neon, glassmorfismo e animações em 3D para as cartas (metodologia BEM para as classes de estilo).

---

## 🚀 Como Rodar Localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/en/) (versão 18+ recomendada)
- NPM (incluso no Node)

### Instalação

1. Clone o repositório para sua máquina.
2. Navegue até a pasta do projeto via terminal.
3. Instale as dependências executando:
   ```bash
   npm install
   ```

### Iniciando o Servidor

1. Inicie o servidor WebSocket executando:
   ```bash
   npm start
   ```
   *Ou `node server/index.js`*
2. O servidor iniciará e ficará escutando na porta **3000**.

### Acessando o Jogo

1. Abra o navegador e acesse: `http://localhost:3000`
2. Você pode abrir várias abas no navegador (ou janelas anônimas) para simular diferentes jogadores entrando na mesma sala.
3. Insira seu nome, conecte-se e, quando o anfitrião clicar em "Iniciar", o jogo começará.

---

## ⚖️ Condição de Vitória
A sessão continua em um loop frenético de mãos e paradas no Mercado Negro até que um dos jogadores consiga acumular **uma porcentagem equivalente a 90% de todo o dinheiro inicial somado da mesa**.

Ao atingir essa meta, um botão dourado **"🔥 PAGAR AGIOTA 🔥"** aparecerá na loja. O primeiro a clicar ganha a liberdade e vence o jogo, enquanto o resto da mesa fica à mercê dos cobradores de dívida.

---

> *"Boa sorte na mesa. Você vai precisar."*