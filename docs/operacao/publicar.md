# Publicar o app (GitHub Pages)

> Camada 2 (operação). Como o app chega ao link que as pessoas abrem.

## Como funciona
A cada `push` na branch `main`, o workflow `.github/workflows/publicar.yml`:
1. instala as dependências do app (`app/`);
2. roda os testes (`npm test`) e, se algum falhar, **não publica**;
3. gera o app (`npm run build`);
4. publica a pasta `app/dist` no GitHub Pages.

O link fica como `https://<organizacao>.github.io/<repositorio>/`.

## Configuração única (quando a Organization existir)
1. Crie a Organization no GitHub e o repositório (público) dentro dela.
2. No repositório, abra **Settings → Pages** e, em **Build and deployment → Source**, escolha **GitHub Actions**.
3. Envie o código para a branch `main`. A primeira publicação leva alguns minutos.
4. O link aparece em **Settings → Pages** e na aba **Actions**, no passo "deploy".

## Rodar no computador (para quem desenvolve)
Requer Node 22 (`.nvmrc`).
```bash
cd app
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes
npm run build      # gera app/dist
npm run preview    # testa a versão de produção em http://localhost:4173
```
Depois de mudar `src/design-system/tokens.json`, rode `npm run tokens`.

## Se der errado
- **A Action falhou nos testes:** abra a aba **Actions**, entre no workflow com ✗ e leia o passo em vermelho. O app publicado continua sendo a última versão que deu certo.
- **O app não atualizou no celular:** feche e abra o app. Deve aparecer "Nova versão disponível, toque em Atualizar".
- **Workflows parados:** o GitHub desativa workflows agendados de repositórios públicos depois de 60 dias sem atividade. Este workflow não é agendado (roda a cada push), então não é afetado.
