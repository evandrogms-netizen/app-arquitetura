# Como ativar o Backup no Google Drive (gratuito)

O **TraçoLab** funciona 100% sem internet e sem conta. Se quiser guardar todas as plantas e pranchas automaticamente na pasta **`TraçoLab - Plantas`** do Google Drive (ideal para não encher a memória do celular do Azer), siga estes 5 passos simples:

## Passo 1 — Criar o projeto gratuito no Google Cloud
1. Acesse [console.cloud.google.com](https://console.cloud.google.com) com sua conta Google.
2. Clique em **Selecionar projeto** → **Novo projeto**.
3. Dê o nome **`TraçoLab`** e clique em **Criar**.

## Passo 2 — Ativar a API do Google Drive
1. No menu lateral, vá em **APIs e serviços** → **Biblioteca**.
2. Pesquise por **Google Drive API**, abra e clique em **Ativar**.

## Passo 3 — Configurar a tela de permissão (escopo mínimo)
1. Vá em **APIs e serviços** → **Tela de permissão OAuth** (ou **Google Auth Platform**).
2. Escolha **Externo**, preencha o nome **`TraçoLab`** e seu e-mail.
3. Em **Escopos**, adicione apenas:
   `https://www.googleapis.com/auth/drive.file`
   *(Assim o app só enxerga a pasta e os arquivos que ele mesmo criar — nunca acessa outros arquivos do seu Drive!)*
4. Em **Usuários de teste**, adicione os e-mails da família que vão usar o app enquanto estiver em teste.

## Passo 4 — Criar o Client ID (Aplicativo da Web)
1. Vá em **Credenciais** → **Criar credenciais** → **ID do cliente OAuth**.
2. Em **Tipo de aplicativo**, escolha **Aplicativo da Web**.
3. Em **Origens JavaScript autorizadas**, adicione:
   - `http://localhost:5173`
   - `http://127.0.0.1:4173`
   - `https://evandrogms-netizen.github.io`
4. Clique em **Criar** e copie o **ID do cliente** (termina em `.apps.googleusercontent.com`).

## Passo 5 — Colocar no projeto e no GitHub
- **No computador local:** crie um arquivo `.env` na raiz do projeto com:
  ```env
  VITE_GOOGLE_CLIENT_ID=SEU_ID_AQUI.apps.googleusercontent.com
  ```
- **No GitHub (para publicação automática):** abra o repositório → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** e crie:
  - Nome: `VITE_GOOGLE_CLIENT_ID`
  - Valor: `SEU_ID_AQUI.apps.googleusercontent.com`

Pronto! Ao reiniciar o app ou publicar novamente, o botão **Conectar Google Drive** na aba **Projetos** passa a funcionar imediatamente.
