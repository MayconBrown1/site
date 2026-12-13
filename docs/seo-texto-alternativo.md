# Texto alternativo em SEO: pré-requisito da publicação

O campo opcional `seoTextoImagem` é texto simples de até 180 caracteres. Vazio ou ausente usa o nome do produto e, se não for redundante, o seu tipo. Esse texto é o atributo `alt` da imagem principal nas quatro páginas públicas de detalhe; não muda a descrição do catálogo nem a fonte do Merchant Center. A imagem genérica que é usada quando Software/Matriz não tem foto permanece decorativa (`alt=""`).

Nas regras em uso de **Cursos** e **Ferramentas**, apenas adicione `'seoTextoImagem'` à lista existente do `hasOnly` e acrescente uma condição no validador SEO, preservando as checagens existentes:

~~~firestore
&& (!('seoTextoImagem' in d)
    || (d.seoTextoImagem is string && d.seoTextoImagem.size() <= 180))
~~~

Em Cursos, `d` já é o documento recebido por `validCourse`. Em Ferramentas, use o mesmo documento que valida título/descrição (é `request.resource.data`), na coleção `catalogo_publico_ferramentas/catalogo/itens`. Não altere o titular, os `allow`, o estado publicado/oculto ou outras condições. Software e Matrizes usam `hasAll` e não precisam dessa mudança.

[Boas práticas de imagens da Pesquisa Google](https://developers.google.com/search/docs/appearance/google-images?hl=pt-br).
