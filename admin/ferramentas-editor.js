import {productSeoEditor} from "/admin/product-seo-editor.js?v=3";
import {merchantChoice} from "/admin/merchant-choice.js?v=2";
import {editorDialog } from "/admin/editor-dialog.js?v=1";
import {renderCatalogCards} from "/admin/catalog-editor-cards.js?v=1";
import {detailPath} from '/img/catalog-detail-url.js?v=1';
import {getAuth,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-auth.js';
import {getPrimaryAdminApp,setupMenu} from '/software/assets/firebase.js?v=ferramentas-editor-1';
import {toolsApp,loadTools,saveTool,deleteTool} from '/ferramentas/catalog-data.js?v=editor-cards-1';
const $=id=>document.getElementById(id);
const auth=getAuth(toolsApp()), mainAuth=getAuth(getPrimaryAdminApp());
const editor=$('tools-editor'), form=$('tool-form'), save=$('tools-save'), cancel=$('tools-cancel'), status=$('save-status');
let items=[],editing=null,canWrite=false,epoch=0;
const modal=editorDialog($("editor-dialog"),()=>save.disabled);
const add=$("editor-add"), notice=$("editor-notice"), remove=$("tools-delete");
add.onclick=()=>{if(!canWrite||save.disabled)return;begin(null);say("");modal.open();};
modal.onDismiss=()=>{begin(null);say("");};
setupMenu();
$('tools-logout').addEventListener('click',async event=>{
 const button=event.currentTarget;
 button.disabled=true;
 try{
   await Promise.all([signOut(auth),signOut(mainAuth)]);
   location.replace('/admin/login.html');
 }catch{
   $('tools-state').textContent='Não foi possível sair. Tente novamente.';
   button.disabled=false;
 }
});
const fields=['nome','grupo','valor','descricao','link','imagem','ordem'];
const seo=productSeoEditor(form,'ferramentas',form.querySelector('.edit-actions'),()=>items);
const merchantBox=$('merchant-center-opt-in'), merchantHelp=$('merchant-center-help');
const merchant=merchantChoice({auth:mainAuth,kind:'ferramentas',category:'itens',box:merchantBox,help:merchantHelp});
function refreshMerchant(){
 merchant.guard(form.elements.oculta.checked?"Ferramentas ocultas no site ficam fora do Merchant Center.":"");
}
form.elements.oculta.addEventListener('change',refreshMerchant);
function say(message,error=false){status.textContent=message;status.dataset.error=String(error);}
function nextOrder(){return Math.min(10000, Math.max(0,...items.map(item=>item.ordem))+10);}
function begin(product){
 editing=product?.id??null;remove.hidden=!editing;
 form.reset();
 for(const key of fields)form.elements[key].value=product?.[key]??(key==='ordem'?nextOrder():'');
 form.elements.oculta.checked=product?.oculta===true;
 seo.load(product,editing||'');
 merchant.open(editing,form.elements.oculta.checked?'Ferramentas ocultas no site ficam fora do Merchant Center.':'');
 $('form-title').textContent=editing?'Editar ferramenta':'Nova ferramenta';

}
function list(){
 renderCatalogCards($('tools-list'),items.map(p=>({
   id:p.id,name:p.name,description:p.descricao,image:p.image,alt:p.seoTextoImagem,price:p.price,
   caption:p.grupo+(p.oculta?' · Oculta no site':''),href:p.oculta?'':detailPath('ferramentas',p.id)
 })),{empty:'Nenhuma ferramenta cadastrada.',edit:openTool,remove:removeTool});
}
function openTool(id){
 const product=items.find(item=>item.id===id);
 if(!canWrite||save.disabled||!product)return;
 begin(product);say('');modal.open();
}
async function removeTool(id){
 const product=items.find(item=>item.id===id);
 if(!canWrite||save.disabled||!product)return;
 if(!confirm(`Excluir “${product.name}”? Esta ação não pode ser desfeita.`))return;
 const feedback=modal.isOpen()?status:notice;
 save.disabled=cancel.disabled=remove.disabled=add.disabled=true;
 feedback.textContent='Excluindo…';feedback.dataset.error='false';
 try {
   await deleteTool(id,product.fromSeed===true);
   items=items.filter(item=>item.id!==id);list();modal.close();begin(null);
   notice.dataset.error='false';notice.textContent='Ferramenta excluída.';
 }catch(error){
   feedback.dataset.error='true';
   feedback.textContent=error.code==='permission-denied'?'Sua conta não tem permissão para excluir esta ferramenta.':'Não foi possível excluir a ferramenta. Confira a conexão e tente novamente.';
 }finally{
   save.disabled=cancel.disabled=remove.disabled=add.disabled=false;
   if(!modal.isOpen()&&notice.dataset.error!=='true')add.focus();
 }
}
remove.onclick=()=>removeTool(editing);
async function sync(){
 const version=++epoch;
 const account=auth.currentUser, main=mainAuth.currentUser;
 canWrite=false;modal.close();editor.hidden=true;$('tools-auth').hidden=true;
 if(!account||!main||!account.email||account.email.toLowerCase()!==main.email?.toLowerCase()){
   $('tools-state').textContent='Entre no painel com sua conta de administrador para editar.';
   $('tools-auth').hidden=false;return;
 }
 if(account.uid!=='Xx4xNvOm83cStIaDlRVo5e1wtXt1'){
   $('tools-state').textContent='Esta conta não tem permissão para editar Ferramentas.';return;
 }
 $('tools-state').textContent='Carregando catálogo…';
 try{
   const all=await loadTools({requireOnline:true,includeHidden:true});
   if(version!==epoch)return;
   items=all;canWrite=true;editor.hidden=false;$('tools-state').textContent='';
   list();begin(null);
 }catch(e){if(version===epoch)$('tools-state').textContent='Não consegui carregar o catálogo do Firebase. Tente recarregar a página.';}
}
let ready=0;
const first=()=>{ready++;if(ready>=2)sync();};
onAuthStateChanged(mainAuth,first);onAuthStateChanged(auth,first);
cancel.onclick=modal.dismiss;
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!canWrite||save.disabled||!modal.isOpen())return;
 refreshMerchant();
 const choice=merchant.selection();
 if(choice?.on&&!choice.before&&!confirm('Confirma que esta ferramenta é elegível e que você tem direito de vender e usar a imagem? A seleção não publica antes da conexão.'))return;
 save.disabled=cancel.disabled=remove.disabled=true;say('Salvando…');
 const data=Object.fromEntries(new FormData(form)), current=editing;
 for(const key of ["seoTitulo","seoDescricao","seoTextoImagem"])delete data[key];
 Object.assign(data,seo.read());
 delete data.merchantCenterOptIn;
 data.oculta=form.elements.oculta.checked;
 data.promocao=items.find(p=>p.id===current)?.promocao===true;
 try{
   if(choice?.before&&!choice.on)await merchant.withdraw();
   const savedId=await saveTool(current,data);
   let googleStatus='';
   if(choice?.on&&!choice.before){
    try{await merchant.select(savedId);googleStatus=' Selecionada para a próxima leitura do Google.';}
    catch(e){googleStatus=' A seleção não foi confirmada: '+e.message;}
   }
   modal.close();
   notice.dataset.error='false';
   notice.textContent=(data.oculta?'Ferramenta salva e oculta do site.':'Ferramenta salva e visível no site.')+googleStatus;
   try{items=await loadTools({requireOnline:true,includeHidden:true});list();begin(null);}
   catch{notice.textContent='Ferramenta salva. Recarregue para atualizar a lista.';}
   add.focus();
 }catch(e){say(e.code==='permission-denied'?'Sua conta não pode salvar no catálogo.':e.message,true);}
 finally{save.disabled=cancel.disabled=remove.disabled=false;}
});
