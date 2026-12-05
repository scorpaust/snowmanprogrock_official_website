# Alertas de segurança aceites

Revisto com `npm audit --omit=dev`. Não há alertas críticos.

| Pacote | Gravidade | Problema | Porque fica |
|---|---|---|---|
| `zod` 3 | Alta | Listas enormes podem gastar demasiada memória | A correção exige a versão 4, que não é compatível com o `drizzle-zod` em uso. O Express recusa JSON acima de 100 KB, o que limita o tamanho das listas. Não subir esse limite sem rever este ponto |
