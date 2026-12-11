import {detailPath} from '/img/catalog-detail-url.js?v=1';
import {cursos} from "/curso/dados.js?v=1";
import {urlSegura} from "/curso/campos.js?v=1";
import {getDocs,query,where} from "https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js";
const list=document.getElementById("cursos-lista"), status=document.getElementById("cursos-status");
const make=(tag,cls,txt)=>{
  const node=document.createElement(tag);node.className=cls;if(txt)node.textContent=txt;return node;
};
try{
  const result=await getDocs(query(cursos,where("publicado","==",true)));
  const items=result.docs.map(d=>({...d.data(),id:d.id})).filter(c=>detailPath("curso",c.id)).sort((a,b)=>(b.atualizadoEm?.seconds??0)-(a.atualizadoEm?.seconds??0));
  status.textContent=items.length?"Escolha um curso para ver como se inscrever.":"Ainda não há cursos disponíveis.";
  for(const c of items){
    const card=make("article","status-card rounded-2xl overflow-hidden flex flex-col");
    const src=urlSegura(c.imagem);
    if(src){
      const img=make("img","w-full aspect-video object-cover");
      img.src=src;img.alt="";img.loading="lazy";img.addEventListener("error",()=>img.remove(),{once:true});card.append(img);
    }
    const body=make("div","p-6 flex flex-col flex-1 gap-3");
    body.append(make("h2","font-display text-xl font-bold",c.nome));
    if(c.modalidade)body.append(make("p","font-semibold",c.modalidade));
    body.append(make("p","whitespace-pre-line break-words",c.descricao));
    if(c.preco)body.append(make("p","font-bold",c.preco));
    const a=make("a","btn-primary font-semibold px-5 py-2 rounded-full self-start mt-auto","Ver detalhes");
    a.href=detailPath("curso",c.id);body.append(a);card.append(body);list.append(card);
  }
}catch{status.textContent="Não foi possível carregar os cursos agora. Atualize a página para tentar de novo.";}
