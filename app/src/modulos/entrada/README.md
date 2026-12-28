# Módulo: entrada

> Camada 1 (técnica).

## Para que serve
Primeira tela do protótipo: escolher com qual perfil ver o app. **Não é login e não protege nada**; só simula o que cada perfil enxerga.

## Telas
| Rota | Tela | Perfis que acessam |
|---|---|---|
| `/` | `TelaEntrada.tsx` | quem ainda não escolheu um perfil |

## Regras de negócio
1. Os perfis oferecidos são `PERFIS_DEMONSTRACAO` (`core/permissoes/perfis.ts`).
2. A escolha fica no navegador (`fanuel.perfil`). Com um perfil salvo, `/` vai direto para o início do grupo dele; a coordenação geral do Fanuel vai para o Núcleo (`grupoInicial`).
3. **Trocar perfil**, no menu e na faixa do grupo, volta para cá.

## Pendências
Na fase B, vira "Entrar com Google", e o perfil passa a vir da equipe do ano.
