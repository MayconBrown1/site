# SEO nos cadastros: verificação antes de publicar

Os editores usam dois campos opcionais no próprio documento, `seoTitulo` (até 80 caracteres) e `seoDescricao` (até 240 caracteres). A seção não marca nem envia um item ao Merchant Center. Sem os campos, o detalhe renderizado usa o nome e a descrição do cadastro como antes. O título, a metadescrição e o canônico são montados no navegador; o Google pode adotar outros textos e a mudança não garante indexação.

## Regras: alterações sugeridas, ainda não aplicadas

Antes de aprovar uma publicação, confira **as regras em vigor** e faça uma cópia para comparação. Não substitua o arquivo inteiro pelo exemplo abaixo.

- **Cursos:** em `validCourse()`, inclua `'seoTitulo', 'seoDescricao'` no `d.keys().hasOnly([...])`. Logo após a lista, acrescente `&& validProductSeo(d)`. Mantenha as demais condições e os `allow` idênticos.
- **Ferramentas:** somente na validação da coleção `catalogo_publico_ferramentas/catalogo/itens`, inclua `'seoTitulo', 'seoDescricao'` na lista `request.resource.data.keys().hasOnly([...])`. Acrescente `&& validProductSeo(request.resource.data)`. Mantenha `validProduct`, os limites dos campos existentes e os `allow` idênticos.
- **Software e matrizes:** a regra lida em produção usa `hasAll`, não `hasOnly`, e não exige mudança para incluir os campos opcionais. O formulário também aplica os limites.
- O trecho deve ficar no mesmo escopo Firestore em que o validador é chamado. Não altere a visibilidade de rascunhos ou ferramentas ocultas, o login, o proprietário, nem qualquer coleção fora dessas duas rotas.

~~~firestore
function validProductSeo(d) {
  return (!('seoTitulo' in d) ||
    (d.seoTitulo is string && d.seoTitulo.size() <= 80))
    && (!('seoDescricao' in d) ||
    (d.seoDescricao is string && d.seoDescricao.size() <= 240));
}
~~~

A ausência de campo e o texto vazio são válidos, para manter cadastros antigos e permitir limpar o SEO existente. Teste em projeto de teste/emulador: criar e editar com ambos, atualizar sem SEO, limpar, rejeitar tipos diferentes ou texto longo, negar escrita de outra conta e provar que rascunhos/ocultos continuam com a mesma visibilidade.

[Princípios de SEO em JavaScript, Google Search Central](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics?hl=pt-br)
