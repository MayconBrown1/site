// Shared by the admin preview and the rendered public product detail.
export const SEO_LIMITS = Object.freeze({seoTitulo:80,seoDescricao:240,seoTextoImagem:180});
const SITE = "https://mayconbrown.com.br";
const SITE_NAME = "Maycon Brown";
const trim = (value, limit) => typeof value==="string"
  ? value.replace(/[\u0000-\u001f\u007f\s]+/g," ").trim().slice(0,limit).trimEnd()
  : "";

export function relatedIds(input,current=""){
 if(!Array.isArray(input))return [];
 return [...new Set(input.filter(id=>typeof id==="string"&&id!==current&&/^[A-Za-z0-9_-]{1,150}$/.test(id)))].slice(0,3);
}

export function seoFields(data) {
 const result={};
 for(const [field,limit] of Object.entries(SEO_LIMITS)){
  const value=trim(data?.[field],limit);
  if(value)result[field]=value;
 }
 if(Array.isArray(data?.seoRelacionados))result.seoRelacionados=relatedIds(data.seoRelacionados);
 return result;
}

function excerpt(value, max=155){
 const text=trim(value,3000);
 if(text.length<=max)return text;
 const cut=text.slice(0,max);
 const space=cut.lastIndexOf(" ");
 return (space>max-25?cut.slice(0,space):cut).trimEnd()+"…";
}

export function productSeoText({name,description,...data}) {
 const tags=seoFields(data);
 const summary=tags.seoDescricao || excerpt(description);
 const text=tags.seoTitulo || trim(name,120);
 return {
  title:text ? (/(?:^|\|\s*)Maycon Brown$/i.test(text) ? text : text+" | "+SITE_NAME) : SITE_NAME,
  description:summary || (text ? "Confira os detalhes de "+text+" na Maycon Brown." : "")
 };
}

export function productImageAlt(product,kind){
 const custom=seoFields(product).seoTextoImagem;
 if(custom)return custom;
 const name=trim(product?.name,140);
 if(!name)return "";
 const type={software:"Software",matriz:"Matriz de bordado",ferramentas:"Ferramenta",curso:"Curso"}[kind];
 if(!type||name.toLowerCase().includes(type.split(" ")[0].toLowerCase()))return name;
 return name+" — "+type;
}

export function productCanonical(kind,id,category){
 if(!["software","matriz","ferramentas","curso"].includes(kind)||typeof id!=="string"||!/^[A-Za-z0-9_-]{1,150}$/.test(id))return "";
 const params=new URLSearchParams();
 if(kind==="software"||kind==="matriz"){
  if(typeof category!=="string"||!/^[a-z0-9-]+$/.test(category))return "";
  params.set("categoria",category);
 }
 params.set("id",id);
 return SITE+"/"+kind+"/produto/?"+params.toString();
}

function tag(selector, name, properties) {
 const nodes=Array.from(document.head.querySelectorAll(selector));
 const element=nodes.shift()||document.createElement(name);
 for(const [key,value] of Object.entries(properties))element.setAttribute(key,value);
 nodes.forEach(node=>node.remove());
 if(!element.isConnected)document.head.append(element);
}

export function applyProductSeo(product, kind, id, category) {
 const {title,description}=productSeoText(product);
 document.title=title;
 tag('meta[name="description"]',"meta",{name:"description",content:description});
 const url=productCanonical(kind,id,category);
 if(url)tag('link[rel="canonical"]',"link",{rel:"canonical",href:url});
}

export function noindexMissingProduct() {
 tag('meta[name="robots"]',"meta",{name:"robots",content:"noindex,follow"});
}
