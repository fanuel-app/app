# Módulo: Filtros

> Camada 1 (técnica).

## Para que serve
Encontrar pessoas pelo histórico ("caminho do servo"): quem crismou, foi ou serviu nos retiros, frequentou ou conduziu célula, está ou não numa equipe, serviu num ministério. Os filtros **prontos** ajudam a planejar o ano; o Núcleo também monta e salva os seus.

## Grupos que usam
Todos, a partir das páginas do Núcleo. Os grupos que aparecem em "Frequentou célula" vêm de `grupos.config.modulos` (os que têm `celulas`), e os de retiros de `GRUPOS_COM_RETIRO`.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/nucleo/filtros` | `FiltrosProntos.tsx` | Núcleo | [Como usar os filtros](../../../../docs/manual/usar-os-filtros.md) |

`LinhaCondicao.tsx` e `condicoes.ts` também são usados em **Montar a equipe** (`modulos/equipe/MontarAno.tsx`).

## Dados
- Busca: `buscarPorCondicoes(condicoes, modo, ano)` em `core/dados/pglite-local.ts`. Cada condição vira um conjunto de pessoas; `modo = 'todas'` cruza com `intersect`, `'alguma'` junta com `union`. `ano` é o ano escolhido no app e vale para as etiquetas dos grupos e a coluna "Serve em" da planilha (`gruposNoAno`).
- Filtros salvos: tabela `filtros_salvos` (migration `20261210000003_filtros_salvos.sql`), com `filtrosSalvos`, `salvarFiltro`, `apagarFiltro` e `restaurarFiltro`. Ver [modelo.md](../../../../docs/tecnica/dados/modelo.md).

## Permissões
| Perfil | Ver | Criar/editar | Excluir |
|---|---|---|---|
| Núcleo | Sim (com celular) | Sim | Sim (com Desfazer) |
| Coordenação geral do grupo | Sim (faz parte do Núcleo) | Sim | Sim |
| Coordenação de ministério | Não | Não | Não |
| Secretaria | Não | Não | Não |

Fase A: a tela só esconde (`podeUsarFiltros`). Fase B: a regra fica no RLS de `filtros_salvos` (`eh_nucleo()`).

## Regras de negócio
1. **Prontos para planejar:** com o ano `A` escolhido, os prontos olham `A - 1` (`filtrosProntos` em `condicoes.ts`). São eles:
   - Podem servir na Persê: crismou em qualquer ano, foi aos dois retiros do Goff e não serviu na Persê;
   - Podem dar célula de Crisma: serviu em pelo menos um retiro da Persê;
   - Serviram nos dois retiros da Persê;
   - Foram aos dois retiros da Crisma;
   - Líderes de célula sem equipe: conduziu célula em `A - 1` e não está em nenhuma equipe em `A`;
   - Crismaram e não voltaram: crismou em `A - 2` e não foi a nenhum retiro do Goff em `A - 1`.
2. **Retiros pela quantidade, não pelo nome:** os nomes dos retiros mudam todo ano (menos os da Crisma). A condição guarda `quantos: number[]` (as caixinhas): `[2]` = nos dois, `[1, 2]` = pelo menos um, `[0]` = em nenhum. As caixinhas vão de 0 até o número de retiros do grupo no ano (`retirosNoAno`).
3. **Condições antigas** (um retiro pelo nome: `participou`, `serviu`, `nao_participou`, `nao_serviu`) continuam funcionando na busca, mas viram "quantos retiros" ao abrir um filtro salvo (`atualizarCondicao`).
4. **Filtros que estavam só no aparelho** (`localStorage`, chave `fanuel.filtrosSalvos`) passam para o banco na primeira vez que a tela abre (`carregarFiltrosSalvos`).
5. **Voltar da ficha** mantém o filtro: o estado da tela fica no `sessionStorage` (`fanuel.filtros.atual`).
6. A ficha abre no grupo em que a pessoa serviu por último; senão, no do último retiro; senão, na Crisma (`grupo` em `PessoaFiltrada`).

## Testes
- `core/dados/pglite-filtros.test.ts`: quantos retiros (nos dois + só em um + em nenhum = turma), crismou em qualquer ano, célula do Goff, "não está em nenhuma equipe", modo "pelo menos uma", os prontos de 2027, salvar/apagar/desfazer, e "Serve em" sem nenhum ano ativo.
- `modulos/filtros/condicoes.test.ts`: caixinhas, frases e condições antigas.
- `npm test` em `app/`.

## Pendências / ideias
- Condição "não frequentou célula" e "saiu da Crisma" (a validar com o Núcleo).
- Os nomes dos retiros dos outros grupos nos dados fictícios são exemplos.
