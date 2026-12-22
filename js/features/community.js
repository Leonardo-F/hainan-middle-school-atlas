import { COMMUNITY } from './community-config.js';
import { BUILDINGS, FUCHENG } from '../campus-data.js';

const MAX_IMAGE = 512 * 1024;
export const liveCommunity = (config, protocol) => config.enabled === true && protocol === 'https:'
  && /^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/community-submit$/.test(config.endpoint)
  && /^[A-Za-z0-9_-]{10,100}$/.test(config.turnstileSiteKey);

async function compressPhoto(file) {
  if (!file) return '';
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 12*1024*1024)
    throw new Error('请选择 12 MB 以内的 JPG、PNG 或 WebP 图片。');
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 40e6) throw new Error('图片像素过大，请先缩小。');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    canvas.width = Math.max(1,Math.round(bitmap.width*scale));
    canvas.height = Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');
    context.fillStyle='#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for (const quality of [0.85,0.7,0.55,0.4]) {
      const encoded=canvas.toDataURL('image/jpeg',quality).split(',')[1];
      if (Math.ceil(encoded.length*3/4) <= MAX_IMAGE) return encoded;
    }
    throw new Error('压缩后仍超出 512 KB，请换一张图片。');
  } finally { bitmap.close(); }
}

let scriptPromise;
const initialized = new WeakSet();
function turnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) scriptPromise=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    tag.async=true;
    const timer=setTimeout(()=>{tag.remove();scriptPromise=null;reject(new Error('验证服务加载超时，请稍后重试。'));},12000);
    tag.onload=()=>{clearTimeout(timer);window.turnstile ? resolve(window.turnstile) : reject(new Error('验证服务未就绪。'));};
    tag.onerror=()=>{clearTimeout(timer);tag.remove();scriptPromise=null;reject(new Error('无法加载验证服务。'));};
    document.head.append(tag);
  });
  return scriptPromise;
}

export function setupCommunity(config=COMMUNITY) {
  const panel=document.getElementById('communityDialog');
  const form=document.getElementById('communityForm');
  const trigger=document.getElementById('communityButton');
  if (!panel || !form || !trigger || initialized.has(panel)) return;
  initialized.add(panel);
  const status=document.getElementById('communityStatus');
  const fields=panel.querySelector('fieldset');
  const submit=panel.querySelector('[type=submit]');
  const select=form.elements.location;
  const challenge=document.getElementById('communityChallenge');
  const enabled=liveCommunity(config,window.location.protocol);
  let widgetId, token='', busy=false, openGeneration=0;
  const tell=(message)=>{status.textContent=message;};
  const toggle=()=>{submit.disabled=!enabled || busy || !token;};
  for(const district of ['senior','junior']){
    const group=document.createElement('optgroup'); group.label=district==='senior'?'高中部':'初中部';
    for(const b of BUILDINGS.filter(item=>item.district===district && item.name!=='未命名楼栋' && !item.openPassage)){
      group.append(new Option(b.name,b.id));
    }
    for(const item of FUCHENG.landmarks.filter(item=>item.district===district && !BUILDINGS.some(b=>b.landmarkId===item.id))){
      group.append(new Option(item.name,'spot:'+item.id));
    }
    select.append(group);
  }
  fields.disabled=!enabled;
  toggle();
  trigger.addEventListener('click',async()=>{
    if (panel.open) return;
    panel.showModal();
    const generation=++openGeneration;
    if (!enabled) {tell('投稿后端尚未开放；校园浏览和编辑器仍可正常使用。');return;}
    tell('投稿仅对维护者可见。请先完成验证。');
    try {
      const api=await turnstileScript();
      if (!panel.open || generation!==openGeneration) return;
      if(widgetId!==undefined) api.remove(widgetId);
      widgetId=api.render(challenge,{sitekey:config.turnstileSiteKey,action:'community',
        callback:value=>{token=value;toggle();},
        'expired-callback':()=>{token='';toggle();tell('验证已过期，请重新验证。');},
        'error-callback':()=>{token='';toggle();tell('验证暂不可用，请稍后重试。');}
      });
    } catch(e) {if(panel.open && generation===openGeneration) tell(e.message);}
  });
  panel.querySelector('[data-close-community]').addEventListener('click',()=>panel.close());
  panel.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  panel.addEventListener('close',()=>{
    openGeneration++;
    token='';toggle();
    if(widgetId!==undefined){window.turnstile?.remove(widgetId);widgetId=undefined;}
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!enabled || !token || busy || !form.reportValidity()) return;
    busy=true;toggle();fields.disabled=true;panel.querySelector('[data-close-community]').disabled=true;
    const value=name=>form.elements[name].value.trim();
    const proof={category:value('category'),location:value('location'),observed:value('observed'),
      details:value('details'),source:value('source'),consent:form.elements.consent.checked,token};
    try {
      tell('正在处理投稿图片…');
      proof.photo=await compressPhoto(form.elements.photo.files[0]);
      tell('正在提交…');
      const response=await fetch(config.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(proof),signal:AbortSignal.timeout(25000),credentials:'omit'});
      const data=await response.json();
      if(!response.ok || data.ok!==true || typeof data.id!=='string')
        throw new Error(response.status===429?'今日投稿额度已满，请稍后再试。':'提交未确认成功，请保留资料并稍后重试。');
      form.reset();tell('已收到投稿，等待人工审核。编号：'+data.id);
    } catch(e){tell(e.message==='The operation was aborted due to timeout'?'提交超时，请稍后重试。':e.message);}
    finally {busy=false;fields.disabled=false;panel.querySelector('[data-close-community]').disabled=false;token='';toggle();if(widgetId!==undefined)window.turnstile?.reset(widgetId);}
  });
}
