# AGENTS.md — TraçoLab

Este arquivo define as regras fixas e inegociáveis do projeto **TraçoLab** (`evandrogms-netizen/app-arquitetura`). Leia antes de criar ou alterar qualquer código, texto ou layout.

## 1. Usuários reais

- **Primo de 12 anos**: iniciante em arquitetura, usa um **Galaxy S20** com pouca memória livre. Precisa de interface direta, toque confortável, resposta rápida e liberdade total para experimentar.
- **Tio de ~40+ anos**: pouca familiaridade com tecnologia ou IA. Precisa de textos claros, botões autoexplicativos, zero sustos e zero telas confusas.

## 2. Idioma e comunicação

- **100% em português simples e natural** (Brasil).
- **Zero palavras em inglês na interface (UI)**: evite termos como *save*, *load*, *sync*, *reset*, *grid*, *layer*, *undo/redo*, *settings*, *blueprint* (use **Modo Escuro / Planta Azul** ou **Desenho Técnico** na UI quando possível — o nome técnico interno pode ser Blueprint).
- **Zero jargões técnicos sem explicação**: sempre que um termo real de arquitetura aparecer (ex.: *cota*, *pé-direito*, *planta baixa*, *circulação*, *vão*), explique em uma frase curta e amigável.

## 3. Filosofia de produto: mais livre do que educativo

- O aplicativo abre **pronto para construir livremente** na aba **Criar**.
- Aprender, **Missões** e **Guia** são descobertas **opcionais** que **nunca travam** a criação.
- Nada de cadastro obrigatório, tela de login, senha ou backend pago.
- O apelido opcional do primeiro acesso serve apenas para assinar o **carimbo das plantas** e pode ser pulado com um toque.

## 4. Estética "Prancheta Viva"

Meio-termo entre prancheta de arquitetura e caderno amigável.

### Paleta Modo Papel (padrão)
- Fundo papel quente: `#F7F4ED`
- Cards e superfícies elevadas: `#FFFFFF`
- Borda suave: `#E2DDD2`
- Texto principal (grafite): `#2B2D2F`
- Cor principal (azul técnico / blueprint): `#1D4E6B`
- Destaque quente (terracota): `#D95D39`
- Apoio / sucesso (verde musgo): `#3E7B5B`

### Paleta Modo Blueprint Escuro (alternância opcional)
- Fundo principal: `#13293D`
- Superfícies/cards elevados em azul-petróleo escuro harmônico com boa legibilidade e contraste.
- Linhas de grade/traço discretas em branco translúcido.

### Tipografia
- Interface e títulos: **`Plus Jakarta Sans`**
- Medidas, cotas e números: **`JetBrains Mono`** com `font-variant-numeric: tabular-nums`

### Proibições visuais
- **Proibido** visual escuro roxo/neon.
- **Proibido** cara de painel/dashboard SaaS corporativo.
- **Proibido** popups bloqueantes ou excesso de elementos na tela inicial.

## 5. Leveza extrema (Galaxy S20)

- Meta de **APK final <= 12 MB** (quando empacotado futuramente).
- **Nada de imagens, vídeos, fontes pesadas ou assets grandes embutidos** no repositório sem necessidade.
- Prefira ícones vetoriais leves (`lucide-react`), CSS puro/Tailwind e armazenamento local leve (`idb` / IndexedDB e `localStorage`).
- Animações curtas, suaves e econômicas (respeitando `prefers-reduced-motion`).

## 6. Arquitetura e convenções atuais

- Stack base: **React + TypeScript + Vite + Tailwind CSS + Motion + Zustand + Lucide Icons + `idb`**.
- Layout **mobile-first**, validado em **390×844**.
- Navegação inferior fixa com 4 abas:
  1. **Criar** (tela inicial padrão)
  2. **Projetos** (plantas modelo + projetos salvos)
  3. **Missões** (clientes criativos opcionais)
  4. **Guia** (glossário + medidas + dicas)
- Alvos de toque mínimos confortáveis (≥ 44px em telas de toque) e respeito a `safe-area-inset-*`.

## 7. Escopo e evolução

- Não adicione dependências pesadas ou serviços pagos sem necessidade.
- Sempre valide `npm run build` antes de concluir uma entrega.
- Mantenha código limpo, modular e fácil de evoluir para o editor 2D em Konva e sincronização opcional no Google Drive nas próximas etapas.
