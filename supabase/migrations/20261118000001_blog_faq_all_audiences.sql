-- Comprehensive Selorah FAQ post for patients, hospitals, insurers, and researchers.
--
-- This uses the same copy as the client fallback in frontend/src/lib/blog.ts.
-- Existing posts are left alone, so an admin edit is never overwritten by a deploy.

do $$
begin
  if to_regclass('public.blog_posts') is null then
    raise exception
      'public.blog_posts is missing. Run 20261112000001_blog_cms.sql first, or paste supabase/APPLY_CMS.sql.';
  end if;
end $$;

insert into public.blog_posts (
  slug,
  title,
  excerpt,
  content,
  cover_image_url,
  category,
  author_name,
  status,
  seo_title,
  seo_description,
  published_at
)
values (
  'selorah-faq-patients-hospitals-insurers-and-researchers',
  'Selorah FAQ: patients, hospitals, insurers, and researchers',
  'The questions patients, hospitals, insurers, and researchers ask most about Selorah, consent, access, pricing, and research data.',
  $markdown$# Selorah FAQ: patients, hospitals, insurers, and researchers

Selorah sits between patients and the institutions that need their health information. The patient owns the record. Hospitals, insurers, and researchers get access only through consent, a defined purpose, and an audit trail.

This guide collects the questions we hear most from each group. Some answers describe features that are scoped during onboarding or are still rolling out. If your question is not here, [contact us](/contact) and we will route it to the right team.

This is general product information, not medical or legal advice. For clinical decisions, speak to a qualified clinician. For legal or regulatory questions, speak to your compliance team.

## For patients and families

### What is Selorah?

Selorah is a patient-owned health record. You can keep results, scans, prescriptions, visit notes, allergies, medicines, and emergency information in one encrypted place. You decide who can see it, what they can see, and for how long.

### Is Selorah a hospital or an insurance company?

No. Selorah is a health record and access layer. We do not provide medical care, diagnose conditions, or pay claims. We give you a way to carry your history and share it with the people who provide care or review a claim.

### Who owns my medical record?

You own the record and the consent around it. Selorah holds the record on your behalf and gives you the controls to share, limit, or revoke access. An institution can use the record only inside the consent you grant.

### What can I store in Selorah?

You can store the information that matters across visits, including test results, scans, prescriptions, discharge notes, allergies, current medicines, major conditions, past surgeries, vaccination records, and emergency contacts. You can also upload photos or PDFs of records you already have.

### Do I need my hospital to be on Selorah?

No. A clinician can open a patient-shared link in any browser and see only the records you allowed. Hospitals that join get faster intake, NIN lookup, staff permissions, and a fuller audit trail.

### How does sharing work?

You create a share for a specific person or institution. You choose the records and the access window. The recipient opens the share through a secure link or QR code. Every open is logged, and you can revoke access when the visit or claim is over.

### Can I choose what to share?

Yes. You can share a summary, a single document, or a set of records. You do not have to share your full history for a routine visit. The recipient sees only what the consent covers.

### Can I set a time limit on access?

Yes. A share can expire after a set window. When the window closes, the link stops working. You can also revoke it earlier.

### What happens when I withdraw consent?

Access stops immediately for future opens. The institution can no longer use the shared link to open the record. The access log keeps the history of what happened while the consent was active.

### Who can see my records?

Only you, until you choose to share. When you share, the recipient sees the records and the access window you approved. Your access log shows who opened the record and when.

### Is my data encrypted?

Records are encrypted in transit and at rest. Access links are time limited, single purpose, and revocable. We do not sell patient health information.

### What happens if I lose my phone?

Contact us so we can help you secure the account and review active sessions. You can revoke shares and change your sign-in details. If your emergency profile is available on the device, treat the device as sensitive until it is secured.

### Can family members access my records?

Family sharing is built for trusted caregivers. You choose what a family member can see and for how long. For a child or dependent, the account holder or guardian manages access, and we can scope a specific guardianship case with you.

### What is the emergency profile?

The emergency profile keeps the facts that matter in the first minutes of an emergency, such as allergies, current medicines, blood type, major conditions, and an emergency contact. It is designed to be available when you need it, even if the network is down.

### Does Selorah work offline?

The emergency parts of your record are designed to be available on your device when you cannot load a website. Full record sharing still needs a connection so the access can be logged and controlled.

### How much does Selorah Pro cost?

Selorah Pro is ₦2,000 a month or ₦20,000 a year. The annual plan includes two months free. Pro includes unlimited encrypted storage, QR sharing, an emergency profile, family sharing, and priority record verification. It does not renew automatically.

### Is there a free plan?

Yes. A free plan keeps your records safe and accessible. Pro adds the full set of sharing, storage, and verification features. You can start free and upgrade when you need more.

### Which cities and countries do you cover?

We are starting in Nigeria and building for the rest of Africa. Join the waitlist or book an institutional demo and we will tell you when your city or rollout is ready. Institutional availability depends on the workflow and support needed for that market.

### Can I move my record to another city or country?

That is one of the reasons Selorah exists. Your record is portable, so a new clinician can see the history you choose to share instead of starting from zero. Cross-border access is still subject to local law and the consent you grant.

### How do I correct an error in my record?

Contact the facility that issued the record and ask for a correction. Selorah can keep your note or correction request alongside the record, but the source record should be corrected by the provider who created it. If you are unsure where to start, contact us and we will help you route it.

### Can I delete my account?

Yes, you can ask us to delete your account. Some records may be retained where law or a legitimate audit obligation requires it. We will explain what is deleted and what is retained before we act.

### Do you sell my data?

No. We do not sell patient health information. Institutions pay for consented access and workflow tools, not for a database of patient records.

### How do I report a privacy concern?

Contact us at customer@selorah.app or through the [contact page](/contact). Include what happened and any relevant dates. You can also read our [privacy policy](/privacy) and [data processing terms](/dpa).

## For hospitals, clinics, and care networks

### Do we have to replace our EMR or EHR?

No. Selorah works alongside your current EMR, paper process, or patient portal. Basic record sharing does not require a heavy EMR connection. Deeper integrations are scoped during onboarding.

### How does intake work?

A patient shares a QR code or link with your front desk or clinician. Your team verifies identity, opens only the approved records, and continues the normal intake process. The access is logged against the patient consent.

### What does a clinician see?

The clinician sees the records the patient approved, such as a summary, recent results, allergies, medicines, conditions, and uploaded documents. They do not get a blanket view of the patient record.

### Do patients need the Selorah app to share with us?

No. A patient can share a secure link that opens in a browser. The app gives patients more control and a persistent record, but it is not a barrier for a one-off visit.

### How do you verify patient identity?

Identity checks can include name, date of birth, phone number, and NIN. The exact workflow is agreed with your facility so it fits your intake process. The goal is to reduce duplicate files and make sure the right record is opened for the right person.

### How does NIN lookup work?

Joined facilities can use NIN lookup and patient verification as part of intake. The workflow is scoped during onboarding, including who can run a lookup and how the result is logged.

### How long does implementation take?

It depends on the number of locations, integrations, and the pilot scope. A focused pilot can start after workflow mapping, staff permissions, consent language, and training are agreed. We do not promise a fixed timeline before we understand your environment.

### What integrations do you support?

We scope integrations during onboarding. That can include EMR connections, identity services, single sign-on, and data exports where available. The browser-based sharing flow works without a deep integration.

### Can we control staff access?

Yes. Roles and permissions can separate what administrators, doctors, nurses, and front desk staff can do. For example, front desk staff can start intake without opening the full clinical record.

### What does the access log show?

The access log records who opened what, when, and for which patient consent. Compliance teams can export the trail for audits and see when a patient withdraws access.

### What happens when a patient withdraws consent?

Access stops for future opens. Your team can no longer use the shared link to open the record. The log keeps the history of what happened while the consent was active.

### Do you support emergency access?

Emergency access is a sensitive workflow. We support break-glass access only where policy and consent rules allow it, with extra logging. The exact rule set is scoped with your clinical governance team.

### How is hospital data protected?

Records are encrypted in transit and at rest. Access is limited by consent, role, and time. The audit trail shows who opened what. Institutional plans include NDPR-aligned controls and compliance support.

### How is hospital pricing calculated?

Hospital pricing is private and based on locations, patient volume, integrations, and support needs. Request a demo and we will scope a plan around your workflow. There is no public B2B price list because the rollouts are not identical.

### Do you support multiple locations?

Yes, multi-location rollouts are scoped with your team. Permissions, access logs, and settings can be organised around the way your facilities actually operate.

### Can we pilot in one department or clinic?

Yes. A focused pilot is often the best way to prove the workflow before a wider rollout. We can scope one team, clinic, or location and review the access log and operational results before expanding.

### How do you measure ROI?

We look at the workflow you want to improve, such as intake time, missing documents, repeat testing, or claim turnaround. We agree on the baseline and the measures before the pilot so the review is honest.

### What support do we get?

Institutional plans include dedicated onboarding, staff training, compliance support, and a named contact. The level of support is scoped with the plan.

### How do we get started?

Use the [contact page](/contact) and choose the hospital path, or select Request Hospital Demo. We will start with a short demo and workflow conversation.

## For insurers and HMOs

### What problem does Selorah solve for claims?

Claims often slow down because records are missing, fragmented, or hard to verify. Selorah gives you access to the member records the member has authorised for the claim, with a clear history of who opened them.

### Are you selling us patient data?

No. We do not sell patient data. Insurers pay for consented access and workflow tools. Access is scoped to the member, the purpose, and the access window.

### How does consent work for claims?

The member approves the records, the purpose, and the duration. Your team can then request or open only the authorised records. Access stops when the member withdraws consent or the window closes.

### What records can we see?

You see the records covered by the specific consent, such as the claim form, discharge summary, test results, or treatment notes the member approved. You do not get a blanket view of the member record.

### Can we request records for a claim?

Yes. The claims workflow can request the records needed for a review, subject to member consent. The request, approval, and access are logged.

### What happens if a member withdraws consent?

Access stops for future opens. The audit trail remains as a record of what happened while the consent was active. Your team should follow your own dispute and retention rules for anything already used in a claim decision.

### How do you prevent overreach?

Access is limited by consent scope, user role, purpose, and time. The access log makes every open visible. Institutional agreements and data processing terms set the rules for retention and use.

### What does the access log show?

It shows who opened which record, when, and under which consent. Compliance and audit teams can use it to review claims activity and respond to member questions.

### Can we use Selorah for underwriting?

Selorah is built for consented claims support and authorised records. Any underwriting use would need a separate lawful basis, explicit member consent, and a scoped agreement. It is not a default use of the platform.

### How do you handle fraud?

Selorah is not a fraud detection product. It gives you authorised, auditable records that can support a review. Fraud decisions remain with the insurer and applicable law.

### What about provider network management?

The insurer workspace includes a provider network view and authorised records workflow. The exact network features are scoped with your team.

### How is insurer pricing calculated?

Pricing is private and based on covered lives, claims volume, integrations, and support. Talk to our partnerships team and we will scope a plan with you.

### How long does onboarding take?

It depends on your claims workflow, compliance review, integrations, and pilot scope. We start with a demo, then agree the pilot, access rules, training, and go-live plan.

### What compliance support do you provide?

Institutional plans include NDPR-aligned controls, audit exports, a named compliance contact, and data processing terms. We support your review, but you remain responsible for your own regulatory obligations.

### Do you integrate with claims systems?

Integrations are scoped during onboarding. Depending on the workflow, that can include exports, APIs, or a claims review flow. The browser-based access flow does not require a full systems integration to start.

### What if a provider is not on Selorah?

A patient can still share a secure link with a provider who is not on the platform. The provider opens it in a browser and sees only the approved records.

### How do you handle data retention?

Retention is set in the institutional agreement and must follow applicable law. Access windows and audit logs help you keep the workflow inside the agreed rules.

### How do we handle member disputes?

The consent record and access log give you a factual trail for member questions. Your team remains responsible for the dispute process and any regulatory communication.

### How do we get started?

Use the [contact page](/contact) and choose the insurer path, or select Talk to our Partnerships team.

## For researchers and research institutions

### What data is available?

Researchers can work with consented cohorts, structured health records, and survey aggregates. The default is de-identified or aggregate data. Names and contact details are not included unless a separate consent explicitly allows it.

### Is the data identifiable?

Not by default. Identifiable data is released only when a separate consent and ethics approval explicitly allow it, and only for the approved study. Raw identifiable data is not the default, even for large cohorts.

### How do you obtain consent?

Patients see plain-language consent before they take part. The consent explains the research use, the data involved, and the right to withdraw. Participation is voluntary.

### Can patients withdraw?

Yes. A patient can withdraw consent at any time. When they do, access to their data stops automatically for future use.

### What happens to datasets after withdrawal?

New extracts exclude withdrawn participants. The dataset window and audit trail show when access ended. Already published aggregate results cannot be reversed, which is why the consent and ethics review explain that limit clearly.

### Do you support IRB and ethics review?

Yes. A request includes the research question, the fields needed, and the ethics or IRB reference. We review availability, consent, and ethics before any dataset is released.

### What does a cohort request include?

A request should state the research question, inclusion and exclusion criteria, the fields needed, the study duration, the intended use, and the ethics basis. Clear requests move faster.

### How long does approval take?

It depends on the ethics review, cohort availability, and the data use agreement. We do not promise a fixed turnaround before we see the study.

### What formats are available?

Approved datasets can be provided as structured exports such as CSV. API access is provisioned after the ethics review and agreement. The exact format is agreed in the data use terms.

### Can we get raw records?

Raw records are not the default. We release the minimum data needed for the approved study. If the study requires identifiable or less-processed data, it needs a separate consent and ethics approval.

### Can we link survey data?

Survey data is available as aggregate counts and summaries. Linking survey responses to records requires a separate consent and a clearly approved method. Respondent identity is not included by default.

### Do you support longitudinal studies?

Yes, longitudinal work can be scoped with consented follow-up. The consent, retention window, and data use agreement must cover the full study period.

### How do you prevent re-identification in small cohorts?

We use aggregation, suppression, and review of small or sensitive cohorts. The goal is to release useful research data without exposing individuals. The exact controls are agreed in the data use terms.

### What about data use agreements?

Approved research access requires a data use agreement. It covers the purpose, the fields, the retention period, the security controls, publication rules, and what happens at the end of the study.

### How much does research access cost?

Research pricing is scoped privately around cohort size, fields, duration, and support. Request a research partnership and we will review the study before quoting.

### Can we publish results?

Yes, publication is expected for many studies. The data use agreement sets the rules, including the requirement not to re-identify participants and to report aggregate findings responsibly.

### Do you require acknowledgement?

Yes, we ask approved studies to acknowledge Selorah Health and the consent framework in publications where appropriate. The exact wording is agreed in the data use terms.

### Can we use data for commercial product development?

Commercial use requires explicit consent and a separate agreement. It is not part of the default research access. Tell us the intended use before we review the request.

### How do you handle data retention and deletion?

The data use agreement sets the retention period. Access windows and audit logs show when access ends. At the end of the study, the data is deleted or returned according to the agreement.

### How do you handle international data transfer?

Cross-border transfer is scoped with the applicable legal safeguards and the data use agreement. We do not assume that a transfer is allowed just because the study is approved in another country.

### How do we get started?

Use the [contact page](/contact) and choose the research path, or select Request Research Partnership. Start with the research question, the fields you need, and the ethics basis.

## For everyone

### Is Selorah a health provider?

No. Selorah is a health record and access platform. We do not provide medical care or emergency services. If someone is in danger, call your local emergency number first.

### Is Selorah available across Africa?

We are starting in Nigeria and building for the continent. Join the waitlist or book an institutional demo and we will tell you when your city or rollout is ready.

### How does Selorah make money?

Patients can subscribe to Selorah Pro. Hospitals, insurers, and research teams pay for institutional access and workflow tools. We do not sell patient health information.

### How do I contact the right team?

Use the [contact page](/contact) and choose the patient, hospital, insurer, research, privacy, or security path. You can also email customer@selorah.app.

### Where can I read the policies?

Read the [privacy policy](/privacy), [terms of use](/terms), [data processing terms](/dpa), and [cookie policy](/cookie-policy). If you need a signed institutional agreement, talk to our partnerships team.$markdown$,
  '/blog/covers/selorah-faq-patients-hospitals-insurers-and-researchers.svg',
  'FAQ',
  'Selorah Health',
  'published',
  'Selorah FAQ: patients, hospitals, insurers, and researchers',
  'Answers for patients, hospitals, insurers, and researchers on consent, access, pricing, research data, and how Selorah works.',
  '2026-11-18T00:00:00.000Z'
)
on conflict (slug) do nothing;
