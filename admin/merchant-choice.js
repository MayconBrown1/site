const endpoint="https://merchant-feed-brown.brownn.workers.dev/selecionados";
export function merchantChoice({auth,kind,category,box,help}){
 let id=null, initial=false, loading=false, reason="", version=0, accessError="";
 const hint="Só entra na fonte do Google quando você marcar e salvar. O Google busca o arquivo uma vez por dia.";
 async function call(method,query,body){
  const user=auth.currentUser;
  if(!user)throw Error("Entre na conta proprietária para usar a seleção do Google.");
  const token=await user.getIdToken();
  const r=await fetch(endpoint+(query?"?"+query:""),{method,headers:{"Authorization":"Bearer "+token,...body?{"Content-Type":"application/json"}:{}},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(7000)});
  const d=await r.json();
  if(!r.ok)throw Error(d.error||"Não consegui falar com a integração do Google.");
  return d;
 }
 function render(){
  box.disabled=loading||!!reason||!!accessError;
  if(reason)box.checked=false;
  help.textContent=reason||(loading?"Conferindo a seleção no Google…":accessError||hint);
 }
 return {
  open(next,why=""){
   const v=++version;
   id=next||null;initial=false;reason=why;accessError="";box.checked=false;loading=!!id;render();
   if(!id)return;
   call("GET",new URLSearchParams({kind,category})).then(d=>{
    if(v!==version)return;
    initial=Array.isArray(d.ids)&&d.ids.includes(id);
    box.checked=initial;
   }).catch(()=>{
    if(v===version)accessError="A seleção do Google está indisponível. Você ainda pode salvar o cadastro normalmente.";
   }).finally(()=>{if(v===version){loading=false;render();}});
  },
  guard(why=""){reason=why;render();},
  selection(){return !loading&&!accessError?{on:!box.disabled&&box.checked,before:initial}:null;},
  async withdraw(){
   if(!id)return;
   const d=await call("PUT",null,{kind,category,id,selected:false});
   if(d.selected!==false)throw Error("A desmarcação no Google não foi confirmada.");
   initial=false;
  },
  async select(savedId){
   if(!savedId)throw Error("O produto foi salvo, mas o catálogo não retornou o código do cadastro.");
   const d=await call("PUT",null,{kind,category,id:savedId,selected:true});
   if(d.selected!==true)throw Error("A seleção no Google não foi confirmada.");
   initial=true;
  }
 };
}
