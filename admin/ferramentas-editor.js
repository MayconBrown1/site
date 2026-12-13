import {productSeoEditor} from "/admin/product-seo-editor.js?v=3";
import {merchantChoice} from "/admin/merchant-choice.js?v=2";
import {editorDialog } from "/admin/editor-dialog.js?v=1";
import {detailPath} from '/img/catalog-detail-url.js?v=1';
import {getAuth,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-auth.js';
import {getPrimaryAdminApp,setupMenu} from '/software/assets/firebase.js?v=ferramentas-editor-1';
import {toolsApp,loadTools,saveTool} from '/ferramentas/catalog-data.js?v=seo-3';
const $=id=>document.getElementById(id);
const auth=getAuth(toolsApp()), mainAuth=getAuth(getPrimaryAdminApp());
const editor=$('tools-editor'), form=$('tool-form'), save=$('tools-save'), cancel=$('tools-cancel'), status=$('save-status');
let items=[],editing=null,canWrite=false,epoch=0;
const modal=editorDialog($("editor-dialog"),()=>save.disabled);
const add=$("editor-add"), notice=$("editor-notice");
add.onclick=()=>{begin(null);say("");modal.open();};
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
 editing=product?.id??null;
 form.reset();
 for(const key of fields)form.elements[key].value=product?.[key]??(key==='ordem'?nextOrder():'');
 form.elements.oculta.checked=product?.oculta===true;
 seo.load(product,editing||'');
 merchant.open(editing,form.elements.oculta.checked?'Ferramentas ocultas no site ficam fora do Merchant Center.':'');
 $('form-title').textContent=editing?'Editar ferramenta':'Nova ferramenta';

}
function list(){
 const children=items.map(p=>{
  const item=document.createElement('li'), copy=document.createElement('span'), name=document.createElement('strong'), price=document.createElement('small');
  name.textContent=p.name;price.textContent=p.price+' · '+p.grupo+(p.oculta?' · Oculta no site':'');
  copy.append(name,price);
  const edit=document.createElement('button');edit.type='button';edit.className='button';edit.textContent='Editar';edit.setAttribute('aria-label','Editar '+p.name);
  edit.setAttribute('aria-haspopup','dialog');
  edit.addEventListener('click',()=>{if(!canWrite||save.disabled)return;begin(p);say('');modal.open();});
  const open=document.createElement('a');open.textContent='Ver página';open.href=detailPath('ferramentas',p.id);open.target='_blank';open.rel='noopener';
  const actions=document.createElement('span');actions.className='edit-actions';if(!p.oculta&&open.getAttribute('href'))actions.append(open);actions.append(edit);
  item.append(copy,actions);return item;
 });
 $('tools-list').replaceChildren(...children);
}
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
 save.disabled=true;cancel.disabled=true;say('Salvando…');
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
   notice.textContent=(data.oculta?'Ferramenta salva e oculta do site.':'Ferramenta salva e visível no site.')+googleStatus;
   try{items=await loadTools({requireOnline:true,includeHidden:true});list();begin(null);}
   catch{notice.textContent='Ferramenta salva. Recarregue para atualizar a lista.';}
   add.focus();
 }catch(e){say(e.code==='permission-denied'?'Sua conta não pode salvar no catálogo.':e.message,true);}
 finally{save.disabled=false;cancel.disabled=false;}
});
