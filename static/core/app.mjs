import { setupAuthentication } from "./auth.js?v=20260727stablefix";
const $=id=>document.getElementById(id);
let currentUser=null,demoMode=false,logs=[],meds=[],originalSummaryEnglish="",profile={name:"Patient",dob:"",sex:"",language:"English",phone:"",bloodGroup:"",allergies:"",conditions:"",emergencyName:"",emergencyPhone:"",doctor:"",clinic:"",visit:"",visitNotes:"",photoData:""};
function cookie(name){return document.cookie.split('; ').find(x=>x.startsWith(name+'='))?.split('=').slice(1).join('=')||''}
async function api(url,{method='GET',data}={}){const options={method,credentials:'same-origin',headers:{'X-CSRFToken':decodeURIComponent(cookie('csrftoken'))}};if(data!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(data)}const response=await fetch(url,options);const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Request failed.');return result}
async function loadSession(){const s=await api('/api/session');if(!s.authenticated){currentUser=null;$("app").classList.add("hidden");$("auth").classList.remove("hidden");return}currentUser=s.user;profile={...profile,...s.profile};logs=s.logs||[];meds=s.medications||[];$("auth").classList.add("hidden");$("app").classList.remove("hidden");render();show('home')}


const nav=[["home","⌂","Home"],["logs","📝","Logs"],["summary","✨","Summary"],["calendar","📅","Calendar"],["profile","👤","Profile"]];
$("bottom").innerHTML=nav.map((n,i)=>`<button class="${i===0?"active":""}" data-screen-go="${n[0]}"><span>${n[1]}</span>${n[2]}</button>`).join("");
document.querySelectorAll("[data-screen-go],[data-go]").forEach(b=>b.onclick=()=>show(b.dataset.screenGo||b.dataset.go));
const demoProfile={name:"Maya Demo",dob:"1988-04-12",sex:"Female",language:"Spanish",phone:"",bloodGroup:"O+",allergies:"Penicillin",conditions:"Seasonal allergies",emergencyName:"Jordan Demo",emergencyPhone:"",doctor:"Dr. Rivera",clinic:"Community Health Center",visit:"",visitNotes:"Could the new medicine be causing dizziness?",photoData:""};
const demoLogs=[{id:"demo1",symptom:"Dizziness",description:"Felt lightheaded after standing up. Improved after sitting and drinking water.",severity:6,time:new Date(Date.now()-86400000).toISOString().slice(0,16),activity:"Standing after breakfast",triggers:"Worse when standing quickly",medication:"Drank water and rested"},{id:"demo2",symptom:"Headache",description:"Pressure near the forehead lasting about two hours.",severity:4,time:new Date(Date.now()-3*86400000).toISOString().slice(0,16),activity:"Working at a computer",triggers:"Improved in a dark room",medication:"Acetaminophen"}];
const demoMeds=[{id:"demomed1",name:"Acetaminophen",dose:"500 mg",frequency:"As needed",labelNotes:"Do not exceed the package instructions."}];
function enterDemo(){demoMode=true;currentUser={uid:"demo",email:"demo@patientpilot.app"};profile={...demoProfile};logs=demoLogs.map(x=>({...x}));meds=demoMeds.map(x=>({...x}));$("auth").classList.add("hidden");$("app").classList.remove("hidden");$("demoBadge").classList.remove("hidden");$("demoGuide")?.classList.remove("hidden");render();show("home")}
$("demo").onclick=enterDemo;
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>show(b.dataset.go));
$("demoCheckin")?.addEventListener("click",()=>startCheckin());

function show(name){document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s.dataset.screen===name));document.querySelectorAll("[data-screen-go]").forEach(b=>b.classList.toggle("active",b.dataset.screenGo===name));if(name==="calendar")renderCalendar()}
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dayKey=v=>new Date(v).toLocaleDateString("en-CA");
const nowLocal=()=>{let d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)}
const sevColor=n=>n<=3?"#4aa878":n<=6?"#f2a44b":"#e86868";
function render(){
 $("hello").textContent=profile.name||"Patient";$("avatar").textContent=(profile.name||"P")[0].toUpperCase();
 $("profileAvatar").textContent=(profile.name||"P")[0].toUpperCase();$("photoPlaceholder").textContent=(profile.name||"P")[0].toUpperCase();$("profileNameText").textContent=profile.name||"Patient";$("profileEmail").textContent=currentUser?.email||"";
 const photo=profile.photoData||"";[$("profileAvatar"),$("avatar")].forEach(el=>{el.classList.toggle("has-photo",!!photo);el.style.backgroundImage=photo?`url(${photo})`:""});$("photoPreview").classList.toggle("hidden",!photo);$("photoPlaceholder").classList.toggle("hidden",!!photo);if(photo)$("photoPreview").src=photo;$("removePhoto").classList.toggle("hidden",!photo);
 $("logCount").textContent=logs.length;$("medCount").textContent=meds.length;
 $("visitDays").textContent=profile.visit?Math.max(0,Math.ceil((new Date(profile.visit+"T23:59:59")-new Date())/86400000)):"—";
 renderLogs($("recentLogs"),[...logs].slice(0,3));renderLogs($("allLogs"),logs);renderMeds();
 $("name").value=profile.name||"";$("dob").value=profile.dob||"";$("sex").value=profile.sex||"";$("language").value=profile.language||"English";$("phone").value=profile.phone||"";$("bloodGroup").value=profile.bloodGroup||"";$("allergies").value=profile.allergies||"";$("conditions").value=profile.conditions||"";$("emergencyName").value=profile.emergencyName||"";$("emergencyPhone").value=profile.emergencyPhone||"";$("doctor").value=profile.doctor||"";$("clinic").value=profile.clinic||"";$("visit").value=profile.visit||"";$("visitNotes").value=profile.visitNotes||"";if($("calendarAppointment"))$("calendarAppointment").value=profile.visit||"";if($("appointmentStatus")){const lang=currentLanguage(),locale=(LANGS[lang]||LANGS.en).locale;$("appointmentStatus").textContent=profile.visit?`${translated("Saved appointment:",lang)} ${new Date(profile.visit+"T12:00:00").toLocaleDateString(locale)}`:translated("No appointment date saved.",lang)};
 queueMicrotask(()=>applyLanguage(currentLanguage()));
}
function renderLogs(el,arr){
 if(!arr.length){el.innerHTML='<div class="card muted">No logs yet.</div>';return}
 el.innerHTML=[...arr].sort((a,b)=>new Date(b.time)-new Date(a.time)).map(x=>`<div class="card entry"><div><strong>${esc(x.symptom)}</strong><div class="muted" style="font-size:13px;margin-top:4px">${new Date(x.time).toLocaleString()}</div>${x.description?`<p style="margin:8px 0 0">${esc(x.description)}</p>`:""}<div style="margin-top:9px"><button class="small-link" data-edit="${x.id}">Edit</button><button class="small-link" style="color:#c84a4a" data-delete="${x.id}">Delete</button></div></div><span class="severity" style="background:${sevColor(+x.severity)}">${x.severity}/10</span></div>`).join("");
 el.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openLog(logs.find(x=>x.id===b.dataset.edit)));
 el.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteLog(b.dataset.delete));
}
function renderMeds(){
 $("medicationList").innerHTML=meds.length?meds.map(m=>`<div class="card med-row"><div><strong>${esc(m.name)}</strong><div class="muted">${esc(m.dose||"Dosage not entered")} · ${esc(m.frequency||"Frequency not entered")}</div>${m.labelNotes?`<div class="muted" style="margin-top:6px">${esc(m.labelNotes)}</div>`:""}</div><button class="small-link" style="color:#c84a4a" data-med-delete="${m.id}">Remove</button></div>`).join(""):'<div class="card muted">No medications added.</div>';
 document.querySelectorAll("[data-med-delete]").forEach(b=>b.onclick=async()=>{if(demoMode){meds=meds.filter(m=>m.id!==b.dataset.medDelete);render()}else{await api(`/api/medications/${b.dataset.medDelete}`,{method:"DELETE"});meds=meds.filter(m=>m.id!==b.dataset.medDelete);render()}});
}
setupAuthentication({
  getElement: $,
  apiRequest: api,
  loadSession
});
$("forgot").onclick=async()=>{
 const email=$("email").value.trim()||prompt("Enter the email address for your Patient Pilot account:","");
 if(!email)return;
 $("authMsg").textContent="Sending password-reset link…";
 try{const r=await api("/api/forgot-password",{method:"POST",data:{email}});$("authMsg").textContent=r.message||"Check your email for a password-reset link."}
 catch(e){$("authMsg").textContent=e.message||"Password reset could not be started."}
};

(async function handlePasswordResetLink(){
 const q=new URLSearchParams(location.search),uid=q.get("reset_uid"),token=q.get("reset_token");
 if(!uid||!token)return;
 const password=prompt("Enter a new password (at least 6 characters):","");
 if(!password)return;
 try{const r=await api("/api/reset-password",{method:"POST",data:{uid,token,password}});history.replaceState({},"",location.pathname);$("authMsg").textContent=r.message||"Password reset complete."}
 catch(e){$("authMsg").textContent=e.message||"This password-reset link is invalid or expired."}
})();

(function showGoogleLoginResult(){
 const params=new URLSearchParams(location.search);
 const error=params.get("google_error");
 const success=params.get("google_login");
 if(error){const node=$("authMsg");if(node)node.textContent=error;history.replaceState({},"",location.pathname)}
 else if(success){history.replaceState({},"",location.pathname)}
})();

$("changePatientName").onclick=()=>{show("profile");setTimeout(()=>{$("name").focus();$("name").scrollIntoView({behavior:"smooth",block:"center"})},80)};
$("logout").onclick=async()=>{if(demoMode){demoMode=false;currentUser=null;$("app").classList.add("hidden");$("auth").classList.remove("hidden");$("demoBadge").classList.add("hidden");$("demoGuide")?.classList.add("hidden");return}await api("/api/logout",{method:"POST"});await loadSession()};$("avatar").onclick=()=>show("profile");
function openLog(x=null){$("logDialogTitle").textContent=x?"Edit Health Log":"Add Health Log";$("logId").value=x?.id||"";$("symptom").value=x?.symptom||"";$("description").value=x?.description||"";$("severity").value=x?.severity||5;$("severityLabel").textContent=$("severity").value;$("logTime").value=x?.time?.slice(0,16)||nowLocal();$("activity").value=x?.activity||"";$("logDialog").showModal()}
$("homeAdd")?.addEventListener("click", () => openLog());
$("quickLog")?.addEventListener("click", () => openLog());
$("addLog")?.addEventListener("click", () => openLog());

$("cancelLog")?.addEventListener("click", () => {
    $("logDialog").close();
});

$("severity")?.addEventListener("input", e => {
    $("severityLabel").textContent = e.target.value;
});
$("logForm").onsubmit=async e=>{e.preventDefault();let id=$("logId").value,data={symptom:$("symptom").value.trim(),description:$("description").value.trim(),severity:+$("severity").value,time:$("logTime").value,activity:$("activity").value.trim()};if(demoMode){if(id){logs=logs.map(x=>x.id===id?{...x,...data}:x)}else logs.unshift({id:"demo"+Date.now(),...data});render()}else{const saved=await api(id?`/api/logs/${id}`:"/api/logs",{method:id?"PUT":"POST",data});if(id)logs=logs.map(x=>x.id===id?saved:x);else logs.unshift(saved);render()}$("logDialog").close()};
async function deleteLog(id){if(!confirm("Delete this log?"))return;if(demoMode){logs=logs.filter(x=>x.id!==id);render()}else{await api(`/api/logs/${id}`,{method:"DELETE"});logs=logs.filter(x=>x.id!==id);render()}}
$("addMedication").onclick=()=>$("medDialog").showModal();$("cancelMed").onclick=()=>$("medDialog").close();$("medForm").onsubmit=async e=>{e.preventDefault();const medData={name:$("medName").value.trim(),dose:$("dose").value.trim(),frequency:$("frequency").value.trim(),labelNotes:$("medLabelNotes").value.trim()};if(demoMode){meds.unshift({id:"demomed"+Date.now(),...medData});render()}else{const saved=await api("/api/medications",{method:"POST",data:medData});meds.unshift(saved);render()};$("medDialog").close();$("medForm").reset()};
let pendingPhotoData=null;
$("profilePhoto").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith("image/")){alert("Please choose an image file.");return}const img=new Image(),url=URL.createObjectURL(file);try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});const max=420,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);pendingPhotoData=canvas.toDataURL("image/jpeg",.82);profile.photoData=pendingPhotoData;render()}catch{alert("That photo could not be opened.")}finally{URL.revokeObjectURL(url);e.target.value=""}};
$("removePhoto").onclick=()=>{pendingPhotoData="";profile.photoData="";render()};
$("saveProfile").onclick=async()=>{profile={name:$("name").value.trim()||"Patient",dob:$("dob").value,sex:$("sex").value,language:$("language").value,phone:$("phone").value.trim(),bloodGroup:$("bloodGroup").value,allergies:$("allergies").value.trim(),conditions:$("conditions").value.trim(),emergencyName:$("emergencyName").value.trim(),emergencyPhone:$("emergencyPhone").value.trim(),doctor:$("doctor").value.trim(),clinic:$("clinic").value.trim(),visit:$("visit").value,visitNotes:$("visitNotes").value.trim(),photoData:pendingPhotoData===null?(profile.photoData||""):pendingPhotoData};pendingPhotoData=null;if(!demoMode)profile=await api("/api/profile",{method:"PUT",data:profile});render();alert(demoMode?"Demo profile updated for this session.":"Profile saved.")};
$("saveCalendarAppointment")?.addEventListener("click",async()=>{const date=$("calendarAppointment").value;if(!date){$("appointmentStatus").textContent=translated("Choose an appointment date first.",currentLanguage());return}profile={...profile,visit:date};$("visit").value=date;if(!demoMode)profile=await api("/api/profile",{method:"PUT",data:profile});render();$("appointmentStatus").textContent=`${translated("Appointment saved for",currentLanguage())} ${new Date(date+"T12:00:00").toLocaleDateString((LANGS[currentLanguage()]||LANGS.en).locale)}.`});
$("generate").onclick=async()=>{
 const button=$("generate"),oldLabel=button.textContent;button.disabled=true;button.textContent=translated("Generating…",currentLanguage());
 try{
  let english="";
  if(demoMode){
  if (!logs.length) throw new Error("Please add at least one health log before generating your doctor visit summary.");
   const latest=[...logs].sort((a,b)=>new Date(a.time)-new Date(b.time)).at(-1);
   english=`PATIENT PILOT — DOCTOR VISIT SUMMARY
Patient: ${profile.name}

MAIN CONCERN
Symptom: ${latest.symptom}
Severity: ${latest.severity}/10
Reported on: ${new Date(latest.time).toLocaleDateString()}

Health History
Total health logs: ${logs.length}

Recent Symptoms
${[...logs].sort((a,b)=>new Date(b.time)-new Date(a.time)).slice(0,5).map(log =>
  `${new Date(log.time).toLocaleDateString()} - ${log.symptom} (Severity: ${log.severity}/10)`
).join("\n")}


QUESTIONS FOR THE DOCTOR
${profile.visitNotes ||  "No questions recorded"}

Medical Disclaimer: This demo summary contains fictional information. Patient Pilot is designed to help users organize health information and prepare for doctor visits. It does not provide medical advice, diagnosis, or treatment. Always consult a qualified healthcare professional for medical concerns. In a medical emergency, call 911.`;
  }else{
   const r=await api('/api/summary',{method:'POST',data:{questions:profile.visitNotes||''}});english=r.summary;
  }
  originalSummaryEnglish=english;const lang=currentLanguage();$("summaryText").classList.remove("muted");$("summaryText").textContent=english;$("printSummary").textContent=translated("Save PDF",lang);
  if(lang!=="en"){
   button.textContent=translated("Translating…",lang);
   try{$("summaryText").textContent=await translateText(english,lang,"en",{timeoutMs:45000})}
   catch(error){$("summaryText").textContent=english+`

Translation note: ${error.message}`}
  }
 }catch(e){$("summaryText").textContent=e.message}
 finally{button.disabled=false;button.textContent=oldLabel}
};
$("copySummary").onclick=()=>navigator.clipboard.writeText($("summaryText").textContent);
$("deleteSummary").onclick=()=>{
 if (!confirm("Are you sure you want to delete your doctor visit summary?")) {
 return;
 }
 stopSpeaking();
 originalSummaryEnglish="";  
 $("summaryText").textContent=translated("Your summary will appear here after you add health logs.",currentLanguage());
 $("summaryText").classList.add("muted");
 const pdfButton=$("printSummary");pdfButton.textContent=translated("Save PDF",currentLanguage());pdfButton.removeAttribute("aria-label");
};
$("printSummary").onclick=async()=>{
 const button=$("printSummary"),summary=$("summaryText").textContent.trim();
 if(!summary||!originalSummaryEnglish){alert(translated("Your doctor visit summary is not ready yet. Please generate your summary before downloading the PDF.",currentLanguage()));return}
 const oldLabel=translated("Save PDF",currentLanguage());
 button.disabled=true;button.textContent=translated("Creating PDF…",currentLanguage());
 try{
  if(demoMode){window.print();button.textContent="Saved ✓";button.setAttribute("aria-label","PDF saved");return}
  const response=await fetch("/api/summary-pdf",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-CSRFToken":decodeURIComponent(cookie("csrftoken"))},body:JSON.stringify({summary:summary,englishSummary:originalSummaryEnglish,language:currentLanguage()})});
  if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.error||"We couldn't create your PDF. Please try again. If the problem continues, use the Copy Summary option.")}
  const blob=await response.blob();if(!blob.size)throw new Error("Your PDF contains no content. Please generate your summary again and retry the download.");
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;
  a.download = `PatientPilot_DoctorVisit_${new Date().toISOString().slice(0,19).replace(/:/g,"-")}.pdf`;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  button.textContent="Saved ✓";button.setAttribute("aria-label","PDF saved");
 }catch(error){console.error("PDF download failed",error);button.textContent="Save failed";alert(error.message||"The PDF could not be saved. Please try again.");setTimeout(()=>button.textContent=oldLabel,2500)}
 finally{button.disabled=false}
};

function renderCalendar(){if(!$("month").value)$("month").value=new Date().toISOString().slice(0,7);const lang=currentLanguage(),locale=(LANGS[lang]||LANGS.en).locale;let [y,m]=$("month").value.split("-").map(Number),first=new Date(y,m-1,1),last=new Date(y,m,0),html=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(locale,{weekday:"narrow"}).format(new Date(2026,0,4+i))).map(x=>`<div class="calh">${x}</div>`).join("");for(let i=0;i<first.getDay();i++)html+="<div></div>";for(let d=1;d<=last.getDate();d++){let k=`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;html+=`<button class="day ${logs.some(x=>dayKey(x.time)===k)?"has":""}" data-date="${k}">${d}</button>`}$("calendarGrid").innerHTML=html;document.querySelectorAll("[data-date]").forEach(b=>b.onclick=()=>{$("selectedDate").textContent=new Date(b.dataset.date+"T12:00:00").toLocaleDateString(locale,{weekday:"long",month:"long",day:"numeric"});renderLogs($("dateLogs"),logs.filter(x=>dayKey(x.time)===b.dataset.date))})}
$("month").onchange=renderCalendar;

const LANGS={en:{dir:"ltr",locale:"en-US"},es:{dir:"ltr",locale:"es-ES"},fr:{dir:"ltr",locale:"fr-FR"},ta:{dir:"ltr",locale:"ta-IN"},zh:{dir:"ltr",locale:"zh-CN"},ar:{dir:"rtl",locale:"ar-SA"},hi:{dir:"ltr",locale:"hi-IN"},te:{dir:"ltr",locale:"te-IN"},pt:{dir:"ltr",locale:"pt-BR"},vi:{dir:"ltr",locale:"vi-VN"},ja:{dir:"ltr",locale:"ja-JP"},ko:{dir:"ltr",locale:"ko-KR"}};
const UI={
 es:{"Your health notes, organized for your doctor.":"Tus notas de salud, organizadas para tu médico.","Email":"Correo electrónico","Password":"Contraseña","Create account":"Crear cuenta","Sign in":"Iniciar sesión","Continue with Google":"Continuar con Google","Forgot password?":"¿Olvidaste tu contraseña?","Welcome back":"Bienvenido de nuevo","How are you feeling today?":"¿Cómo te sientes hoy?","+ Add log":"+ Agregar registro","Logs":"Registros","Medicines":"Medicamentos","Days to visit":"Días para la cita","Quick actions":"Acciones rápidas","New health log":"Nuevo registro de salud","Record symptoms":"Registrar síntomas","AI summary":"Resumen con IA","Prepare visit notes":"Preparar notas de la cita","Calendar":"Calendario","Review history":"Revisar historial","Medications":"Medicamentos","Manage your list":"Administrar tu lista","Recent logs":"Registros recientes","See all":"Ver todo","Health Logs":"Registros de salud","All your recorded health events":"Todos tus eventos de salud registrados","+ Add":"+ Agregar","Generate":"Generar","A clear doctor-visit overview":"Un resumen claro para la consulta","Copy":"Copiar","Save PDF":"Guardar PDF","Read aloud":"Leer en voz alta","Stop reading":"Detener lectura","Tap a day to see its logs":"Toca un día para ver sus registros","Select a date":"Selecciona una fecha","Your current medication list":"Tu lista actual de medicamentos","Scan label":"Escanear etiqueta","Profile":"Perfil","Your personal and visit information":"Tu información personal y de consulta","Personal Information":"Información personal","Full name":"Nombre completo","Date of birth":"Fecha de nacimiento","Sex":"Sexo","Preferred language":"Idioma preferido","Phone number":"Número de teléfono","Medical Information":"Información médica","Blood group":"Grupo sanguíneo","Allergies":"Alergias","Medical conditions":"Condiciones médicas","Emergency contact name":"Nombre del contacto de emergencia","Emergency contact phone":"Teléfono del contacto de emergencia","Doctor & Visit":"Médico y consulta","Primary doctor":"Médico principal","Clinic or hospital":"Clínica u hospital","Next appointment":"Próxima cita","Notes for next visit":"Notas para la próxima consulta","Save profile":"Guardar perfil","Sign out":"Cerrar sesión","Read":"Leer"},
 fr:{"Your health notes, organized for your doctor.":"Vos notes de santé, organisées pour votre médecin.","Email":"E-mail","Password":"Mot de passe","Create account":"Créer un compte","Sign in":"Se connecter","Continue with Google":"Continuer avec Google","Forgot password?":"Mot de passe oublié ?","Welcome back":"Bon retour","How are you feeling today?":"Comment vous sentez-vous aujourd’hui ?","+ Add log":"+ Ajouter un journal","Logs":"Journaux","Medicines":"Médicaments","Days to visit":"Jours avant la visite","Quick actions":"Actions rapides","New health log":"Nouveau journal de santé","Record symptoms":"Enregistrer les symptômes","AI summary":"Résumé IA","Prepare visit notes":"Préparer les notes de visite","Calendar":"Calendrier","Review history":"Consulter l’historique","Medications":"Médicaments","Manage your list":"Gérer votre liste","Recent logs":"Journaux récents","See all":"Tout voir","Health Logs":"Journaux de santé","+ Add":"+ Ajouter","Generate":"Générer","Copy":"Copier","Save PDF":"Enregistrer en PDF","Read aloud":"Lire à haute voix","Stop reading":"Arrêter la lecture","Profile":"Profil","Full name":"Nom complet","Date of birth":"Date de naissance","Sex":"Sexe","Preferred language":"Langue préférée","Phone number":"Numéro de téléphone","Medical Information":"Informations médicales","Blood group":"Groupe sanguin","Allergies":"Allergies","Medical conditions":"Conditions médicales","Primary doctor":"Médecin principal","Clinic or hospital":"Clinique ou hôpital","Next appointment":"Prochain rendez-vous","Save profile":"Enregistrer le profil","Sign out":"Se déconnecter","Read":"Lire"},
 ta:{"Your health notes, organized for your doctor.":"உங்கள் மருத்துவருக்காக ஒழுங்குபடுத்தப்பட்ட உடல்நல குறிப்புகள்.","Email":"மின்னஞ்சல்","Password":"கடவுச்சொல்","Create account":"கணக்கு உருவாக்கு","Sign in":"உள்நுழை","Continue with Google":"Google மூலம் தொடரவும்","Forgot password?":"கடவுச்சொல் மறந்துவிட்டதா?","Welcome back":"மீண்டும் வரவேற்கிறோம்","How are you feeling today?":"இன்று நீங்கள் எப்படி உணர்கிறீர்கள்?","+ Add log":"+ பதிவு சேர்","Logs":"பதிவுகள்","Medicines":"மருந்துகள்","Days to visit":"சந்திப்புக்கு நாட்கள்","Quick actions":"விரைவு செயல்கள்","New health log":"புதிய உடல்நல பதிவு","Record symptoms":"அறிகுறிகளை பதிவு செய்","AI summary":"AI சுருக்கம்","Prepare visit notes":"சந்திப்பு குறிப்புகளை தயார் செய்","Calendar":"நாட்காட்டி","Review history":"வரலாற்றைப் பார்வையிடு","Medications":"மருந்துகள்","Manage your list":"பட்டியலை நிர்வகிக்கவும்","Recent logs":"சமீபத்திய பதிவுகள்","See all":"அனைத்தையும் காண்க","Health Logs":"உடல்நல பதிவுகள்","+ Add":"+ சேர்","Generate":"உருவாக்கு","Copy":"நகலெடு","Save PDF":"PDF சேமி","Read aloud":"சத்தமாக வாசி","Stop reading":"வாசிப்பை நிறுத்து","Profile":"சுயவிவரம்","Full name":"முழுப் பெயர்","Date of birth":"பிறந்த தேதி","Sex":"பாலினம்","Preferred language":"விருப்ப மொழி","Phone number":"தொலைபேசி எண்","Medical Information":"மருத்துவ தகவல்","Blood group":"இரத்த வகை","Allergies":"ஒவ்வாமைகள்","Medical conditions":"மருத்துவ நிலைகள்","Primary doctor":"முதன்மை மருத்துவர்","Clinic or hospital":"மருத்துவமனை","Next appointment":"அடுத்த சந்திப்பு","Save profile":"சுயவிவரத்தை சேமி","Sign out":"வெளியேறு","Read":"வாசி"},
 zh:{"Your health notes, organized for your doctor.":"为医生整理的健康记录。","Email":"电子邮件","Password":"密码","Create account":"创建账户","Sign in":"登录","Continue with Google":"使用 Google 继续","Forgot password?":"忘记密码？","Welcome back":"欢迎回来","How are you feeling today?":"您今天感觉如何？","+ Add log":"+ 添加记录","Logs":"记录","Medicines":"药物","Days to visit":"距离就诊天数","Quick actions":"快捷操作","New health log":"新健康记录","Record symptoms":"记录症状","AI summary":"AI 摘要","Prepare visit notes":"准备就诊笔记","Calendar":"日历","Review history":"查看历史","Medications":"药物","Manage your list":"管理列表","Recent logs":"最近记录","See all":"查看全部","Health Logs":"健康记录","+ Add":"+ 添加","Generate":"生成","Copy":"复制","Save PDF":"保存 PDF","Read aloud":"朗读","Stop reading":"停止朗读","Profile":"个人资料","Full name":"全名","Date of birth":"出生日期","Sex":"性别","Preferred language":"首选语言","Phone number":"电话号码","Medical Information":"医疗信息","Blood group":"血型","Allergies":"过敏","Medical conditions":"疾病状况","Primary doctor":"主治医生","Clinic or hospital":"诊所或医院","Next appointment":"下次预约","Save profile":"保存个人资料","Sign out":"退出登录","Read":"朗读"},
 ar:{"Your health notes, organized for your doctor.":"ملاحظاتك الصحية مرتبة لطبيبك.","Email":"البريد الإلكتروني","Password":"كلمة المرور","Create account":"إنشاء حساب","Sign in":"تسجيل الدخول","Continue with Google":"المتابعة باستخدام Google","Forgot password?":"هل نسيت كلمة المرور؟","Welcome back":"مرحبًا بعودتك","How are you feeling today?":"كيف تشعر اليوم؟","+ Add log":"+ إضافة سجل","Logs":"السجلات","Medicines":"الأدوية","Days to visit":"أيام حتى الموعد","Quick actions":"إجراءات سريعة","New health log":"سجل صحي جديد","Record symptoms":"تسجيل الأعراض","AI summary":"ملخص بالذكاء الاصطناعي","Prepare visit notes":"تحضير ملاحظات الزيارة","Calendar":"التقويم","Review history":"مراجعة السجل","Medications":"الأدوية","Manage your list":"إدارة القائمة","Recent logs":"السجلات الأخيرة","See all":"عرض الكل","Health Logs":"السجلات الصحية","+ Add":"+ إضافة","Generate":"إنشاء","Copy":"نسخ","Save PDF":"حفظ PDF","Read aloud":"قراءة بصوت عالٍ","Stop reading":"إيقاف القراءة","Profile":"الملف الشخصي","Full name":"الاسم الكامل","Date of birth":"تاريخ الميلاد","Sex":"الجنس","Preferred language":"اللغة المفضلة","Phone number":"رقم الهاتف","Medical Information":"المعلومات الطبية","Blood group":"فصيلة الدم","Allergies":"الحساسية","Medical conditions":"الحالات الطبية","Primary doctor":"الطبيب الأساسي","Clinic or hospital":"العيادة أو المستشفى","Next appointment":"الموعد التالي","Save profile":"حفظ الملف الشخصي","Sign out":"تسجيل الخروج","Read":"اقرأ"}
 ,
 hi:{"Your multilingual health companion":"आपका बहुभाषी स्वास्थ्य साथी","Your health notes, organized for your doctor.":"आपके स्वास्थ्य नोट्स, आपके डॉक्टर के लिए व्यवस्थित।","Email":"ईमेल","Password":"पासवर्ड","Create account":"खाता बनाएँ","Sign in":"साइन इन","Continue with Google":"Google से जारी रखें","Forgot password?":"पासवर्ड भूल गए?","Welcome back":"वापसी पर स्वागत है","How are you feeling today?":"आज आप कैसा महसूस कर रहे हैं?","Change patient name":"रोगी का नाम बदलें","Logs":"रिकॉर्ड","Medications":"दवाइयाँ","Profile":"प्रोफ़ाइल","Read":"पढ़ें","Read field":"फ़ील्ड पढ़ें","Save profile":"प्रोफ़ाइल सहेजें","Sign out":"साइन आउट"},
 te:{"Your multilingual health companion":"మీ బహుభాషా ఆరోగ్య సహాయకుడు","Your health notes, organized for your doctor.":"మీ ఆరోగ్య గమనికలు మీ డాక్టర్ కోసం క్రమబద్ధీకరించబడ్డాయి.","Email":"ఇమెయిల్","Password":"పాస్‌వర్డ్","Create account":"ఖాతా సృష్టించండి","Sign in":"సైన్ ఇన్","Continue with Google":"Googleతో కొనసాగండి","Forgot password?":"పాస్‌వర్డ్ మర్చిపోయారా?","Welcome back":"మళ్లీ స్వాగతం","How are you feeling today?":"ఈ రోజు మీకు ఎలా ఉంది?","Change patient name":"రోగి పేరు మార్చండి","Logs":"లాగ్‌లు","Medications":"మందులు","Profile":"ప్రొఫైల్","Read":"చదవండి","Read field":"ఫీల్డ్ చదవండి","Save profile":"ప్రొఫైల్ సేవ్ చేయండి","Sign out":"సైన్ అవుట్"},
 pt:{"Your multilingual health companion":"Seu companheiro de saúde multilíngue","Your health notes, organized for your doctor.":"Suas anotações de saúde, organizadas para o seu médico.","Email":"E-mail","Password":"Senha","Create account":"Criar conta","Sign in":"Entrar","Continue with Google":"Continuar com Google","Forgot password?":"Esqueceu a senha?","Welcome back":"Bem-vindo de volta","How are you feeling today?":"Como você está se sentindo hoje?","Change patient name":"Alterar nome do paciente","Logs":"Registros","Medications":"Medicamentos","Profile":"Perfil","Read":"Ler","Read field":"Ler campo","Save profile":"Salvar perfil","Sign out":"Sair"},
 vi:{"Your multilingual health companion":"Người bạn đồng hành sức khỏe đa ngôn ngữ","Your health notes, organized for your doctor.":"Ghi chú sức khỏe của bạn, được sắp xếp cho bác sĩ.","Email":"Email","Password":"Mật khẩu","Create account":"Tạo tài khoản","Sign in":"Đăng nhập","Continue with Google":"Tiếp tục với Google","Forgot password?":"Quên mật khẩu?","Welcome back":"Chào mừng trở lại","How are you feeling today?":"Hôm nay bạn cảm thấy thế nào?","Change patient name":"Đổi tên bệnh nhân","Logs":"Nhật ký","Medications":"Thuốc","Profile":"Hồ sơ","Read":"Đọc","Read field":"Đọc trường","Save profile":"Lưu hồ sơ","Sign out":"Đăng xuất"}
};

// Complete translations for the demo, home screen, dialogs, and data controls.
Object.assign(UI.ta,{

 "Change patient name":"நோயாளியின் பெயரை மாற்றவும்",
 "Demo mode · Fictional patient data · Nothing is saved":"டெமோ முறை · கற்பனை நோயாளர் தரவு · எதுவும் சேமிக்கப்படாது",
 "YOUR NEXT DOCTOR VISIT · PATIENT PILOT":"உங்கள் அடுத்த மருத்துவர் சந்திப்பு · PATIENT PILOT",
 "Your health story, ready for your doctor.":"உங்கள் உடல்நல விவரங்கள் மருத்துவருக்காகத் தயார்.",
 "Capture symptoms when they happen. Keep the details in one place so you can confidently explain what changed at your next appointment.":"அறிகுறிகள் தோன்றும்போதே பதிவு செய்யுங்கள். அடுத்த மருத்துவர் சந்திப்பில் ஏற்பட்ட மாற்றங்களைத் தெளிவாக விளக்க அனைத்து விவரங்களையும் ஒரே இடத்தில் வைத்திருங்கள்.",
 "Record a health update":"உடல்நலத் தகவலைப் பதிவு செய்யவும்",
 "Prepare visit summary":"சந்திப்புக்கான சுருக்கத்தைத் தயாரிக்கவும்",
 "Next visit: Not scheduled · Add a date in Profile":"அடுத்த சந்திப்பு: திட்டமிடப்படவில்லை · சுயவிவரத்தில் தேதியைச் சேர்க்கவும்",
 "Record":"பதிவு செய்",
 "Remember":"நினைவில் கொள்",
 "Prepare":"தயார் செய்",
 "Discuss":"கலந்துரையாடு",
 "Prepare for your visit":"மருத்துவர் சந்திப்புக்குத் தயாராகுங்கள்",
 "Symptom timeline":"அறிகுறிகளின் காலவரிசை",
 "Review your recorded symptoms and severity over time":"பதிவு செய்த அறிகுறிகளையும் அவற்றின் தீவிரத்தையும் காலவரிசைப்படி பார்வையிடுங்கள்",
 "Medication list":"மருந்துப் பட்டியல்",
 "Keep your medication information ready for the doctor":"மருந்து விவரங்களை மருத்துவருக்காகத் தயாராக வைத்திருங்கள்",
 "Questions for my doctor":"என் மருத்துவருக்கான கேள்விகள்",
 "Write down anything you want to remember to ask at your next appointment. Saved with your profile visit notes.":"அடுத்த சந்திப்பில் மருத்துவரிடம் கேட்க விரும்பும் கேள்விகளை எழுதுங்கள். அவை உங்கள் சந்திப்புக் குறிப்புகளுடன் சேமிக்கப்படும்.",
 "Add another question":"மற்றொரு கேள்வியைச் சேர்க்கவும்",
 "Example: Could my medication be causing these symptoms?":"உதாரணம்: நான் எடுத்துக்கொள்ளும் மருந்தால் இந்த அறிகுறிகள் ஏற்படுகிறதா?",
 "Emergency":"அவசர உதவி",
 "Personal Information":"தனிப்பட்ட தகவல்கள்",

 "Your multilingual health companion":"உங்கள் பல்மொழி உடல்நல துணை",
 "Try Demo Mode":"டெமோ முறையை முயற்சிக்கவும்",
 "Optional: Explore Patient Pilot using fictional patient data. No account required.":"விருப்பத்தேர்வு: கற்பனை நோயாளர் தரவுடன் Patient Pilot-ஐப் பாருங்கள். கணக்கு தேவையில்லை.",
 "Guided demo is active.":"வழிகாட்டும் டெமோ செயல்பாட்டில் உள்ளது.",
 "Fictional information only; nothing is saved. Start with":"இது கற்பனைத் தகவல் மட்டுமே; எதுவும் சேமிக்கப்படாது. முதலில்",
 "Doctor Summary":"மருத்துவர் சுருக்கம்",
 ", then open":", பின்னர்",
 "and":"மற்றும்",
 ".":".",
 "From your words to a clearer doctor visit":"உங்கள் வார்த்தைகளிலிருந்து தெளிவான மருத்துவர் சந்திப்புக்கு",
 "Speak or type health updates in your preferred language. Patient Pilot organizes them into a clear English summary for your doctor.":"உங்களுக்கு விருப்பமான மொழியில் உடல்நல தகவல்களைப் பேசவும் அல்லது தட்டச்சு செய்யவும். Patient Pilot அவற்றை உங்கள் மருத்துவருக்கான தெளிவான ஆங்கிலச் சுருக்கமாக ஒழுங்குபடுத்தும்.",
 "Demo tour":"டெமோ வழிகாட்டல்",
 "See the full patient-to-doctor journey using sample data.":"மாதிரி தரவைப் பயன்படுத்தி நோயாளியிலிருந்து மருத்துவர்வரை முழு பயணத்தையும் பாருங்கள்.",
 "1. Doctor summary":"1. மருத்துவர் சுருக்கம்",
 "2. Health timeline":"2. உடல்நல காலவரிசை",
 "3. Medication list":"3. மருந்துப் பட்டியல்",
 "4. Add a check-in":"4. உடல்நல பதிவு சேர்க்கவும்",
 "Start today’s health check-in":"இன்றைய உடல்நல பதிவைத் தொடங்குங்கள்",
 "Record → Review → Save":"பதிவு → சரிபார்ப்பு → சேமிப்பு",
 "All your recorded health events":"நீங்கள் பதிவு செய்த அனைத்து உடல்நல நிகழ்வுகளும்",
 "This app does not diagnose conditions. For emergencies, call emergency services.":"இந்த செயலி நோய்களை கண்டறியாது. அவசரநிலையில் அவசர சேவைகளை அழைக்கவும்.",
 "A clear doctor-visit overview":"மருத்துவர் சந்திப்புக்கான தெளிவான கண்ணோட்டம்",
 "Your summary will appear here after you add health logs.":"உடல்நல பதிவுகளைச் சேர்த்த பிறகு உங்கள் சுருக்கம் இங்கே தோன்றும்.",
 "Tap a day to see its logs":"அன்றைய பதிவுகளைப் பார்க்க ஒரு நாளைத் தேர்ந்தெடுக்கவும்",
 "Select a date":"ஒரு தேதியைத் தேர்ந்தெடுக்கவும்",
 "Your current medication list":"உங்கள் தற்போதைய மருந்துப் பட்டியல்",
 "Scan label":"லேபிளை ஸ்கேன் செய்",
 "Your personal and visit information":"உங்கள் தனிப்பட்ட மற்றும் சந்திப்பு தகவல்கள்",
 "Patient":"நோயாளர்",
 "Emergency contact name":"அவசர தொடர்பு நபரின் பெயர்",
 "Emergency contact phone":"அவசர தொடர்பு தொலைபேசி எண்",
 "Doctor & Visit":"மருத்துவர் மற்றும் சந்திப்பு",
 "Notes for next visit":"அடுத்த சந்திப்பிற்கான குறிப்புகள்",
 "Privacy & Data Controls":"தனியுரிமை மற்றும் தரவு கட்டுப்பாடுகள்",
 "Export or remove your information at any time. Patient Pilot is a student prototype, not a medical service.":"உங்கள் தகவலை எப்போது வேண்டுமானாலும் ஏற்றுமதி செய்யலாம் அல்லது நீக்கலாம். Patient Pilot ஒரு மாணவர் உருவாக்கிய மாதிரி செயலி; இது மருத்துவ சேவை அல்ல.",
 "Export my data":"என் தரவை ஏற்றுமதி செய்",
 "Delete health logs":"உடல்நல பதிவுகளை நீக்கு",
 "Delete account and data":"கணக்கும் தரவும் நீக்கு",
 "Add Health Log":"உடல்நல பதிவு சேர்க்கவும்",
 "Symptom or concern":"அறிகுறி அல்லது கவலை",
 "Description":"விளக்கம்",
 "Severity:":"தீவிரம்:",
 "Date and time":"தேதி மற்றும் நேரம்",
 "What were you doing?":"அப்போது நீங்கள் என்ன செய்து கொண்டிருந்தீர்கள்?",
 "Cancel":"ரத்து செய்",
 "Save":"சேமி",
 "Quick Health Check-in":"விரைவு உடல்நல பதிவு",
 "Step 1 of 3 — Tell us what happened.":"படி 1 / 3 — என்ன நடந்தது என்பதைச் சொல்லுங்கள்.",
 "Main symptom or concern":"முக்கிய அறிகுறி அல்லது கவலை",
 "Describe what you felt":"நீங்கள் உணர்ந்ததை விவரிக்கவும்",
 "When did it begin?":"இது எப்போது தொடங்கியது?",
 "Step 2 of 3 — Add helpful details.":"படி 2 / 3 — உதவும் விவரங்களைச் சேர்க்கவும்.",
 "What makes it better or worse?":"எது இதை மேம்படுத்துகிறது அல்லது மோசமாக்குகிறது?",
 "Medication or action taken":"எடுத்த மருந்து அல்லது நடவடிக்கை",
 "Step 3 of 3 — Review before saving.":"படி 3 / 3 — சேமிப்பதற்கு முன் சரிபார்க்கவும்.",
 "Review and correct anything that does not look right. This information is not a diagnosis.":"சரியாகத் தெரியாதவற்றைச் சரிபார்த்து திருத்தவும். இந்த தகவல் நோயறிதல் அல்ல.",
 "Back":"பின்",
 "Next":"அடுத்து",
 "Confirm & save":"உறுதிசெய்து சேமி",
 "Add Medication":"மருந்து சேர்க்கவும்",
 "Medication name":"மருந்தின் பெயர்",
 "Dosage":"அளவு",
 "Frequency":"எத்தனை முறை",
 "Translated label notes":"மொழிபெயர்க்கப்பட்ட லேபிள் குறிப்புகள்",
 "Voice Input":"குரல் உள்ளீடு",
 "Choose the language you will speak. The app will transcribe it and translate the text into English.":"நீங்கள் பேசும் மொழியைத் தேர்ந்தெடுக்கவும். செயலி அதை எழுத்தாக மாற்றி ஆங்கிலத்துக்கு மொழிபெயர்க்கும்.",
 "Spoken language":"பேசும் மொழி",
 "Press Start Recording, speak clearly in English, then press Stop & Convert.":"பதிவைத் தொடங்கு என்பதை அழுத்தி தெளிவாகப் பேசுங்கள்; பின்னர் நிறுத்தி மாற்று என்பதை அழுத்துங்கள்.",
 "Start Recording":"பதிவைத் தொடங்கு",
 "Medication Label Scanner":"மருந்து லேபிள் ஸ்கேனர்",
 "Point the camera at the label. The app reads the text and translates it into the language chosen below.":"கேமராவை லேபிளை நோக்கி வைத்துக் கொள்ளுங்கள். செயலி உரையை வாசித்து கீழே தேர்ந்தெடுத்த மொழிக்கு மொழிபெயர்க்கும்.",
 "Language printed on label":"லேபிளில் உள்ள மொழி",
 "Translate label to":"லேபிளை இந்த மொழிக்கு மொழிபெயர்க்கவும்",
 "Start camera":"கேமராவைத் தொடங்கு",
 "Capture & translate":"படம்பிடித்து மொழிபெயர்",
 "Camera has not started.":"கேமரா இன்னும் தொடங்கப்படவில்லை.",
 "Detected original text — review and correct it":"கண்டறியப்பட்ட மூல உரை — சரிபார்த்து திருத்தவும்",
 "Translate reviewed text":"சரிபார்த்த உரையை மொழிபெயர்",
 "Translated label":"மொழிபெயர்க்கப்பட்ட லேபிள்",
 "Always verify medication names, dosage, warnings, and instructions with the original package or a pharmacist. OCR and translation can make mistakes.":"மருந்தின் பெயர், அளவு, எச்சரிக்கைகள் மற்றும் வழிமுறைகளை மூலப் பொதியிலோ மருந்தாளரிடமோ எப்போதும் உறுதிப்படுத்தவும். OCR மற்றும் மொழிபெயர்ப்பில் தவறுகள் இருக்கலாம்.",
 "Close":"மூடு",
 "Use in medication form":"மருந்துப் படிவத்தில் பயன்படுத்து",
 "Home":"முகப்பு","Summary":"சுருக்கம்","No logs yet.":"இன்னும் பதிவுகள் இல்லை.","Edit":"திருத்து","Delete":"நீக்கு","Remove":"அகற்று","No medications added.":"மருந்துகள் எதுவும் சேர்க்கப்படவில்லை.","Dosage not entered":"அளவு உள்ளிடப்படவில்லை","Frequency not entered":"எத்தனை முறை என்பது உள்ளிடப்படவில்லை"
});


Object.assign(UI.es,{
 "Your multilingual health companion":"Tu compañero de salud multilingüe","Try Demo Mode":"Probar modo demo","Optional: Explore Patient Pilot using fictional patient data. No account required.":"Opcional: Explora Patient Pilot con datos ficticios. No se requiere cuenta.","Guided demo is active.":"La demostración guiada está activa.","Fictional information only; nothing is saved. Start with":"Solo información ficticia; no se guarda nada. Comienza con","Doctor Summary":"Resumen para el médico",", then open":", luego abre","and":"y","From your words to a clearer doctor visit":"De tus palabras a una consulta médica más clara","Speak or type health updates in your preferred language. Patient Pilot organizes them into a clear English summary for your doctor.":"Habla o escribe actualizaciones de salud en tu idioma preferido. Patient Pilot las organiza en un resumen claro en inglés para tu médico.","Demo tour":"Recorrido de demostración","See the full patient-to-doctor journey using sample data.":"Mira todo el recorrido del paciente al médico con datos de muestra.","1. Doctor summary":"1. Resumen médico","2. Health timeline":"2. Cronología de salud","3. Medication list":"3. Lista de medicamentos","4. Add a check-in":"4. Añadir registro","Start today’s health check-in":"Comienza el registro de salud de hoy","Record → Review → Save":"Registrar → Revisar → Guardar","This app does not diagnose conditions. For emergencies, call emergency services.":"Esta aplicación no diagnostica enfermedades. En una emergencia, llama a los servicios de emergencia.","Your summary will appear here after you add health logs.":"Tu resumen aparecerá aquí después de añadir registros de salud.","Patient":"Paciente","Privacy & Data Controls":"Privacidad y controles de datos","Export or remove your information at any time. Patient Pilot is a student prototype, not a medical service.":"Exporta o elimina tu información en cualquier momento. Patient Pilot es un prototipo estudiantil, no un servicio médico.","Export my data":"Exportar mis datos","Delete health logs":"Eliminar registros de salud","Delete account and data":"Eliminar cuenta y datos","Add Health Log":"Añadir registro de salud","Symptom or concern":"Síntoma o preocupación","Description":"Descripción","Severity:":"Gravedad:","Date and time":"Fecha y hora","What were you doing?":"¿Qué estabas haciendo?","Cancel":"Cancelar","Save":"Guardar","Quick Health Check-in":"Registro rápido de salud","Step 1 of 3 — Tell us what happened.":"Paso 1 de 3 — Cuéntanos qué ocurrió.","Main symptom or concern":"Síntoma o preocupación principal","Describe what you felt":"Describe lo que sentiste","When did it begin?":"¿Cuándo comenzó?","Step 2 of 3 — Add helpful details.":"Paso 2 de 3 — Añade detalles útiles.","What makes it better or worse?":"¿Qué lo mejora o empeora?","Medication or action taken":"Medicamento o acción realizada","Step 3 of 3 — Review before saving.":"Paso 3 de 3 — Revisa antes de guardar.","Review and correct anything that does not look right. This information is not a diagnosis.":"Revisa y corrige cualquier dato que no parezca correcto. Esta información no es un diagnóstico.","Back":"Atrás","Next":"Siguiente","Confirm & save":"Confirmar y guardar","Add Medication":"Añadir medicamento","Medication name":"Nombre del medicamento","Dosage":"Dosis","Frequency":"Frecuencia","Translated label notes":"Notas traducidas de la etiqueta","Voice Input":"Entrada de voz","Choose the language you will speak. The app will transcribe it and translate the text into English.":"Elige el idioma que hablarás. La aplicación lo transcribirá y traducirá el texto al inglés.","Spoken language":"Idioma hablado","Press Start Recording, speak clearly in English, then press Stop & Convert.":"Pulsa Iniciar grabación, habla con claridad y luego pulsa Detener y convertir.","Start Recording":"Iniciar grabación","Medication Label Scanner":"Escáner de etiquetas de medicamentos","Point the camera at the label. The app reads the text and translates it into the language chosen below.":"Apunta la cámara a la etiqueta. La aplicación lee el texto y lo traduce al idioma elegido abajo.","Language printed on label":"Idioma de la etiqueta","Translate label to":"Traducir etiqueta a","Start camera":"Iniciar cámara","Capture & translate":"Capturar y traducir","Camera has not started.":"La cámara no se ha iniciado.","Detected original text — review and correct it":"Texto original detectado — revísalo y corrígelo","Translate reviewed text":"Traducir texto revisado","Translated label":"Etiqueta traducida","Always verify medication names, dosage, warnings, and instructions with the original package or a pharmacist. OCR and translation can make mistakes.":"Verifica siempre los nombres, dosis, advertencias e instrucciones con el envase original o un farmacéutico. El OCR y la traducción pueden cometer errores.","Close":"Cerrar","Use in medication form":"Usar en el formulario de medicamento","Home":"Inicio","Summary":"Resumen","No logs yet.":"Aún no hay registros.","Edit":"Editar","Delete":"Eliminar","Remove":"Quitar","No medications added.":"No se añadieron medicamentos.","Dosage not entered":"Dosis no indicada","Frequency not entered":"Frecuencia no indicada"
});
Object.assign(UI.fr,{
 "Your multilingual health companion":"Votre compagnon de santé multilingue","Try Demo Mode":"▶ Essayer le mode démo","Optional: Explore Patient Pilot using fictional patient data. No account required.":"Facultatif : découvrez Patient Pilot avec des données fictives. Aucun compte requis.","Guided demo is active.":"La démonstration guidée est active.","Fictional information only; nothing is saved. Start with":"Informations fictives uniquement ; rien n’est enregistré. Commencez par","Doctor Summary":"Résumé pour le médecin",", then open":", puis ouvrez","and":"et","From your words to a clearer doctor visit":"De vos mots à une consultation plus claire","Speak or type health updates in your preferred language. Patient Pilot organizes them into a clear English summary for your doctor.":"Parlez ou saisissez vos informations de santé dans votre langue préférée. Patient Pilot les organise en un résumé clair en anglais pour votre médecin.","Demo tour":"Visite de démonstration","See the full patient-to-doctor journey using sample data.":"Découvrez tout le parcours du patient au médecin avec des données d’exemple.","1. Doctor summary":"1. Résumé médical","2. Health timeline":"2. Chronologie de santé","3. Medication list":"3. Liste des médicaments","4. Add a check-in":"4. Ajouter un suivi","Start today’s health check-in":"Commencer le suivi de santé d’aujourd’hui","Record → Review → Save":"Saisir → Vérifier → Enregistrer","This app does not diagnose conditions. For emergencies, call emergency services.":"Cette application ne pose pas de diagnostic. En cas d’urgence, appelez les services d’urgence.","Your summary will appear here after you add health logs.":"Votre résumé apparaîtra ici après l’ajout de journaux de santé.","Patient":"Patient","Privacy & Data Controls":"Confidentialité et contrôle des données","Export or remove your information at any time. Patient Pilot is a student prototype, not a medical service.":"Exportez ou supprimez vos informations à tout moment. Patient Pilot est un prototype étudiant, pas un service médical.","Export my data":"Exporter mes données","Delete health logs":"Supprimer les journaux de santé","Delete account and data":"Supprimer le compte et les données","Add Health Log":"Ajouter un journal de santé","Symptom or concern":"Symptôme ou préoccupation","Description":"Description","Severity:":"Intensité :","Date and time":"Date et heure","What were you doing?":"Que faisiez-vous ?","Cancel":"Annuler","Save":"Enregistrer","Quick Health Check-in":"Suivi de santé rapide","Step 1 of 3 — Tell us what happened.":"Étape 1 sur 3 — Dites-nous ce qui s’est passé.","Main symptom or concern":"Symptôme ou préoccupation principale","Describe what you felt":"Décrivez ce que vous avez ressenti","When did it begin?":"Quand cela a-t-il commencé ?","Step 2 of 3 — Add helpful details.":"Étape 2 sur 3 — Ajoutez des détails utiles.","What makes it better or worse?":"Qu’est-ce qui améliore ou aggrave la situation ?","Medication or action taken":"Médicament ou action entreprise","Step 3 of 3 — Review before saving.":"Étape 3 sur 3 — Vérifiez avant d’enregistrer.","Review and correct anything that does not look right. This information is not a diagnosis.":"Vérifiez et corrigez tout élément incorrect. Ces informations ne constituent pas un diagnostic.","Back":"Retour","Next":"Suivant","Confirm & save":"Confirmer et enregistrer","Add Medication":"Ajouter un médicament","Medication name":"Nom du médicament","Dosage":"Dosage","Frequency":"Fréquence","Translated label notes":"Notes traduites de l’étiquette","Voice Input":"Saisie vocale","Choose the language you will speak. The app will transcribe it and translate the text into English.":"Choisissez la langue que vous parlerez. L’application la transcrira et traduira le texte en anglais.","Spoken language":"Langue parlée","Press Start Recording, speak clearly in English, then press Stop & Convert.":"Appuyez sur Démarrer l’enregistrement, parlez clairement, puis appuyez sur Arrêter et convertir.","Start Recording":"Démarrer l’enregistrement","Medication Label Scanner":"Scanner d’étiquette de médicament","Point the camera at the label. The app reads the text and translates it into the language chosen below.":"Dirigez la caméra vers l’étiquette. L’application lit le texte et le traduit dans la langue choisie ci-dessous.","Language printed on label":"Langue imprimée sur l’étiquette","Translate label to":"Traduire l’étiquette en","Start camera":"Démarrer la caméra","Capture & translate":"Capturer et traduire","Camera has not started.":"La caméra n’a pas démarré.","Detected original text — review and correct it":"Texte original détecté — vérifiez-le et corrigez-le","Translate reviewed text":"Traduire le texte vérifié","Translated label":"Étiquette traduite","Always verify medication names, dosage, warnings, and instructions with the original package or a pharmacist. OCR and translation can make mistakes.":"Vérifiez toujours les noms, dosages, avertissements et instructions sur l’emballage d’origine ou auprès d’un pharmacien. L’OCR et la traduction peuvent comporter des erreurs.","Close":"Fermer","Use in medication form":"Utiliser dans le formulaire de médicament","Home":"Accueil","Summary":"Résumé","No logs yet.":"Aucun journal pour le moment.","Edit":"Modifier","Delete":"Supprimer","Remove":"Retirer","No medications added.":"Aucun médicament ajouté.","Dosage not entered":"Dosage non indiqué","Frequency not entered":"Fréquence non indiquée"
});
Object.assign(UI.zh,{
 "Your multilingual health companion":"您的多语言健康助手","Try Demo Mode":"试用演示模式","Optional: Explore Patient Pilot using fictional patient data. No account required.":"可选：使用虚构患者数据体验 Patient Pilot，无需账户。","Guided demo is active.":"引导演示已启用。","Fictional information only; nothing is saved. Start with":"仅使用虚构信息；不会保存任何内容。请先查看","Doctor Summary":"医生摘要",", then open":"，然后打开","and":"和","From your words to a clearer doctor visit":"把您的话转化为更清晰的就诊信息","Speak or type health updates in your preferred language. Patient Pilot organizes them into a clear English summary for your doctor.":"使用您偏好的语言说出或输入健康情况。Patient Pilot 会将其整理为供医生查看的清晰英文摘要。","Demo tour":"演示导览","See the full patient-to-doctor journey using sample data.":"使用示例数据查看从患者到医生的完整流程。","1. Doctor summary":"1. 医生摘要","2. Health timeline":"2. 健康时间线","3. Medication list":"3. 药物列表","4. Add a check-in":"4. 添加健康记录","Start today’s health check-in":"开始今天的健康记录","Record → Review → Save":"记录 → 检查 → 保存","This app does not diagnose conditions. For emergencies, call emergency services.":"本应用不用于诊断疾病。紧急情况下请联系急救服务。","Your summary will appear here after you add health logs.":"添加健康记录后，摘要将显示在这里。","Patient":"患者","Privacy & Data Controls":"隐私与数据控制","Export or remove your information at any time. Patient Pilot is a student prototype, not a medical service.":"您可以随时导出或删除信息。Patient Pilot 是学生原型，不是医疗服务。","Export my data":"导出我的数据","Delete health logs":"删除健康记录","Delete account and data":"删除账户和数据","Add Health Log":"添加健康记录","Symptom or concern":"症状或担忧","Description":"描述","Severity:":"严重程度：","Date and time":"日期和时间","What were you doing?":"当时您在做什么？","Cancel":"取消","Save":"保存","Quick Health Check-in":"快速健康记录","Step 1 of 3 — Tell us what happened.":"第 1 步，共 3 步 — 告诉我们发生了什么。","Main symptom or concern":"主要症状或担忧","Describe what you felt":"描述您的感受","When did it begin?":"何时开始？","Step 2 of 3 — Add helpful details.":"第 2 步，共 3 步 — 添加有用细节。","What makes it better or worse?":"什么会让它好转或恶化？","Medication or action taken":"服用的药物或采取的措施","Step 3 of 3 — Review before saving.":"第 3 步，共 3 步 — 保存前检查。","Review and correct anything that does not look right. This information is not a diagnosis.":"请检查并更正任何不正确的内容。这些信息不是诊断。","Back":"返回","Next":"下一步","Confirm & save":"确认并保存","Add Medication":"添加药物","Medication name":"药物名称","Dosage":"剂量","Frequency":"频率","Translated label notes":"翻译后的标签说明","Voice Input":"语音输入","Choose the language you will speak. The app will transcribe it and translate the text into English.":"选择您要说的语言。应用会将语音转写并翻译成英文。","Spoken language":"口语语言","Press Start Recording, speak clearly in English, then press Stop & Convert.":"点击开始录音，清晰说话，然后点击停止并转换。","Start Recording":"开始录音","Medication Label Scanner":"药物标签扫描器","Point the camera at the label. The app reads the text and translates it into the language chosen below.":"将摄像头对准标签。应用会读取文字并翻译成下方选择的语言。","Language printed on label":"标签上的语言","Translate label to":"将标签翻译为","Start camera":"启动摄像头","Capture & translate":"拍摄并翻译","Camera has not started.":"摄像头尚未启动。","Detected original text — review and correct it":"检测到的原文 — 请检查并更正","Translate reviewed text":"翻译检查后的文字","Translated label":"翻译后的标签","Always verify medication names, dosage, warnings, and instructions with the original package or a pharmacist. OCR and translation can make mistakes.":"请始终根据原包装或向药剂师核实药物名称、剂量、警告和说明。OCR 和翻译可能出错。","Close":"关闭","Use in medication form":"用于药物表单","Home":"首页","Summary":"摘要","No logs yet.":"暂无记录。","Edit":"编辑","Delete":"删除","Remove":"移除","No medications added.":"尚未添加药物。","Dosage not entered":"未填写剂量","Frequency not entered":"未填写频率"
});
Object.assign(UI.ar,{
 "Your multilingual health companion":"رفيقك الصحي متعدد اللغات","Try Demo Mode":"جرّب الوضع التجريبي","Optional: Explore Patient Pilot using fictional patient data. No account required.":"اختياري: استكشف Patient Pilot باستخدام بيانات مريض خيالية. لا يلزم حساب.","Guided demo is active.":"العرض الإرشادي نشط.","Fictional information only; nothing is saved. Start with":"معلومات خيالية فقط؛ لن يتم حفظ أي شيء. ابدأ بـ","Doctor Summary":"ملخص الطبيب",", then open":"، ثم افتح","and":"و","From your words to a clearer doctor visit":"من كلماتك إلى زيارة طبيب أكثر وضوحًا","Speak or type health updates in your preferred language. Patient Pilot organizes them into a clear English summary for your doctor.":"تحدث أو اكتب تحديثاتك الصحية بلغتك المفضلة. ينظمها Patient Pilot في ملخص إنجليزي واضح لطبيبك.","Demo tour":"جولة تجريبية","See the full patient-to-doctor journey using sample data.":"شاهد رحلة المريض إلى الطبيب كاملة باستخدام بيانات نموذجية.","1. Doctor summary":"1. ملخص الطبيب","2. Health timeline":"2. الجدول الزمني الصحي","3. Medication list":"3. قائمة الأدوية","4. Add a check-in":"4. إضافة متابعة","Start today’s health check-in":"ابدأ متابعة صحتك اليوم","Record → Review → Save":"سجّل ← راجع ← احفظ","This app does not diagnose conditions. For emergencies, call emergency services.":"هذا التطبيق لا يشخّص الحالات المرضية. في حالات الطوارئ اتصل بخدمات الطوارئ.","Your summary will appear here after you add health logs.":"سيظهر ملخصك هنا بعد إضافة السجلات الصحية.","Patient":"المريض","Privacy & Data Controls":"الخصوصية والتحكم في البيانات","Export or remove your information at any time. Patient Pilot is a student prototype, not a medical service.":"يمكنك تصدير معلوماتك أو حذفها في أي وقت. Patient Pilot نموذج طلابي وليس خدمة طبية.","Export my data":"تصدير بياناتي","Delete health logs":"حذف السجلات الصحية","Delete account and data":"حذف الحساب والبيانات","Add Health Log":"إضافة سجل صحي","Symptom or concern":"العَرَض أو المشكلة","Description":"الوصف","Severity:":"الشدة:","Date and time":"التاريخ والوقت","What were you doing?":"ماذا كنت تفعل؟","Cancel":"إلغاء","Save":"حفظ","Quick Health Check-in":"متابعة صحية سريعة","Step 1 of 3 — Tell us what happened.":"الخطوة 1 من 3 — أخبرنا بما حدث.","Main symptom or concern":"العَرَض أو المشكلة الرئيسية","Describe what you felt":"صف ما شعرت به","When did it begin?":"متى بدأ؟","Step 2 of 3 — Add helpful details.":"الخطوة 2 من 3 — أضف تفاصيل مفيدة.","What makes it better or worse?":"ما الذي يجعله أفضل أو أسوأ؟","Medication or action taken":"الدواء أو الإجراء المتخذ","Step 3 of 3 — Review before saving.":"الخطوة 3 من 3 — راجع قبل الحفظ.","Review and correct anything that does not look right. This information is not a diagnosis.":"راجع وصحح أي شيء غير صحيح. هذه المعلومات ليست تشخيصًا.","Back":"رجوع","Next":"التالي","Confirm & save":"تأكيد وحفظ","Add Medication":"إضافة دواء","Medication name":"اسم الدواء","Dosage":"الجرعة","Frequency":"التكرار","Translated label notes":"ملاحظات الملصق المترجمة","Voice Input":"إدخال صوتي","Choose the language you will speak. The app will transcribe it and translate the text into English.":"اختر اللغة التي ستتحدث بها. سيحوّل التطبيق كلامك إلى نص ويترجمه إلى الإنجليزية.","Spoken language":"لغة التحدث","Press Start Recording, speak clearly in English, then press Stop & Convert.":"اضغط بدء التسجيل وتحدث بوضوح، ثم اضغط إيقاف وتحويل.","Start Recording":"بدء التسجيل","Medication Label Scanner":"ماسح ملصق الدواء","Point the camera at the label. The app reads the text and translates it into the language chosen below.":"وجّه الكاميرا إلى الملصق. يقرأ التطبيق النص ويترجمه إلى اللغة المختارة أدناه.","Language printed on label":"اللغة المطبوعة على الملصق","Translate label to":"ترجمة الملصق إلى","Start camera":"تشغيل الكاميرا","Capture & translate":"التقاط وترجمة","Camera has not started.":"لم يتم تشغيل الكاميرا.","Detected original text — review and correct it":"النص الأصلي المكتشف — راجعه وصححه","Translate reviewed text":"ترجمة النص بعد مراجعته","Translated label":"الملصق المترجم","Always verify medication names, dosage, warnings, and instructions with the original package or a pharmacist. OCR and translation can make mistakes.":"تحقق دائمًا من أسماء الأدوية والجرعات والتحذيرات والتعليمات من العبوة الأصلية أو الصيدلي. قد يخطئ التعرف الضوئي والترجمة.","Close":"إغلاق","Use in medication form":"استخدام في نموذج الدواء","Home":"الرئيسية","Summary":"الملخص","No logs yet.":"لا توجد سجلات بعد.","Edit":"تعديل","Delete":"حذف","Remove":"إزالة","No medications added.":"لم تتم إضافة أدوية.","Dosage not entered":"لم تُدخل الجرعة","Frequency not entered":"لم يُدخل التكرار"
});


// Complete translation coverage for the latest home, calendar, demo, read-aloud and voice UI.
const UI_COMPLETE={
 es:{"Try Demo Mode":"Probar modo demostración","Tap a day to see its health logs":"Toca un día para ver sus registros de salud","Choose and save the date of your next doctor appointment.":"Elige y guarda la fecha de tu próxima cita médica.","Appointment date":"Fecha de la cita","Save appointment":"Guardar cita","No appointment date saved.":"No hay una fecha de cita guardada.","Choose an appointment date first.":"Primero elige una fecha de cita.","Read this introduction":"Leer esta introducción","Read demo tour":"Leer el recorrido de demostración","Read welcome":"Leer bienvenida","Read health overview":"Leer resumen de salud","Read quick actions":"Leer acciones rápidas","Read recent logs":"Leer registros recientes","Read all logs":"Leer todos los registros","Read privacy controls":"Leer controles de privacidad","Hear our story":"Escuchar nuestra historia","Voice input":"Entrada de voz","Start Recording":"Iniciar grabación","Stop & Convert":"Detener y convertir","Listening…":"Escuchando…","Processing…":"Procesando…"},
 fr:{"Try Demo Mode":"Essayer le mode démo","Tap a day to see its health logs":"Touchez un jour pour voir ses journaux de santé","Choose and save the date of your next doctor appointment.":"Choisissez et enregistrez la date de votre prochain rendez-vous médical.","Appointment date":"Date du rendez-vous","Save appointment":"Enregistrer le rendez-vous","No appointment date saved.":"Aucune date de rendez-vous enregistrée.","Choose an appointment date first.":"Choisissez d’abord une date de rendez-vous.","Read this introduction":"Lire cette introduction","Read demo tour":"Lire la visite de démonstration","Read welcome":"Lire le message de bienvenue","Read health overview":"Lire l’aperçu de santé","Read quick actions":"Lire les actions rapides","Read recent logs":"Lire les journaux récents","Read all logs":"Lire tous les journaux","Read privacy controls":"Lire les contrôles de confidentialité","Hear our story":"Écouter notre histoire","Voice input":"Saisie vocale","Start Recording":"Démarrer l’enregistrement","Stop & Convert":"Arrêter et convertir","Listening…":"Écoute…","Processing…":"Traitement…"},
 ta:{"Try Demo Mode":"டெமோ முறையை முயற்சிக்கவும்","Tap a day to see its health logs":"அந்த நாளின் உடல்நல பதிவுகளைப் பார்க்க நாளைத் தட்டவும்","Choose and save the date of your next doctor appointment.":"உங்கள் அடுத்த மருத்துவர் சந்திப்பு தேதியைத் தேர்ந்தெடுத்து சேமிக்கவும்.","Appointment date":"சந்திப்பு தேதி","Save appointment":"சந்திப்பை சேமி","No appointment date saved.":"சந்திப்பு தேதி சேமிக்கப்படவில்லை.","Choose an appointment date first.":"முதலில் சந்திப்பு தேதியைத் தேர்ந்தெடுக்கவும்.","Read this introduction":"இந்த அறிமுகத்தை வாசி","Read demo tour":"டெமோ வழிகாட்டியை வாசி","Read welcome":"வரவேற்பை வாசி","Read health overview":"உடல்நல கண்ணோட்டத்தை வாசி","Read quick actions":"விரைவு செயல்களை வாசி","Read recent logs":"சமீபத்திய பதிவுகளை வாசி","Read all logs":"அனைத்து பதிவுகளையும் வாசி","Read privacy controls":"தனியுரிமை கட்டுப்பாடுகளை வாசி","Hear our story":"எங்கள் கதையை கேளுங்கள்","Voice input":"குரல் உள்ளீடு","Start Recording":"பதிவை தொடங்கு","Stop & Convert":"நிறுத்தி மாற்று","Listening…":"கேட்கிறது…","Processing…":"செயலாக்குகிறது…"},
 zh:{"Try Demo Mode":"试用演示模式","Tap a day to see its health logs":"点击某一天查看健康记录","Choose and save the date of your next doctor appointment.":"选择并保存下次医生预约日期。","Appointment date":"预约日期","Save appointment":"保存预约","No appointment date saved.":"尚未保存预约日期。","Choose an appointment date first.":"请先选择预约日期。","Read this introduction":"朗读此介绍","Read demo tour":"朗读演示导览","Read welcome":"朗读欢迎信息","Read health overview":"朗读健康概览","Read quick actions":"朗读快捷操作","Read recent logs":"朗读最近记录","Read all logs":"朗读所有记录","Read privacy controls":"朗读隐私控制","Hear our story":"聆听我们的故事","Voice input":"语音输入","Start Recording":"开始录音","Stop & Convert":"停止并转换","Listening…":"正在聆听…","Processing…":"正在处理…"},
 ar:{"Try Demo Mode":"جرّب الوضع التجريبي","Tap a day to see its health logs":"اضغط على يوم لعرض سجلاته الصحية","Choose and save the date of your next doctor appointment.":"اختر تاريخ موعدك الطبي القادم واحفظه.","Appointment date":"تاريخ الموعد","Save appointment":"حفظ الموعد","No appointment date saved.":"لم يتم حفظ تاريخ موعد.","Choose an appointment date first.":"اختر تاريخ الموعد أولًا.","Read this introduction":"اقرأ هذه المقدمة","Read demo tour":"اقرأ الجولة التجريبية","Read welcome":"اقرأ الترحيب","Read health overview":"اقرأ نظرة الصحة العامة","Read quick actions":"اقرأ الإجراءات السريعة","Read recent logs":"اقرأ السجلات الأخيرة","Read all logs":"اقرأ جميع السجلات","Read privacy controls":"اقرأ عناصر التحكم بالخصوصية","Hear our story":"استمع إلى قصتنا","Voice input":"إدخال صوتي","Start Recording":"بدء التسجيل","Stop & Convert":"إيقاف وتحويل","Listening…":"جارٍ الاستماع…","Processing…":"جارٍ المعالجة…"},
 hi:{"Try Demo Mode":"डेमो मोड आज़माएँ","Tap a day to see its health logs":"उस दिन के स्वास्थ्य रिकॉर्ड देखने के लिए दिन चुनें","Choose and save the date of your next doctor appointment.":"अपनी अगली डॉक्टर अपॉइंटमेंट की तारीख चुनें और सहेजें।","Appointment date":"अपॉइंटमेंट की तारीख","Save appointment":"अपॉइंटमेंट सहेजें","No appointment date saved.":"कोई अपॉइंटमेंट तारीख सहेजी नहीं गई।","Choose an appointment date first.":"पहले अपॉइंटमेंट की तारीख चुनें।","Read this introduction":"यह परिचय पढ़ें","Read demo tour":"डेमो टूर पढ़ें","Read welcome":"स्वागत संदेश पढ़ें","Read health overview":"स्वास्थ्य सारांश पढ़ें","Read quick actions":"त्वरित क्रियाएँ पढ़ें","Read recent logs":"हाल के रिकॉर्ड पढ़ें","Read all logs":"सभी रिकॉर्ड पढ़ें","Read privacy controls":"गोपनीयता नियंत्रण पढ़ें","Hear our story":"हमारी कहानी सुनें","Voice input":"वॉइस इनपुट","Start Recording":"रिकॉर्डिंग शुरू करें","Stop & Convert":"रोकें और बदलें","Listening…":"सुन रहा है…","Processing…":"प्रोसेस हो रहा है…"},
 te:{"Try Demo Mode":"డెమో మోడ్ ప్రయత్నించండి","Tap a day to see its health logs":"ఆ రోజు ఆరోగ్య రికార్డులను చూడటానికి రోజును ఎంచుకోండి","Choose and save the date of your next doctor appointment.":"మీ తదుపరి డాక్టర్ అపాయింట్‌మెంట్ తేదీని ఎంచుకుని సేవ్ చేయండి.","Appointment date":"అపాయింట్‌మెంట్ తేదీ","Save appointment":"అపాయింట్‌మెంట్ సేవ్ చేయండి","No appointment date saved.":"అపాయింట్‌మెంట్ తేదీ సేవ్ కాలేదు.","Choose an appointment date first.":"ముందుగా అపాయింట్‌మెంట్ తేదీని ఎంచుకోండి.","Read this introduction":"ఈ పరిచయాన్ని చదవండి","Read demo tour":"డెమో టూర్ చదవండి","Read welcome":"స్వాగతాన్ని చదవండి","Read health overview":"ఆరోగ్య అవలోకనాన్ని చదవండి","Read quick actions":"త్వరిత చర్యలను చదవండి","Read recent logs":"ఇటీవలి రికార్డులను చదవండి","Read all logs":"అన్ని రికార్డులను చదవండి","Read privacy controls":"గోప్యత నియంత్రణలను చదవండి","Hear our story":"మా కథ వినండి","Voice input":"వాయిస్ ఇన్‌పుట్","Start Recording":"రికార్డింగ్ ప్రారంభించండి","Stop & Convert":"ఆపి మార్చండి","Listening…":"వింటోంది…","Processing…":"ప్రాసెస్ చేస్తోంది…"},
 pt:{"Try Demo Mode":"Experimentar modo de demonstração","Tap a day to see its health logs":"Toque em um dia para ver os registros de saúde","Choose and save the date of your next doctor appointment.":"Escolha e salve a data da sua próxima consulta médica.","Appointment date":"Data da consulta","Save appointment":"Salvar consulta","No appointment date saved.":"Nenhuma data de consulta foi salva.","Choose an appointment date first.":"Escolha primeiro uma data de consulta.","Read this introduction":"Ler esta introdução","Read demo tour":"Ler o tour de demonstração","Read welcome":"Ler boas-vindas","Read health overview":"Ler visão geral da saúde","Read quick actions":"Ler ações rápidas","Read recent logs":"Ler registros recentes","Read all logs":"Ler todos os registros","Read privacy controls":"Ler controles de privacidade","Hear our story":"Ouvir nossa história","Voice input":"Entrada de voz","Start Recording":"Iniciar gravação","Stop & Convert":"Parar e converter","Listening…":"Ouvindo…","Processing…":"Processando…"},
 vi:{"Try Demo Mode":"Thử chế độ demo","Tap a day to see its health logs":"Chạm vào một ngày để xem nhật ký sức khỏe","Choose and save the date of your next doctor appointment.":"Chọn và lưu ngày hẹn bác sĩ tiếp theo.","Appointment date":"Ngày hẹn","Save appointment":"Lưu lịch hẹn","No appointment date saved.":"Chưa lưu ngày hẹn.","Choose an appointment date first.":"Hãy chọn ngày hẹn trước.","Read this introduction":"Đọc phần giới thiệu này","Read demo tour":"Đọc hướng dẫn demo","Read welcome":"Đọc lời chào","Read health overview":"Đọc tổng quan sức khỏe","Read quick actions":"Đọc thao tác nhanh","Read recent logs":"Đọc nhật ký gần đây","Read all logs":"Đọc tất cả nhật ký","Read privacy controls":"Đọc kiểm soát quyền riêng tư","Hear our story":"Nghe câu chuyện của chúng tôi","Voice input":"Nhập bằng giọng nói","Start Recording":"Bắt đầu ghi âm","Stop & Convert":"Dừng và chuyển đổi","Listening…":"Đang nghe…","Processing…":"Đang xử lý…"}
};
for(const [lang,items] of Object.entries(UI_COMPLETE)){UI[lang]=Object.assign(UI[lang]||{},items);if(UI[lang]["▶ Try Demo Mode"]&&!UI[lang]["Try Demo Mode"])UI[lang]["Try Demo Mode"]=UI[lang]["▶ Try Demo Mode"].replace(/^▶\s*/,"")}

const homeLanguages = ["es", "fr", "zh", "ar", "hi", "te", "pt", "vi"];

const homeTranslations = {
  "Change patient name": [
    "Cambiar nombre del paciente",
    "Modifier le nom du patient",
    "更改患者姓名",
    "تغيير اسم المريض",
    "रोगी का नाम बदलें",
    "రోగి పేరు మార్చండి",
    "Alterar nome do paciente",
    "Đổi tên bệnh nhân"
  ],
  "Demo mode · Fictional patient data · Nothing is saved": [
    "Modo demo · Datos ficticios · No se guarda nada",
    "Mode démo · Données fictives · Rien n'est enregistré",
    "演示模式 · 虚构患者数据 · 不保存任何内容",
    "الوضع التجريبي · بيانات خيالية · لا يتم حفظ شيء",
    "डेमो मोड · काल्पनिक रोगी डेटा · कुछ भी सहेजा नहीं जाता",
    "డెమో మోడ్ · కల్పిత రోగి సమాచారం · ఏదీ సేవ్ చేయబడదు",
    "Modo demo · Dados fictícios · Nada é salvo",
    "Chế độ demo · Dữ liệu giả định · Không lưu dữ liệu"
  ],
  "YOUR NEXT DOCTOR VISIT · PATIENT PILOT": [
    "TU PRÓXIMA CONSULTA MÉDICA · PATIENT PILOT",
    "VOTRE PROCHAINE CONSULTATION · PATIENT PILOT",
    "您的下次就诊 · PATIENT PILOT",
    "زيارتك الطبية القادمة · PATIENT PILOT",
    "आपकी अगली डॉक्टर मुलाकात · PATIENT PILOT",
    "మీ తదుపరి వైద్య సందర్శన · PATIENT PILOT",
    "SUA PRÓXIMA CONSULTA · PATIENT PILOT",
    "LẦN KHÁM TIẾP THEO · PATIENT PILOT"
  ],
  "Your health story, ready for your doctor.": [
    "Tu historia de salud, lista para tu médico.",
    "Votre histoire de santé, prête pour votre médecin.",
    "为医生准备好您的健康记录。",
    "قصتك الصحية جاهزة لطبيبك.",
    "आपकी स्वास्थ्य जानकारी, डॉक्टर के लिए तैयार।",
    "మీ ఆరోగ్య వివరాలు వైద్యుడి కోసం సిద్ధంగా ఉన్నాయి.",
    "Seu histórico de saúde, pronto para seu médico.",
    "Thông tin sức khỏe của bạn, sẵn sàng cho bác sĩ."
  ],
  "Capture symptoms when they happen. Keep the details in one place so you can confidently explain what changed at your next appointment.": [
    "Registra los síntomas cuando ocurran. Guarda los detalles en un lugar para explicar los cambios en tu próxima consulta.",
    "Notez vos symptômes lorsqu’ils apparaissent. Gardez les détails au même endroit pour expliquer les changements lors de votre prochaine consultation.",
    "及时记录症状，将详细信息集中保存，以便下次就诊时清楚说明变化。",
    "سجّل الأعراض عند حدوثها واحتفظ بالتفاصيل في مكان واحد لتوضيح التغييرات في موعدك القادم.",
    "लक्षण होने पर उन्हें दर्ज करें और सभी विवरण एक जगह रखें ताकि अगली मुलाकात में बदलाव समझा सकें।",
    "లక్షణాలు కనిపించినప్పుడు నమోదు చేయండి. తదుపరి వైద్య సందర్శనలో మార్పులను వివరించేందుకు వివరాలను ఒకేచోట ఉంచండి.",
    "Registre os sintomas quando ocorrerem. Mantenha os detalhes em um só lugar para explicar as mudanças na próxima consulta.",
    "Ghi lại triệu chứng khi xuất hiện. Lưu các chi tiết ở một nơi để giải thích những thay đổi trong lần khám tiếp theo."
  ],
  "Record a health update": [
    "Registrar una actualización de salud",
    "Enregistrer une information de santé",
    "记录健康状况",
    "تسجيل تحديث صحي",
    "स्वास्थ्य जानकारी दर्ज करें",
    "ఆరోగ్య సమాచారం నమోదు చేయండి",
    "Registrar atualização de saúde",
    "Ghi lại tình trạng sức khỏe"
  ],
  "Prepare visit summary": [
    "Preparar resumen de consulta",
    "Préparer le résumé de consultation",
    "准备就诊摘要",
    "إعداد ملخص الزيارة",
    "डॉक्टर की मुलाकात का सारांश तैयार करें",
    "వైద్య సందర్శన సారాంశం సిద్ధం చేయండి",
    "Preparar resumo da consulta",
    "Chuẩn bị tóm tắt buổi khám"
  ],
  "Next visit: Not scheduled · Add a date in Profile": [
    "Próxima consulta: Sin programar · Añade una fecha en Perfil",
    "Prochaine consultation : Non planifiée · Ajoutez une date dans Profil",
    "下次就诊：未安排 · 请在个人资料中添加日期",
    "الزيارة القادمة: غير مجدولة · أضف تاريخًا في الملف الشخصي",
    "अगली मुलाकात: तय नहीं है · प्रोफ़ाइल में तारीख जोड़ें",
    "తదుపరి సందర్శన: నిర్ణయించలేదు · ప్రొఫైల్‌లో తేదీని జోడించండి",
    "Próxima consulta: Não agendada · Adicione uma data no Perfil",
    "Lần khám tiếp theo: Chưa lên lịch · Thêm ngày trong Hồ sơ"
  ],
  "Record": [
    "Registrar","Enregistrer","记录","تسجيل",
    "दर्ज करें","నమోదు చేయండి","Registrar","Ghi lại"
  ],
  "Remember": [
    "Recordar","Se souvenir","记住","تذكّر",
    "याद रखें","గుర్తుంచుకోండి","Lembrar","Ghi nhớ"
  ],
  "Prepare": [
    "Preparar","Préparer","准备","استعد",
    "तैयारी करें","సిద్ధం చేయండి","Preparar","Chuẩn bị"
  ],
  "Discuss": [
    "Conversar","Discuter","讨论","ناقش",
    "चर्चा करें","చర్చించండి","Conversar","Thảo luận"
  ],
  "Prepare for your visit": [
    "Prepárate para tu consulta",
    "Préparez votre consultation",
    "为就诊做好准备",
    "استعد لزيارتك الطبية",
    "डॉक्टर की मुलाकात की तैयारी करें",
    "వైద్య సందర్శనకు సిద్ధం అవ్వండి",
    "Prepare-se para sua consulta",
    "Chuẩn bị cho buổi khám"
  ],
  "Symptom timeline": [
    "Historial de síntomas",
    "Chronologie des symptômes",
    "症状时间线",
    "التسلسل الزمني للأعراض",
    "लक्षणों का समयक्रम",
    "లక్షణాల కాలక్రమం",
    "Histórico de sintomas",
    "Dòng thời gian triệu chứng"
  ],
  "Review your recorded symptoms and severity over time": [
    "Revisa tus síntomas registrados y su gravedad a lo largo del tiempo",
    "Consultez vos symptômes et leur gravité au fil du temps",
    "查看已记录的症状及严重程度的变化",
    "راجع الأعراض المسجلة وشدتها بمرور الوقت",
    "दर्ज किए गए लक्षणों और उनकी गंभीरता की समीक्षा करें",
    "నమోదు చేసిన లక్షణాలు మరియు వాటి తీవ్రతను సమీక్షించండి",
    "Revise os sintomas registrados e sua intensidade ao longo do tempo",
    "Xem lại các triệu chứng đã ghi và mức độ nghiêm trọng theo thời gian"
  ],
  "Medication list": [
    "Lista de medicamentos",
    "Liste des médicaments",
    "药物列表",
    "قائمة الأدوية",
    "दवाइयों की सूची",
    "మందుల జాబితా",
    "Lista de medicamentos",
    "Danh sách thuốc"
  ],
  "Keep your medication information ready for the doctor": [
    "Ten lista la información de tus medicamentos para el médico",
    "Préparez les informations sur vos médicaments pour le médecin",
    "为医生准备好您的用药信息",
    "جهّز معلومات أدويتك لطبيبك",
    "डॉक्टर के लिए अपनी दवाइयों की जानकारी तैयार रखें",
    "వైద్యుడి కోసం మందుల సమాచారాన్ని సిద్ధంగా ఉంచండి",
    "Mantenha suas informações de medicamentos prontas para o médico",
    "Chuẩn bị thông tin thuốc cho bác sĩ"
  ],
  "Questions for my doctor": [
    "Preguntas para mi médico",
    "Questions pour mon médecin",
    "给医生的问题",
    "أسئلة لطبيبي",
    "मेरे डॉक्टर के लिए प्रश्न",
    "నా వైద్యుడికి ప్రశ్నలు",
    "Perguntas para meu médico",
    "Câu hỏi dành cho bác sĩ"
  ],
  "Write down anything you want to remember to ask at your next appointment. Saved with your profile visit notes.": [
    "Anota las preguntas para tu próxima consulta. Se guardan con las notas de visita de tu perfil.",
    "Notez vos questions pour la prochaine consultation. Elles sont enregistrées avec les notes de visite de votre profil.",
    "记下下次就诊时想问的问题，它们将与个人资料中的就诊备注一起保存。",
    "دوّن الأسئلة التي تريد طرحها في موعدك القادم. تُحفظ مع ملاحظات الزيارة في ملفك الشخصي.",
    "अगली मुलाकात में पूछने वाले प्रश्न लिखें। ये आपकी प्रोफ़ाइल के नोट्स के साथ सहेजे जाते हैं।",
    "తదుపరి వైద్య సందర్శనలో అడగాలనుకున్న ప్రశ్నలను రాయండి. అవి ప్రొఫైల్ సందర్శన గమనికలతో సేవ్ అవుతాయి.",
    "Anote as perguntas para sua próxima consulta. Elas serão salvas com as notas de consulta do seu perfil.",
    "Ghi lại những câu hỏi cho lần khám tiếp theo. Chúng được lưu cùng ghi chú khám trong hồ sơ."
  ],
  "Add another question": [
    "Añadir otra pregunta",
    "Ajouter une autre question",
    "添加另一个问题",
    "إضافة سؤال آخر",
    "एक और प्रश्न जोड़ें",
    "మరో ప్రశ్నను జోడించండి",
    "Adicionar outra pergunta",
    "Thêm câu hỏi khác"
  ],
  "Example: Could my medication be causing these symptoms?": [
    "Ejemplo: ¿Podrían mis medicamentos causar estos síntomas?",
    "Exemple : Mes médicaments pourraient-ils causer ces symptômes ?",
    "例如：我的药物可能导致这些症状吗？",
    "مثال: هل يمكن أن تسبب أدويتي هذه الأعراض؟",
    "उदाहरण: क्या मेरी दवा इन लक्षणों का कारण हो सकती है?",
    "ఉదాహరణ: నా మందులు ఈ లక్షణాలకు కారణమవుతున్నాయా?",
    "Exemplo: Meus medicamentos podem estar causando esses sintomas?",
    "Ví dụ: Thuốc của tôi có thể gây ra các triệu chứng này không?"
  ],
  "Emergency": [
    "Emergencia","Urgence","紧急情况","طوارئ",
    "आपातकाल","అత్యవసర పరిస్థితి","Emergência","Khẩn cấp"
  ],
  "Personal Information": [
    "Información personal",
    "Informations personnelles",
    "个人信息",
    "المعلومات الشخصية",
    "व्यक्तिगत जानकारी",
    "వ్యక్తిగత సమాచారం",
    "Informações pessoais",
    "Thông tin cá nhân"
  ]
};

Object.entries(homeTranslations).forEach(([key, values]) => {
  homeLanguages.forEach((lang, index) => {
    UI[lang] = UI[lang] || {};
    UI[lang][key] = values[index];
  });
});


const UI_HOME_EXTRA={
  "hi": {
    "Home": "होम",
    "Logs": "रिकॉर्ड",
    "Summary": "सारांश",
    "Calendar": "कैलेंडर",
    "Profile": "प्रोफ़ाइल",
    "+ Add log": "+ रिकॉर्ड जोड़ें",
    "Welcome back": "फिर से स्वागत है",
    "How are you feeling today?": "आज आप कैसा महसूस कर रहे हैं?",
    "Change patient name": "रोगी का नाम बदलें",
    "Medicines": "दवाइयाँ",
    "Days to visit": "मुलाकात तक दिन",
    "Quick actions": "त्वरित कार्रवाइयाँ",
    "AI summary": "AI सारांश",
    "Prepare visit notes": "मुलाकात के नोट तैयार करें",
    "Review history": "इतिहास देखें",
    "Medications": "दवाइयाँ",
    "Manage your list": "अपनी सूची प्रबंधित करें",
    "Recent logs": "हाल के रिकॉर्ड",
    "See all": "सभी देखें",
    "Add question": "प्रश्न जोड़ें",
    "Save": "सहेजें",
    "Cancel": "रद्द करें"
  },
  "te": {
    "Home": "హోమ్",
    "Logs": "రికార్డులు",
    "Summary": "సారాంశం",
    "Calendar": "క్యాలెండర్",
    "Profile": "ప్రొఫైల్",
    "+ Add log": "+ రికార్డు జోడించండి",
    "Welcome back": "మళ్లీ స్వాగతం",
    "How are you feeling today?": "ఈ రోజు మీకు ఎలా ఉంది?",
    "Change patient name": "రోగి పేరు మార్చండి",
    "Medicines": "మందులు",
    "Days to visit": "సందర్శనకు రోజులు",
    "Quick actions": "త్వరిత చర్యలు",
    "AI summary": "AI సారాంశం",
    "Prepare visit notes": "సందర్శన గమనికలు సిద్ధం చేయండి",
    "Review history": "చరిత్ర చూడండి",
    "Medications": "మందులు",
    "Manage your list": "జాబితాను నిర్వహించండి",
    "Recent logs": "ఇటీవలి రికార్డులు",
    "See all": "అన్నీ చూడండి",
    "Add question": "ప్రశ్నను జోడించండి",
    "Save": "సేవ్ చేయండి",
    "Cancel": "రద్దు చేయండి"
  },
  "pt": {
    "Home": "Início",
    "Logs": "Registros",
    "Summary": "Resumo",
    "Calendar": "Calendário",
    "Profile": "Perfil",
    "+ Add log": "+ Adicionar registro",
    "Welcome back": "Bem-vindo de volta",
    "How are you feeling today?": "Como você está se sentindo hoje?",
    "Change patient name": "Alterar nome do paciente",
    "Medicines": "Medicamentos",
    "Days to visit": "Dias até a consulta",
    "Quick actions": "Ações rápidas",
    "AI summary": "Resumo com IA",
    "Prepare visit notes": "Preparar notas da consulta",
    "Review history": "Revisar histórico",
    "Medications": "Medicamentos",
    "Manage your list": "Gerenciar sua lista",
    "Recent logs": "Registros recentes",
    "See all": "Ver todos",
    "Add question": "Adicionar pergunta",
    "Save": "Salvar",
    "Cancel": "Cancelar"
  },
  "vi": {
    "Home": "Trang chủ",
    "Logs": "Nhật ký",
    "Summary": "Tóm tắt",
    "Calendar": "Lịch",
    "Profile": "Hồ sơ",
    "+ Add log": "+ Thêm nhật ký",
    "Welcome back": "Chào mừng trở lại",
    "How are you feeling today?": "Hôm nay bạn cảm thấy thế nào?",
    "Change patient name": "Đổi tên bệnh nhân",
    "Medicines": "Thuốc",
    "Days to visit": "Số ngày đến buổi khám",
    "Quick actions": "Thao tác nhanh",
    "AI summary": "Tóm tắt AI",
    "Prepare visit notes": "Chuẩn bị ghi chú khám",
    "Review history": "Xem lại lịch sử",
    "Medications": "Thuốc",
    "Manage your list": "Quản lý danh sách",
    "Recent logs": "Nhật ký gần đây",
    "See all": "Xem tất cả",
    "Add question": "Thêm câu hỏi",
    "Save": "Lưu",
    "Cancel": "Hủy"
  },
  "ja": {
    "Home": "ホーム",
    "Logs": "記録",
    "Summary": "要約",
    "Calendar": "カレンダー",
    "Profile": "プロフィール",
    "+ Add log": "+ 記録を追加",
    "Welcome back": "おかえりなさい",
    "How are you feeling today?": "今日は体調はいかがですか？",
    "Change patient name": "患者名を変更",
    "Medicines": "薬",
    "Days to visit": "受診までの日数",
    "Quick actions": "クイック操作",
    "AI summary": "AI 要約",
    "Prepare visit notes": "受診メモを準備",
    "Review history": "履歴を確認",
    "Medications": "薬",
    "Manage your list": "リストを管理",
    "Recent logs": "最近の記録",
    "See all": "すべて表示",
    "Add question": "質問を追加",
    "Save": "保存",
    "Cancel": "キャンセル",
    "Demo mode · Fictional patient data · Nothing is saved": "デモモード · 架空の患者データ · 保存されません",
    "YOUR NEXT DOCTOR VISIT · PATIENT PILOT": "次回の受診 · PATIENT PILOT",
    "Your health story, ready for your doctor.": "あなたの健康記録を医師のために。",
    "Capture symptoms when they happen. Keep the details in one place so you can confidently explain what changed at your next appointment.": "症状が出たときに記録し、次回の受診で変化を説明できるように情報をまとめましょう。",
    "Record a health update": "健康情報を記録",
    "Prepare visit summary": "受診要約を準備",
    "Next visit: Not scheduled · Add a date in Profile": "次回受診：未定 · プロフィールで日付を追加",
    "Record": "記録",
    "Remember": "覚える",
    "Prepare": "準備",
    "Discuss": "相談",
    "Prepare for your visit": "受診の準備",
    "Symptom timeline": "症状の経過",
    "Review your recorded symptoms and severity over time": "記録した症状と重症度の推移を確認",
    "Medication list": "薬の一覧",
    "Keep your medication information ready for the doctor": "医師のために薬の情報を準備",
    "Questions for my doctor": "医師への質問",
    "Write down anything you want to remember to ask at your next appointment. Saved with your profile visit notes.": "次回の受診で聞きたい質問を記録してください。プロフィールの受診メモに保存されます。",
    "Add another question": "質問を追加",
    "Example: Could my medication be causing these symptoms?": "例：薬がこの症状の原因でしょうか？",
    "Emergency": "緊急",
    "Personal Information": "個人情報",
    "Email": "メールアドレス",
    "Password": "パスワード",
    "Sign in": "ログイン",
    "Create account": "アカウントを作成",
    "Try Demo Mode": "デモモードを試す",
    "Forgot password?": "パスワードをお忘れですか？"
  },
  "ko": {
    "Home": "홈",
    "Logs": "기록",
    "Summary": "요약",
    "Calendar": "달력",
    "Profile": "프로필",
    "+ Add log": "+ 기록 추가",
    "Welcome back": "다시 오신 것을 환영합니다",
    "How are you feeling today?": "오늘 기분은 어떠신가요?",
    "Change patient name": "환자 이름 변경",
    "Medicines": "약",
    "Days to visit": "진료까지 남은 일수",
    "Quick actions": "빠른 작업",
    "AI summary": "AI 요약",
    "Prepare visit notes": "진료 메모 준비",
    "Review history": "기록 검토",
    "Medications": "약물",
    "Manage your list": "목록 관리",
    "Recent logs": "최근 기록",
    "See all": "모두 보기",
    "Add question": "질문 추가",
    "Save": "저장",
    "Cancel": "취소",
    "Demo mode · Fictional patient data · Nothing is saved": "데모 모드 · 가상 환자 데이터 · 저장되지 않음",
    "YOUR NEXT DOCTOR VISIT · PATIENT PILOT": "다음 진료 · PATIENT PILOT",
    "Your health story, ready for your doctor.": "의사를 위한 건강 기록을 준비하세요.",
    "Capture symptoms when they happen. Keep the details in one place so you can confidently explain what changed at your next appointment.": "증상이 나타날 때 기록하고 정보를 한 곳에 모아 다음 진료에서 변화를 설명하세요.",
    "Record a health update": "건강 상태 기록",
    "Prepare visit summary": "진료 요약 준비",
    "Next visit: Not scheduled · Add a date in Profile": "다음 진료: 미정 · 프로필에서 날짜 추가",
    "Record": "기록",
    "Remember": "기억",
    "Prepare": "준비",
    "Discuss": "상담",
    "Prepare for your visit": "진료 준비",
    "Symptom timeline": "증상 기록",
    "Review your recorded symptoms and severity over time": "기록된 증상과 심각도의 변화를 검토",
    "Medication list": "약물 목록",
    "Keep your medication information ready for the doctor": "의사에게 제공할 약물 정보를 준비하세요",
    "Questions for my doctor": "의사에게 할 질문",
    "Write down anything you want to remember to ask at your next appointment. Saved with your profile visit notes.": "다음 진료에서 질문할 내용을 적어 두세요. 프로필 진료 메모에 저장됩니다.",
    "Add another question": "질문 추가",
    "Example: Could my medication be causing these symptoms?": "예: 복용 중인 약이 이 증상의 원인일까요?",
    "Emergency": "응급",
    "Personal Information": "개인 정보",
    "Email": "이메일",
    "Password": "비밀번호",
    "Sign in": "로그인",
    "Create account": "계정 만들기",
    "Try Demo Mode": "데모 모드 체험",
    "Forgot password?": "비밀번호를 잊으셨나요?"
  },
  "es": {
    "Add question": "Añadir pregunta"
  },
  "fr": {
    "Add question": "Ajouter une question"
  },
  "ta": {
    "Add question": "கேள்வியைச் சேர்க்கவும்"
  },
  "zh": {
    "Add question": "添加问题"
  },
  "ar": {
    "Add question": "إضافة سؤال"
  }
};
for(const [lang,items] of Object.entries(UI_HOME_EXTRA))Object.assign(UI[lang]||(UI[lang]={}),items);
const EN_TEXT=new WeakMap(),EN_ATTR=new WeakMap();
const RUNTIME_TRANSLATION_CACHE=new Map();
let languageApplyToken=0;
let translationRefreshTimer=null;
const translationRetryAfter=new Map();
const translationInFlight=new Set();
const DO_NOT_TRANSLATE=new Set(["Patient Pilot","Google","PDF","OCR","AI"]);
function translationMatch(key,dict){
 const clean=String(key??"").replace(/\s+/g," ").trim();
 if(dict[clean])return dict[clean];
 const plain=clean.replace(/^[^\p{L}\p{N}]+\s*/u,"");
 if(plain&&plain!==clean&&dict[plain])return clean.slice(0,clean.length-plain.length)+dict[plain];
 return null;
}
function translated(key,lang){return translationMatch(key,UI[lang]||{})||key}
function setText(node,value){if(node.textContent!==value)node.textContent=value}
function rememberAttr(el,name){let saved=EN_ATTR.get(el);if(!saved){saved={};EN_ATTR.set(el,saved)}if(!(name in saved))saved[name]=el.getAttribute(name);return saved[name]}
function translatableText(key){
 const text=(key||"").replace(/\s+/g," ").trim();
 if(!text||text.length<2||DO_NOT_TRANSLATE.has(text)||/^[-+•→▶🔊🎤⏹\d\s.,:/]+$/.test(text))return false;
 if(/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(text)||/^https?:\/\//i.test(text))return false;
 return /[A-Za-z]/.test(text);
}
async function runtimeTranslation(key,lang){
 if(lang==="en"||!translatableText(key))return key;
 const cacheKey=`${lang}\u0000${key}`;
 if(RUNTIME_TRANSLATION_CACHE.has(cacheKey))return RUNTIME_TRANSLATION_CACHE.get(cacheKey);
 try{
  const value=await translateText(key,lang,"en");
  RUNTIME_TRANSLATION_CACHE.set(cacheKey,value||key);
  return value||key;
 }catch(error){console.warn("UI translation fallback failed",key,error);return key}
}
function shouldSkipTranslationNode(node){
 const p=node.parentElement;if(!p)return true;
 // Translate every visible interface word, including select options, health-log
 // cards, medication cards, review text, scanner results, and modal content.
 // Textarea/input values are handled separately and must not be overwritten.
 if(["SCRIPT","STYLE","TEXTAREA"].includes(p.tagName))return true;
 if(p.closest('[data-no-translate],.g_id_signin,.google-signin-wrap,#hello,#profileNameText,#profileEmail,#avatar,#profileAvatar,#photoPlaceholder,#uiLanguage,#authLanguage'))return true;
 // The doctor summary has its own full-document translation flow so it is not
 // translated twice by the general page translator.
 if(p.closest('.summary-box'))return true;
 return false;
}
async function applyRuntimeTranslations(lang,token){
 if(lang==="en"||translationInFlight.has(lang)||(translationRetryAfter.get(lang)||0)>Date.now())return;
 const dict=UI[lang]||{},targets=[],keys=[];
 const addTarget=(key,apply)=>{if(!key||translationMatch(key,dict)||!translatableText(key))return;const cacheKey=`${lang}\u0000${key}`;if(RUNTIME_TRANSLATION_CACHE.has(cacheKey)){apply(RUNTIME_TRANSLATION_CACHE.get(cacheKey));return}targets.push({key,apply});if(!keys.includes(key))keys.push(key)};
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){
  if(shouldSkipTranslationNode(node))continue;
  if(!EN_TEXT.has(node))EN_TEXT.set(node,node.textContent);
  const original=EN_TEXT.get(node),key=original.trim();
  const targetNode=node;
  addTarget(key,value=>{if(token===languageApplyToken&&targetNode.isConnected)setText(targetNode,original.replace(key,value))});
 }
 document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el=>{
  if(el.closest('[data-no-translate],.g_id_signin,.google-signin-wrap'))return;
  for(const name of ['placeholder','title','aria-label'])if(el.hasAttribute(name)){
   const original=rememberAttr(el,name);
   addTarget(original,value=>{if(token===languageApplyToken&&el.isConnected&&el.getAttribute(name)!==value)el.setAttribute(name,value)});
  }
 });
 if(!keys.length)return;
 translationInFlight.add(lang);
 try{
  const values=await translateMany(keys,lang,"en",{timeoutMs:45000});
  keys.forEach((key,i)=>RUNTIME_TRANSLATION_CACHE.set(`${lang}\u0000${key}`,values[i]||key));
  targets.forEach(({key,apply})=>apply(RUNTIME_TRANSLATION_CACHE.get(`${lang}\u0000${key}`)||key));
 }catch(error){translationRetryAfter.set(lang,Date.now()+15000);console.warn("UI translation batch failed",error)}finally{translationInFlight.delete(lang);if(token!==languageApplyToken&&currentLanguage()===lang)scheduleTranslationRefresh()}
}
function scheduleTranslationRefresh(){
 clearTimeout(translationRefreshTimer);
 translationRefreshTimer=setTimeout(()=>{const lang=currentLanguage();if(lang!=="en")applyRuntimeTranslations(lang,languageApplyToken)},180);
}
function applyLanguage(lang){
 const token=++languageApplyToken,cfg=LANGS[lang]||LANGS.en;document.documentElement.lang=lang;document.documentElement.dir=cfg.dir;
 $("uiLanguage").value=lang;$("authLanguage").value=lang;const dict=UI[lang]||{};
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){
  if(shouldSkipTranslationNode(node)){if(node.parentElement?.id==="summaryText"&&!originalSummaryEnglish&&$("summaryText").classList.contains("muted"))setText(node,translated("Your summary will appear here after you add health logs.",lang));continue;}
  if(!EN_TEXT.has(node))EN_TEXT.set(node,node.textContent);
  const original=EN_TEXT.get(node),key=original.trim();
  const value=translationMatch(key,dict);setText(node,value?original.replace(key,value):original);
 }
 document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el=>{
  if(el.closest('.g_id_signin,.google-signin-wrap'))return;
  for(const name of ['placeholder','title','aria-label'])if(el.hasAttribute(name)){
   const original=rememberAttr(el,name);if(original!==null){const value=translated(original,lang);if(el.getAttribute(name)!==value)el.setAttribute(name,value);}
  }
 });
 localStorage.setItem("patientPilotLanguage",lang);
 if($("calendarGrid"))renderCalendar();
 applyRuntimeTranslations(lang,token);
}
function currentLanguage(){return $("uiLanguage").value||$("authLanguage").value||"en"}
async function changeLanguage(lang){
 translationRetryAfter.delete(lang);
 applyLanguage(lang);
 if(originalSummaryEnglish&&$("summaryText")){
  $("summaryText").textContent=lang==="en"?originalSummaryEnglish:translated("Translating summary…",lang);
  if(lang!=="en")try{const source=originalSummaryEnglish,result=await translateText(source,lang,"en",{timeoutMs:45000});if(currentLanguage()===lang&&originalSummaryEnglish===source)$("summaryText").textContent=result}catch(error){if(currentLanguage()===lang&&originalSummaryEnglish)$("summaryText").textContent=originalSummaryEnglish+`\n\nTranslation is temporarily unavailable. Your original English summary is displayed above. Please try again later.`}
 }
}
$("uiLanguage").onchange=e=>changeLanguage(e.target.value);$("authLanguage").onchange=e=>changeLanguage(e.target.value);

async function translatePayload(text,target,source,{timeoutMs=60000}={}){
 const isList=Array.isArray(text),cleanText=isList?text.map(x=>String(x??"")):String(text??"");
 if((isList&&!cleanText.some(x=>x.trim()))||(!isList&&!cleanText.trim())||target===source)return cleanText;
 const requestBatch=async payload=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetch("/api/translate",{method:"POST",credentials:"same-origin",signal:controller.signal,headers:{"Content-Type":"application/json","X-CSRFToken":decodeURIComponent(cookie("csrftoken"))},body:JSON.stringify({text:payload,target,source})});
   const responseText=await response.text();let data={};try{data=responseText?JSON.parse(responseText):{}}catch{}
   if(!response.ok){if(response.status===403)throw new Error("Translation security check failed. Refresh the page and try again.");throw new Error(data.error||`Translation failed (HTTP ${response.status}).`)}
   return data.translation;
  }catch(error){if(error?.name==="AbortError")throw new Error("Translation took too long. Please try again.");throw error}finally{clearTimeout(timer)}
 };
 if(!isList){const value=await requestBatch(cleanText);if(typeof value!=="string")throw new Error("Translation service returned an invalid response.");return value}
 const out=[];
 for(let i=0;i<cleanText.length;i+=40){const batch=cleanText.slice(i,i+40),value=await requestBatch(batch);if(!Array.isArray(value)||value.length!==batch.length)throw new Error("Translation service returned an incomplete response.");out.push(...value)}
 return out;
}
async function translateText(text,target,source,options){return translatePayload(text,target,source,options)}
async function translateMany(texts,target,source,options){return translatePayload(texts,target,source,options)}

let activeSpeechButton=null;
let speechRunId=0;
let voiceCache=new Map();
function speechLabel(key,lang=currentLanguage()){return (UI[lang]||{})[key]||key}
function resetSpeechButton(){
 if(activeSpeechButton){activeSpeechButton.textContent=activeSpeechButton.dataset.readLabel||speechLabel("Read aloud");activeSpeechButton=null}
}
function stopSpeaking(){speechRunId++;window.speechSynthesis?.cancel();resetSpeechButton()}
const PREFERRED_VOICE_NAMES={
 "en-US":["Alex","Daniel","Aaron","Arthur","Google US English","Microsoft David"],
 "en-GB":["Daniel","Arthur","Oliver","Google UK English Male"],
 "hi-IN":["Rishi","Hemant","Mohan","Google हिन्दी"],
 "ta-IN":["Valluvar","Google தமிழ்"],
 "te-IN":["Google తెలుగు"],"ml-IN":["Google മലയാളം"],
 "es-ES":["Jorge","Diego","Carlos","Google español"],
 "fr-FR":["Thomas","Daniel","Google français"],
 "pt-BR":["Felipe","Ricardo","Google português"],
 "vi-VN":["Google Tiếng Việt"],"zh-CN":["Google 普通话"],"ar-SA":["Maged","Tarik","Google العربية"]
};
function matchingVoice(voices,locale){
 const wanted=locale.toLowerCase(),prefix=wanted.split("-")[0],candidates=voices.filter(v=>{const lang=(v.lang||"").toLowerCase();return lang===wanted||lang.split("-")[0]===prefix});
 if(!candidates.length)return null;
 const preferred=PREFERRED_VOICE_NAMES[locale]||[];
 for(const name of preferred){const exact=candidates.find(v=>(v.name||"").toLowerCase()===name.toLowerCase());if(exact)return exact;const partial=candidates.find(v=>(v.name||"").toLowerCase().includes(name.toLowerCase()));if(partial)return partial}
 return candidates.find(v=>/male|man|alex|daniel|david|rishi|jorge|thomas|maged/i.test(v.name||""))||candidates.find(v=>/enhanced|premium|natural|google|microsoft/i.test(v.name||""))||candidates.find(v=>v.localService)||candidates[0];
}
async function resolveVoice(locale){
 const synth=window.speechSynthesis;let voices=synth.getVoices();
 if(!voices.length)await new Promise(resolve=>{const done=()=>{synth.removeEventListener?.("voiceschanged",done);resolve()};synth.addEventListener?.("voiceschanged",done,{once:true});setTimeout(done,1000)});
 voices=synth.getVoices();const key=locale.toLowerCase(),cached=voiceCache.get(key);
 if(cached&&voices.some(v=>v.voiceURI===cached.voiceURI))return cached;
 const selected=matchingVoice(voices,locale);if(selected)voiceCache.set(key,selected);return selected;
}
function speechChunks(text){
 const prepared=(text||"").replace(/\s*→\s*/g,". Then, ").replace(/\s*[•|]\s*/g,". ").replace(/:\s+/g,": ").replace(/\s+/g," ").trim();
 if(prepared.length<=430)return [prepared];
 const sentences=prepared.match(/[^.!?।]+[.!?।]?/g)||[prepared],chunks=[];let current="";
 for(const sentence of sentences){
  const clean=sentence.trim();if(!clean)continue;
  if(clean.length>430){if(current){chunks.push(current.trim());current=""}for(let i=0;i<clean.length;i+=380)chunks.push(clean.slice(i,i+380).trim());continue}
  if((current+" "+clean).length>430&&current){chunks.push(current.trim());current=clean}else current+=(current?" ":"")+clean
 }
 if(current)chunks.push(current.trim());return chunks;
}
async function speakText(text,lang=currentLanguage(),button=null){
 if(!("speechSynthesis" in window)){alert("Read aloud is not supported in this browser.");return}
 if(window.speechSynthesis.speaking||window.speechSynthesis.pending){stopSpeaking();return}
 const clean=(text||"").replace(/\s+/g," ").trim();if(!clean){alert("There is no text to read yet.");return}
 const runId=++speechRunId,locale=(LANGS[lang]||LANGS.en).locale,chunks=speechChunks(clean);let index=0;
 window.speechSynthesis.cancel();
 const selectedVoice=await resolveVoice(locale);
 if(runId!==speechRunId)return;
 if(button){button.dataset.readLabel=button.textContent;button.textContent="⏹ "+speechLabel("Stop reading",lang);activeSpeechButton=button}
 const speakNext=()=>{
  if(runId!==speechRunId||index>=chunks.length){if(runId===speechRunId)resetSpeechButton();return}
  const utter=new SpeechSynthesisUtterance(chunks[index++]);utter.lang=locale;utter.rate=0.92;utter.pitch=1;utter.volume=1;if(selectedVoice)utter.voice=selectedVoice;
  utter.onend=()=>{if(runId===speechRunId)setTimeout(speakNext,20)};
  utter.onerror=e=>{if(e.error!=="canceled"&&e.error!=="interrupted")console.error("Speech synthesis error",e);resetSpeechButton()};
  window.speechSynthesis.speak(utter);
 };
 speakNext();
}
window.speechSynthesis?.addEventListener?.("voiceschanged",()=>voiceCache.clear());
function isSensitiveReadField(el){
 if(!el)return false;
 const type=(el.getAttribute?.("type")||"").toLowerCase();
 const autocomplete=(el.getAttribute?.("autocomplete")||"").toLowerCase();
 const identity=`${el.id||""} ${el.getAttribute?.("name")||""}`.toLowerCase();
 return type==="password"||type==="email"||autocomplete.includes("password")||autocomplete.includes("email")||identity.includes("password")||identity.includes("email");
}
function fieldLabel(el){return el?.closest(".field")?.querySelector("label")?.innerText?.replace(/\s+/g," ").trim()||el?.getAttribute("aria-label")||el?.id||"Field"}
function readableFieldValue(field){
 if(!field)return "Not entered";if(isSensitiveReadField(field))return "";let value="";
 if(field.type==="checkbox"||field.type==="radio")value=field.checked?(field.value||"selected"):"not selected";else value=(field.value||"").trim();
 if(!value)return "Not entered";if(field.type==="datetime-local"||field.type==="date"){const d=new Date(value);if(!Number.isNaN(d.getTime()))value=d.toLocaleString()};return value;
}
function readableScreenText(root){
 if(!root)return "";
 const parts=[],seen=new Set();
 const add=value=>{const clean=(value||"").replace(/\s+/g," ").trim();if(clean&&clean.length>1&&!seen.has(clean)){seen.add(clean);parts.push(clean)}};
 root.querySelectorAll('h1,h2,h3,.app-subtitle,.muted:not(.translation-note),p:not(.translation-note),label,.notice,.purpose-banner strong,.purpose-banner small,.mini-card,.review-line,.entry').forEach(el=>{
  if(el.closest('.hidden,nav,.bottom,.top-actions,.modal-actions,.section-read-row,.scan-actions')||el.matches('button,[role="button"]'))return;
  add(el.innerText);
 });
 root.querySelectorAll(".quick").forEach(card=>{const title=card.querySelector("strong")?.innerText;const detail=card.querySelector(".muted")?.innerText;if(title)add(detail?`${title}. ${detail}`:title)});
 root.querySelectorAll("input,textarea,select").forEach(el=>{
  if(isSensitiveReadField(el)||el.disabled||["hidden","button","submit","reset","file"].includes((el.type||"").toLowerCase()))return;
  const value=readableFieldValue(el);if(!value||value==="Not entered"||value==="not selected")return;add(`${fieldLabel(el)}. ${value}.`);
 });
 return parts.join(". ");
}
function bindReadButton(button){
 if(button.dataset.readBound)return;button.dataset.readBound="1";
 button.onclick=()=>{const field=$(button.dataset.readField),title=button.dataset.readTitle||fieldLabel(field);const text=isSensitiveReadField(field)?title:`${title}. ${readableFieldValue(field)}${button.dataset.readSuffix||""}`;speakText(text,currentLanguage(),button)};
}
function addReadButtons(){
 document.querySelectorAll(".field").forEach(group=>{const field=group.querySelector("input,textarea,select");if(!field||["hidden","button","submit","reset","file"].includes((field.type||"").toLowerCase()))return;let button=group.querySelector("[data-read-field]");if(!button){if(!field.id)return;button=document.createElement("button");button.type="button";button.className="btn soft field-read";button.textContent="🔊 Read field";button.dataset.readField=field.id;button.dataset.readTitle=fieldLabel(field);group.appendChild(button)}bindReadButton(button)});
 scheduleTranslationRefresh();
}
$("readScreen").onclick=e=>{const root=document.querySelector("dialog[open]")||document.querySelector(".screen.active")||document.querySelector("#auth:not(.hidden)");speakText(readableScreenText(root),currentLanguage(),e.currentTarget)};
$("readSummary").onclick=e=>speakText($("summaryText").innerText,currentLanguage(),e.currentTarget);
function quickActionsReadText(){
 const cards=[...document.querySelectorAll('[data-screen="home"] .quick-grid > .quick')];
 return cards.map(card=>{const title=card.querySelector("strong")?.innerText?.trim();const detail=card.querySelector(".muted")?.innerText?.trim();return title?(detail?`${title}. ${detail}.`:`${title}.`):""}).filter(Boolean).join(" ");
}
function healthOverviewReadText(){
 const lang=currentLanguage();
 const logLabel=translated(logs.length===1?"Log":"Logs",lang);
 const medLabel=translated(meds.length===1?"Medicine":"Medicines",lang);
 const daysLabel=translated("Days to visit",lang);
 const days=profile.visit?Math.max(0,Math.ceil((new Date(profile.visit+"T23:59:59")-new Date())/86400000)):translated("Not scheduled",lang);
 return `${logs.length} ${logLabel}. ${meds.length} ${medLabel}. ${days} ${daysLabel}.`;
}
const sectionReadTargets={readPurpose:"homePurpose",readDemoTour:"demoGuide",readWelcome:"homeWelcome",readRecentLogs:"recentLogs",readAllLogs:"allLogs",readPrivacyControls:"privacyControls",readAbout:"aboutContent"};
Object.entries(sectionReadTargets).forEach(([buttonId,target])=>{const button=$(buttonId);if(!button)return;button.onclick=e=>speakText(readableScreenText($(target)),currentLanguage(),e.currentTarget)});
$("readQuickActions")?.addEventListener("click",e=>speakText(quickActionsReadText(),currentLanguage(),e.currentTarget));
$("readStats")?.addEventListener("click",e=>speakText(healthOverviewReadText(),currentLanguage(),e.currentTarget));
document.querySelectorAll("[data-read-field]").forEach(bindReadButton);setTimeout(addReadButtons,0);

// Translate newly rendered interface text and make every modal dismissible by backdrop click.
const uiObserver=new MutationObserver(()=>scheduleTranslationRefresh());
uiObserver.observe(document.body,{subtree:true,childList:true,characterData:true});
document.querySelectorAll("dialog").forEach(dialog=>{
 dialog.addEventListener("click",event=>{const rect=dialog.getBoundingClientRect();const outside=event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom;if(outside){stopSpeaking();dialog.close()}});
 dialog.addEventListener("close",stopSpeaking);
 dialog.addEventListener("cancel",()=>stopSpeaking());
});

let voiceTarget=null,voiceStream=null,voiceTimer=null;
let voiceAudioContext=null,voiceSourceNode=null,voiceProcessorNode=null,voiceSilentGain=null;
let voicePcmChunks=[],voiceInputSampleRate=44100,voiceRecording=false;
function addMicButtons(){
 document.querySelectorAll('input:not([type="email"]):not([type="password"]):not([type="date"]):not([type="datetime-local"]):not([type="month"]):not([type="range"]):not([type="hidden"]),textarea').forEach(el=>{
  if(el.dataset.micReady||["scanResult","scanOriginal"].includes(el.id))return;el.dataset.micReady="1";const wrap=document.createElement("div");wrap.className="input-with-mic";el.parentNode.insertBefore(wrap,el);wrap.appendChild(el);
  const b=document.createElement("button");b.type="button";b.className="mic-btn";b.textContent="🎤";b.setAttribute("aria-label","Voice input");b.onclick=()=>{voiceTarget=el;$("voiceLanguage").value=(LANGS[currentLanguage()]||LANGS.en).locale;$("voiceStatus").textContent="Press Start Recording, speak clearly, then press Stop & Convert.";$("startVoice").textContent="Start Recording";$("voiceDialog").showModal()};wrap.appendChild(b);
 });
}
function clearVoiceTimer(){if(voiceTimer){clearTimeout(voiceTimer);voiceTimer=null}}
function stopVoiceTracks(){if(voiceStream){voiceStream.getTracks().forEach(t=>t.stop());voiceStream=null}}
async function releaseVoiceAudio(){
 clearVoiceTimer();voiceRecording=false;
 try{voiceProcessorNode?.disconnect()}catch{}
 try{voiceSourceNode?.disconnect()}catch{}
 try{voiceSilentGain?.disconnect()}catch{}
 voiceProcessorNode=null;voiceSourceNode=null;voiceSilentGain=null;
 stopVoiceTracks();
 if(voiceAudioContext){const ctx=voiceAudioContext;voiceAudioContext=null;try{await ctx.close()}catch{}}
}
$("closeVoice").onclick=async()=>{await releaseVoiceAudio();$("voiceDialog").close()};
function mergeFloat32Chunks(chunks){
 const total=chunks.reduce((sum,chunk)=>sum+chunk.length,0);const merged=new Float32Array(total);let offset=0;
 for(const chunk of chunks){merged.set(chunk,offset);offset+=chunk.length}return merged;
}
function resampleMono(input,inputRate,outputRate=16000){
 if(!input.length)return new Float32Array(0);if(inputRate===outputRate)return input;
 const ratio=inputRate/outputRate;const outLength=Math.max(1,Math.round(input.length/ratio));const output=new Float32Array(outLength);
 for(let i=0;i<outLength;i++){const position=i*ratio;const left=Math.floor(position);const right=Math.min(left+1,input.length-1);const fraction=position-left;output[i]=input[left]*(1-fraction)+input[right]*fraction}
 return output;
}
function wavBase64FromPcm(input,inputRate){
 const samples=resampleMono(input,inputRate,16000);const ab=new ArrayBuffer(44+samples.length*2),view=new DataView(ab);
 const write=(offset,text)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))};
 write(0,"RIFF");view.setUint32(4,36+samples.length*2,true);write(8,"WAVE");write(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,16000,true);view.setUint32(28,32000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,samples.length*2,true);
 let offset=44;for(const sample of samples){const value=Math.max(-1,Math.min(1,sample));view.setInt16(offset,value<0?value*0x8000:value*0x7fff,true);offset+=2}
 const bytes=new Uint8Array(ab);let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary);
}
async function transcribePcmRecording(samples,inputRate,languageCode){
 const audio=wavBase64FromPcm(samples,inputRate);
 const response=await fetch("/api/transcribe",{
  method:"POST",
  credentials:"same-origin",
  headers:{
   "Content-Type":"application/json",
   "X-CSRFToken":cookie("csrftoken")
  },
  body:JSON.stringify({audio,languageCode})
 });
 const responseText=await response.text();
 let data={};
 try{data=responseText?JSON.parse(responseText):{}}catch{}
 if(!response.ok){
  if(response.status===403)throw new Error("Security check failed. Refresh the page and try again.");
  throw new Error(data.error||(`Speech conversion failed (HTTP ${response.status}).`));
 }
 if(!data.transcript)throw new Error("The speech service returned no text. Please speak clearly and try again.");
 return data;
}
async function finishVoiceRecording(){
 const chunks=voicePcmChunks;voicePcmChunks=[];const inputRate=voiceInputSampleRate;await releaseVoiceAudio();$("voiceStatus").textContent="Converting speech to text…";
 try{
  const samples=mergeFloat32Chunks(chunks);if(samples.length<inputRate*0.25)throw new Error("The recording was too short. Speak for at least one second.");
  const data=await transcribePcmRecording(samples,inputRate,$("voiceLanguage").value);const source=$("voiceLanguage").value.split("-")[0],english=source==="en"?data.transcript:await translateText(data.transcript,"en",source);
  if(voiceTarget){voiceTarget.value=(voiceTarget.value?voiceTarget.value+" ":"")+english;voiceTarget.dispatchEvent(new Event("input",{bubbles:true}))}
  $("voiceStatus").textContent="Added English text: "+english;$("startVoice").textContent="Start Recording";setTimeout(()=>{if($("voiceDialog").open)$("voiceDialog").close()},350);
 }catch(err){$("voiceStatus").textContent="Voice error: "+(err.message||"Speech conversion failed.");$("startVoice").textContent="Try Again"}
 finally{$("startVoice").disabled=false}
}
$("startVoice").onclick=async()=>{
 if(voiceRecording){$("startVoice").disabled=true;$("startVoice").textContent="Processing…";await finishVoiceRecording();return}
 if(!navigator.mediaDevices?.getUserMedia){$("voiceStatus").textContent="Voice recording is not supported by this browser. Update the browser or type the text.";return}
 try{
  voiceStream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)throw new Error("Audio recording is unavailable on this device.");
  voiceAudioContext=new Ctx();await voiceAudioContext.resume();voiceInputSampleRate=voiceAudioContext.sampleRate;voicePcmChunks=[];
  voiceSourceNode=voiceAudioContext.createMediaStreamSource(voiceStream);voiceProcessorNode=voiceAudioContext.createScriptProcessor(4096,1,1);voiceSilentGain=voiceAudioContext.createGain();voiceSilentGain.gain.value=0;
  voiceProcessorNode.onaudioprocess=event=>{if(!voiceRecording)return;const channel=event.inputBuffer.getChannelData(0);voicePcmChunks.push(new Float32Array(channel))};
  voiceSourceNode.connect(voiceProcessorNode);voiceProcessorNode.connect(voiceSilentGain);voiceSilentGain.connect(voiceAudioContext.destination);voiceRecording=true;
  $("voiceStatus").textContent="Recording… Speak now. Press Stop & Convert when finished.";$("startVoice").textContent="Stop & Convert";
  voiceTimer=setTimeout(()=>{if(voiceRecording)finishVoiceRecording()},15000);
 }catch(err){await releaseVoiceAudio();$("startVoice").disabled=false;$("startVoice").textContent="Try Again";$("voiceStatus").textContent=err.name==="NotAllowedError"?"Microphone permission was denied. Allow microphone access and try again.":"Could not start microphone: "+(err.message||"Unknown error")}
};

let selectedScanImageBase64="";
const scannerFile=$("scannerFile"),scannerPreview=$("scannerPreview");
function resetScannerCapture(){selectedScanImageBase64="";scannerFile.value="";scannerPreview.removeAttribute("src");scannerPreview.classList.add("hidden");$("translateScan").disabled=true;$("scanOriginal").value="";$("scanResult").value=""}
function openScannerCamera(){
 scannerFile.value="";
 $("scanStatus").textContent="Opening your camera…";
 scannerFile.click();
}
$("scanMedication").onclick=()=>{$("scanTargetLanguage").value=currentLanguage();resetScannerCapture();openScannerCamera()};
$("retakeScan").onclick=()=>{selectedScanImageBase64="";scannerPreview.removeAttribute("src");scannerPreview.classList.add("hidden");$("translateScan").disabled=true;$("scanOriginal").value="";$("scanResult").value="";openScannerCamera()};
scannerFile.onchange=()=>{
 const file=scannerFile.files?.[0];if(!file)return;
 const reader=new FileReader();reader.onload=()=>{const dataUrl=String(reader.result||"");selectedScanImageBase64=dataUrl.split(",")[1]||"";scannerPreview.src=dataUrl;scannerPreview.classList.remove("hidden");$("translateScan").disabled=!selectedScanImageBase64;$("scanStatus").textContent="Photo ready. Choose the languages, then press Translate.";$("scannerDialog").showModal();scheduleTranslationRefresh()};reader.onerror=()=>{$("scanStatus").textContent="The photo could not be opened. Please try again."};reader.readAsDataURL(file)
};
async function visionOcr(image,languageHint){
 const data=await api("/api/vision",{method:"POST",data:{image,languageHint}});return data.text;
}
async function translateReviewedScan(){
 const original=$("scanOriginal").value.trim();if(!original){$("scanStatus").textContent="No detected text to translate.";return}
 const map={eng:"en",spa:"es",fra:"fr",tam:"ta",chi_sim:"zh",ara:"ar",hin:"hi",tel:"te",por:"pt",vie:"vi",mal:"ml"},source=map[$("ocrLanguage").value],target=$("scanTargetLanguage").value;$("scanStatus").textContent="Translating label…";
 try{$("scanResult").value=source===target?original:await translateText(original,target,source);$("scanStatus").textContent="Translation complete. Verify names, dosage, and warnings carefully."}catch(err){$("scanStatus").textContent="Translation error: "+err.message}
}
$("translateScan").onclick=async()=>{
 if(!selectedScanImageBase64){$("scanStatus").textContent="Take a picture first.";return}
 const button=$("translateScan");button.disabled=true;$("scanStatus").textContent="Reading the label with Google Vision…";
 try{const map={eng:"en",spa:"es",fra:"fr",tam:"ta",chi_sim:"zh",ara:"ar",hin:"hi",tel:"te",por:"pt",vie:"vi",mal:"ml"};const original=(await visionOcr(selectedScanImageBase64,map[$("ocrLanguage").value])).trim();if(!original)throw new Error("No readable text found. Take another clear photo with the label straight and without glare.");$("scanOriginal").value=original;await translateReviewedScan()}
 catch(err){$("scanStatus").textContent="Scanner error: "+err.message}
 finally{button.disabled=false}
};
$("closeScanner").onclick=()=>{$("scannerDialog").close()};$("useScan").onclick=()=>{if($("scanResult").value.trim())$("medLabelNotes").value=$("scanResult").value.trim();$("scannerDialog").close();$("medDialog").showModal()};


let checkinStep=1;
function setCheckinStep(n){checkinStep=n;[1,2,3].forEach(i=>{$("checkinStep"+i).classList.toggle("hidden",i!==n);$("prog"+i).classList.toggle("on",i<=n)});$("backCheckin").classList.toggle("hidden",n===1);$("nextCheckin").classList.toggle("hidden",n===3);$("saveCheckin").classList.toggle("hidden",n!==3);if(n===3){$("checkinReview").innerHTML=`<div class="review-line"><b>Symptom</b>${esc($("ciSymptom").value)}</div><div class="review-line"><b>Description</b>${esc($("ciDescription").value||"Not entered")}</div><div class="review-line"><b>Started</b>${esc(new Date($("ciStart").value).toLocaleString())}</div><div class="review-line"><b>Severity</b>${esc($("ciSeverity").value)}/10</div><div class="review-line"><b>Better or worse</b>${esc($("ciTriggers").value||"Not entered")}</div><div class="review-line"><b>Medication or action</b>${esc($("ciMedication").value||"Not entered")}</div>`}}
function startCheckin(){$("checkinForm").reset();$("ciStart").value=nowLocal();$("ciSeverity").value=5;$("ciSeverityLabel").textContent="5";setCheckinStep(1);$("checkinDialog").showModal()}
$("startCheckin")?.addEventListener("click",startCheckin);
$("visitRecord")?.addEventListener("click",startCheckin);
$("visitPrepare")?.addEventListener("click",()=>show("summary"));
$("visitTimeline")?.addEventListener("click",()=>show("logs"));
$("visitMeds")?.addEventListener("click",()=>show("medications"));
$("ciSeverity").oninput=e=>$("ciSeverityLabel").textContent=e.target.value;
$("cancelCheckin").onclick=()=>$("checkinDialog").close();$("backCheckin").onclick=()=>setCheckinStep(Math.max(1,checkinStep-1));
$("nextCheckin").onclick=()=>{if(checkinStep===1&&(!$('ciSymptom').value.trim()||!$('ciStart').value)){alert("Please enter the main concern and start time.");return}setCheckinStep(checkinStep+1)};
$("checkinForm").onsubmit=async e=>{e.preventDefault();const data={symptom:$("ciSymptom").value.trim(),description:$("ciDescription").value.trim(),severity:+$("ciSeverity").value,time:$("ciStart").value,activity:"Quick health check-in",triggers:$("ciTriggers").value.trim(),medication:$("ciMedication").value.trim()};if(demoMode){logs.unshift({id:"demo"+Date.now(),...data});render()}else{const saved=await api("/api/logs",{method:"POST",data});logs.unshift(saved);render()}$("checkinDialog").close();show("logs")};
$("exportData").onclick=async()=>{const payload=demoMode?{exportedAt:new Date().toISOString(),profile,logs,medications:meds}:await api("/api/export");const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="patient-pilot-data.json";a.click();URL.revokeObjectURL(a.href)};
$("clearLogs").onclick=async()=>{if(!confirm("Delete all health logs? This cannot be undone."))return;if(demoMode){logs=[];render();return}await api("/api/logs",{method:"DELETE"});logs=[];render()};
$("deleteAccount").onclick=async()=>{if(!confirm("Delete your account and health data? This cannot be undone."))return;if(demoMode){demoMode=false;currentUser=null;$("app").classList.add("hidden");$("auth").classList.remove("hidden");return}await api("/api/delete-account",{method:"DELETE"});await loadSession()};

const savedLanguage=localStorage.getItem("patientPilotLanguage")||"en";applyLanguage(LANGS[savedLanguage]&&Array.from($("uiLanguage").options).some(o=>o.value===savedLanguage)?savedLanguage:"en");setTimeout(addMicButtons,0);


if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/static/core/sw.js').catch(console.warn);
  });
}

loadSession().catch(console.error);


