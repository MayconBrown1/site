import {productSeoEditor} from "/admin/product-seo-editor.js?v=3";
import {merchantChoice} from "/admin/merchant-choice.js?v=2";
import {editorDialog } from "/admin/editor-dialog.js?v=1";
import {detailPath} from '/img/catalog-detail-url.js?v=1';
import {app,cursos} from "/curso/dados.js?v=1";
import {campos,normalizar} from "/curso/campos.js?v=1";
import {getAuth,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/11.9.1/firebase-auth.js";
import {addDoc,doc,updateDoc,onSnapshot,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js";
const $=id=>document.getElementById(id), auth=getAuth(app), form=$("curso-form");
const state=$("tools-state"), status=$("save-status"), list=$("tools-list");
const editor=$("tools-editor"), submit=$("tools-save"), cancel=$("tools-cancel");
const seo=productSeoEditor(form,'curso',form.querySelector('.edit-actions'),()=>items);
let editing=null, stop, authorized=false, items=[];
const merchantBox=$('merchant-center-opt-in'), merchantHelp=$('merchant-center-help');
const merchant=merchantChoice({auth,kind:'curso',category:'cursos',box:merchantBox,help:merchantHelp});
function refreshMerchant(){
 merchant.guard(form.elements.publicado.checked?"":"Cursos em rascunho ficam fora do Merchant Center.");
}
form.elements.publicado.addEventListener('change',refreshMerchant);
const modal=editorDialog($("editor-dialog"),()=>submit.disabled);
const add=$("editor-add"), notice=$("editor-notice");
add.onclick=()=>{reset();modal.open();};
modal.onDismiss=reset;
function reset(){
  editing=null; form.reset(); seo.load(); merchant.open(null,"Cursos em rascunho ficam fora do Merchant Center."); $("form-title").textContent="Novo curso"; status.textContent="";
}
cancel.onclick=modal.dismiss;
document.querySelector("[data-menu-button]").onclick=event=>{
  const open=$("cursos-admin-menu").classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded",String(open));
};
$("tools-logout").onclick=async()=>{
  try{await signOut(auth);location.assign("/admin/login.html");}
  catch{state.textContent="Não foi possível sair. Tente novamente.";}
};
onAuthStateChanged(auth,user=>{
  stop?.(); authorized=false; modal.close(); editor.hidden=true; $("tools-auth").hidden=!!user;
  items=[]; list.replaceChildren(); reset();
  if(!user){state.textContent="Entre com sua conta de administrador.";return;}
  if(user.uid!=="V2V9wAwTj9M29hO0wwblfZSLHCm2"){state.textContent="Sua conta não tem acesso ao editor de Cursos.";return;}
  state.textContent="Carregando cursos…";
  stop=onSnapshot(cursos,snap=>{
    authorized=true; editor.hidden=false; state.textContent="";
    items=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR"));
    list.replaceChildren();
    if(!items.length){const empty=document.createElement("li");empty.textContent="Nenhum curso cadastrado.";list.append(empty);}
    for(const item of items){
      const li=document.createElement("li"), label=document.createElement("span"), btn=document.createElement("button");
      label.textContent=item.nome+(item.publicado?" (Publicado)":" (Rascunho)");
      btn.type="button";btn.className="button";btn.textContent="Editar";btn.setAttribute("aria-haspopup","dialog");
      btn.onclick=()=>{
        if(submit.disabled)return;
        editing=item.id;
        for(const k of Object.keys(campos)) form.elements[k].value=item[k]??"";
        form.elements.publicado.checked=item.publicado===true;
        seo.load(item,item.id);
        merchant.open(item.id,item.publicado===true?"":"Cursos em rascunho ficam fora do Merchant Center.");
        $("form-title").textContent="Editar curso"; status.textContent=""; modal.open();
      };
      const actions=document.createElement("span");actions.className="edit-actions";
      if(item.publicado && detailPath("curso",item.id)){
        const open=document.createElement("a");open.textContent="Ver página";open.href=detailPath("curso",item.id);open.target="_blank";open.rel="noopener";actions.append(open);
      }
      actions.append(btn);li.append(label,actions);list.append(li);
    }
  },()=>{authorized=false;editor.hidden=true;state.textContent="Não foi possível abrir os cursos no Firebase. Recarregue a página para tentar de novo.";});
});
form.onsubmit=async event=>{
  event.preventDefault();if(!authorized||submit.disabled||!modal.isOpen())return;
  const values=Object.fromEntries(new FormData(form));values.publicado=form.elements.publicado.checked;
  const id=editing;
  refreshMerchant();
  const choice=merchant.selection();
  if(choice?.on&&!choice.before&&!confirm('Confirma que a oferta é elegível e que você tem direito de vender o curso e usar a imagem? A seleção não publica antes da conexão.'))return;
  submit.disabled=true;cancel.disabled=true;status.textContent="Salvando…";
  try{
    const item=normalizar(values), data={...item,...seo.read(),atualizadoEm:serverTimestamp()};
    if(choice?.before&&!choice.on)await merchant.withdraw();
    let savedId=id;
    if(id)await updateDoc(doc(cursos,id),data);else savedId=(await addDoc(cursos,data)).id;
    let googleStatus="";
    if(choice?.on&&!choice.before){
     try{await merchant.select(savedId);googleStatus=" Selecionado para a próxima leitura do Google.";}
     catch(e){googleStatus=" A seleção não foi confirmada: "+e.message;}
    }
    modal.close();reset();notice.textContent=(item.publicado?"Curso salvo e publicado no site.":"Curso salvo como rascunho.")+googleStatus;add.focus();
  }catch(e){status.textContent=e.code?"Não foi possível salvar no Firebase. Confira sua conexão e tente novamente.":e.message;}
  finally{submit.disabled=false;cancel.disabled=false;}
};
