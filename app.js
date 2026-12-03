const $=s=>document.querySelector(s);
const state={business:null,owner:null,category:'',email:'',loggedIn:false,tab:'home',products:[],orders:[],prints:[],menu:false,storeSlug:'',storeDescription:'',storefrontTemplate:'fashion',storePublished:false};

const SUPABASE_URL='https://hhnltxqthurraokahdpe.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_t-EYntLcdQ6I5OISnHTHtw_bPYYsera';
let db=null,authUser=null;
let workspaceLoadPromise=null;
function initSupabase(){
  if(!window.supabase?.createClient){toast('Connection library did not load. Check your internet connection.');return;}
  db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  db.auth.onAuthStateChange((event,session)=>{
    authUser=session?.user||null;
    if(authUser){
      setTimeout(async()=>{
        await loadOwnerWorkspace();
        if(event==='SIGNED_IN')navigate('profile');
      },0);
    }else if(event==='SIGNED_OUT'||event==='INITIAL_SESSION'){
      state.loggedIn=false;state.business=null;state.owner=null;state.email='';state.storeSlug='';state.storeDescription='';state.storefrontTemplate='fashion';state.storePublished=false;state.products=[];state.prints=[];state.orders=[];render();
    }
  });
}
async function loadOwnerWorkspace(){
  if(!db||!authUser)return false;
  if(workspaceLoadPromise)return workspaceLoadPromise;
  workspaceLoadPromise=(async()=>{
    const activeUser=authUser;
    const {data:business,error}=await db.from('businesses').select('*').eq('owner_id',activeUser.id).maybeSingle();
    if(error){toast('Could not load business profile: '+error.message);return false;}
    if(!business){
      const meta=activeUser.user_metadata||{},businessName=String(meta.business_name||'').trim();
      if(!businessName){state.loggedIn=false;render();return false;}
      const {data:created,error:createError}=await db.from('businesses').insert({owner_id:activeUser.id,business_name:businessName,slug:slug(businessName),description:'',published:false}).select().single();
      if(createError){
        // A second auth event may have created the row at the same time; fetch it once before failing.
        const retry=await db.from('businesses').select('*').eq('owner_id',activeUser.id).maybeSingle();
        if(retry.data){await applyBusiness(retry.data);return true;}
        toast('Profile setup failed: '+createError.message);state.loggedIn=false;render();return false;
      }
      await applyBusiness(created);return true;
    }
    await applyBusiness(business);return true;
  })();
  try{return await workspaceLoadPromise;}finally{workspaceLoadPromise=null;}
}
async function applyBusiness(business){
  state.business=business.business_name||'';state.storeDescription=business.description||'';state.storeSlug=business.slug||slug(state.business);state.storefrontTemplate=business.storefront_template||'fashion';state.storePublished=!!business.published;
  state.owner=authUser?.user_metadata?.owner_name||authUser?.email?.split('@')[0]||'Business owner';
  state.category=authUser?.user_metadata?.category||'';state.email=authUser?.email||'';state.loggedIn=true;
  const [pr,rr,orq]=await Promise.all([
    db.from('products').select('*').eq('business_id',business.id).order('created_at',{ascending:false}),
    db.from('print_orders').select('*').eq('business_id',business.id).order('created_at',{ascending:false}),
    db.from('orders').select('*').eq('Buisness_id',business.id).order('created_at',{ascending:false})
  ]);
  if(pr.error)toast('Products could not load: '+pr.error.message);
  else state.products=(pr.data||[]).map(p=>({id:p.id,name:p.name,category:p.category||'',price:Number(p.price||0),stock:Number(p.stock||0),description:p.description||'',image_url:p.image_url||'',image_urls:Array.isArray(p.image_urls)?p.image_urls:(p.image_url?[p.image_url]:[])}));
  if(rr.error)toast('Print requests could not load: '+rr.error.message);
  else state.prints=(rr.data||[]).map(p=>({id:p.id,product:p.product_type,qty:p.quantity,size:p.size||'',material:p.material||'',specs:p.design_notes||'',status:p.status||'pending'}));
  if(orq.error)toast('Orders could not load: '+orq.error.message);
  else state.orders=(orq.data||[]).map(o=>({
    id:'#'+o.id,
    customer:o.customer_name||'Customer',
    phone:o.customer_phone||'',
    address:o.customer_address||'',
    date:o.created_at?new Date(o.created_at).toLocaleDateString('en-IN'):'Recent order',
    total:'₹'+Number(o.total_amount||0).toLocaleString('en-IN'),
    status:o.status||'pending',
    items:Array.isArray(o.items)?o.items:[]
  }));
  saveState();render();
}
async function ensureBusinessId(){
  if(!db||!authUser)return null;
  const {data,error}=await db.from('businesses').select('id').eq('owner_id',authUser.id).maybeSingle();
  if(error){toast('Could not verify business: '+error.message);return null;}
  return data?.id||null;
}

const sampleProducts=[{name:'Classic Tee',category:'Fashion',price:499,stock:24},{name:'Logo Sticker Pack',category:'Branding',price:99,stock:80},{name:'Thank You Card',category:'Print',price:149,stock:35}];
function safe(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function loadState(){try{const d=JSON.parse(localStorage.getItem('alyren_demo_v2')||'{}');state.business=d.business||null;state.owner=d.owner||null;state.category=d.category||'';state.email=d.email||'';state.storeSlug=d.storeSlug||'';state.storeDescription=d.storeDescription||'';state.storefrontTemplate=d.storefrontTemplate||'fashion';state.storePublished=!!d.storePublished;state.loggedIn=false;state.products=[];state.orders=[];state.prints=[];}catch(e){state.products=[];state.orders=[];state.prints=[];}}
function saveState(){localStorage.setItem('alyren_demo_v2',JSON.stringify({business:state.business,owner:state.owner,category:state.category,email:state.email,storeSlug:state.storeSlug,storeDescription:state.storeDescription,storefrontTemplate:state.storefrontTemplate,storePublished:state.storePublished,loggedIn:state.loggedIn,products:state.products,orders:state.orders,prints:state.prints}));}
function ownerOn(){return !!(state.loggedIn&&state.business&&state.owner);}
function toggleMenu(){state.menu=!state.menu;$('#sideDrawer').classList.toggle('open',state.menu);$('#menuScrim').classList.toggle('show',state.menu);$('.menu-trigger').setAttribute('aria-expanded',String(state.menu));}
function closeMenu(){state.menu=false;$('#sideDrawer').classList.remove('open');$('#menuScrim').classList.remove('show');$('.menu-trigger').setAttribute('aria-expanded','false');}
function menuGo(tab){closeMenu();navigate(tab);}
function navigate(tab){state.tab=tab;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));render();}
function render(){updateHeader();const main=$('#mainContent');if(state.tab==='home')main.innerHTML=homePage();else if(state.tab==='profile')main.innerHTML=profilePage();else if(state.tab==='products')main.innerHTML=ownerOn()?productsPage():loginGate('products');else if(state.tab==='orders')main.innerHTML=ownerOn()?ordersPage():loginGate('orders');else if(state.tab==='printing')main.innerHTML=printingPage();else if(state.tab==='store')main.innerHTML=ownerOn()?storePage():loginGate('store');else if(state.tab==='customers')main.innerHTML=ownerOn()?simplePage('Customers','Customer profiles and order history','Customer records will appear after orders are connected.'):loginGate('customers');else if(state.tab==='analytics')main.innerHTML=ownerOn()?simplePage('Analytics','Business performance at a glance',`<div class="metric-grid"><div class="metric"><small>Products</small><strong>${state.products.length}</strong></div><div class="metric"><small>Orders</small><strong>${state.orders.length}</strong></div><div class="metric"><small>Print requests</small><strong>${state.prints.length}</strong></div></div>`):loginGate('analytics');else if(state.tab==='settings')main.innerHTML=ownerOn()?settingsPage():loginGate('settings');else if(state.tab==='admin')main.innerHTML=ownerOn()?adminPage():loginGate('company admin');}
function updateHeader(){$('#headerBusiness').textContent=ownerOn()?state.business:'Business platform';$('#drawerBusiness').innerHTML=ownerOn()?`<span class="avatar">${safe(state.business.charAt(0).toUpperCase())}</span><div><strong>${safe(state.business)}</strong><small>${safe(state.owner)} · Owner</small></div>`:`<span class="avatar">A</span><div><strong>Welcome to ALYREN</strong><small>Business tools in one place</small></div>`;}
function homePage(){return `<section class="home-hero"><div class="hero-label"><span class="live-dot"></span> YOUR BUSINESS, CONNECTED</div><h1>Build your business.<br><em>Create your brand.</em></h1><p>Launch your online store, manage your products and orders, and create branded packaging—all from one simple place.</p><div class="hero-buttons"><button class="primary-btn" onclick="navigate('profile')">${ownerOn()?'Open business profile':'Get started'} <span>↗</span></button><button class="secondary-btn" onclick="navigate('printing')">Explore printing</button></div><div class="hero-preview"><div class="preview-top"><div><small>ALYREN BUSINESS</small><strong>${ownerOn()?safe(state.business):'Your business workspace'}</strong></div><span class="preview-badge">${ownerOn()?'Owner':'Preview'}</span></div><div class="preview-stats"><div><small>Products</small><b>${ownerOn()?state.products.length:'—'}</b></div><div><small>Orders</small><b>${ownerOn()?state.orders.length:'—'}</b></div><div><small>Prints</small><b>${ownerOn()?state.prints.length:'—'}</b></div></div><div class="preview-foot"><span class="mini-check">✓</span> ${ownerOn()?'Your business profile is active':'Create your business profile to begin'}</div></div></section><section class="home-section"><div class="section-heading"><div><small>YOUR WORKSPACE</small><h2>Everything in one place</h2></div><span class="section-pill">5 tools</span></div><div class="home-tool-grid"><button class="tool-card" onclick="navigate('products')"><span class="tool-symbol purple">▦</span><strong>Products</strong><small>Catalog & stock</small></button><button class="tool-card" onclick="navigate('orders')"><span class="tool-symbol blue">▤</span><strong>Orders</strong><small>Track purchases</small></button><button class="tool-card" onclick="navigate('printing')"><span class="tool-symbol mint">✳</span><strong>Branding</strong><small>Custom printing</small></button><button class="tool-card" onclick="navigate('store')"><span class="tool-symbol peach">▣</span><strong>Online store</strong><small>Your own shop</small></button></div></section><section class="home-section"><div class="section-heading"><div><small>HOW ALYREN WORKS</small><h2>Start small. Grow your brand.</h2></div></div><div class="steps-list"><div><span>01</span><p><b>Create your profile</b><small>Set up your business identity.</small></p></div><div><span>02</span><p><b>Add your products</b><small>Build your catalog and stock.</small></p></div><div><span>03</span><p><b>Manage orders</b><small>Keep your business organized.</small></p></div></div></section><section class="home-cta"><div><small>READY TO BEGIN?</small><h2>Your brand starts here.</h2></div><button class="primary-btn" onclick="navigate('profile')">Business profile ↗</button></section>`;}
function loginGate(which){return `<section class="page-head"><div class="eyebrow">OWNER ACCESS</div><h1>${safe(which.charAt(0).toUpperCase()+which.slice(1))}</h1><p>Sign in with your business owner profile to see your own ${safe(which)}.</p></section><div class="gate-card"><div class="gate-icon">♙</div><h2>Business owner login</h2><p>Your private business details will appear after you sign in.</p><button class="primary-btn full-btn" onclick="openLogin()">Login to continue</button><button class="text-btn" onclick="openSignup()">Create a business profile</button></div>`;}
function profilePage(){if(!ownerOn())return `<section class="page-head"><div class="eyebrow">YOUR ACCOUNT</div><h1>Profile</h1><p>Log in or create your business owner profile.</p></section><div class="profile-welcome"><div class="profile-avatar">♙</div><h2>Your business, your workspace</h2><p>Once you sign in, your business name, products and orders will show here.</p><button class="primary-btn full-btn" onclick="openLogin()">Business owner login</button><button class="secondary-btn full-btn" onclick="openSignup()">Create business profile</button><small class="demo-note">Your secure business workspace is connected to your account.</small></div>`;return `<section class="page-head"><div class="eyebrow">BUSINESS PROFILE</div><h1>Your profile</h1><p>Business owner details and workspace.</p></section><div class="business-profile-card"><div class="profile-card-top"><span class="profile-avatar">${safe(state.business.charAt(0).toUpperCase())}</span><span class="status-chip">Active preview</span></div><h2>${safe(state.business)}</h2><p>${safe(state.owner)}</p><div class="profile-detail"><small>Category</small><b>${safe(state.category||'Business')}</b></div><div class="profile-detail"><small>Business email</small><b>${safe(state.email||'Not added')}</b></div><div class="profile-quick"><button onclick="navigate('products')"><b>${state.products.length}</b><small>Products</small></button><button onclick="navigate('orders')"><b>${state.orders.length}</b><small>Orders</small></button><button onclick="navigate('printing')"><b>${state.prints.length}</b><small>Print requests</small></button></div><button class="secondary-btn full-btn" onclick="openEditProfile()">Edit business profile</button><button class="text-btn" onclick="logoutDemo()">Sign out</button></div>`;}
function productThumb(p){const initial=safe((p.name||'P').charAt(0).toUpperCase());let photos=Array.isArray(p.image_urls)?p.image_urls:[];if(!photos.length&&typeof p.image_urls==='string'){try{photos=JSON.parse(p.image_urls)||[]}catch{photos=[]}}const photo=photos[0]||p.image_url;return photo?`<div class="product-thumb"><img src="${safe(photo)}" alt="${safe(p.name)}" loading="lazy" onerror="this.style.display='none';this.parentElement.classList.add('photo-missing');this.parentElement.textContent='${initial}'"></div>`:`<div class="product-thumb">${initial}</div>`;}
function productsPage(){return `<section class="page-head page-head-row"><div><div class="eyebrow">YOUR CATALOG</div><h1>Products</h1><p>Manage your items and available stock.</p></div><button class="primary-btn add-btn" onclick="openProductForm()">＋ Add product</button></section><div class="catalog-summary"><div><small>Total products</small><strong>${state.products.length}</strong></div><div><small>Stock units</small><strong>${state.products.reduce((a,p)=>a+(+p.stock||0),0)}</strong></div></div>${state.products.length?`<div class="product-list">${state.products.map((p,i)=>`<article class="product-row">${productThumb(p)}<div class="product-info"><strong>${safe(p.name)}</strong><small>${safe(p.category||'Product')} · Stock ${+p.stock||0}</small><b>₹${Number(p.price||0).toLocaleString('en-IN')}</b></div><button class="more-btn" onclick="openProductActions(${i})" aria-label="Product options">•••</button></article>`).join('')}</div>`:'<div class="empty-state"><div>▦</div><h3>Your catalog is empty</h3><p>Add your first product to start building your store.</p><button class="primary-btn" onclick="openProductForm()">Add first product</button></div>'}`;}
function ordersPage(){return `<section class="page-head"><div class="eyebrow">CUSTOMER ACTIVITY</div><h1>Orders</h1><p>Orders connected to ${safe(state.business)} will appear here.</p></section><div class="order-filters"><span class="filter-pill active">All orders</span><span class="filter-pill">New</span><span class="filter-pill">Processing</span></div>${state.orders.length?`<div class="order-list">${state.orders.map(o=>`<article class="order-card"><div class="order-top"><strong>${safe(o.id)}</strong><span class="order-status">${safe(o.status)}</span></div><p>${safe(o.customer||'Customer')}</p><div class="order-bottom"><small>${safe(o.date||'Recent order')}</small><b>${safe(o.total||'—')}</b></div></article>`).join('')}</div>`:'<div class="empty-state"><div>▤</div><h3>No orders yet</h3><p>When customers order from your store, you will see them here.</p></div>'}`;}
function printingPage(){const items=[['Business cards','Professional visiting cards','▤'],['Logo stickers','Custom logo stickers and labels','✳'],['Thank-you cards','Branded order inserts','✉'],['Product labels','Labels for your products','▧'],['Packaging','Custom boxes and paper','□'],['Cup sealing covers','Custom printed cup covers','◉']];return `<section class="page-head"><div class="eyebrow">MAKE IT YOUR BRAND</div><h1>Branding & printing</h1><p>Choose a print product and tell us how you want it customized.</p></section><div class="print-grid">${items.map((x,i)=>`<article class="print-card"><div class="print-art art-${i}">${x[2]}</div><div class="print-card-body"><h3>${x[0]}</h3><p>${x[1]}</p><button class="secondary-btn full-btn" onclick="openPrintForm('${x[0]}')">Customize order</button></div></article>`).join('')}</div><section class="print-orders"><div class="section-heading"><div><small>YOUR REQUESTS</small><h2>Printing orders</h2></div><span class="section-pill">${ownerOn()?state.prints.length:0}</span></div>${ownerOn()&&state.prints.length?state.prints.map((p,i)=>`<div class="print-order-row"><div><b>${safe(p.product)}</b><small>Qty ${safe(p.qty)} · ${safe(p.status||'Request received')}</small></div><span>#PR-${1001+i}</span></div>`).join(''):'<p class="muted-note">Your submitted print requests will be listed here after login.</p>'}</section>`;}
const STORE_TEMPLATES=[
{id:'fashion',name:'Fashion Boutique',desc:'Elegant fashion and clothing shop',look:'FASHION',tone:'theme-fashion'},
{id:'premium',name:'Premium',desc:'Luxury products with a refined look',look:'PREMIUM',tone:'theme-premium'},
{id:'minimal',name:'Minimal',desc:'Clean, simple product catalog',look:'MINIMAL',tone:'theme-minimal'},
{id:'general',name:'General Store',desc:'A versatile shop for many categories',look:'EVERYDAY',tone:'theme-general'},
{id:'food',name:'Food & Cafe',desc:'Warm menu style for food businesses',look:'FRESH MENU',tone:'theme-food'}
];
function storeUrl(){const u=new URL('store.html',window.location.href);u.searchParams.set('slug',state.storeSlug||slug(state.business));return u.toString();}
function setStoreTemplate(id){const picked=STORE_TEMPLATES.find(t=>t.id===id);if(!picked)return;state.storefrontTemplate=id;document.querySelectorAll('.template-card').forEach(card=>{const active=card.dataset.template===id;card.classList.toggle('selected',active);const check=card.querySelector('.template-check');if(check)check.textContent=active?'✓':'○';});const note=document.querySelector('.selected-template-note');if(note)note.innerHTML='Selected: <b>'+safe(picked.name)+'</b>';}
function storePage(){const selected=STORE_TEMPLATES.find(t=>t.id===state.storefrontTemplate)||STORE_TEMPLATES[0];return `<section class="page-head"><div class="eyebrow">YOUR ONLINE STORE</div><h1>My store</h1><p>Choose a design for your public business website. Your products and business details will fill it automatically.</p></section><div class="store-status-card"><div><span class="status-chip ${state.storePublished?'store-live':''}">${state.storePublished?'Published':'Not published'}</span><h3>${safe(state.business)} store</h3><p>${state.storePublished?'Customers can visit your public store link.':'Choose a template, save your details and publish when ready.'}</p></div><a class="secondary-btn ${state.storePublished?'':'disabled-link'}" ${state.storePublished?`href="${safe(storeUrl())}" target="_blank" rel="noopener"`:''}>${state.storePublished?'View website':'Website preview after publish'} ↗</a></div><div class="settings-card store-settings"><label for="storeName">Store name</label><input id="storeName" value="${safe(state.business)}"><label for="storeDescription">Store description</label><textarea id="storeDescription" placeholder="Tell customers about your business">${safe(state.storeDescription||'')}</textarea><div class="store-link-label">Your customer website link</div><div class="readonly-link store-link">${safe(storeUrl())}</div><p class="demo-note">This link becomes publicly viewable after publishing. Share it on your social profiles.</p></div><section class="template-section"><div class="section-heading"><div><small>STORE DESIGN</small><h2>Choose your template</h2></div><span class="section-pill">5 templates</span></div><div class="template-grid">${STORE_TEMPLATES.map(t=>`<button class="template-card ${t.id===state.storefrontTemplate?'selected':''}" data-template="${t.id}" onclick="setStoreTemplate('${t.id}')"><div class="template-preview ${t.tone}"><div class="tp-top"><b>${safe(state.business||'YOUR BRAND')}</b><span>☰</span></div><div class="tp-label">${t.look}</div><div class="tp-hero">${t.id==='food'?'Fresh & delicious':t.id==='premium'?'The finer things':t.id==='minimal'?'Simply curated':t.id==='general'?'Shop your favorites':'Your style, your way'}</div><div class="tp-products"><i></i><i></i><i></i></div></div><div class="template-card-info"><div><strong>${t.name}</strong><small>${t.desc}</small></div><span class="template-check">${t.id===state.storefrontTemplate?'✓':'○'}</span></div></button>`).join('')}</div><div class="selected-template-note">Selected: <b>${selected.name}</b></div></section><div class="store-actions"><button class="secondary-btn" onclick="saveStore()">Save store settings</button>${state.storePublished?`<button class="danger-btn" onclick="saveStore(false)">Unpublish store</button>`:`<button class="primary-btn" onclick="saveStore(true)" ${state.products.length?'':'disabled'}>Publish website ↗</button>`}</div>${!state.products.length?'<p class="demo-note">Add at least one product before publishing your customer website.</p>':''}`;}
function settingsPage(){return `<section class="page-head"><div class="eyebrow">PREFERENCES</div><h1>Settings</h1><p>Business account and store preferences.</p></section><div class="settings-card"><button class="drawer-link" onclick="openEditProfile()">Edit business profile <b>›</b></button><button class="drawer-link" onclick="toast('Notifications will be available in a later build.')">Notifications <b>›</b></button><button class="drawer-link" onclick="logoutDemo()">Sign out <b>›</b></button></div>`;}
function adminPage(){return `<section class="page-head"><div class="eyebrow">ALYREN INTERNAL</div><h1>Company admin</h1><p>Demo overview of printing requests sent to ALYREN.</p></section><div class="catalog-summary"><div><small>Printing requests</small><strong>${state.prints.length}</strong></div><div><small>Businesses on this device</small><strong>${ownerOn()?1:0}</strong></div></div><div class="settings-card">${state.prints.length?state.prints.map((p,i)=>`<div class="print-order-row"><div><b>${safe(p.product)}</b><small>${safe(state.business)} · Qty ${safe(p.qty)}</small></div><span>New</span></div>`).join(''):'<p class="muted-note">No printing requests in this demo yet.</p>'}</div><p class="demo-note">This is a local preview. Real company admin access must be protected by server-side authentication.</p>`;}
function simplePage(title,sub,body){return `<section class="page-head"><div class="eyebrow">BUSINESS TOOLS</div><h1>${safe(title)}</h1><p>${safe(sub)}</p></section><div class="settings-card">${body}</div>`;}
function openModal(title,subtitle,fields,submitText,handler){
const modal=$('#appModal'),box=$('#modalBox');
box.innerHTML=`<div class="modal-head"><div><small>ALYREN · BUSINESS</small><h2 id="modalTitle">${safe(title)}</h2><p>${safe(subtitle)}</p></div><button class="modal-close" onclick="closeModal()" aria-label="Close">×</button></div><form id="dynamicForm"><div class="modal-fields">${fields.map(f=>{const id='field_'+f.name;const attrs=`id="${id}" name="${f.name}" ${f.required?'required':''} ${f.min!==undefined?'min="'+f.min+'"':''} ${f.step?'step="'+f.step+'"':''} ${f.maxLength?'maxlength="'+f.maxLength+'"':''} ${f.inputmode?'inputmode="'+f.inputmode+'"':''} ${f.autocomplete?'autocomplete="'+f.autocomplete+'"':''} ${f.readonly?'readonly':''} placeholder="${safe(f.placeholder||'')}"`;let control;if(f.type==='textarea')control=`<textarea ${attrs} rows="3">${safe(f.value||'')}</textarea>`;else if(f.type==='file')control=`<input type="file" ${attrs} accept="image/*" ${f.multiple?'multiple':''}><div class="upload-preview" id="${id}_preview"><span>Select up to 3 photos; preview will appear here.</span></div><small class="upload-help">Choose up to 3 product photos. Each photo must be 5 MB or smaller.</small>`;else if(f.type==='password')control=`<div class="password-input-wrap"><input type="password" ${attrs} value="${safe(f.value||'')}"><button type="button" class="password-toggle" onclick="togglePassword('${id}',this)" aria-label="Show password" aria-pressed="false">◉</button></div>`;else control=`<input type="${f.type||'text'}" ${attrs} value="${safe(f.value||'')}">`;return `<div class="form-field ${f.full?'full':''}"><label for="${id}">${safe(f.label)}</label>${control}</div>`;}).join('')}</div><div class="modal-actions"><button type="button" class="secondary-btn" onclick="closeModal()">Cancel</button><button type="submit" class="primary-btn">${safe(submitText)}</button></div></form>`;
modal.classList.add('show');
const photoInput=box.querySelector('input[type="file"]');
if(photoInput){
const preview=box.querySelector('#field_image_preview');
const showFiles=files=>{
if(!preview)return;
if(!files.length){preview.innerHTML='<span>No photos selected yet.</span>';return;}
if(files.length>3){photoInput.value='';preview.innerHTML='<span>Please choose no more than 3 photos.</span>';toast('Choose up to 3 photos only.');return;}
if(files.some(file=>!file.type.startsWith('image/'))){photoInput.value='';preview.innerHTML='<span>Please choose image files only.</span>';toast('Please select image files only.');return;}
if(files.some(file=>file.size>5*1024*1024)){photoInput.value='';preview.innerHTML='<span>Each photo must be 5 MB or smaller.</span>';toast('Each photo must be 5 MB or smaller.');return;}
preview.innerHTML='<div class="upload-preview-grid">'+files.map((file,i)=>`<div class="upload-preview-item"><img src="${URL.createObjectURL(file)}" alt="Product photo ${i+1}"><small>${safe(file.name)}</small></div>`).join('')+'</div><div class="upload-preview-count">'+files.length+' photo'+(files.length===1?'':'s')+' selected</div><button type="button" class="upload-remove" id="removeProductPhotos">Remove photos</button>';
preview.querySelector('#removeProductPhotos')?.addEventListener('click',()=>{photoInput.value='';showFiles([]);});
};
photoInput.addEventListener('change',()=>showFiles(Array.from(photoInput.files||[])));
}
box.querySelector('#dynamicForm').onsubmit=async e=>{
e.preventDefault();
const form=e.currentTarget,submit=form.querySelector('button[type="submit"]');
if(submit.disabled)return;
const original=submit.textContent;submit.disabled=true;submit.textContent='Please wait…';form.setAttribute('aria-busy','true');
const data=Object.fromEntries(new FormData(form));
if(photoInput)data.images=Array.from(photoInput.files||[]);
try{const ok=await handler(data);if(ok!==false)closeModal();}
catch(err){console.error(err);toast('Something went wrong. Please try again.');}
finally{if(document.body.contains(submit)){submit.disabled=false;submit.textContent=original;form.removeAttribute('aria-busy');}}
};
setTimeout(()=>box.querySelector('input:not([readonly]):not([type="file"]),textarea')?.focus(),40);
}
function closeModal(){$('#appModal').classList.remove('show');}
function toast(message){const t=document.createElement('div');t.className='toast-message';t.textContent=message;$('#toastStack').appendChild(t);setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),300);},2600);}
function slug(s){return String(s||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
$('#appModal').addEventListener('click',e=>{if(e.target===$('#appModal'))closeModal();});
loadState();render();initSupabase();

function togglePassword(id,button){
  const input=document.getElementById(id);if(!input)return;
  const show=input.type==='password';input.type=show?'text':'password';
  button.textContent=show?'◎':'◉';button.setAttribute('aria-pressed',String(show));
  button.setAttribute('aria-label',show?'Hide password':'Show password');
}
function openLogin(){
  openModal('Business owner login','Sign in to securely open your business workspace.',[
    {name:'email',label:'Account email',type:'email',placeholder:'you@example.com',required:true,autocomplete:'email'},
    {name:'password',label:'Password',type:'password',placeholder:'Your password',required:true,autocomplete:'current-password'}
  ],'Login',async d=>{
    if(!db){toast('Database connection is not ready yet.');return false;}
    const {error}=await db.auth.signInWithPassword({email:d.email.trim(),password:d.password});
    if(error){toast(error.message);return false;}
    toast('Login successful. Loading your workspace…');return true;
  });
}
function openVerifyOtp(email){
  openModal('Verify your email','Enter the 6-digit code sent to '+email+'.',[
    {name:'email',label:'Email address',type:'email',value:email,required:true},
    {name:'token',label:'6-digit email code',type:'text',placeholder:'123456',required:true,inputmode:'numeric'}
  ],'Verify code',async d=>{
    if(!db){toast('Database connection is not ready yet.');return false;}
    const token=d.token.trim().replace(/\s/g,'');
    if(!/^\d{6}$/.test(token)){toast('Enter the 6-digit code from your email.');return false;}
    const {data,error}=await db.auth.verifyOtp({email:d.email.trim(),token,type:'signup'});
    if(error){toast(error.message);return false;}
    authUser=data.user;toast('Email verified. Setting up your business…');
    await loadOwnerWorkspace();return true;
  });
  const actions=document.querySelector('#dynamicForm .modal-actions');
  if(actions){const resend=document.createElement('button');resend.type='button';resend.className='secondary-btn';resend.textContent='Resend code';resend.onclick=()=>resendSignupOtp(email);actions.insertBefore(resend,actions.firstChild);}
}
async function resendSignupOtp(email){
  if(!db){toast('Database connection is not ready yet.');return;}
  const {error}=await db.auth.resend({type:'signup',email:email.trim()});
  if(error)toast(error.message);else{toast('A new verification code has been sent.');openVerifyOtp(email);}
}
function openSignup(){
  openModal('Create your business','Create your secure business owner account.',[
    {name:'owner',label:'Business owner name',placeholder:'Your name',required:true},
    {name:'business',label:'Business name',placeholder:'Your brand name',required:true},
    {name:'category',label:'Business category',placeholder:'Fashion, lifestyle, food…'},
    {name:'email',label:'Business email',type:'email',placeholder:'you@example.com',required:true,autocomplete:'email'},
    {name:'password',label:'Create password',type:'password',placeholder:'At least 6 characters',required:true,autocomplete:'new-password'}
  ],'Create account',async d=>{
    if(!db){toast('Database connection is not ready yet.');return false;}
    if(d.password.length<6){toast('Password must be at least 6 characters.');return false;}
    const businessName=d.business.trim(),email=d.email.trim();
    const {data,error}=await db.auth.signUp({email,password:d.password,options:{data:{owner_name:d.owner.trim(),business_name:businessName,category:d.category.trim()}}});
    if(error){toast(error.message);return false;}
    if(data.session){authUser=data.user;toast('Account created. Setting up your business workspace…');await loadOwnerWorkspace();}
    else{toast('Account created. Check your email for the 6-digit code.');openVerifyOtp(email);return false;}
    return true;
  });
}
function openEditProfile(){
  openModal('Edit business profile','Update the details shown in your profile.',[
    {name:'owner',label:'Business owner name',value:state.owner,required:true},
    {name:'business',label:'Business name',value:state.business,required:true},
    {name:'category',label:'Business category',value:state.category},
    {name:'email',label:'Business email',type:'email',value:state.email,readonly:true}
  ],'Save changes',async d=>{
    if(!db||!authUser){toast('Please log in again.');return false;}
    const name=d.business.trim();
    const {error}=await db.from('businesses').update({business_name:name,slug:slug(name)}).eq('owner_id',authUser.id);
    if(error){toast(error.message);return false;}
    const {error:me}=await db.auth.updateUser({data:{owner_name:d.owner.trim(),business_name:name,category:d.category.trim()}});
    if(me){toast('Profile saved, but owner details did not update: '+me.message);return false;}
    state.owner=d.owner.trim();state.business=name;state.category=d.category.trim();state.email=authUser.email||state.email;
    saveState();updateHeader();toast('Profile updated.');navigate('profile');
  });
}
async function uploadProductPhotos(files,businessId,onProgress){
  if(!files.length)return [];
  if(!db||!authUser){toast('Please log in again before uploading photos.');return null;}
  let completed=0;
  const jobs=files.map(async(file,i)=>{
    const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
    const path=`${authUser.id}/${businessId}/${Date.now()}_${i}_${Math.random().toString(36).slice(2,7)}.${ext}`;
    const {error}=await db.storage.from('product-images').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type||'image/jpeg'});
    if(error)throw error;
    const {data}=db.storage.from('product-images').getPublicUrl(path);
    if(!data?.publicUrl)throw new Error('Could not create a public photo link.');
    completed++;onProgress?.(completed,files.length);
    return data.publicUrl;
  });
  try{return await Promise.all(jobs)}catch(error){toast('Photo upload failed: '+(error.message||'Please try again.'));return null;}
}
function openProductForm(){
  if(!ownerOn()){openLogin();return;}
  openModal('Add a product','Add an item to your business catalog. You can add up to 3 photos.',[
    {name:'name',label:'Product name',placeholder:'e.g. Cotton kurti',required:true},
    {name:'category',label:'Category',placeholder:'e.g. Clothing'},
    {name:'price',label:'Selling price (₹)',type:'number',placeholder:'299',required:true,min:'0',step:'0.01'},
    {name:'stock',label:'Available stock',type:'number',placeholder:'10',required:true,min:'0',step:'1'},
    {name:'description',label:'Product details',type:'textarea',placeholder:'Material, sizes, features…',full:true},
    {name:'image',label:'Product photos',type:'file',multiple:true,full:true}
  ],'Add product',async d=>{
    const form=document.getElementById('dynamicForm'),submit=form?.querySelector('button[type="submit"]');
    const setProgress=label=>{if(submit)submit.textContent=label;};
    setProgress('Checking…');const businessId=await ensureBusinessId();if(!businessId)return false;
    const files=Array.isArray(d.images)?d.images:[];
    if(files.length>3){toast('Choose up to 3 photos.');return false;}
    setProgress(files.length?`Uploading 0/${files.length} photos…`:'Saving product…');
    const urls=await uploadProductPhotos(files,businessId,(done,total)=>setProgress(`Uploading ${done}/${total} photos…`));if(urls===null)return false;
    setProgress('Saving product…');
    const payload={business_id:businessId,name:d.name.trim(),category:d.category.trim(),price:Number(d.price),stock:Number(d.stock||0),description:d.description.trim(),is_active:true,image_url:urls[0]||null,image_urls:urls};
    const {data,error}=await db.from('products').insert(payload).select().single();
    if(error){toast('Product save failed: '+error.message);return false;}
    state.products.unshift({id:data.id,name:data.name,category:data.category||'',price:Number(data.price),stock:Number(data.stock||0),description:data.description||'',image_url:data.image_url||urls[0]||'',image_urls:Array.isArray(data.image_urls)?data.image_urls:urls});
    saveState();toast('Product and photos saved online.');navigate('products');
  });
}
function openProductActions(i){
  const product=state.products[i];if(!product)return;
  openModal(product.name,'Choose what you want to do.',[],'',()=>false);
  const form=document.getElementById('dynamicForm');
  if(form)form.innerHTML=`<div class="modal-actions stacked"><button type="button" class="secondary-btn" onclick="closeModal();openProductForm()">Add another product</button><button type="button" class="danger-btn" onclick="deleteProduct(${i})">Remove product</button></div>`;
}
async function deleteProduct(i){
  const product=state.products[i];if(!product)return;
  if(!db||!product.id){toast('This product is not linked to the online catalog.');return;}
  const {error}=await db.from('products').delete().eq('id',product.id);
  if(error){toast(error.message);return;}
  state.products.splice(i,1);saveState();closeModal();toast('Product removed from online catalog.');navigate('products');
}
function openPrintForm(product){
  if(!ownerOn()){openLogin();return;}
  openModal('Customize print order','Share the print details so ALYREN can review your request.',[
    {name:'product',label:'Print product',value:product,readonly:true,required:true},
    {name:'qty',label:'Quantity',type:'number',value:'100',required:true,min:'1',step:'1'},
    {name:'size',label:'Size / dimensions',placeholder:'e.g. 90 × 55 mm'},
    {name:'material',label:'Material / finish',placeholder:'e.g. matte paper'},
    {name:'specs',label:'Design instructions',type:'textarea',placeholder:'Colors, logo, artwork notes…',full:true}
  ],'Send print request',async d=>{
    const qty=Number(d.qty);if(!Number.isInteger(qty)||qty<1){toast('Enter a valid quantity.');return false;}
    const businessId=await ensureBusinessId();if(!businessId)return false;
    const {data,error}=await db.from('print_orders').insert({business_id:businessId,product_type:d.product,quantity:qty,size:d.size.trim(),material:d.material.trim(),design_notes:d.specs.trim(),status:'pending'}).select().single();
    if(error){toast(error.message);return false;}
    state.prints.unshift({id:data.id,product:data.product_type,qty:data.quantity,size:data.size||'',material:data.material||'',specs:data.design_notes||'',status:data.status});
    saveState();toast('Print request sent to ALYREN online.');navigate('printing');
  });
}
async function saveStore(publishValue){
  const n=document.getElementById('storeName')?.value.trim();
  if(!n){toast('Please enter a store name.');return;}
  if(!db||!authUser||!state.business){toast('Please log in again.');return;}
  const description=document.getElementById('storeDescription')?.value.trim()||'';
  const publish=typeof publishValue==='boolean'?publishValue:state.storePublished;
  if(publish&&!state.products.length){toast('Add at least one product before publishing.');return;}
  const picked=state.storefrontTemplate||'fashion';
  const {error}=await db.from('businesses').update({business_name:n,slug:slug(n),description,storefront_template:picked,published:publish}).eq('owner_id',authUser.id);
  if(error){toast('Store update failed: '+error.message);return;}
  state.business=n;state.storeSlug=slug(n);state.storeDescription=description;state.storePublished=publish;
  saveState();updateHeader();toast(publish?'Your store is published.':'Store settings saved.');navigate('store');
}
async function logoutDemo(){
  if(db)await db.auth.signOut();
  state.loggedIn=false;authUser=null;saveState();toast('Signed out.');navigate('home');
}

