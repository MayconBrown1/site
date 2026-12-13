import {SEO_LIMITS,seoFields,productSeoText} from "/img/product-seo.js?v=2";
const examples={
 software:["Editor de imagens para Windows","Edite fotos e crie peças para redes sociais no Windows. Confira os requisitos e o que está incluído.","Janela do editor com controles de brilho e contraste"],
 matriz:["Matriz de bordado de girassol em PES","Borde um girassol em máquina doméstica. Confira os tamanhos do desenho e os formatos disponíveis.","Desenho bordado de girassol com pétalas amarelas"],
 ferramentas:["Gerador de currículo em PDF","Preencha suas informações e monte um currículo em PDF pronto para imprimir ou compartilhar.","Prévia do currículo com as seções de experiência e formação"],
 curso:["Curso de bordado à máquina para iniciantes","Aprenda a preparar a máquina, escolher a linha e fazer os primeiros bordados. Veja o conteúdo e a duração.","Capa do curso com uma máquina de bordado e carretéis de linha"]
};
function node(tag, text="", className=""){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(className)el.className=className;
 return el;
}

export function productSeoEditor(form,kind,actions){
 const [sampleTitle,sampleDescription,sampleAlt]=examples[kind];
 const style="/admin/product-seo-editor.css?v=1";
 if(!document.querySelector('link[href="'+style+'"]')){
  const link=node("link");link.rel="stylesheet";link.href=style;document.head.append(link);
 }
 const section=node("details","","product-seo-editor");
 const summary=node("summary","SEO do produto (opcional)");
 const intro=node("p","Personalize o resultado de busca e descreva a imagem do produto. Se deixar os campos em branco, usaremos os dados do cadastro. Isso não envia o produto ao Merchant Center.","product-seo-hint");
 const controls={};
 function field(key,labelText,tip,example){
  const label=node("label",labelText), wrap=node("div","","product-seo-field");
  const input=node(key==="seoTitulo"?"input":"textarea");
  const help=node("small",tip,"product-seo-hint"), count=node("small","","product-seo-count");
  input.name=key;input.id=form.id+"-"+key;input.maxLength=SEO_LIMITS[key];input.placeholder="Ex.: "+example;
  if(key!=="seoTitulo")input.rows=key==="seoDescricao"?3:2;
  label.htmlFor=input.id;help.id=input.id+"-hint";count.id=input.id+"-count";
  input.setAttribute("aria-describedby",help.id+" "+count.id);
  controls[key]={input,count};
  wrap.append(label,input,help,count);
  return wrap;
 }
 const preview=node("div","","product-seo-preview");
 const previewTitle=node("strong","","product-seo-preview-title"), previewDescription=node("p");
 preview.append(node("span","Prévia ilustrativa · mayconbrown.com.br","product-seo-hint"),previewTitle,previewDescription,node("small","O Google pode exibir outro título ou resumo. A prévia não garante indexação nem posição na busca.","product-seo-hint"));
 section.append(summary,intro,
  field("seoTitulo","Título para a busca","Comece pelo nome, diga o que diferencia o produto e use as palavras que seu cliente realmente pesquisaria, sem repetir termos.",sampleTitle),
  field("seoDescricao","Descrição para a busca","Resuma em 1 ou 2 frases o que o cliente recebe, para quem serve e um detalhe útil. Não coloque uma lista de palavras-chave.",sampleDescription),
  field("seoTextoImagem","Descrição da imagem (texto alternativo)","Explique em uma frase o que realmente aparece na foto. Não repita palavras-chave nem comece com ‘imagem de’. Se ficar em branco, usamos o nome do produto como alternativa.",sampleAlt),
  preview);
 form.insertBefore(section,actions);
 let stored={};
 function refresh(){
  for(const [key,c] of Object.entries(controls))c.count.textContent=c.input.value.length+" / "+SEO_LIMITS[key]+" caracteres";
  const data=Object.fromEntries(Object.entries(controls).map(([key,c])=>[key,c.input.value]));
  const tags=productSeoText({name:form.elements.nome.value,description:form.elements.descricao.value,...data});
  previewTitle.textContent=tags.title;
  previewDescription.textContent=tags.description || "O resumo aparecerá aqui quando você preencher a descrição.";
 }
 form.addEventListener("input",refresh);
 return {
  load(product={}){
   stored=seoFields(product||{});
   for(const [key,c] of Object.entries(controls))c.input.value=stored[key]||"";
   section.open=false;
   refresh();
  },
  read(){
   const values=seoFields(Object.fromEntries(Object.entries(controls).map(([key,c])=>[key,c.input.value])));
   for(const key of Object.keys(stored))if(!values[key])values[key]="";
   return values;
  }
 };
}
