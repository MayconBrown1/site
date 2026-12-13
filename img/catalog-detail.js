import {applyProductSeo,noindexMissingProduct,productImageAlt} from "/img/product-seo.js?v=3";
import {relatedProducts,RELATED_READ_LIMIT} from "/img/product-related.js?v=2";
import {validId,detailPath} from "/img/catalog-detail-url.js?v=1";
const main=document.querySelector("[data-detail-kind]"), status=document.getElementById("detalhe-status"), card=document.getElementById("detalhe-item");
const kind=main.dataset.detailKind, id=new URLSearchParams(location.search).get("id"), tools=kind==="ferramentas";
function make(tag,cls,txt){
 const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;
}
async function course(){
 const [{cursos},{urlSegura},{doc,getDocFromServer,getDocsFromServer,query,where,limit}]=await Promise.all([
  import("/curso/dados.js?v=1"), import("/curso/campos.js?v=1"),
  import("https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js")
 ]);
 let snap;
 try{snap=await getDocFromServer(doc(cursos,id));}
 catch(error){if(error.code==="permission-denied")return null;throw error;}
 const data=snap.data();
 if(!data||data.publicado!==true)return null;
 return {name:data.nome, description:data.descricao, image:urlSegura(data.imagem),
  price:data.preco, category:data.modalidade, sale:urlSegura(data.link),seoTitulo:data.seoTitulo,seoDescricao:data.seoDescricao,seoTextoImagem:data.seoTextoImagem,seoRelacionados:data.seoRelacionados,
  async manual(ids){
   const results=await Promise.allSettled(ids.map(id=>getDocFromServer(doc(cursos,id))));
   return results.filter(r=>r.status==="fulfilled"&&r.value.exists()).map(({value})=>{
    const v=value.data();return {id:value.id,name:v.nome,group:v.modalidade,publicado:v.publicado};
   });
  },
  async related(){
   const snap=await getDocsFromServer(query(cursos,where("publicado","==",true),limit(RELATED_READ_LIMIT)));
   return snap.docs.map(d=>{
    const v=d.data();
    return {id:d.id,name:v.nome,group:v.modalidade,publicado:v.publicado};
   });
  }
 };
}
async function tool(){
 const {loadTools}=await import("/ferramentas/catalog-data.js?v=seo-3");
 const items=await loadTools();
 const p=items.find(item=>item.id===id);
 if(!p)return null;
 return {name:p.name,description:p.descricao,image:p.image,price:p.price,category:p.grupo,sale:p.href,seoTitulo:p.seoTitulo,seoDescricao:p.seoDescricao,seoTextoImagem:p.seoTextoImagem,seoRelacionados:p.seoRelacionados,
  manual:ids=>items.filter(v=>ids.includes(v.id)).map(v=>({id:v.id,name:v.name,group:v.grupo,oculta:v.oculta})),
  related:()=>items.map(v=>({id:v.id,name:v.name,group:v.grupo,oculta:v.oculta}))
 };
}
function render(item){
 const body=make("div","mb-detail-info");
 if(item.category)body.append(make("span","mb-detail-tag",item.category));
 body.append(make("h1","",item.name));
 if(item.description)body.append(make("p","mb-detail-description",item.description));
 if(item.price)body.append(make("p","mb-detail-price",item.price));
 if(item.sale){
  const u=new URL(item.sale,location.origin);
  const selfPath="/"+kind+"/produto/";
  // Accept the original sale URL, but never send the visitor back to this detail page.
  if((u.protocol==="https:"||u.origin===location.origin) && !u.username&&!u.password &&
    !(u.origin===location.origin && (u.pathname===selfPath||u.pathname===selfPath+"index.html"))){
    const direct=u.hostname==="pay.cakto.com.br";
    const link=make("a","mb-detail-cta",tools?(direct?"Comprar":"Ir para a página de venda"):"Inscrever-se");
    link.href=u.href;body.append(link);
  }
 }
 if(item.image){
  const figure=make("div","mb-detail-media"), img=make("img");
  img.src=item.image;img.alt=productImageAlt(item,kind);img.decoding="async";
  img.addEventListener("error",()=>{figure.remove();card.classList.remove("mb-has-image");},{once:true});
  figure.append(img);card.classList.add("mb-has-image");card.append(figure);
 }
 card.append(body);card.hidden=false;status.hidden=true;applyProductSeo(item,kind,id);
}
if(!validId(id)||!detailPath(kind,id)){noindexMissingProduct();status.textContent="Item não encontrado.";}
else {
 try{
  const item=await (tools?tool():course());
  if(item){
   render(item);
   relatedProducts(main,{
    kind,current:{id,name:item.name,group:item.category},load:item.related,manualIds:item.seoRelacionados,loadManual:item.manual,
    catalogUrl:tools?"/ferramentas/":"/curso/",
    catalogLabel:tools?"Ver todas as ferramentas":"Ver todos os cursos"
   });
  }
  else {noindexMissingProduct();status.textContent=tools?"Ferramenta não encontrada.":"Curso não encontrado ou ainda não publicado.";}
 }catch{status.textContent="Não foi possível carregar agora. Atualize a página para tentar de novo.";}
}
