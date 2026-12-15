import {isPrimaryOwner, isCatalogOwner, showAdmin, lockAdmin, returnToAdminLogin} from "/admin/owner-access.js?v=1";
import {productSeoEditor} from "/admin/product-seo-editor.js?v=3";
import {merchantChoice} from "/admin/merchant-choice.js?v=2";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.9.1/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, getDoc, addDoc, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js";
import {editorDialog, catalogUrlInput } from "/admin/editor-dialog.js?v=1";
import { categoryUrl, formatPrice, getCatalogConfig, getCategoryFromPage, getFirebaseApp, getPrimaryAdminApp, productUrl, setupMenu, siteHeader } from "./firebase.js";

lockAdmin();

const category = getCategoryFromPage();
const catalog = getCatalogConfig();
const noItem = catalog.itemLabel === "matriz" ? "Nenhuma matriz" : "Nenhum produto";
const itemTitle = catalog.itemLabel === "matriz" ? "Matriz" : "Produto";
const itemPlural = catalog.itemLabel === "matriz" ? "Matrizes" : "Produtos";
const addItem = catalog.itemLabel === "matriz" ? "Adicionar matriz" : "Adicionar produto";
const manualMerchantIds = new Set(["EtRQLYIesKbxfxbIsj7Z", "KGZMpRlZERAJTuQGglWt", "ICIV4C91KEMRTPgWJ15P", "yr9SwpeGvkC7GS9TSeYk", "sjY8FKyVZK6shMRWWki5", "z5ncoana75eBUIndWasa"]);
const merchantRestrictedMatrixIds = new Set(["PHXlT5B2MbyBtdkBhjgz"]);
function merchantOptInBlock(id, name) {
  if (manualMerchantIds.has(id)) return "Já cadastrado diretamente no Merchant Center. Este editor não altera o anúncio existente.";
  const title = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (catalog.itemLabel === "matriz") {
    if (["marcas", "esportes"].includes(category) || merchantRestrictedMatrixIds.has(id) || /\b(stitch|goku|rebelde|hollow knight|flamengo|corinthians|palmeiras|sao paulo fc|lacoste)\b/.test(title))
      return "Esta matriz fica fora da integração por envolver marca, personagem ou escudo.";
  } else if (/\boffice\b|\biso\s+modificada\b/.test(title) || category === "adobe" || /\bautocad\b/.test(title)) {
    return "Este produto fica fora da integração até a oferta e os direitos de revenda serem verificados.";
  }
  return "";
}


if (!category) {
  document.body.innerHTML = `${siteHeader({ admin: true })}<main id="conteudo" class="container content"><div class="state"><h1>Categoria inválida</h1><a class="button button-primary" href="${catalog.adminIndex}">Voltar</a></div></main>`;
  setupMenu();
} else {
  const app = getFirebaseApp();
  const auth = getAuth(app);
  const primaryAuth = getAuth(getPrimaryAdminApp());
  const db = getFirestore(app);
  const meta = catalog.categories[category];
  let editingId = null;
  let editRequest = 0;
  let saving = false;
  let products = [];

  document.title = `Gerenciar ${meta.label} | Maycon Brown`;
  document.body.innerHTML = `
    ${siteHeader({ admin: true })}
    <main id="conteudo" class="container admin-shell">
      <section id="session-view" class="panel login-card">
        <div class="state"><div class="spinner"></div>Validando o acesso administrativo…</div>
      </section>

      <div id="admin-view" hidden>
        <div class="admin-top">
          <div><span class="eyebrow">Catálogo em tempo real</span><h1>Gerenciar ${meta.label}</h1></div>
          <div class="form-actions">
            <a class="button button-secondary" href="${categoryUrl(category)}" target="_blank" rel="noopener">Abrir página pública</a>
            <button class="button button-danger" id="logout" type="button" style="justify-content:flex-start">Sair</button>
          </div>
        </div>

        <dialog class="panel mb-editor-dialog" id="editor-dialog" aria-labelledby="form-title">
          <button class="mb-editor-close" type="button" data-editor-close aria-label="Fechar formulário">×</button>
          <h2 id="form-title" style="margin-top:0">${addItem}</h2>
          <form id="product-form">
            <div class="form-grid">
              <div class="field"><label for="nome">Nome ${catalog.itemLabel === "matriz" ? "da matriz" : "do produto"}</label><input id="nome" name="nome" required maxlength="120"></div>
              <div class="field"><label for="valor">Preço</label><input id="valor" name="valor" required placeholder="89,99" maxlength="40"></div>
              <div class="field field-full"><label for="descricao">Descrição</label><textarea id="descricao" name="descricao" required maxlength="2500"></textarea></div>
              <div class="field field-full"><label for="link">Link de compra</label><input id="link" name="link" required inputmode="url" placeholder="https://… ou /página/"></div>
              <div class="field"><label for="imagem">URL da imagem</label><input id="imagem" name="imagem" required inputmode="url" placeholder="https://… ou /img/imagem.png"></div>
              <div class="field"><label for="ordem">Ordem de exibição</label><input id="ordem" name="ordem" type="number" min="0" step="1" placeholder="10"></div>
              <label class="check-row"><input id="promocao" name="promocao" type="checkbox"> Destacar como promoção</label>
              <div class="field field-full">
                <label class="check-row"><input id="merchant-center-opt-in" name="merchantCenterOptIn" type="checkbox" aria-describedby="merchant-center-help"> Enviar ao Merchant Center</label>
                <small id="merchant-center-help">Desmarcado por padrão. Somente produtos selecionados e salvos entram na fonte do Google.</small>
              </div>
            </div>
            <div class="form-actions">
              <button class="button button-primary" id="save-button" type="submit">${addItem}</button>
              <button class="button button-secondary" id="cancel-button" type="button">Cancelar</button>
            </div>
            <p id="form-status" class="status-message" aria-live="polite"></p>
          </form>
        </dialog>
        <p id="catalog-status" class="status-message" role="status"></p>

        <section class="admin-grid" aria-labelledby="products-title">
          <div class="toolbar">
            <h2 id="products-title">${itemPlural} cadastrad${catalog.itemLabel === "matriz" ? "as" : "os"}</h2>
            <div class="mb-editor-toolbar"><span class="count" id="contador">Carregando…</span><button class="button button-secondary mb-editor-add" id="add-item" type="button" aria-haspopup="dialog" aria-controls="editor-dialog"><span aria-hidden="true">+</span> ${addItem}</button></div>
          </div>
          <div class="product-grid" id="lista-produtos"><div class="state"><div class="spinner"></div>Carregando ${itemPlural.toLowerCase()}…</div></div>
        </section>
      </div>
    </main>`;

  setupMenu();
  const adminMenu = document.querySelector(".site-header [data-nav-links]");
  adminMenu.querySelector('a[href="/admin/"]').textContent = "Início";
  adminMenu.querySelector('a[href="/painel-mensagens.html"]').textContent = "Contato";
  const sessionView = document.querySelector("#session-view");
  const adminView = document.querySelector("#admin-view");
  const productForm = document.querySelector("#product-form");
  const seo = productSeoEditor(productForm, catalog.itemLabel === "matriz" ? "matriz" : "software", productForm.querySelector(".form-actions"), () => products);
  const formTitle = document.querySelector("#form-title");
  const formStatus = document.querySelector("#form-status");
  const saveButton = document.querySelector("#save-button");
  const merchantCheckbox = document.querySelector("#merchant-center-opt-in");
  const merchantHelp = document.querySelector("#merchant-center-help");
  const merchant = merchantChoice({auth:primaryAuth,kind:catalog.itemLabel === "matriz"?"matriz":"software",category,box:merchantCheckbox,help:merchantHelp});
  const cancelButton = document.querySelector("#cancel-button");
  const list = document.querySelector("#lista-produtos");
  const counter = document.querySelector("#contador");
  const pageStatus = document.querySelector("#catalog-status");
  const addButton = document.querySelector("#add-item");
  const modal = editorDialog(document.querySelector("#editor-dialog"), () => saving);
  addButton.onclick = () => { resetForm(); modal.open(); };

  function setStatus(element, message, type = "") {
    element.textContent = message;
    element.className = `status-message ${type}`.trim();
  }

  function refreshMerchantControl() {
    merchant.guard(merchantOptInBlock(editingId, productForm.nome.value));
  }
  productForm.nome.addEventListener("input", refreshMerchantControl);

  function resetForm() {
    editRequest++;
    editingId = null;
    saveButton.disabled = false;
    productForm.reset();
    seo.load();
    merchant.open(null,merchantOptInBlock(null, ""));
    formTitle.textContent = addItem;
    saveButton.textContent = addItem;
    setStatus(formStatus, "");
  }

  function createAdminCard(product) {
    const article = document.createElement("article");
    article.className = "product-card";
    const media = document.createElement("div");
    media.className = "product-media";
    const image = document.createElement("img");
    image.src = product.imagem || "/img/icone.png";
    image.alt = product.nome || itemTitle;
    image.loading = "lazy";
    media.append(image);
    if (product.promocao) {
      const badge = document.createElement("span");
      badge.className = "promo";
      badge.textContent = "Promoção";
      media.append(badge);
    }
    const body = document.createElement("div");
    body.className = "product-body";
    const title = document.createElement("h3");
    title.textContent = product.nome || `${itemTitle} sem nome`;
    const description = document.createElement("p");
    description.className = "description";
    description.textContent = product.descricao || "Sem descrição";
    const price = document.createElement("p");
    price.className = "price";
    price.textContent = formatPrice(product.valor);
    const actions = document.createElement("div");
    actions.className = "admin-card-actions";
    const edit = document.createElement("button");
    edit.className = "button button-primary";
    edit.type = "button";
    edit.textContent = "Editar";
    edit.setAttribute("aria-haspopup", "dialog");
    edit.addEventListener("click", () => editProduct(product.id));
    const preview = document.createElement("a");
    preview.className = "button button-secondary";
    preview.href = productUrl(category, product.id);
    preview.target = "_blank";
    preview.rel = "noopener";
    preview.textContent = "Visualizar";
    const remove = document.createElement("button");
    remove.className = "button button-danger";
    remove.type = "button";
    remove.textContent = "Excluir";
    remove.addEventListener("click", () => deleteProduct(product.id, product.nome));
    actions.append(edit, preview, remove);
    body.append(title, description, price, actions);
    article.append(media, body);
    return article;
  }

  function render() {
    list.replaceChildren();
    if (!products.length) {
      const empty = document.createElement("div");
      empty.className = "state";
      empty.textContent = catalog.itemLabel === "matriz" ? "Nenhuma matriz cadastrada nesta categoria." : "Nenhum produto cadastrado nesta categoria.";
      list.append(empty);
    } else {
      list.append(...products.map(createAdminCard));
    }
    counter.textContent = `${products.length} ${products.length === 1 ? catalog.itemLabel : catalog.itemLabel === "matriz" ? "matrizes" : "produtos"}`;
  }

  async function loadProducts() {
    list.innerHTML = `<div class="state"><div class="spinner"></div>Atualizando ${itemPlural.toLowerCase()}…</div>`;
    const snapshot = await getDocs(collection(db, category));
    products = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => (Number(a.ordem) || 9999) - (Number(b.ordem) || 9999) || String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
    render();
  }

  async function editProduct(id) {
    if (modal.isOpen()) return;
    resetForm();
    formTitle.textContent = "Carregando…";
    saveButton.disabled = true;
    modal.open();
    const request = ++editRequest;
    try {
      const snapshot = await getDoc(doc(db, category, id));
      if (request !== editRequest || !modal.isOpen()) return;
      if (!snapshot.exists()) throw new Error("Cadastro não encontrado.");
      const product = snapshot.data();
      editingId = id;
      productForm.nome.value = product.nome || "";
      productForm.valor.value = product.valor || "";
      productForm.descricao.value = product.descricao || "";
      productForm.link.value = product.link || "";
      productForm.imagem.value = product.imagem || "";
      productForm.ordem.value = product.ordem ?? "";
      productForm.promocao.checked = Boolean(product.promocao);
      seo.load(product,id);
      merchant.open(id,merchantOptInBlock(id,product.nome));
      formTitle.textContent = `Editar: ${product.nome || catalog.itemLabel}`;
      saveButton.textContent = "Salvar alterações";
      setStatus(formStatus, "");
      saveButton.disabled = false;
      productForm.nome.focus();
    } catch (error) {
      if (request !== editRequest || !modal.isOpen()) return;
      setStatus(formStatus, "Não foi possível abrir este cadastro. Feche e tente novamente.", "error");
      cancelButton.focus();
    }
  }

  async function deleteProduct(id, name) {
    if (!confirm(`Excluir “${name || (catalog.itemLabel === "matriz" ? "esta matriz" : "este produto") }”? Esta ação não pode ser desfeita.`)) return;
    try {
      await deleteDoc(doc(db, category, id));
      if (editingId === id) resetForm();
      await loadProducts();
    } catch (error) {
      console.error(error);
      alert("Não foi possível excluir. Verifique sua permissão e tente novamente.");
    }
  }

  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saveButton.disabled || !modal.isOpen()) return;
    refreshMerchantControl();
    const choice = merchant.selection();
    if (choice?.on && !choice.before &&
        !confirm("Selecionar este produto para o Google? Confirme que os dados estão corretos e que você tem o direito de vender o produto e usar a imagem. A seleção não confirma publicação.")) return;
    saving = true;
    saveButton.disabled = true;
    cancelButton.disabled = true;
    setStatus(formStatus, "Salvando…");
    try {
      if(choice?.before && !choice.on) await merchant.withdraw();
      const imageUrl = catalogUrlInput(productForm.imagem.value, "imagem");
      const purchaseUrl = catalogUrlInput(productForm.link.value, "link de compra");
      const data = {
        nome: productForm.nome.value.trim(),
        descricao: productForm.descricao.value.trim(),
        valor: productForm.valor.value.trim(),
        link: purchaseUrl,
        imagem: imageUrl,
        promocao: productForm.promocao.checked,
        ordem: Number(productForm.ordem.value) || 0,
        ...seo.read(),
        atualizadoEm: serverTimestamp()
      };
      let savedId=editingId;
      if(savedId) await updateDoc(doc(db,category,savedId),data);
      else savedId=(await addDoc(collection(db,category),{...data,criadoEm:serverTimestamp()})).id;
      let googleStatus="";
      if(choice?.on&&!choice.before){
        try{await merchant.select(savedId);googleStatus=" Selecionado para a próxima leitura do Google.";}
        catch(error){googleStatus=" A seleção não foi confirmada: "+error.message;}
      }
      modal.close();
      resetForm();
      setStatus(pageStatus, `${itemTitle} salv${catalog.itemLabel === "matriz" ? "a" : "o"}.`+googleStatus, "success");
      try { await loadProducts(); }
      catch { setStatus(pageStatus, "Cadastro salvo. Recarregue para atualizar a lista."); }
      addButton.focus();
    } catch (error) {
      console.error(error);
      setStatus(formStatus, error.message || `Não foi possível salvar ${catalog.itemLabel === "matriz" ? "a matriz" : "o produto"}.`, "error");
    } finally {
      saving = false;
      saveButton.disabled = false;
      cancelButton.disabled = false;
    }
  });

  cancelButton.onclick = modal.dismiss;
  modal.onDismiss = resetForm;
  document.querySelector("#logout").addEventListener("click", async () => {
    await Promise.all([signOut(auth), signOut(primaryAuth)]);
    window.location.replace("/admin/login.html");
  });

  function returnToGeneralLogin() { returnToAdminLogin(); }

  let stopCatalogObserver;
  onAuthStateChanged(primaryAuth, (primaryUser) => {
    if (!isPrimaryOwner(primaryUser)) {
      if (stopCatalogObserver) stopCatalogObserver();
      adminView.hidden=true;
      returnToGeneralLogin();
      return;
    }

    if (stopCatalogObserver) stopCatalogObserver();
    stopCatalogObserver = onAuthStateChanged(auth, async (catalogUser) => {
      const sameUser = isCatalogOwner(catalogUser,app);

      if (!sameUser) {
        await signOut(auth).catch(() => {});
        returnToGeneralLogin();
        return;
      }

      adminMenu.append(document.querySelector("#logout"));
      sessionView.hidden = true;
      adminView.hidden = false;
      showAdmin();
      try {
        await loadProducts();
      } catch (error) {
        console.error(error);
        list.innerHTML = `<div class="state">Não foi possível carregar ${catalog.itemLabel === "matriz" ? "as matrizes" : "os produtos"}. Confirme as regras do Firestore.</div>`;
      }
    });
  });
}
