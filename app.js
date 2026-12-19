const services=[["Alongamento mold F1",100],["Alongamento modo russo",120],["Banho de gel",70],["Blindagem (mão)",50],["Blindagem (pé)",40],["Manutenção",75],["Manutenção + blindagem pé",110],["Manutenção + pedicure",90],["Manicure",20],["Pedicure",20],["Reposição de unhas quebradas",5]];
const money=n=>n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
document.querySelector("#priceList").innerHTML=services.map(([n,p])=>`<div class="price-item"><span>${n}</span><b>${money(p)}</b></div>`).join("");
document.querySelector("#serviceSelect").innerHTML='<option value="">Selecione um serviço</option>'+services.map(([n,p])=>`<option>${n} — ${money(p)}</option>`).join("");
document.querySelector("#year").textContent=new Date().getFullYear();
const dateInput=document.querySelector("#dateInput"), slots=document.querySelector("#slots"), timeInput=document.querySelector("#timeInput"), form=document.querySelector("#bookingForm"), msg=document.querySelector("#formMessage");
const configured=window.SUPABASE_URL?.startsWith("https://")&&window.SUPABASE_ANON_KEY?.length>20&&!window.SUPABASE_URL.includes("COLE_");
const db=configured?window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY):null;
const pad=n=>String(n).padStart(2,"0");
function times(){let a=[];for(let m=8*60;m+40<=22*60;m+=40)a.push(`${pad(Math.floor(m/60))}:${pad(m%60)}`);return a}
dateInput.min=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
dateInput.addEventListener("change",loadSlots);
async function loadSlots(){timeInput.value="";slots.innerHTML="";const date=dateInput.value;if(!date)return;const d=new Date(date+"T12:00:00");if(d.getDay()===0){slots.innerHTML='<span class="muted">Domingo: não há atendimento.</span>';return}
let occupied=[];if(db){const {data,error}=await db.rpc("get_busy_slots",{p_date:date});if(error){msg.textContent="Não foi possível consultar a agenda. Tente novamente.";return}occupied=(data||[]).map(x=>x.start_time.slice(0,5))}
times().forEach(t=>{const b=document.createElement("button");b.type="button";b.className="slot";b.textContent=t;b.disabled=occupied.includes(t);b.title=b.disabled?"Horário indisponível":"";b.onclick=()=>{document.querySelectorAll(".slot").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");timeInput.value=t};slots.append(b)});document.querySelector("#slotHint").textContent=occupied.length+" horário(s) reservado(s)"}
form.addEventListener("submit",async e=>{e.preventDefault();if(!timeInput.value){msg.textContent="Selecione um horário disponível.";return}if(!db){msg.textContent="Site em modo de demonstração. Para confirmar reservas reais, configure o Supabase conforme o LEIA-ME.";return}
const f=new FormData(form),[service,price]=String(f.get("service")).split(" — ");const payload={customer_name:f.get("name"),phone:f.get("phone"),service,price:Number(price.replace(/[^\d,]/g,"").replace(",",".")),appointment_date:f.get("date"),start_time:timeInput.value,status:"confirmed"};
const {error}=await db.from("appointments").insert(payload);if(error){msg.textContent= error.code==="23505"?"Esse horário acabou de ser reservado. Escolha outro.":"Não foi possível concluir. Atualize os horários e tente novamente.";await loadSlots();return}
msg.textContent="Agendamento confirmado! Obrigada por escolher Raissa Janielly.";form.reset();slots.innerHTML='<span class="muted">Agendamento realizado.</span>'});
