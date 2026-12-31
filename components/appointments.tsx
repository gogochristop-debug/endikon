"use client";
import {useEffect,useRef,useState, type FormEvent} from "react";
import Link from "next/link";
import {CalendarDays, Clock3, MapPin, Video, Phone, CheckCircle2, ShieldCheck} from "lucide-react";
import {appointmentStates,appointmentTransitions,localDateTime,validSlot,isContactState, type ContactChannel, type AppointmentMode,type AppointmentRow,type AppointmentState} from "@/lib/appointments";
import type {Lang} from "@/lib/content";
import {AppointmentCalendar} from "./appointment-calendar";
import {hourlySlots} from "@/lib/appointment-calendar";

const modeNames={el:{office:"Δια ζώσης",online:"Διαδικτυακά",phone:"Τηλεφωνικά"},en:{office:"In person",online:"Online",phone:"Telephone"}};
const stateNames={el:{requested:"Νέα αιτήματα",confirmed:"Επιβεβαιωμένα",declined:"Απορριφθέντα",cancelled:"Ακυρωμένα",completed:"Ολοκληρωμένα"},en:{requested:"New requests",confirmed:"Confirmed",declined:"Declined",cancelled:"Cancelled",completed:"Completed"}};
const modeIcons={office:MapPin,online:Video,phone:Phone};

export function AppointmentBooking({lang}:{lang:Lang;initialMode?:AppointmentMode}) {
  const el=lang==="el";
  const [enabled,setEnabled]=useState(false),[checked,setChecked]=useState(false),[available,setAvailable]=useState<string[]>([]),[error,setError]=useState(false);
  const [date,setDate]=useState(""),[time,setTime]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[refresh,setRefresh]=useState(0);
  const requestId=useRef<string|null>(null);
  useEffect(()=>{
    const c=new AbortController();
    fetch("/api/appointments?"+new URLSearchParams(date?{date}:{}),{cache:"no-store",signal:c.signal}).then(async r=>{
      if(!r.ok)throw Error();const p=await r.json();if(c.signal.aborted)return;
      setEnabled(p.enabled===true);setAvailable(Array.isArray(p.slots)?p.slots.filter((v:unknown)=>typeof v==="string"&&hourlySlots.includes(v)):[]);setError(false);
    }).catch(()=>{if(!c.signal.aborted)setError(true);}).finally(()=>{if(!c.signal.aborted)setChecked(true);});
    return ()=>c.abort();
  },[date,refresh]);
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search),ref=params.get("reference");
    if(!ref||!params.has("payment"))return;
    const c=new AbortController();
    fetch("/api/appointments?"+new URLSearchParams({reference:ref}),{cache:"no-store",signal:c.signal}).then(async r=>{
      if(!r.ok)throw Error();const p=await r.json();if(c.signal.aborted)return;
      setNotice(p.paymentState==="paid"?(el?"Η δοκιμαστική πληρωμή επαληθεύτηκε. Δεν δημιουργήθηκε πραγματικό ραντεβού Teams.":"Test payment verified. No real Teams appointment was created."):p.paymentState==="expired"?(el?"Η δοκιμαστική δέσμευση έληξε.":"The test hold expired."):(el?"Η πληρωμή δεν έχει επιβεβαιωθεί. Ανανεώστε τη σελίδα για έλεγχο.":"Payment not confirmed. Refresh to check."));
    }).catch(()=>{if(!c.signal.aborted)setNotice(el?"Δεν επιβεβαιώθηκε δοκιμαστική πληρωμή.":"Test payment was not verified.");});
    return ()=>c.abort();
  },[el]);
  const slots=date?(enabled?available:hourlySlots.filter(t=>t>="09:00"&&t<"19:00"&&validSlot(date,t,new Date()))):[];
  function selectDate(next:string){if(next===date)return;requestId.current=null;setNotice("");setChecked(false);setAvailable([]);setTime("");setDate(next);}
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy||!checked||error||!slots.includes(time))return;
    if(!enabled){setNotice(el?"Προεπισκόπηση μόνο. Δεν έγινε πληρωμή ή κράτηση.":"Preview only. No payment or booking was made.");return;}
    requestId.current??=crypto.randomUUID();setBusy(true);setNotice("");
    try{
      const r=await fetch("/api/appointments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId:requestId.current,date,time,lang})});
      if(r.status===409){setNotice(el?"Η ώρα δεν είναι διαθέσιμη.":"This slot is unavailable.");setTime("");requestId.current=null;setChecked(false);setRefresh(x=>x+1);return;}
      if(!r.ok)throw Error();const p=await r.json();
      if(p.checkoutUrl){const u=new URL(p.checkoutUrl);if(u.protocol!=="https:"||u.hostname!=="checkout.stripe.com"||u.username||u.password)throw Error();window.location.assign(u.href);return;}
      setNotice(p.paymentState==="paid"?(el?"Η δοκιμαστική πληρωμή επαληθεύτηκε.":"Test payment verified."):(el?"Αναμένεται επιβεβαίωση δοκιμής.":"Awaiting test confirmation."));
    }catch{setNotice(el?"Η δοκιμή δεν επιβεβαιώθηκε. Επαναλάβετε την ίδια επιλογή, χωρίς πραγματικά στοιχεία.":"Test not confirmed. Retry the same selection without real details.");}
    finally{setBusy(false);}
  }
  return <section className="section page-section booking-section">
    <div><span className="eyebrow">{el?"ΨΗΦΙΑΚΗ ΝΟΜΙΚΗ ΣΥΜΒΟΥΛΗ":"ONLINE LEGAL CONSULTATION"}</span><h1>{el?"Νομική συμβουλή μέσω Microsoft Teams":"Legal consultation via Microsoft Teams"}</h1>
      <p className="lead">{el?"Επιλέξτε ημέρα και ώρα για ατομική διαδικτυακή συνάντηση 60 λεπτών, από τον χώρο σας.":"Choose a date and time for a private 60-minute online meeting, wherever you are."}</p>
      <div className="booking-info"><Video/><p>Microsoft Teams · 60 {el?"λεπτά":"minutes"} · <strong>40 €</strong></p></div>
      <div className="booking-info"><CalendarDays/><p>{el?"09:00–19:00, ώρα Ελλάδας. Η κράτηση οριστικοποιείται μόνο μετά την επιβεβαίωση της πληρωμής.":"09:00–19:00, Greece time. Booking is confirmed only after verified payment."}</p></div>
      <div className="booking-info"><ShieldCheck/><p>{el?"Δοκιμαστική λειτουργία. Μην εισάγετε πραγματικά προσωπικά στοιχεία ή πραγματική κάρτα.":"Test mode. Do not enter real personal data or card details."}</p></div>
      <Link className="text-link" href={`/${lang}/contact`}>{el?"Επικοινωνία με το γραφείο":"Contact the office"}</Link>
    </div>
    <form className="booking-panel" onSubmit={submit}>
      <div className="booking-banner" role="status">{!checked?(el?"Έλεγχος διαθεσιμότητας…":"Checking availability…"):error?(el?"Αδυναμία ελέγχου":"Availability unavailable"):enabled?(el?"Stripe TEST · Χωρίς πραγματική χρέωση":"Stripe TEST · No real charge"):(el?"Προεπισκόπηση · Χωρίς πραγματικές κρατήσεις":"Preview · No real bookings")}</div>
      <fieldset disabled={busy}><legend>{el?"Επιλέξτε ημερομηνία και ώρα":"Choose a date and time"}</legend>
        <AppointmentCalendar lang={lang} date={date} onSelect={selectDate} disabled={busy}/>
        {date&&<div className="calendar-times"><div className="calendar-time-heading"><strong>{el?"Ώρα Ελλάδας":"Greece time"}</strong><span>60 {el?"λεπτά":"min"}</span></div>
          {!checked?<p role="status">{el?"Έλεγχος ωρών…":"Checking times…"}</p>:error?<p role="status">{el?"Δεν φορτώθηκαν οι ώρες.":"Times could not be loaded."}</p>:slots.length===0?<p className="booking-muted">{el?"Δεν υπάρχουν διαθέσιμες ώρες.":"No available times."}</p>:<div className="calendar-slot-grid" role="group" aria-label={el?"Επιλογή ώρας":"Choose time"}>{slots.map(t=><button type="button" key={t} aria-pressed={time===t} className={time===t?"calendar-slot selected":"calendar-slot"} disabled={busy} onClick={()=>{if(time!==t){requestId.current=null;setNotice("");setTime(t);}}}>{t}</button>)}</div>}
          {!enabled&&checked&&!error&&<p className="booking-muted">{el?"Ενδεικτικές ώρες, όχι πραγματική διαθεσιμότητα.":"Sample times, not real availability."}</p>}
        </div>}
      </fieldset>
      <div className="booking-info"><strong>{el?"Νομική συμβουλή":"Legal consultation"} · 60 min · 40 €</strong></div>
      <button className="button" type="submit" disabled={!checked||error||busy||!slots.includes(time)}>{enabled?(el?"Δοκιμαστική πληρωμή · 40 €":"Test payment · €40"):(el?"Προεπισκόπηση κράτησης · 40 €":"Preview booking · €40")} <CalendarDays size={18}/></button>
      {notice&&<p className="booking-result" role="status">{notice}</p>}
    </form>
  </section>;
}

const samples:AppointmentRow[]=[
  {id:"demo-1",name:"Demo Client A",email:"sample-a@example.invalid",phone:null,mode:"office",date:"2030-01-14",time:"10:00",status:"requested",created_at:"2030-01-01"},
  {id:"demo-2",name:"Demo Client B",email:"sample-b@example.invalid",phone:null,mode:"online",date:"2030-01-14",time:"10:00",status:"requested",created_at:"2030-01-01"},
  {id:"demo-3",name:"Demo Client C",email:null,phone:"0000000000",mode:"phone",date:"2030-01-14",time:"12:00",status:"confirmed",created_at:"2030-01-01"},
];

export function SecretaryWorkspace({lang}:{lang:Lang}) {
  const el=lang==="el";
  const [mode,setMode]=useState<"demo"|"live">("demo");
  const [demoRows,setDemoRows]=useState(samples),[rows,setRows]=useState<AppointmentRow[]>([]);
  const [status,setStatus]=useState<AppointmentState>("requested"),[offset,setOffset]=useState(0),[more,setMore]=useState(false);
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const generation=useRef(0);
  const visible=mode==="demo"?demoRows.filter(r=>r.status===status):rows;
  async function load(nextStatus:AppointmentState,nextOffset:number,epoch:number) {
    setBusy(true);setRows([]);setMore(false);
    try {
      const res=await fetch("/api/secretary/appointments?"+new URLSearchParams({status:nextStatus,offset:String(nextOffset)}),{cache:"no-store",credentials:"same-origin"});
      if(!res.ok)throw Error();const p=await res.json();if(!Array.isArray(p.appointments))throw Error();
      if(epoch===generation.current){setRows(p.appointments);setMore(p.hasMore===true);setNotice("");}
    } catch {if(epoch===generation.current)setNotice(el?"Η ασφαλής σύνδεση δεν είναι διαθέσιμη. Δεν φορτώθηκαν πραγματικά στοιχεία.":"Secure access is unavailable. No real records were loaded.");}
    finally {if(epoch===generation.current)setBusy(false);}
  }
  function changeFilter(s:AppointmentState,o=0) {
    setStatus(s);setOffset(o);setNotice("");const epoch=++generation.current;
    if(mode==="live")void load(s,o,epoch);
  }
  function switchMode(next:"demo"|"live") {
    const epoch=++generation.current;setMode(next);setStatus("requested");setOffset(0);setRows([]);setNotice("");setMore(false);setBusy(false);
    if(next==="live")void load("requested",0,epoch);
  }
  async function change(row:AppointmentRow,to:AppointmentState) {
    if(busy)return;
    if(mode==="demo"){
      if(to==="confirmed"&&demoRows.some(r=>r.id!==row.id&&r.date===row.date&&r.time===row.time&&["confirmed","completed"].includes(r.status))){
        setNotice(el?"Η ώρα έχει ήδη επιβεβαιωθεί για άλλο δοκιμαστικό ραντεβού.":"This slot is already confirmed for another sample appointment.");return;
      }
      setDemoRows(prev=>prev.map(r=>r.id===row.id?{...r,status:to,contacted_at:null,contact_channel:null}:r));
      setNotice(el?"Η δοκιμαστική κατάσταση άλλαξε. Δεν έγινε αποστολή ειδοποίησης.":"Sample status updated. No notification was sent.");return;
    }
    const epoch=generation.current;setBusy(true);
    try {
      const res=await fetch("/api/secretary/appointments",{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,from:row.status,to})});
      if(epoch!==generation.current)return;
      if(res.status===409){setNotice(el?"Η κατάσταση ή η ώρα δεν είναι πλέον διαθέσιμη. Ανανέωσε τη λίστα.":"The status or slot is no longer available. Refresh the list.");return;}
      if(!res.ok)throw Error();
      setRows(prev=>prev.filter(r=>r.id!==row.id));
      setNotice(el?"Η κατάσταση ενημερώθηκε. Επικοινώνησε με τον πελάτη για επιβεβαίωση.":"Status updated. Contact the client to confirm.");
    }catch{if(epoch===generation.current)setNotice(el?"Η ενημέρωση δεν επιβεβαιώθηκε.":"Update not confirmed.");}
    finally{if(epoch===generation.current)setBusy(false);}
  }
  async function recordContact(row:AppointmentRow,channel:ContactChannel) {
    if(busy||!isContactState(row.status)||row.contacted_at||!(channel==="email"?row.email:row.phone))return;
    if(!window.confirm(el?"Επιβεβαιώνεις ότι ενημέρωσες ήδη τον πελάτη; Αυτή η ενέργεια δεν στέλνει μήνυμα.":"Confirm that you have already contacted the client. This action does not send a message."))return;
    if(mode==="demo"){
      setDemoRows(prev=>prev.map(r=>r.id===row.id&&r.status===row.status?{...r,contacted_at:new Date().toISOString(),contact_channel:channel}:r));
      setNotice(el?"Δοκιμαστική καταγραφή ενημέρωσης. Δεν στάλθηκε μήνυμα.":"Sample contact recorded. No message was sent.");return;
    }
    const epoch=generation.current;setBusy(true);setNotice("");
    try{
      const res=await fetch("/api/secretary/appointments/contact",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,status:row.status,channel})});
      if(epoch!==generation.current)return;
      if(res.status===409){setNotice(el?"Η κατάσταση άλλαξε. Ανανέωσε τη λίστα.":"The status changed. Refresh the list.");return;}
      if(!res.ok)throw Error();
      const p=await res.json();
      if(epoch!==generation.current)return;
      setRows(prev=>prev.map(r=>r.id===row.id&&r.status===row.status?{...r,contacted_at:p.contacted_at,contact_channel:p.contact_channel}:r));
      setNotice(el?"Καταγράφηκε η χειροκίνητη ενημέρωση. Δεν στάλθηκε αυτόματο μήνυμα.":"Manual contact recorded. No automatic message sent.");
    }catch{if(epoch===generation.current)setNotice(el?"Η καταγραφή ενημέρωσης δεν επιβεβαιώθηκε.":"Contact recording was not confirmed.");}
    finally{if(epoch===generation.current)setBusy(false);}
  }
  const actionLabels={requested:"",confirmed:el?"Επιβεβαίωση":"Confirm",declined:el?"Απόρριψη":"Decline",cancelled:el?"Ακύρωση":"Cancel",completed:el?"Ολοκλήρωση":"Complete"};
  return <section className="section page-section secretary-section">
    <div className="secretary-head"><div><span className="eyebrow">ENDIKON / {el?"ΓΡΑΜΜΑΤΕΙΑ":"SECRETARY"}</span><h1>{el?"Πίνακας γραμματείας":"Secretary dashboard"}</h1><p className="lead">{el?"Αιτήματα ραντεβού και πρόγραμμα συναντήσεων.":"Appointment requests and meeting schedule."}</p></div><Link className="button secondary" href={`/${lang}/appointments`}>{el?"Σελίδα ραντεβού":"Booking page"}</Link></div>
    <div className="booking-banner"><ShieldCheck size={18}/>{mode==="demo"?(el?"Εικονικά δεδομένα · Οι αλλαγές δεν αποθηκεύονται.":"Fictional records · Changes are not persisted."):(el?"Πραγματικά δεδομένα μόνο με εξουσιοδότηση γραμματείας.":"Real records only with secretary authorisation.")}</div>
    <div className="secretary-controls"><button type="button" className={mode==="demo"?"button":"button secondary"} onClick={()=>switchMode("demo")}>{el?"Δοκιμή":"Demo"}</button><button type="button" className={mode==="live"?"button":"button secondary"} onClick={()=>switchMode("live")}>{el?"Ασφαλής σύνδεση":"Secure access"}</button></div>
    <div className="secretary-tabs" aria-label={el?"Κατάσταση ραντεβού":"Appointment status"}>
      {appointmentStates.map(s=><button type="button" aria-pressed={status===s} className={status===s?"active":""} key={s} onClick={()=>changeFilter(s)}>{stateNames[lang][s]}{mode==="demo"&&<span>{demoRows.filter(r=>r.status===s).length}</span>}</button>)}
    </div>
    <div className="secretary-list">
      <div className="secretary-list-head"><h2>{stateNames[lang][status]}</h2>{mode==="live"&&<button className="button secondary" type="button" disabled={busy} onClick={()=>changeFilter(status,offset)}>{el?"Ανανέωση":"Refresh"}</button>}</div>
      {busy&&<p role="status">{el?"Φόρτωση…":"Loading…"}</p>}
      {!busy&&visible.length===0&&<p className="booking-muted">{el?"Δεν εμφανίζονται ραντεβού σε αυτή την κατάσταση.":"No appointments displayed for this status."}</p>}
      {visible.map(r=>{const Icon=modeIcons[r.mode];return <article className="secretary-row" key={r.id}>
        <div><h3>{r.name}</h3><span className="secretary-mode"><Icon size={16}/>{modeNames[lang][r.mode]}</span><p className="booking-muted">{r.email||""}{r.email&&r.phone?" · ":""}{r.phone||""}</p></div>
        <div className="secretary-date"><CalendarDays size={18}/>{r.date}<Clock3 size={18}/>{r.time}{r.duration_minutes&&<span className="booking-muted">{r.duration_minutes} {el?"λεπτά":"min"}</span>}</div>
        <div className="secretary-actions">{appointmentTransitions[r.status].map(to=><button className={to==="confirmed"?"button":"button secondary"} type="button" key={to} disabled={busy||(mode==="live"&&to==="confirmed"&&(r.date+"T"+r.time<=localDateTime(new Date()).date+"T"+localDateTime(new Date()).time))} onClick={()=>void change(r,to)}>{to==="confirmed"&&<CheckCircle2 size={16}/>} {actionLabels[to]}</button>)}</div>
        {isContactState(r.status)&&<div className="secretary-contact"><strong>{r.contacted_at?(el?"Ενημερώθηκε χειροκίνητα":"Manually contacted"):(el?"Εκκρεμεί ενημέρωση πελάτη":"Client contact pending")}</strong>{r.contacted_at?<p className="booking-muted">{r.contact_channel==="email"?"Email":(el?"Τηλέφωνο":"Phone")} · {new Intl.DateTimeFormat(el?"el-GR":"en-GB",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Athens"}).format(new Date(r.contacted_at))}</p>:<><p className="booking-muted">{el?"Καταχώρισε μόνο αφού επικοινωνήσεις με τον πελάτη.":"Record only after contacting the client."}</p><div className="secretary-actions">{r.email&&<button type="button" className="button secondary" disabled={busy} onClick={()=>void recordContact(r,"email")}>{el?"Ενημέρωσα με email":"Contacted by email"}</button>}{r.phone&&<button type="button" className="button secondary" disabled={busy} onClick={()=>void recordContact(r,"phone")}>{el?"Ενημέρωσα τηλεφωνικά":"Contacted by phone"}</button>}</div></>}</div>}
      </article>;})}
      {mode==="live"&&<div className="secretary-controls"><button className="button secondary" type="button" disabled={busy||offset===0} onClick={()=>changeFilter(status,Math.max(0,offset-25))}>{el?"Προηγούμενα":"Previous"}</button><button className="button secondary" type="button" disabled={busy||!more} onClick={()=>changeFilter(status,offset+25)}>{el?"Επόμενα":"Next"}</button></div>}
      {notice&&<p className="booking-result" role="status">{notice}</p>}
    </div>
    <p className="booking-muted">{el?"Η επιβεβαίωση καταγράφεται εσωτερικά. Email, WhatsApp, Messenger και σύνδεσμοι τηλεδιάσκεψης δεν αποστέλλονται αυτόματα ακόμη.":"Confirmation is recorded internally. Email, WhatsApp, Messenger and video call links are not sent automatically yet."}</p>
  </section>;
}
