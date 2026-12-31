"use client";
import {useState} from "react";
import Link from "next/link";
import {ArrowRight, CalendarDays, FileText, FolderOpen, LaptopMinimal, ShieldCheck, Video} from "lucide-react";
import {services, type Lang} from "@/lib/content";

type Goal = "new" | "appointment" | "existing";
export function DigitalStart({lang}:{lang:Lang}) {
  const el=lang==="el";
  const [goal,setGoal]=useState<Goal>("new");
  const [service,setService]=useState("");
  const href=(path:string)=>"/"+lang+"/"+path;
  const goals=[
    {id:"new" as const,Icon:FileText,title:el?"Νέα υπόθεση":"New matter",desc:el?"Βρείτε την κατάλληλη υπηρεσία.":"Find the right service."},
    {id:"appointment" as const,Icon:CalendarDays,title:el?"Ραντεβού":"Appointment",desc:el?"Νομική συμβουλή μέσω Teams.":"Legal consultation via Teams."},
    {id:"existing" as const,Icon:FolderOpen,title:el?"Υπάρχουσα υπόθεση":"Existing matter",desc:el?"Δείτε πώς οργανώνεται η υπόθεση στην πύλη.":"See how the portal organises your matter."},
  ];
  return <section className="section page-section digital-start">
    <div className="digital-start-intro">
      <span className="eyebrow">{el?"ΨΗΦΙΑΚΗ ΕΞΥΠΗΡΕΤΗΣΗ":"DIGITAL LEGAL EXPERIENCE"}</span>
      <h1>{el?"Ξεκινήστε από τον χώρο σας.":"Start from wherever you are."}</h1>
      <p className="lead">{el?"Επιλέξτε τι χρειάζεστε. Στόχος μας είναι να οργανώνουμε τη νομική σας εξυπηρέτηση με λιγότερες μετακινήσεις, όταν η διαδικασία το επιτρέπει.":"Choose what you need. We aim to organise legal assistance with fewer visits whenever the procedure allows."}</p>
      <div className="digital-process-note"><ShieldCheck size={23}/><p>{el?"Δεν χρειάζεται να εισάγετε προσωπικά στοιχεία για να χρησιμοποιήσετε αυτόν τον οδηγό. Οι επιλογές σας δεν αποθηκεύονται.":"No personal information is required to use this guide. Your choices are not saved."}</p></div>
      <Link href={href("contact")} className="text-link">{el?"Χρειάζομαι βοήθεια για το επόμενο βήμα":"I need help with the next step"} <ArrowRight size={17}/></Link>
    </div>
    <div className="digital-start-panel">
      <fieldset><legend>{el?"Πώς μπορούμε να σας βοηθήσουμε;":"How can we help?"}</legend>
        <div className="digital-goals">{goals.map(({id,Icon,title,desc})=><label key={id} className={goal===id?"chosen":""}>
          <input type="radio" name="digital-goal" value={id} checked={goal===id} onChange={()=>setGoal(id)}/>
          <Icon size={22} aria-hidden="true"/><span><strong>{title}</strong><small>{desc}</small></span>
        </label>)}</div>
      </fieldset>
      {goal==="new"&&<div className="digital-next">
        <label htmlFor="digital-service">{el?"Ποια υπηρεσία σας ενδιαφέρει;":"Which service are you interested in?"}</label>
        <select id="digital-service" value={service} onChange={e=>setService(e.target.value)}>
          <option value="">{el?"Δεν είμαι ακόμη βέβαιος":"Not sure yet"}</option>
          {services.map(s=><option key={s.slug} value={s.slug}>{s[lang].title}</option>)}
        </select>
        <p className="digital-status">{el?"Η φόρμα προσφοράς βρίσκεται σε δοκιμαστική λειτουργία. Μην εισάγετε πραγματικά προσωπικά δεδομένα ή στοιχεία υπόθεσης.":"The quote form is in demonstration mode. Do not enter real personal or case information."}</p>
        <Link className="button" href={href("quote?service="+encodeURIComponent(service||"other"))}>{el?"Δείτε τη φόρμα αιτήματος (demo)":"Preview the enquiry form (demo)"} <ArrowRight size={17}/></Link>
        <Link className="text-link" href={href("appointments?mode=online")}>{el?"Προτιμώ διαδικτυακό ραντεβού":"I prefer an online consultation"} <ArrowRight size={17}/></Link>
      </div>}
      {goal==="appointment"&&<div className="digital-next">
        <p><Video size={20}/> Microsoft Teams · 60 {el?"λεπτά":"minutes"} · <strong>40 €</strong></p>
        <p className="digital-status">{el?"Η διαδικασία κράτησης και πληρωμής είναι σε δοκιμαστική λειτουργία.":"Booking and payment are in test mode."}</p>
        <Link className="button" href={href("appointments")}>{el?"Συνέχεια στα ραντεβού":"Continue to appointments"} <ArrowRight size={17}/></Link>
      </div>}
      {goal==="existing"&&<div className="digital-next">
        <p className="digital-status">{el?"Η πύλη πελάτη είναι προς το παρόν επίδειξη με πλασματικά δεδομένα. Δεν είναι διαθέσιμη η προβολή πραγματικών υποθέσεων ή η αποστολή εγγράφων.":"The client portal currently shows fictional demo data. Real case access and document submission are not available."}</p>
        <Link className="button" href={href("login")}>{el?"Δείτε την πύλη πελάτη (demo)":"Explore the client portal (demo)"} <ArrowRight size={17}/></Link>
        <Link className="text-link" href={href("contact")}>{el?"Επικοινωνία με το γραφείο":"Contact the office"} <ArrowRight size={17}/></Link>
      </div>}
    </div>
  </section>;
}

export function DigitalJourney({lang}:{lang:Lang}) {
  const el=lang==="el";
  const steps=[
    {Icon:Video,title:el?"Επικοινωνία από απόσταση":"Remote communication",desc:el?"Προγραμματισμός διαδικτυακής νομικής συμβουλής μέσω Microsoft Teams.":"Online legal consultation via Microsoft Teams."},
    {Icon:FolderOpen,title:el?"Ηλεκτρονική οργάνωση":"Digital organisation",desc:el?"Στόχος είναι τα δικαιολογητικά και η ενημέρωση της υπόθεσης να συγκεντρώνονται σε ασφαλή πύλη πελάτη.":"The aim is to bring documents and case updates into a secure client portal."},
    {Icon:LaptopMinimal,title:el?"Λιγότερες μετακινήσεις":"Fewer visits",desc:el?"Φυσική παρουσία όπου απαιτείται ή όταν την προτιμάτε.":"In-person visits where required or preferred."},
  ];
  return <section className="section digital-journey" aria-labelledby="digital-journey-heading">
    <div className="digital-journey-head"><div><span className="eyebrow">{el?"Ο ΤΡΟΠΟΣ ΠΟΥ ΣΧΕΔΙΑΖΟΥΜΕ ΤΗΝ ΕΞΥΠΗΡΕΤΗΣΗ":"OUR SERVICE APPROACH"}</span><h2 id="digital-journey-heading">{el?"Ένα πιο απλό επόμενο βήμα.":"A simpler next step."}</h2></div>
      <Link href={`/${lang}/start`} className="button secondary">{el?"Οδηγός εξυπηρέτησης":"Service guide"} <ArrowRight size={17}/></Link></div>
    <div className="digital-journey-grid">{steps.map(({Icon,title,desc})=><article key={title}><Icon size={28} strokeWidth={1.4} aria-hidden="true"/><h3>{title}</h3><p>{desc}</p></article>)}</div>
    <p className="digital-journey-note">{el?"Οι ηλεκτρονικές υπηρεσίες ενεργοποιούνται σταδιακά. Η πύλη και η φόρμα προσφοράς παραμένουν σε επίδειξη. Η σελίδα ραντεβού αναφέρει την τρέχουσα διαθεσιμότητα της υποβολής.":"Digital services are being enabled gradually. The portal and quote form remain demonstrations. The appointment page indicates current intake availability."}</p>
  </section>;
}
