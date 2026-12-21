(() => {
const $=id=>document.getElementById(id), config=window.SUPABASE_CONFIG||{}, isAdminEntry=new URLSearchParams(location.search).get("admin")==="1";
let supabase=null, actors=[], roles=[], workId=null, bgImage=null, toastTimer;
const IMG="under-moonbow-image", OUT="under-moonbow-published-boards";
const toast=m=>{ $("toast").textContent=m; $("toast").classList.add("visible"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$("toast").classList.remove("visible"),3200); };
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateOf=n=>(n.match(/\d{4}-\d{2}-\d{2}/)||[])[0]||"날짜 미등록";
async function renderBoards(){
 if(!supabase)return; const grid=$("board-grid");
 const {data,error}=await supabase.storage.from(OUT).list("",{limit:100,sortBy:{column:"name",order:"desc"}});
 if(error){grid.innerHTML='<div class="empty-state"><h3>캐스팅 보드를 불러오지 못했어요.</h3></div>';return;}
 const q=$("search-input").value.trim().toLowerCase(), items=(data||[]).filter(x=>x.name&&/\.(jpg|jpeg)$/i.test(x.name)&& (x.name+" "+dateOf(x.name)).toLowerCase().includes(q));
 if(!items.length){grid.innerHTML='<div class="empty-state"><div class="empty-icon">✦</div><h3>아직 공개된 캐스팅 보드가 없어요.</h3><p>관리자가 완성된 캐스팅 보드를 게시하면 이곳에 표시됩니다.</p></div>';return;}
 grid.innerHTML=items.map(x=>{const url=supabase.storage.from(OUT).getPublicUrl(x.name).data.publicUrl;return '<article class="board-card"><a class="board-image-link" href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" alt="'+esc(x.name)+'"></a><div class="board-meta"><div><p class="eyebrow">TODAY\'S CAST</p><h3>'+esc(dateOf(x.name))+'</h3><p class="file-name">'+esc(x.name)+'</p></div><a class="download-link" href="'+url+'" download="'+esc(x.name)+'">↓</a></div></article>';}).join("");
}
async function signedImage(path){
 const {data,error}=await supabase.storage.from(IMG).createSignedUrl(path,3600);if(error)throw error;
 return new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=data.signedUrl;});
}
function fit(ctx,im,x,y,w,h){const s=Math.min(w/im.width,h/im.height),dw=im.width*s,dh=im.height*s;ctx.drawImage(im,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}
async function loadEditor(){
 try{
 const results=await Promise.all([
 supabase.from("works").select("id,title").eq("title","UNDER MOONBOW").limit(1).maybeSingle(),
 supabase.from("actors").select("id,name,photo_path").order("name"),
 supabase.from("casting_roles").select("id,name,sort_order").order("sort_order"),
 signedImage("background.jpg")]);
 const w=results[0],a=results[1],r=results[2]; if(w.error)throw w.error;if(a.error)throw a.error;if(r.error)throw r.error;
 workId=w.data?.id;actors=a.data||[];roles=r.data||[];bgImage=results[3];if(!workId)throw Error("작품 UNDER MOONBOW를 찾지 못했어요.");
 $("cast-selects").innerHTML='<datalist id="actor-name-options">'+actors.map(actor=>'<option value="'+esc(actor.name)+'"></option>').join("")+'</datalist><div class="cast-sheet-wrap"><table class="cast-sheet"><thead><tr><th>배역</th><th>캐스팅 배우 이름 입력</th></tr></thead><tbody>'+roles.map((role,i)=>'<tr><th scope="row"><span class="cast-row-number">'+String(i+1).padStart(2,"0")+'</span>'+esc(role.name)+'</th><td><input class="actor-name-input" type="text" list="actor-name-options" autocomplete="off" placeholder="배우 이름 입력" aria-label="'+esc(role.name)+' 배우 이름" data-role="'+role.id+'"></td></tr>').join("")+'</tbody></table></div>';
 $("editor-message").textContent="배역별 배우를 선택하고 미리보기를 눌러주세요.";await preview();
 }catch(e){$("editor-message").textContent="초기화 실패: "+e.message;}
}
async function preview(){
 if(!bgImage)return;const c=$("board-canvas"),ctx=c.getContext("2d");ctx.clearRect(0,0,2000,1200);fit(ctx,bgImage,0,0,2000,1200);
 const ss=[...$("cast-selects").querySelectorAll(".actor-name-input")], boxes=[[848,123,251,286],[1153,123,251,286],[706,487,188,207],[924,487,188,207],[1141,487,188,207],[1358,487,188,207]];
 for(let i=0;i<Math.min(ss.length,boxes.length);i++){const actor=actors.find(a=>a.name.trim().toLowerCase()===ss[i].value.trim().toLowerCase());if(actor){const im=await signedImage(actor.photo_path),b=boxes[i];fit(ctx,im,...b);}}
}
async function publish(){
 const date=$("show-date").value,label=$("performance-label").value.trim(),ss=[...$("cast-selects").querySelectorAll(".actor-name-input")],msg=$("editor-message");
 if(!date){msg.textContent="공연 날짜를 선택해 주세요.";return;}if(ss.some(s=>!s.value.trim())){msg.textContent="모든 배역에 배우 이름을 입력해 주세요.";return;}const chosen=ss.map(s=>actors.find(a=>a.name.trim().toLowerCase()===s.value.trim().toLowerCase()));if(chosen.some(a=>!a)){msg.textContent="배우 목록에 없는 이름이 있어요. 자동완성 목록에서 등록된 배우를 선택하거나 정확히 입력해 주세요.";return;}
 msg.textContent="보드 생성 및 게시 중...";
 try{
 await preview();const blob=await new Promise(ok=>$("board-canvas").toBlob(ok,"image/jpeg",.94));if(!blob)throw Error("JPG 생성 실패");
 const {error:up}=await supabase.storage.from(OUT).upload(date+".jpg",blob,{contentType:"image/jpeg",upsert:true});if(up)throw up;
 const {data:old,error:fe}=await supabase.from("schedules").select("id").eq("work_id",workId).eq("show_date",date).maybeSingle();if(fe)throw fe;let sid;
 if(old){sid=old.id;const {error:de}=await supabase.from("schedule_cast").delete().eq("schedule_id",sid);if(de)throw de;const {error:ue}=await supabase.from("schedules").update({performance_label:label||null}).eq("id",sid);if(ue)throw ue;}
 else{const {data,error:ie}=await supabase.from("schedules").insert({work_id:workId,show_date:date,performance_label:label||null}).select("id").single();if(error)throw error;sid=data.id;}
 const {error:ce}=await supabase.from("schedule_cast").insert(ss.map((s,i)=>({schedule_id:sid,role_id:s.dataset.role,actor_id:chosen[i].id})));if(ce)throw ce;
 msg.textContent="게시 완료! 공개 페이지에 반영됐어요.";await renderBoards();toast(date+" 캐스팅 보드를 공개했어요.");
 }catch(e){msg.textContent="게시 실패: "+e.message;}
}
async function sessionChanged(session){
 const logged=!!session;$("login-open").classList.toggle("hidden",logged||!isAdminEntry);$("logout-button").classList.toggle("hidden",!logged||!isAdminEntry);$("admin-panel").classList.add("hidden");
 if(!logged||!isAdminEntry)return;const {data,error}=await supabase.rpc("is_admin");if(error){toast("관리자 권한 확인 실패");return;}if(data===true){$("admin-panel").classList.remove("hidden");await loadEditor();}else toast("관리자 권한이 없습니다.");
}
async function init(){
 if(!config.url||!config.anonKey||!window.supabase?.createClient){toast("Supabase 설정을 확인해 주세요.");return;}
 supabase=window.supabase.createClient(config.url,config.anonKey);await renderBoards();const {data:{session}}=await supabase.auth.getSession();await sessionChanged(session);supabase.auth.onAuthStateChange((_e,s)=>sessionChanged(s));
}
$("login-open").addEventListener("click",()=>$("login-dialog").showModal());$("login-close").addEventListener("click",()=>$("login-dialog").close());$("search-input").addEventListener("input",renderBoards);
$("login-form").addEventListener("submit",async e=>{e.preventDefault();$("login-message").textContent="로그인 중...";const {error}=await supabase.auth.signInWithPassword({email:$("email-input").value.trim(),password:$("password-input").value});$("login-message").textContent=error?"로그인 실패: "+error.message:"";if(!error)$("login-dialog").close();});
$("logout-button").addEventListener("click",async()=>{await supabase.auth.signOut();$("admin-panel").classList.add("hidden");});
$("preview-board").addEventListener("click",preview);$("publish-board").addEventListener("click",publish);init();
})();