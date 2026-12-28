# ENDIKON — Digital-first operating model

Owner-approved direction: the father's law office is the first real installation.
Design for remote-first service, fewer unnecessary visits, simple steps, human
secretary review and a secure electronic case workflow. In-person remains an
option whenever needed or preferred. Do not copy real office data to another
customer's installation.

## This implementation

- Public home copy and primary action reflect the digital-first model.
- The bilingual /el/start and /en/start guide routes a visitor to a new enquiry,
  appointment or demo client portal without collecting contacts or case facts.
- New enquiries allow an optional category and hand off to the existing quote
  demo; undecided visitors use the general/other category rather than an arbitrary
  specialist service.
- Appointment path defaults to online, offers telephone and office, and carries
  the chosen format to the existing appointment page. Invalid input defaults
  safely to online; the existing live API authorization and availability gates
  are unchanged. The preference is not a confirmed appointment.
- Portal and quote intake are explicitly demos, not claimed as live. The homepage
  states that online services roll out gradually. No unapproved contacts,
  messages, client accounts, payments, legal advice or legal outcomes are promised.
- Preserve the existing public routes, CRM and isolated deployment architecture.

## Actual office rollout sequence (no deployment or live data yet)

1. **Communication foundation:** confirm the professional mailbox and authorized
   secretary identity with the owner, confirm real office hours and remote meeting
   arrangements. Do not invent phone/email details or create accounts without
   approval. Configure isolated staging and test the secretary Access JWT/D1
   gates from PR #56.
2. **Remote booking:** test authenticated approval, overlapping slot constraints,
   notification failure handling and manual follow-up. Enable real intake only
   after privacy, abuse controls, retention and staging acceptance are approved.
3. **Digital intake and case workflow:** design the minimal structured request
   (no sensitive case details in public forms), verified client identity, conflict
   and suitability review, engagement/quote and authorized case association.
   Provide human help for people who cannot complete online steps.
4. **Private document and client portal:** per-case authorization, private
   storage, upload validation, revocation, retention/deletion, audit and export.
   Clients only see their own authorized data. No case facts sent through
   ordinary Messenger/WhatsApp/email; use the secure portal.
5. **Communication integrations:** professional email notification first,
   separately authorized WhatsApp Business and Messenger for initial contact
   and non-sensitive reminders. Video call links must be private and confirmed.
   No automatic message until real provider identities, events and consent
   settings are reviewed.
6. **Electronic engagement, signature and payment:** assess which processes and
   signatures are appropriate with the responsible lawyer; quote acceptance and
   payment integration remain disabled until written terms, review, verified
   provider setup, test transactions and explicit approval.
7. **Operational pilot:** Georgia uses the secretary dashboard with controlled
   real requests after the release gates. Verify accessibility, mobile use,
   fallback to phone/office, security, backups/restore, and document processing.
   Fix observed issues before commercialising other isolated installations via
   DIGGEO.

No other product deployment is in scope. Release approval is separate from
source review/merge. The current website is still a development/pilot experience;
never advertise unreleased functions as available to clients.
