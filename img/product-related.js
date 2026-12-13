import {productCanonical} from "/img/product-seo.js?v=2";
export const RELATED_READ_LIMIT=6;
const MAX_VISIBLE=3;
const clean=text=>typeof text==="string"?text.replace(/\s+/g," ").trim():"";
const key=text=>clean(text).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const heading={software:"Softwares relacionados",matriz:"Matrizes relacionadas",ferramentas:"Ferramentas relacionadas",curso:"Cursos relacionados"};
const style="/img/product-related.css?v=1";

function getPicks(candidates,current,kind,category){
 const takenId=new Set([current.id]),takenName=new Set([key(current.name)]);
 const preferred=key(current.group);
 const sorted=preferred?[...candidates].sort((a,b)=>Number(key(b.group)===preferred)-Number(key(a.group)===preferred)):candidates;
 const results=[];
 for(const c of sorted){
  if(!c||c.oculta===true||c.publicado===false||takenId.has(c.id))continue;
  if(kind==="curso"&&c.publicado!==true)continue;
  if(kind==="ferramentas"&&preferred&&key(c.group)!==preferred)continue;
  const name=clean(c.name),nkey=key(name);
  if(!name||takenName.has(nkey))continue;
  const canonical=productCanonical(kind,c.id,category);
  if(!canonical)continue;
  const url=new URL(canonical);
  takenId.add(c.id);takenName.add(nkey);
  results.push({name,url:url.pathname+url.search});
  if(results.length>=MAX_VISIBLE)break;
 }
 return results;
}

export function relatedProducts(target,{kind,current,category,catalogUrl,catalogLabel,load}){
 if(!document.querySelector('link[href="'+style+'"]')){
  const css=document.createElement("link");css.rel="stylesheet";css.href=style;document.head.append(css);
 }
 const section=document.createElement("section");
 section.className="product-related";
 const title=document.createElement("h2");title.id="product-related-title";title.textContent="Explore o catálogo";
 section.setAttribute("aria-labelledby",title.id);
 const list=document.createElement("ul");list.hidden=true;
 const more=document.createElement("a");
 more.className="product-related-more";more.href=catalogUrl;more.textContent=catalogLabel;
 section.append(title,list,more);
 target.append(section);
 Promise.resolve().then(load).then(items=>{
  if(!Array.isArray(items)||!section.isConnected)return;
  const picks=getPicks(items,current,kind,category);
  if(!picks.length)return;
  title.textContent=heading[kind];
  for(const item of picks){
   const li=document.createElement("li"),a=document.createElement("a");
   a.href=item.url;a.textContent=item.name;li.append(a);list.append(li);
  }
  list.hidden=false;
 }).catch(()=>{});
}
