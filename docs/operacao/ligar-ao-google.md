# Ligar o app ao Google, para criar planilhas

Faz funcionar o botão **Criar cópia no Google Planilhas** ([ADR-0016](../tecnica/adr/0016-criar-planilha-no-google-drive.md)). É feito **uma vez só**, por quem cuida do projeto no Google Cloud, e leva a um **ID do cliente**. O ID **não é segredo**: ele aparece no navegador de quem usa o app.

> Os nomes dos botões do Google Cloud mudam de vez em quando. **A validar** na primeira vez.

1. Entre em https://console.cloud.google.com e escolha, no alto, o projeto das planilhas (veja [contas-e-acessos.md](contas-e-acessos.md)).
2. Busque **Google Drive API**, abra e toque em **Ativar**.
3. Busque **Google Auth Platform** (antes "Tela de permissão OAuth") e toque em **Começar**. Nome do app: `FanuApp`. Público: **Externo**. Preencha os e-mails de contato.
4. Em **Público-alvo**, toque em **Publicar app**. Sem isso, só entram as pessoas cadastradas como teste.
5. Em **Clientes**, toque em **Criar cliente**. Tipo: **Aplicativo da Web**. Nome: `App Fanuel`.
6. Em **Origens JavaScript autorizadas**, adicione uma por vez:
   - `https://fanuel-app.github.io`
   - `http://localhost:5173`

   Não precisa preencher "URIs de redirecionamento".
7. Toque em **Criar** e copie o **ID do cliente**. Ele termina em `.apps.googleusercontent.com`.
8. Coloque o ID em `app/src/core/google/cliente.ts`.

Se aparecer também uma **chave secreta do cliente**, ela não é usada. Não copie, não mande a ninguém e não coloque no projeto.

**Demorou para funcionar?** O Google pode levar alguns minutos para aceitar uma origem nova.

## Como está hoje
Feito em 2026-12-30, no modo **Testando** (o passo 4 ficou para a fase B, porque publicar exige uma Política de Privacidade). Nesse modo, só cria planilha a conta cadastrada em **Público-alvo › Usuários de teste**, e o Google avisa que o app está em teste. Grupo novo vai usar? Cadastre a conta dele ali. Quem só recebe a planilha compartilhada não precisa.
