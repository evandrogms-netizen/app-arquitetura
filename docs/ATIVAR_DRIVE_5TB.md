# Como ativar o backup automático no Google Drive (5 TB)

É **100% gratuito**, leva menos de **3 minutos** e funciona tanto no **celular (aplicativo)** quanto no **navegador**.  
Todas as plantas e pranchas vão direto para a pasta **`TraçoLab - Plantas`** na sua própria conta Google.

---

## 4 passos simples

### 1. Abra o criador de scripts do Google
1. Acesse [https://script.google.com](https://script.google.com) usando a conta Google com o espaço de **5 TB**.
2. Clique em **Novo projeto**.

### 2. Cole o código pronto
1. Apague o texto que vier escrito no editor.
2. Abra o arquivo [`GOOGLE_DRIVE_SCRIPT.gs`](./GOOGLE_DRIVE_SCRIPT.gs), copie tudo e cole lá dentro.
3. Na linha `CHAVE_FAMILIA`, troque `'TROQUE-PELA-SUA-SENHA-DA-FAMILIA'` por um código simples que só vocês saibam (exemplo: `'casa-azer-2027'`).
4. Clique em **Salvar** (ícone de disquete).

### 3. Publique o link da pasta
1. Clique em **Implantar** → **Nova implantação**.
2. Clique na engrenagem ao lado de "Selecionar tipo" e escolha **App da Web**.
3. Preencha assim:
   - **Executar como:** `Eu (seu e-mail)`
   - **Quem pode acessar:** `Qualquer pessoa` *(fique tranquilo: só quem tiver o seu código da família consegue salvar ou ler a pasta!)*
4. Clique em **Implantar**, autorize o acesso à sua conta Google e **copie o link gerado** (termina com `/exec`).

### 4. Ligue no TraçoLab
Você tem duas opções fáceis:

- **Opção A — Já sair conectado no celular e no site (recomendado):**
  No GitHub do projeto, vá em **Settings → Secrets and variables → Actions → New repository secret** e crie dois segredos:
  1. `VITE_DRIVE_BRIDGE_URL` → cole o link `/exec`
  2. `VITE_DRIVE_BRIDGE_KEY` → cole o mesmo código da família

- **Opção B — Colar uma única vez direto no aplicativo:**
  Abra a aba **Projetos → Backup no Google Drive**, toque em **Ativar com link da família**, cole o link e o código, e pronto!

A partir daí, cada desenho do Azer é guardado automaticamente na pasta **`TraçoLab - Plantas`** — mesmo quando ele fecha o app ou fica sem internet (envia sozinho quando o Wi-Fi voltar).

---

> **Importante se os amigos do Azer usarem o mesmo link ou aplicativo:**
>
> **NÃO** coloque o link do Google Drive nos *Secrets* do GitHub. Em vez disso, use apenas a **Opção B** (colar o link e o código da família **dentro do aplicativo no celular do Azer**).
>
> Assim, cada amigo salva seus desenhos de forma 100% isolada no próprio celular (e pode trocar plantas enviando o arquivo pela aba **Projetos → Exportar arquivo**), enquanto só o celular do Azer envia backup para o Drive de 5 TB da família.
