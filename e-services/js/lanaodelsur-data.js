/* Everything about Lanao del Sur that the e-services app shows: services, forms, places, sample people and records.
   app.js holds the screens and the process. To make the site for another LGU, this is the file to replace.

   Sample data: every fee, processing time and requirement below is a placeholder until the office confirms it.
   All people, reference numbers, receipts and staff emails are made up. */
window.LGU = (() => {
'use strict';

const TBC = 'Sample, to be confirmed';

/* ---------- services ---------- */
// [id, name, icon]
const CATS = [
  ['farm', 'Farming & Livestock', 'build'],
  ['property', 'Property & Tax', 'peso'],
  ['welfare', 'Social Welfare', 'heart'],
  ['health', 'Health', 'shield'],
  ['liveli', 'Livelihood & Co-ops', 'users'],
  ['help', 'Ask the Capitol', 'msg'],
  ['resid', 'My account', 'id']
];

// [id, category, name, office, verified residents only, status, processing time, fee, form pattern, description, opens on]
// Patterns: A free assistance · B request with a slip to download · C pay a bill · D certified record · E inquiry
const SV = [
  ['machinery', 'farm', 'Farm Machinery Rental', 'OPAG', 0, 'open', '3–5 working days', 'From ₱1,500', 'B', 'Rent a tractor from the Office of the Provincial Agriculturist for land preparation.'],
  ['seeds', 'farm', 'Seeds, Seedlings and Fertilizer', 'OPAG', 1, 'open', 'Varies by season', 'Free', 'A', 'Ask for seeds, seedlings or fertilizer for your farm, and for technical help.'],
  ['vet', 'farm', 'Veterinary Services', 'PVO', 0, 'open', '3–5 working days', 'Free', 'A', 'Deworming, livestock treatment and rabies vaccination from the Provincial Veterinary Office.'],
  ['assess', 'property', 'Real Property Appraisal & Assessment', 'Provincial Assessor', 0, 'open', '3–7 working days', '₱100', 'D', 'Appraisal and assessment of land and buildings, and certified copies of tax declarations.'],
  ['tax', 'property', 'Local Tax Payment', 'Provincial Treasurer', 0, 'open', 'Real-time posting', 'Assessed dues', 'C', 'Look up your bill and pay your local taxes to the Provincial Treasurer’s Office.'],
  ['aid', 'welfare', 'Relief and Aid Assistance', 'PSWDO', 1, 'open', 'Varies by case', 'Free', 'A', 'Relief goods and aid from the Provincial Social Welfare and Development Office.'],
  ['medcert', 'health', 'Medical Certificate', 'Provincial Health Office', 0, 'open', '1–3 working days', '₱100', 'D', 'Certificate of a check-up, treatment or confinement from the Provincial Health Office.'],
  ['training', 'liveli', 'Free Livelihood Training', 'PTLDC', 0, 'open', 'Next training batch', 'Free', 'A', 'Sign up for free training in dressmaking, curtain making, bag making or cookery.'],
  ['coop', 'liveli', 'Cooperative Registration Help', 'PCO', 0, 'open', '5 working days', 'Free', 'A', 'Help from the Provincial Cooperative Office in forming and registering a cooperative.'],
  ['ask', 'help', 'Ask a Capitol Office', 'Public Assistance Desk', 0, 'open', '3 working days', 'Free', 'E', 'Ask an office about a service: its steps, requirements, fees and processing time.'],
  ['resid-app', 'resid', 'Resident Verification', 'Public Assistance Desk', 0, 'open', '1–3 days', 'Free', 'A', 'A one-time check that you live in Lanao del Sur. It opens the services for residents only.']
].map(a => ({id: a[0], cat: a[1], name: a[2], dept: a[3], resid: !!a[4], status: a[5], time: a[6], fee: a[7], pat: a[8], desc: a[9], opens: a[10] || '', account: a[0] === 'resid-app'}));

// services a guest can use without an account
const GUEST_OK = ['ask'];
const REF = {machinery: 'MCH', seeds: 'SEED', vet: 'VET', assess: 'ASM', tax: 'TAX', aid: 'AID', medcert: 'MED', training: 'TRN', coop: 'COOP', ask: 'ASK', 'resid-app': 'RES'};
// services that end with a slip to download: [name on the slip, number prefix]
const PERMITS = {machinery: ['Farm Machinery Rental Order', 'FMR']};
// the bill in "Local Tax Payment"
const BILL = {label: 'Tax declaration or bill number', no: 'TD-2026-01187', amt: 3240.50, item: 'Real property tax · Residential lot', basic: 'Basic tax', second: 'Special Education Fund'};

/* ---------- forms ---------- */
const PROFILE_LEAD = 'Name and mobile come from your profile. Change them if this application is different.';
const DOC_LEAD = 'Choose saved files from your vault or upload new ones.';
const TERMS = 'I certify that the information I provide is true and correct. I understand that false statements may lead to denial of the application and legal action. I allow the Provincial Government of Lanao del Sur to process my personal data for this application under the Data Privacy Act of 2012 (RA 10173).';
const TERMS_INQUIRY = 'Your details are used only to answer this inquiry and are protected under the Data Privacy Act of 2012 (RA 10173).';

const page = (id, title, lead, more) => ({id, kind: 'form', title, lead: lead || '', ...more});
const ask = (id, step, label, type, req, more) => ({id, step, label, type, req, help: '', ...more});
const fee = (id, label, amt, on) => ({id, label, amt, note: TBC, ...(on ? {on} : {})});
const ELIG = {id: 'elig', kind: 'elig', title: 'Eligibility', lead: ''};
const terms = (text, title) => ({id: 'terms', kind: 'terms', title: title || 'Terms', lead: '', text: text || TERMS});
const REVIEW = {id: 'review', kind: 'review', title: 'Review', lead: ''};
const PAY = {id: 'pay', kind: 'pay', title: 'Pay', lead: ''};
const details = lead => page('details', 'Details', lead || PROFILE_LEAD, {prof: true});
const docs = () => page('docs', 'Documents', DOC_LEAD);

const PERMIT_TYPES = ['Hand tractor', 'Four-wheel tractor'];
const FORMS = {
  machinery: {
    steps: [
      {id: 'gen', kind: 'terms', title: 'General', lead: 'Read this before you start.', agree: 'I have read this and I agree.', text: `WHAT YOU NEED
• Valid ID of the farmer or the head of the farmers’ group.
• Proof that you farm the land: a land title, tax declaration, lease, or a barangay certificate.

GOOD TO KNOW
• Machines are lent in the order requests are approved, and only when one is free on your dates.
• The evaluator may ask for more documents after checking your request.
• You pay only after your request is approved.

SAMPLE, TO BE CONFIRMED
The requirements, fees and processing time on this form are samples. The Provincial Government has not confirmed them yet.

` + TERMS},
      page('type', 'Machine'),
      details(),
      page('site', 'Farm', 'Where the machine will be used.'),
      docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What would you like to do?', 'choice', true, {opts: ['New request', 'Repeat request']}),
      ask('qp', 'type', 'Which machine do you need?', 'choice', true, {opts: PERMIT_TYPES, help: 'The fee depends on this answer.'}),
      ask('q1', 'details', 'Farmers’ group or cooperative', 'text', false, {ph: 'Leave blank if you apply as a person'}),
      ask('q2', 'details', 'Crop', 'select', true, {opts: ['Rice', 'Corn', 'Vegetables', 'Coffee', 'Abaca', 'Others']}),
      ask('q3', 'details', 'Farm area (hectares)', 'number', true, {h: 1, ph: 'e.g. 2'}),
      ask('q4', 'details', 'Date you need the machine', 'date', true, {h: 1}),
      ask('q5', 'details', 'Anything else we should know?', 'textarea', false),
      ask('q6', 'site', 'Farm address', 'addr', true, {local: 1}),
      ask('q8', 'site', 'Do you own the land?', 'yn', true),
      ask('q9', 'docs', 'Valid ID', 'doc', true),
      ask('q10', 'docs', 'Proof that you farm the land', 'doc', true, {help: 'Land title, tax declaration, lease or barangay certificate.'}),
      ask('q11', 'docs', 'Consent of the land owner', 'doc', true, {if: ['q8', 'No'], help: 'A signed letter with a copy of the owner’s ID.'}),
      ask('q12', 'docs', 'Photo of the farm', 'photo', false)],
    fees: [fee('p0', 'Booking fee', 500), fee('p1', 'Hand tractor rental', 1000, ['qp', PERMIT_TYPES[0]]), fee('p2', 'Four-wheel tractor rental', 5000, ['qp', PERMIT_TYPES[1]])]
  },
  seeds: {
    steps: [ELIG, terms(), page('type', 'Request'), details(), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What do you need?', 'choice', true, {opts: ['Seeds', 'Seedlings', 'Fertilizer', 'Technical help for my farm', 'A place in a crop training']}),
      ask('q1', 'details', 'Farm address', 'addr', true, {local: 1}),
      ask('q2', 'details', 'Crop', 'select', true, {opts: ['Rice', 'Corn', 'Vegetables', 'Coffee', 'Abaca', 'Others']}),
      ask('q3', 'details', 'Farm area (hectares)', 'number', true, {h: 1}),
      ask('q4', 'details', 'Tell us more about what you need', 'textarea', false),
      ask('q5', 'docs', 'Valid ID', 'doc', true),
      ask('q6', 'docs', 'Proof that you farm the land', 'doc', false, {help: 'Land title, tax declaration, lease or barangay certificate.'})],
    fees: []
  },
  vet: {
    steps: [terms(), page('type', 'Service'), details(), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What do you need?', 'choice', true, {opts: ['Rabies vaccination', 'Deworming', 'Livestock treatment']}),
      ask('q1', 'details', 'Kind of animal', 'select', true, {opts: ['Dog', 'Cat', 'Cattle', 'Carabao', 'Goat', 'Horse', 'Poultry', 'Others']}),
      ask('q2', 'details', 'How many animals?', 'number', true, {h: 1}),
      ask('q3', 'details', 'Where are the animals kept?', 'addr', true, {local: 1}),
      ask('q4', 'details', 'What is wrong, if the animal is sick?', 'textarea', false),
      ask('q5', 'docs', 'Valid ID', 'doc', true),
      ask('q6', 'docs', 'Photo of the animal', 'photo', false)],
    fees: []
  },
  assess: {
    steps: [page('type', 'Request type'), details(), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What do you need?', 'choice', true, {opts: ['Certified copy of a tax declaration', 'New assessment of land or a building', 'Transfer of a tax declaration', 'Reassessment']}),
      ask('q1', 'details', 'Name of the property owner', 'text', true),
      ask('q2', 'details', 'Tax Declaration No.', 'text', false, {ph: 'If you have it'}),
      ask('q3', 'details', 'Property address', 'addr', true, {local: 1}),
      ask('q4', 'details', 'Kind of property', 'select', true, {opts: ['Residential', 'Agricultural', 'Commercial', 'Industrial', 'Others']}),
      ask('q5', 'details', 'Land area (sq. m.)', 'number', false),
      ask('q6', 'docs', 'Valid ID', 'doc', true),
      ask('q7', 'docs', 'Title or deed of the property', 'doc', true, {help: 'Land title, deed of sale or deed of donation.'}),
      ask('q8', 'docs', 'Authorization letter', 'doc', false, {help: 'If you are filing for someone else.'})],
    fees: [fee('p1', 'Assessment and certification fee', 100)]
  },
  tax: {steps: [PAY], fields: [], fees: []},
  aid: {
    steps: [ELIG, terms(), page('type', 'Assistance'), details(), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What kind of help do you need?', 'choice', true, {opts: ['Relief goods', 'Medical assistance', 'Burial assistance', 'Food assistance', 'Educational assistance']}),
      ask('q1', 'details', 'Address', 'text', true),
      ask('q2', 'details', 'Who needs the assistance?', 'text', true, {ph: 'Full name'}),
      ask('q3', 'details', 'Tell us what happened', 'textarea', true),
      ask('q4', 'docs', 'Valid ID', 'doc', true),
      ask('q5', 'docs', 'Barangay certificate of indigency', 'doc', true),
      ask('q6', 'docs', 'Proof of the need', 'doc', false, {help: 'For example, a hospital bill, prescription, death certificate or enrolment form.'})],
    fees: []
  },
  medcert: {
    steps: [page('type', 'Request type'), details('Use the patient’s name exactly as it appears on the record.'), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What is the certificate for?', 'choice', true, {opts: ['Check-up or consultation', 'Confinement', 'Treatment of an injury']}),
      ask('q1', 'details', 'Name of the patient', 'text', true),
      ask('q2', 'details', 'Date of the check-up or confinement', 'date', true, {h: 1}),
      ask('q3', 'details', 'Health facility', 'text', true, {h: 1, ph: 'Where the patient was seen'}),
      ask('q4', 'details', 'Purpose', 'select', true, {opts: ['Employment', 'School', 'Assistance', 'Travel', 'Others']}),
      ask('q5', 'docs', 'Valid ID', 'doc', true),
      ask('q6', 'docs', 'Authorization letter', 'doc', false, {help: 'If you are not the patient.'})],
    fees: [fee('p1', 'Medical certificate', 100)]
  },
  training: {
    steps: [terms(), page('type', 'Course'), details(), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'Which training do you want to join?', 'choice', true, {opts: ['Dressmaking', 'Curtain making', 'Bag making', 'Cookery']}),
      ask('q1', 'details', 'Address', 'addr', true, {local: 1}),
      ask('q2', 'details', 'Highest schooling finished', 'select', true, {opts: ['Elementary', 'High school', 'Senior high school', 'College', 'None of these']}),
      ask('q3', 'details', 'Have you joined a training of the Capitol before?', 'yn', true),
      ask('q4', 'details', 'Why do you want to join?', 'textarea', false),
      ask('q5', 'docs', 'Valid ID', 'doc', true),
      ask('q6', 'docs', 'Recent photo', 'photo', false)],
    fees: []
  },
  coop: {
    steps: [terms(), page('type', 'Help needed'), details(), docs(), REVIEW],
    fields: [
      ask('qt', 'type', 'What do you need help with?', 'choice', true, {opts: ['Forming a new cooperative', 'Registering a cooperative', 'Training for officers and members']}),
      ask('q1', 'details', 'Name of the cooperative or group', 'text', true),
      ask('q2', 'details', 'Where is the group based?', 'addr', true, {local: 1}),
      ask('q3', 'details', 'How many members?', 'number', true, {h: 1}),
      ask('q4', 'details', 'What does the group do?', 'textarea', true, {ph: 'For example: rice farming, weaving, fishing'}),
      ask('q5', 'docs', 'Valid ID of the contact person', 'doc', true),
      ask('q6', 'docs', 'List of members', 'doc', false)],
    fees: []
  },
  ask: {
    steps: [terms(TERMS_INQUIRY, 'Privacy'), page('cat', 'Topic'), page('details', 'Your question', 'Be as specific as you can.'), REVIEW],
    fields: [
      ask('qt', 'cat', 'What is it about?', 'choice', true, {opts: ['Requirements', 'Fees', 'Processing time', 'Which office to go to', 'Feedback on a service']}),
      ask('q1', 'details', 'Service or office', 'text', true, {ph: 'e.g. Provincial Health Office'}),
      ask('q2', 'details', 'Your question', 'textarea', true),
      ask('q3', 'details', 'Photo or document', 'doc', false)],
    fees: []
  },
  'resid-app': {
    steps: [ELIG, terms(), details(), docs(), REVIEW],
    fields: [
      ask('q1', 'details', 'Address', 'text', true),
      ask('q2', 'details', 'How long have you lived in Lanao del Sur?', 'select', true, {opts: ['Less than 6 months', '6 months to 1 year', '1 to 5 years', 'More than 5 years', 'Since birth']}),
      ask('q3', 'docs', 'Valid ID', 'doc', true),
      ask('q4', 'docs', 'Proof of address', 'doc', false, {help: 'Barangay certificate or a bill in your name.'})],
    fees: []
  }
};


/* ---------- places ---------- */
/* Barangays of the 39 municipalities and the City of Marawi.
   Source: PSA Philippine Standard Geographic Code (30 June 2026), from geoph-lite 2.0.0, CC BY 4.0. */
const BRGY = {
  "Bacolod-Kalawi": ["Ampao", "Bagoaingud", "Balut", "Barua", "Buadiawani", "Bubong", "Daramoyod", "Dilabayan", "Dipatuan", "Gandamato", "Gurain", "Ilian", "Lama", "Liawao", "Lumbaca-Ingud", "Madanding", "Orong", "Pindolonan", "Poblacion I", "Poblacion II", "Raya", "Rorowan", "Sugod", "Tambo", "Tuka I", "Tuka II"],
  "Balabagan": ["Bagoaingud", "Banago", "Barorao", "Batuan", "Budas", "Buenavista", "Buisan", "Calilangan", "Igabay", "Ilian", "Lalabuan", "Lorenzo", "Lower Itil", "Lumbac", "Macao", "Magulalung Occidental", "Magulalung Oriental", "Matampay", "Matanog", "Molimoc", "Narra", "Pindolonan", "Plasan", "Poblacion", "Purakan", "Tataya", "Upper Itil"],
  "Balindong": ["Abaga", "Bantoga Wato", "Barit", "Bolinsong", "Borakis", "Bualan", "Bubong", "Bubong Cadapaan", "Cadapaan", "Cadayonan", "Dadayag", "Dado", "Dibarusan", "Dilausan", "Dimarao", "Ingud", "Kaluntay", "Lalabuan", "Lati", "Lilod", "Limbo", "Lumbac Lalan", "Lumbac Wato", "Lumbayao", "Magarang", "Malaig", "Nusa Lumba Ranao", "Padila", "Pagayawan", "Paigoay", "Pantaragoo", "Poblacion", "Raya", "Salipongan", "Talub", "Tantua Raya", "Tomarompong", "Tuka Bubong"],
  "Bayang": ["Bagoaingud", "Bairan", "Bandingun", "Biabi", "Bialaan", "Bubong Lilod", "Bubong Raya", "Cadayonan", "Cadingilan Occidental", "Cadingilan Oriental", "Condaraan Pob.", "Cormatan", "Gandamato", "Ilian", "Lalapung Central", "Lalapung Proper", "Lalapung Upper", "Linao", "Linuk", "Liong", "Lumbac", "Lumbac Cadayonan", "Maliwanag", "Mapantao", "Mimbalawag", "Palao", "Pama-an", "Pamacotan", "Pantar", "Parao", "Patong", "Poblacion", "Porotan", "Rantian", "Raya Cadayonan", "Rinabor", "Samporna", "Sapa", "Silid", "Sugod", "Sultan Pandapatan", "Sumbag", "Tagoranao", "Tangcal", "Tangcal Proper", "Tomarompong", "Tomongcal Ligi", "Torogan", "Tuca"],
  "Binidayan": ["Badak", "Baguiangun", "Balut Maito", "Basak", "Bubong", "Bubonga-Ranao", "Dansalan Dacsula", "Ingud", "Kialilidan", "Lumbac", "Macaguiling", "Madaya", "Magonaya", "Maindig", "Masolun", "Olama", "Pagalamatan", "Pantar", "Picalilangan", "Picotaan", "Pindolonan", "Poblacion", "Soldaroro", "Tambac", "Timbangan", "Tuca"],
  "Bubong": ["Bacolod", "Bagoaingud", "Bansayan", "Basingan", "Batangan", "Bualan", "Bubonga Didagun", "Carigongan", "Dalaon", "Dibarosan", "Dilabayan", "Dimapatoy", "Dimayon", "Dimayon Proper", "Diolangan", "Guiguikun", "Madanding", "Malungun", "Masorot", "Matampay Dimarao", "Miabalawag", "Montiaan", "Pagayawan", "Palao", "Panalawan", "Pantar", "Pendogoan", "Pindolonan", "Poblacion", "Polayagan", "Punud", "Ramain Bubong", "Rogero", "Salipongan", "Sunggod", "Taboro"],
  "Butig": ["Bayabao Poblacion", "Butig Proper", "Cabasaran", "Coloyan Tambo", "Dilimbayan", "Dolangan", "Malungun", "Pindolonan", "Poktan", "Ragayan", "Raya", "Samer", "Sandab Madaya", "Sundig", "Timbab", "Tiowi"],
  "Ganassi": ["Bagoaingud", "Balintad", "Balintad A", "Barit", "Barorao", "Bato Batoray", "Baya", "Campong Sabela", "Campong a Raya", "Dapaan", "Gadongan", "Gui", "Linuk", "Lumbac", "Lumbacaingud", "Macabao", "Macaguiling", "Masolun", "Pagalongan", "Pamalian", "Pangadapun", "Panggawalupa", "Pantaon", "Pantaon A", "Para-aba", "Pindolonan", "Poblacion", "Sekun Matampay", "Sogod Madaya", "Tabuan", "Taganonok", "Taliogon"],
  "Kapai": ["Babayog", "Cormatan", "Dilabayan", "Dilimbayan", "Dimagaling", "Dimunda", "Doronan", "Gadongan", "Kasayanan", "Kasayanan West", "Kibolos", "Kining", "Lidasan", "Macadar", "Malna Proper", "Pagalongan", "Pantaon", "Parao", "Pindolonan", "Poblacion"],
  "Lumba-Bayabao": ["Bacolod I", "Bacolod II", "Bantayao", "Barit", "Baugan", "Buad Lumbac", "Cabasaran", "Calilangan", "Carandangan-Mipaga", "Cormatan Langban", "Dialongana", "Dilindongan-Cadayonan", "Gadongan", "Galawan", "Gambai", "Kasola", "Lalangitun", "Lama", "Lindongan Dialongana", "Lobo Basara", "Lumbac Bacayawan", "Macaguiling", "Mapantao", "Mapoling", "Maribo", "Minaring Diladigan", "Pagayawan", "Posudaragat", "Rumayas", "Sabala Bantayao", "Salaman", "Salolodun Berwar", "Sarigidan Madiar", "Sunggod", "Taluan", "Tamlang", "Tongcopan", "Turogan"],
  "Lumbatan": ["Alog", "Basayungun", "Buad", "Bubong Macadar", "Budi", "Dago-ok", "Dalama", "Dalipuga", "Lalapung", "Ligue", "Lumbac", "Lumbac Bacayawan", "Lunay", "Macadar", "Madaya", "Minanga", "Pantar", "Penaring", "Picotaan", "Poblacion", "Tambac"],
  "Madalum": ["Abaga", "Bacayawan", "Bagoaingud", "Basak", "Bato", "Bubong", "Cabasaran", "Cadayonan", "Dandamun", "Delausan", "Diampaca", "Dibarosan", "Gadongan", "Gurain", "Kormatan", "Liangan", "Liangan I", "Lilitun", "Linao", "Linuk", "Lumbac", "Madaya", "Padian Torogan I", "Pagayawan", "Paridi-Kalimodan", "Poblacion", "Punud", "Racotan", "Raya", "Riray", "Sabanding", "Salongabanding", "Sogod Kaloy", "Sugod", "Tamporong", "Tongantongan", "Udangun"],
  "Madamba": ["Balagunun", "Balintad", "Bawang", "Biabe", "Bubong Uyaan", "Cabasaran", "Dibarusan", "Ilian", "Lakitan", "Liangan", "Linuk", "Lumbaca Ingud", "Madamba", "Pagayonan", "Palao", "Pangadapan", "Pantaon", "Pantar", "Punud", "Tambo", "Tubaran", "Tuca", "Tulay", "Uyaan Proper"],
  "Malabang": ["BPS Village", "Bacayawan", "Badak Lumao", "Bagoaingud", "Banday", "Betayan", "Boniga", "Bunk House", "Cabasaran", "Calibagat", "Calumbog", "Campo Muslim", "China Town", "Corahab", "Diamaro", "Inandayan", "Jose Abad Santos", "Lamin", "Mable", "Macuranding", "Madaya", "Mananayo", "Manggahan", "Masao", "Matalin", "Matampay", "Matling", "Montay", "Pasir", "Pialot", "Rebocun", "Sarang", "Sumbagarogong", "Tacub", "Tambara", "Tiongcop", "Tuboc"],
  "Marantao": ["Bacayawan", "Bacong", "Banga-Pantar", "Batal-Punud", "Bubong Madanding", "Camalig", "Camalig Bandara Ingud", "Camalig Bubong", "Cawayan", "Cawayan Bacolod", "Cawayan Kalaw", "Cawayan Linuk", "Daanaingud", "Ilian", "Inudaran Campong", "Inudaran Loway", "Inudaran Lumbac", "Kialdan", "Lubo", "Lumbac Kialdan", "Mantapoli", "Matampay", "Maul", "Maul Ilian", "Maul Lumbaca Ingud", "Nataron", "Pagalongan Bacayawan", "Palao", "Pataimas", "Poblacion", "Poona Marantao", "Punud Proper", "Tacub", "Tuca Kialdan"],
  "City of Marawi": ["Ambolong", "Amito Marantao", "Angoyao", "Bacolod Chico Proper", "Banga", "Bangco", "Banggolo Poblacion", "Bangon", "Basak Malutlut", "Beyaba-Damag", "Bito Buadi Itowa", "Bito Buadi Parba", "Boganga", "Boganga II", "Boto Ambolong", "Buadi Sacayo", "Bubong Lumbac", "Bubonga Cadayonan", "Bubonga Lilod Madaya", "Bubonga Marawi", "Bubonga Pagalamatan", "Bubonga Punod", "Cabasaran", "Cabingan", "Cadayonan", "Cadayonan I", "Calocan East", "Calocan West", "Daguduban", "Dansalan", "Datu Dalidigan", "Datu Naga", "Datu Sa Dansalan", "Dayawan", "Dimaluna", "Dulay", "Dulay West", "East Basak", "Emie Punud", "Fort", "Gadongan", "Gadongan Mapantao", "Guimba", "Kapantaran", "Kilala", "Kormatan Matampay", "Lilod Madaya", "Lilod Saduc", "Lomidong", "Lumbac Marinaut", "Lumbaca Madaya", "Lumbaca Toros", "Malimono", "Marawi Poblacion", "Marinaut East", "Marinaut West", "Matampay", "Mipaga Proper", "Moncado Colony", "Moncado Kadingilan", "Moriatao Loksadato", "Navarro", "Norhaya Village", "Olawa Ambolong", "Pagalamatan Gambai", "Pagayawan", "Panggao Saduc", "Pantaon", "Papandayan", "Papandayan Caniogan", "Paridi", "Patani", "Pindolonan", "Poona Marantao", "Pugaan", "Rapasun MSU", "Raya Madaya I", "Raya Madaya II", "Raya Saduc", "Rorogagus East", "Rorogagus Proper", "Sabala Manao", "Sabala Manao Proper", "Saduc Proper", "Sagonsongan", "Sangcay Dansalan", "Somiorang", "South Madaya Proper", "Sugod Proper", "Sultan Corobong", "Sultan Panoroganan", "Tampilong", "Timbangalan", "Tolali", "Tongantongan-Tuca Timbangalan", "Toros", "Tuca", "Tuca Ambolong", "Tuca Marinaut", "Wawalayan Calocan", "Wawalayan Marinaut"],
  "Masiu": ["Abdullah Buisan", "Alip Lalabuan", "Alumpang Paino Mimbalay", "Buadi Amloy", "Caramian Alim Raya", "Dalog Balut", "Gindolongan Alabat", "Gondarangin Asa Adigao", "Kalilangan", "Laila Lumbac Bacon", "Lakadun", "Lanco Dimapatoy", "Lomigis Sucod", "Lumbaca Ingud", "Macabangan Imbala", "Macadaag Talaguian", "Macalupang Lumbac Caramian", "Macompara Apa Mimbalay", "Magayo Bagoaingud", "Mai Ditimbang Balindong", "Mai Sindaoloan Dansalan", "Manalocon Talub", "Maranat Bontalis", "Matao Araza", "Mocamad Tangul", "Moriatao-Bai Labay", "Pantao", "Putad Marandang Buisan", "Sambowang Atawa", "Sawir", "Talub Langi", "Tamboro Cormatan", "Tomambiling Lumbaca Ingud", "Towanao Arangga", "Unda Dayawan"],
  "Mulondo": ["Bagoaingud", "Bangon", "Buadi-Abala", "Buadi-Bayawa", "Buadi-Insuba", "Bubong", "Bubonga Guilopa", "Cabasaran", "Cairatan", "Cormatan", "Dalama", "Dansalan", "Dimarao", "Guilopa", "Ilian", "Kitambugun", "Lama", "Lilod", "Lilod Raybalai", "Lumbac", "Lumbaca Ingud", "Madaya", "Pindolonan", "Poblacion", "Salipongan", "Sugan"],
  "Pagayawan": ["Ayong", "Bandara Ingud", "Bangon", "Biala-an", "Diampaca", "Guiarong", "Ilian", "Kalaludan", "Linindingan", "Madang", "Mapantao", "Ngingir", "Padas", "Paigoay", "Pinalangca", "Poblacion", "Rangiran", "Rubokun"],
  "Piagapo": ["Aposong", "Bagoaingud", "Bangco", "Bansayan", "Basak", "Bobo", "Bualan", "Bubong Ilian", "Bubong Tawa-an", "Bubonga Mamaanun", "Gacap", "Ilian", "Ilian Poblacion", "Kalanganan", "Katumbacan", "Lininding", "Lumbaca Mamaan", "Mamaanun", "Mentring", "Olango", "Palacat", "Palao", "Paling", "Pantaon", "Pantar", "Paridi", "Pindolonan", "Radapan", "Radapan Poblacion", "Rantian", "Sapingit", "Talao", "Tambo", "Tapocan", "Taporug", "Tawaan", "Udalo"],
  "Poona Bayabao": ["Ataragadong", "Bangon", "Bansayan", "Bualan", "Bubong-Dimunda", "Bugaran", "Cadayonan", "Calilangan Dicala", "Calupaan", "Dilausan", "Dimayon", "Dongcoan", "Gadongan", "Liangan", "Lumbac", "Lumbaca Ingud", "Madanding", "Pantao", "Poblacion", "Punud", "Ragayan", "Rogan Cairan", "Rogan Tandiong Dimayon", "Talaguian", "Taporog"],
  "Pualas": ["Badak", "Bantayan", "Basagad", "Bolinsong", "Boring", "Bualan", "Danugan", "Dapao", "Diamla", "Gadongan", "Ingud", "Linuk", "Lumbac", "Maligo", "Masao", "Notong", "Porug", "Romagondong", "Tambo", "Tamlang", "Tomarompong", "Tuka", "Yaran"],
  "Ditsaan-Ramain": ["Baclayan Lilod", "Baclayan Raya", "Bagoaingud", "Barimbingan", "Bayabao", "Buadi Alao", "Buadi Babai", "Buadi Oloc", "Buayaan Lilod", "Buayaan Madanding", "Buayaan Raya", "Bubong Dangiprampiai", "Dado", "Dangimprampiai", "Darimbang", "Dilausan", "Ditsaan", "Gadongan", "Linamon", "Lumbatan Ramain", "Maindig Ditsaan", "Mandara", "Maranao Timber", "Pagalongan Buadiadingan", "Pagalongan Ginaopan", "Pagalongan Masioon", "Pagalongan Proper", "Polo", "Ramain Poblacion", "Ramain Proper", "Rantian", "Sultan Pangadapun", "Sundiga Bayabao", "Talub", "Upper Pugaan"],
  "Saguiaran": ["Alinun", "Bagoaingud", "Basak Maito", "Batangan", "Bubong", "Cadayon", "Cadingilan", "Comonal", "Dilausan", "Dilimbayan", "Gadongan", "Limogao", "Linao", "Lumbac Toros", "Lumbayanague", "Maliwanag", "Mapantao", "Mipaga", "Natangcopan", "Pagalamatan", "Pamacotan", "Panggao", "Pantao Raya", "Pantaon", "Patpangkat", "Pawak", "Pindolonan", "Poblacion", "Salocad", "Sungcod"],
  "Tamparan": ["Balutmadiar", "Bangon", "Beruar", "Bocalan", "Cabasaran", "Dasomalong", "Dilausan", "Ginaopan", "Lalabuan", "Lilod Tamparan", "Lilod Tubok", "Lindongan", "Linuk", "Linuk Oriental", "Lumbac", "Lumbaca Ingud", "Lumbaca Lilod", "Lumbacaingud South", "Maidan Linuk", "Mala-abangon", "Maliwanag", "Mariatao Datu", "Minanga", "Miondas", "New Lumbacaingud", "Occidental Linuk", "Pagalamatan Linuk", "Pagayawan", "Picarabawan", "Pimbago-Pagalongan", "Pindolonan Mariatao Sarip", "Poblacion I", "Poblacion II", "Poblacion III", "Poblacion IV", "Raya Buadi Barao", "Raya Niondas", "Raya Tamparan", "Salongabanding", "Saminunggay", "Talub", "Tatayawan North", "Tatayawan South", "Tubok"],
  "Taraka": ["Bandera Buisan", "Boriongan", "Borowa", "Buadi Amao", "Buadi Amunta", "Buadi Amunud", "Buadi Arorao", "Buadi Atopa", "Buadi Dayomangga", "Buadi Dingun", "Buadi Ongcalo", "Bucalan", "Cadayonan Bagumbayan", "Caramat", "Carandangan Calopaan", "Datu Ma-as", "Dilabayan", "Dimayon", "Gapao Balindong", "Ilian", "Lumasa", "Lumasa Proper", "Lumbac Bagoaingud", "Lumbac Bubong Maindang", "Lumbac Pitakus", "Malungun", "Mangayao", "Maruhom", "Masolun", "Moriatao Loksa Datu", "Pagalamatan", "Pindolonan", "Pitakus", "Ririk", "Salipongan", "Sambolawan", "Samporna Salamatollah", "Sigayan Proper", "Somiorang Bandingun", "Sunding", "Sunggod", "Supangan", "Tupa-an Buadiatupa"],
  "Tubaran": ["Alog", "Bagiangun", "Beta", "Campo", "Datumanong", "Dinaigan", "Gadongan", "Gaput", "Guiarong", "Madaya", "Malaganding", "Metadicop", "Mindamudag", "Pagalamatan", "Paigoay-Pimbataan", "Poblacion", "Polo", "Riantaran", "Tangcal", "Tubaran Proper", "Wago"],
  "Tugaya": ["Bagoaingud", "Buadi Alawang", "Buadi Dico", "Bubong", "Campong Talao", "Cayagan", "Dandanun", "Dilimbayan", "Gurain", "Lumbac", "Maidan", "Mapantao", "Pagalamatan", "Pandiaranao", "Pindolonan I", "Pindolonan II", "Poblacion", "Putad", "Raya", "Sugod I", "Sugod Mawatan", "Sumbaga Rogong", "Tangcal"],
  "Wao": ["Amoyong", "Balatin", "Banga", "Bo-ot", "Buntongun", "Cebuano Group", "Christian Village", "Eastern Wao", "Extension Poblacion", "Gata", "Kabatangan", "Kadingilan", "Katutungan", "Kilikili East", "Kilikili West", "Malaigang", "Manila Group", "Milaya", "Mimbuaya", "Muslim Village", "Pagalongan", "Panang", "Park Area", "Pilintangan", "Serran Village", "Western Wao"],
  "Marogong": ["Bagumbayan", "Balut", "Bitayan", "Bolawan", "Bonga", "Cabasaran", "Cadayonan", "Cahera", "Cairantang", "Calumbog", "Canibongan", "Diragun", "Mantailoco", "Mapantao", "Marogong East", "Marogong Proper", "Mayaman", "Pabrica", "Paigoay Coda", "Pasayanan", "Piangologan", "Puracan", "Romagondong", "Sarang"],
  "Calanogas": ["Bubonga Ranao", "Calalaoan", "Gas", "Inoma", "Inudaran", "Luguna", "Mimbalawag", "Ngingir", "Pagalongan", "Panggawalupa", "Pantaon", "Piksan", "Pindolonan", "Punud", "Tagoranao", "Taliboboka", "Tambac"],
  "Buadiposo-Buntong": ["Bacolod", "Bangon", "Bangon Proper", "Boto Ragondingan", "Buadiposo Lilod", "Buadiposo Proper", "Buadiposo Raya", "Bubong", "Buntong Proper", "Cadayonan", "Dansalan", "Datu Tambara", "Dirisan", "Gata", "Kalakala", "Katogonan", "Lumbac", "Lumbatan Manacab", "Lumbatan Pataingud", "Lunduban", "Manacab", "Minanga", "Paling", "Pindolonan", "Pualas", "Ragondingan East", "Ragondingan Proper", "Ragondingan West", "Raya Buntong", "Sapot", "Tangcal", "Tarik", "Tuka"],
  "Maguing": ["Agagan", "Balagunun", "Balawag", "Balintao", "Bato-bato", "Bolao", "Borocot", "Borrowa", "Botud", "Buadiangkay", "Bubong", "Bubong Bayabao", "Camalig", "Cambong", "Dilausan", "Dilimbayan", "Ilalag", "Kianodan", "Lilod Borocot", "Lilod Maguing", "Lumbac", "Lumbac-Dimarao", "Madanding", "Madaya", "Maguing Proper", "Malungun", "Malungun Borocot", "Malungun Pagalongan", "Pagalongan", "Panayangan", "Pilimoknan", "Pindolonan", "Ragayan", "Sabala Dilausan"],
  "Picong": ["Anas", "Bara-as", "Biasong", "Bulangos", "Durian", "Ilian", "Liangan", "Maganding", "Maladi", "Mapantao", "Micalubo", "Mimbalawag", "Pindolonan", "Punong", "Ramitan", "Torogan", "Tual", "Tuca", "Ubanoban"],
  "Lumbayanague": ["Bagoaingud", "Balaigay", "Bualan", "Cabuntungan", "Cadayonan", "Cadingilan", "Cadingilan A", "Casalayan", "Dala", "Dilimbayan", "Diromoyod", "Kabasaran", "Lamin", "Mapantao-Balangas", "Miniros", "Nanagun", "Pantaon", "Pindolonan", "Pitatanglan", "Poctan", "Singcara", "Wago"],
  "Amai Manabilang": ["Bagumbayan", "Bandara-Ingud", "Comara", "Frankfort", "Lambanogan", "Lico", "Mansilano", "Natangcopan", "Pagalamatan", "Pagonayan", "Piagma", "Poblacion", "Punud", "Ranao-Baning", "Sagua-an", "Salam", "Sumugot"],
  "Tagoloan II": ["Bagoaingud", "Bantalan", "Bayog", "Cadayonan", "Dagonalan", "Dimalama", "Gayakay", "Inodaran", "Kalilangan", "Kianibong", "Kingan", "Kitaon", "Maimbaguiang", "Malinao", "Malingon", "Mama-an Pagalongan", "Marawi", "Sigayan", "Tagoloan Poblacion"],
  "Kapatagan": ["Bakikis", "Barao", "Bongabong", "Daguan", "Inudaran", "Kabaniakawan", "Kapatagan", "Lusain", "Matimos", "Minimao", "Pinantao", "Salaman", "Sigayan", "Tabuan", "Upper Igabay"],
  "Sultan Dumalondong": ["Bacayawan", "Buta", "Dinganun Guilopa", "Lumbac", "Malalis", "Pagalongan", "Tagoranao"],
  "Lumbaca-Unayan": ["Bangon", "Beta", "Calalon", "Calipapa", "Dilausan", "Dimapaok", "Lumbac Dilausan", "Oriental Beta", "Tringun"]
};
const OUTSIDE = 'Outside Lanao del Sur';
// no map pin in this build
const TOWNS = {};
const MAP = {small: [], w: 340, h: 260, lon0: 0, lat0: 0, kx: 1, ky: 1, coast: ''};

/* ---------- contacts ---------- */
const CONTACT = {
  email: 'plgu.lds@gmail.com',
  emergency: 'If someone is in danger, call <b>911</b> now, or call the Capitol at <b>+63 907 955 1205</b>.',
  office: 'New Capitol Complex, Marawi City, Lanao del Sur. Office hours: Monday to Friday, 8:00 AM to 5:00 PM.'
};

/* ---------- sample people ---------- */
const person = o => ({first: '', last: '', email: '', mobile: '', bday: '1985-05-14', sex: 'Female', house: '12', street: 'Sampaguita St.', brgy: 'Banggolo Poblacion', city: 'City of Marawi', work: 'no', occ: '', resid: {status: 'none', no: '', since: ''}, ...o});
const PEOPLE = {
  main: person({first: 'Amina', last: 'Salih', email: 'amina.salih@example.com', mobile: '0917 555 0110', bday: '1990-04-12', house: '24', street: 'Mabini St.', work: 'yes', occ: 'Teacher', resid: {status: 'verified', no: 'LDS-0421-8873', since: '2025-08-19'}}),
  fresh: {first: 'Yusop', last: 'Karim', email: 'yusop.karim@example.com', mobile: '0918 555 0142', bday: '1998-06-15', sex: 'Male', brgy: 'Campo Muslim', city: 'Malabang'},
  register: person({first: 'Fatima', last: 'Jalil', bday: '1994-08-21', house: '15', street: 'Rizal St.', brgy: 'Basak Malutlut', resid: {}}),
  deskId: person({first: 'Josefa', last: 'Lim', bday: '1968-03-09', house: '8', street: 'Bonifacio St.', brgy: 'Bangon', resid: {}}),
  walkNoPhone: person({first: 'Kalima', last: 'Abdul', bday: '1952-11-02', house: '41', street: 'Luna St.', temp: 1}),
  walkPay: person({first: 'Sitti', last: 'Omar', mobile: '0917 555 0121', temp: 1}),
  walkFix: person({first: 'Benjie', last: 'Flores', mobile: '0918 555 0177', sex: 'Male', bday: '1991-01-23', brgy: 'Basak Malutlut', temp: 1}),
  walkAccount: person({first: 'Hassan', last: 'Idris', mobile: '0917 555 0188', sex: 'Male', bday: '1989-07-30', email: 'hassan.idris@example.com', brgy: 'Bangon'})
};
const EVALUATOR = 'Nadia Ismael';

/* ---------- sample records ---------- */
const seed = D => ({
  user: {...PEOPLE.main, resid: {...PEOPLE.main.resid}},
  apps: [
    {ref: 'MCH-2026-118204', svc: 'machinery', title: 'Farm Machinery Rental — New request', status: 'payment', orig: 'FOR PAYMENT', fee: 1500, fees: [{label: 'Booking fee', amt: 500}, {label: 'Hand tractor rental', amt: 1000}], created: D(6), updated: D(1, 15), stage: 3, hist: [['submitted', D(6), 'You'], ['evaluation', D(5), 'OPAG', 'Documents complete.'], ['payment', D(1, 15), EVALUATOR + ' · OPAG Evaluator', 'Approved. Fee to pay: ₱1,500.00.']]},
    {ref: 'ASM-2026-044917', svc: 'assess', title: 'Real property — Transfer of a tax declaration', status: 'returned', orig: 'RETURNED TO APPLICANT', fee: 0, created: D(9), updated: D(2, 11), stage: 2, remark: 'The scan of the deed of sale is unreadable. Please upload a clearer copy.',
      files: [{label: 'Valid ID', file: 'national-id.jpg', size: '640 KB'}, {label: 'Title or deed of the property', file: 'deed-of-sale-scan.pdf', size: '3.1 MB'}],
      ans: [['What do you need?', 'Transfer of a tax declaration'], ['Name of the property owner', 'Amina Salih'], ['Kind of property', 'Residential']],
      fix: [{label: 'Title or deed of the property', why: 'Blurry or hard to read', note: 'The scan of the deed of sale is unreadable. Please upload a clearer copy.'}], okd: ['Application form', 'Valid ID'],
      hist: [['submitted', D(9), 'You'], ['evaluation', D(8), 'Provincial Assessor', 'Request checked.'], ['returned', D(2, 11), EVALUATOR + ' · Provincial Assessor Evaluator', 'The scan of the deed of sale is unreadable. Please upload a clearer copy.']]},
    {ref: 'MED-2026-772031', svc: 'medcert', title: 'Medical certificate — Check-up or consultation', status: 'evaluation', orig: 'PROCESSING', fee: 100, created: D(3), updated: D(1, 9), stage: 0, hist: [['submitted', D(3), 'You'], ['evaluation', D(1, 9), 'Provincial Health Office', 'Request is being processed.']]},
    {ref: 'ASK-2026-310558', svc: 'ask', title: 'Ask a Capitol Office — Requirements', status: 'submitted', orig: 'RECEIVED', fee: 0, created: D(0, 8), updated: D(0, 8), stage: 0, hist: [['submitted', D(0, 8), 'You', 'Sent to the Public Assistance Desk.']]},
    {ref: 'TAX-2026-109812', svc: 'tax', title: 'Local tax payment — TD-2026-00984', status: 'completed', orig: 'PAID', fee: 2860.75, created: D(20), updated: D(20), stage: 5, or: 'eOR-2026-5521873', hist: [['submitted', D(20), 'You'], ['payment', D(20), 'System', 'Assessed dues ₱2,860.75'], ['completed', D(20), 'Provincial Treasurer', 'Paid via GCash. eOR issued instantly.']]},
    {ref: 'AID-2026-102210', svc: 'aid', title: 'Relief and aid — Medical assistance', status: 'draft', orig: 'SAVED AS DRAFT', fee: 0, created: D(4), updated: D(4), stage: 0, hist: [['draft', D(4), 'You', 'Saved as draft.']]}
  ],
  // applications from other people, for the staff views
  queue: [
    {ref: 'MCH-2026-151902', svc: 'machinery', title: 'Farm Machinery Rental — Repeat request', who: 'Rahim Sali · Sample Farmers Association', status: 'evaluation', stage: 1, sub: D(2), dept: 'OPAG', fee: 0},
    {ref: 'AID-2026-120145', svc: 'aid', title: 'Relief and aid — Burial assistance', who: 'Nur Hassan', status: 'evaluation', stage: 0, sub: D(4), dept: 'PSWDO', fee: 0},
    {ref: 'ASM-2026-118377', svc: 'assess', title: 'Real property — Certified copy of a tax declaration', who: 'Liza Ramos', status: 'evaluation', stage: 2, sub: D(1), dept: 'Provincial Assessor', fee: 0},
    {ref: 'SEED-2026-145102', svc: 'seeds', title: 'Seeds, Seedlings and Fertilizer — Seeds', who: 'Hadja Sampang', status: 'evaluation', stage: 1, sub: D(5), dept: 'OPAG', fee: 0},
    {ref: 'MED-2026-130441', svc: 'medcert', title: 'Medical certificate — Confinement', who: 'Pedro Bautista', status: 'evaluation', stage: 0, sub: D(7), dept: 'Provincial Health Office', fee: 0}
  ],
  payq: [],
  receipts: [{or: 'eOR-2026-5521873', ref: 'TAX-2026-109812', what: 'Local tax payment — TD-2026-00984', amt: 2860.75, ch: 'GCash', date: D(20)}],
  cart: [],
  vault: [
    {id: 'v1', name: 'Resident verification slip', type: 'ID', status: 'verified', date: D(400), used: 6},
    {id: 'v2', name: 'National ID', type: 'ID', status: 'verified', date: D(210), used: 3},
    {id: 'v3', name: 'Barangay Clearance — Banggolo Poblacion', type: 'Clearance', status: 'expiring', date: D(170), used: 2, exp: 'Jan 15, 2027'},
    {id: 'v4', name: 'Proof of Billing — Electric bill, Nov 2026', type: 'Proof of address', status: 'pending', date: D(3), used: 0}
  ],
  notifs: [
    {id: 1, t: 'payment', ttl: 'Your farm machinery rental is ready for payment', body: 'Assessed fee ₱1,500.00. Pay online to confirm your rental.', ref: 'MCH-2026-118204', at: D(1, 15), read: false, ch: ['In-app', 'Email', 'SMS']},
    {id: 2, t: 'returned', ttl: 'Real property request returned', body: 'The evaluator asked for a clearer copy of the deed of sale.', ref: 'ASM-2026-044917', at: D(2, 11), read: false, ch: ['In-app', 'Email', 'SMS']},
    {id: 3, t: 'info', ttl: 'Medical certificate request is being processed', body: 'The Provincial Health Office has started processing your request.', ref: 'MED-2026-772031', at: D(1, 9), read: true, ch: ['In-app', 'Email']},
    {id: 4, t: 'doc', ttl: 'Barangay Clearance expires soon', body: 'Renew it before Jan 15, 2027 to keep using it in applications.', at: D(2, 8), read: true, ch: ['In-app']}
  ],
  settings: {banner: 'Sample notice: Lanao del Sur e-Services will be unavailable on Monday, Dec 28, 2026, 8:00–10:00 PM.', bannerOn: false},
  audit: [[D(0, 9), 'super.admin', 'Published the maintenance notice for Dec 28'], [D(1, 15), 'nadia.ismael', 'Approved MCH-2026-118204 for billing'], [D(2, 11), 'nadia.ismael', 'Asked to fix ASM-2026-044917'], [D(3, 16), 'dept.opag', 'Updated the time limit for farm machinery rentals'], [D(4, 10), 'super.admin', 'Opened seeds and fertilizer requests']],
  users: [['Amina Salih', 'amina.salih@example.com', 'Citizen', 'Active'], ['Rahim Sali', 'rahim.sali@example.com', 'Citizen', 'Active'], ['Nur Hassan', 'nur.hassan@example.com', 'Citizen', 'Locked'], [EVALUATOR, 'evaluator03@example.com', 'Evaluator', 'Active'], ['PTO Cashier 01', 'cashier01@example.com', 'Cashier', 'Active']],
  dept: {name: 'OPAG', fields: [], fees: [], sla: [['Checking', 3]], evals: []},
  role: 'public', authed: false, guest: false
});

/* payments: [reference, payor, service, amount, channel, result, days ago, hour, note] */
const PAYMENTS = [
  ['ASM-2026-170412', 'Mark Reyes', 'assess', 100, 'PesoNet', 'pay-verified', 0, 9, 'Matched to the Provincial Treasury bank statement.'],
  ['MCH-2026-149870', 'Sample Farmers Cooperative', 'machinery', 5500, 'InstaPay', 'pay-verified', 0, 11, ''],
  ['MED-2026-117905', 'Grace Lim', 'medcert', 100, 'PesoNet', 'pay-rejected', 0, 14, 'Amount on the proof (₱10.00) does not match the assessed fee (₱100.00).'],
  ['TAX-2026-109340', 'Carlos Mendoza', 'tax', 6210.4, 'GCash', 'pay-online', 1, 8, ''],
  ['TAX-2026-144120', 'Sample Hardware', 'tax', 14880, 'PesoNet', 'pay-verified', 1, 10, ''],
  ['MCH-2026-130102', 'Omar Tahil', 'machinery', 1500, 'Over-the-counter deposit', 'pay-rejected', 1, 15, 'Deposit slip is unreadable. Please upload a clearer photo.'],
  ['MED-2026-169981', 'Joy Santos', 'medcert', 100, 'Maya', 'pay-online', 2, 13, ''],
  ['ASM-2026-149001', 'Rosita Tan', 'assess', 100, 'PesoNet', 'pay-verified', 3, 9, ''],
  ['TAX-2026-117511', 'Nilo Garcia', 'tax', 1980.25, 'Card', 'pay-online', 3, 16, '']
];
/* evaluator decisions: [reference, title, applicant, service, result, days ago, hour, note] */
const DECISIONS = [
  ['MCH-2026-150980', 'Farm Machinery Rental — New request', 'Omar Tahil', 'machinery', 'ev-approve', 0, 10, 'All documents complete. Fee ₱1,500.00.'],
  ['ASM-2026-118020', 'Real property — New assessment', 'Ella Navarro', 'assess', 'ev-approve', 0, 11, 'Approved for billing. Fee ₱100.00.'],
  ['AID-2026-119877', 'Relief and aid — Medical assistance', 'Ben Ocampo', 'aid', 'ev-return', 0, 13, 'The hospital bill has no date. Please upload a complete copy.'],
  ['SEED-2026-150544', 'Seeds, Seedlings and Fertilizer — Seeds', 'Halima Asid', 'seeds', 'ev-approve', 1, 9, 'Requirements complete.'],
  ['MCH-2026-130288', 'Farm Machinery Rental — New request', 'Rey Aquino', 'machinery', 'ev-deny', 1, 15, 'No machine is free on the dates requested.'],
  ['MED-2026-117760', 'Medical certificate — Check-up or consultation', 'Jun Alih', 'medcert', 'ev-approve', 2, 10, '']
];
/* the signed-in citizen's own payments: [reference, title, service, amount, channel, result, days ago, hour, receipt, note] */
const OWN_PAYMENTS = [
  ['TAX-2026-109812', 'Local tax payment — TD-2026-00984', 'tax', 2860.75, 'GCash', 'pay-online', 20, 10, 'eOR-2026-5521873', ''],
  ['MED-2026-165110', 'Medical certificate — Treatment of an injury', 'medcert', 100, 'PesoNet', 'pay-rejected', 9, 14, '', 'Bank reference not found in the Provincial Treasury bank statement.'],
  ['MED-2026-165110', 'Medical certificate — Treatment of an injury', 'medcert', 100, 'Maya', 'pay-online', 9, 16, 'eOR-2026-5490217', '']
];
/* bank transfers waiting for the cashier */
const TRANSFERS = D => [
  {ref: 'ASM-2026-171880', who: 'Ana Villanueva', svc: 'assess', title: 'Real property — Certified copy of a tax declaration', amt: 100, paid: 100, ch: 'PesoNet', sub: D(1, 13), proof: 'pesonet-ref-88213.pdf', bank: 'PN88213405', acct: 'BPI •••• 2291'},
  {ref: 'MCH-2026-150113', who: 'Sample Farmers Association', svc: 'machinery', title: 'Farm Machinery Rental — Repeat request', amt: 5500, paid: 5500, ch: 'PesoNet', sub: D(2, 10), proof: 'bank-transfer-0927.png', bank: 'PN88190277', acct: 'BDO •••• 7710'},
  {ref: 'MED-2026-118455', who: 'Rosa Dimaculangan', svc: 'medcert', title: 'Medical certificate — Confinement', amt: 100, paid: 50, ch: 'InstaPay', sub: D(0, 8), proof: 'instapay-receipt.jpg', bank: 'IP33019872', acct: 'GoTyme •••• 0451'},
  {ref: 'TAX-2026-145230', who: 'Sample Trading Corp.', svc: 'tax', title: 'Local tax payment — TD-2026-01045', amt: 9875.6, paid: 9875.6, ch: 'Over-the-counter deposit', sub: D(0, 10), proof: 'deposit-slip-landbank.jpg', bank: 'LBP-OTC-552180', acct: 'Landbank deposit'}
];
const UNMATCHED = D => ({ref: 'ASM-2026-130377', who: 'Danilo Perez', svc: 'assess', title: 'Real property — Reassessment', amt: 100, paid: 100, ch: 'PesoNet', sub: D(1, 15), proof: 'transfer-screenshot.png', bank: 'PN-UNKNOWN-77', acct: 'Metrobank •••• 8832', nf: true});
/* someone with a code who will pay at the Capitol */
const COUNTER = D => ({code: 'PAY-20418', who: 'Omar Tahil', at: D(0, 9), items: [{ref: 'MCH-2026-150980', svc: 'machinery', title: 'Farm Machinery Rental — New request', amt: 1500}, {ref: 'MED-2026-119412', svc: 'medcert', title: 'Medical certificate — Check-up or consultation', amt: 100}]});

/* walk-in applications: who, reference, service, title, plus what differs from a new filing */
const WALKINS = [
  {who: 'walkNoPhone', state: 'done', ref: 'MCH-2026-204417', svc: 'machinery', title: 'Farm Machinery Rental — New request', fees: [{label: 'Booking fee', amt: 500}, {label: 'Hand tractor rental', amt: 1000}], or: 'eOR-2026-5510442', permit: 'FMR-2026-40218',
    ans: [['What would you like to do?', 'New request'], ['Which machine do you need?', PERMIT_TYPES[0]], ['Full name', ''], ['Mobile', ''], ['Crop', 'Rice'], ['Farm area (hectares)', '2']], files: [{label: 'Valid ID', file: 'senior-id.jpg', size: '700 KB'}]},
  {who: 'walkPay', state: 'pay', ref: 'MED-2026-310552', svc: 'medcert', title: 'Medical certificate — Check-up or consultation', fees: [{label: 'Medical certificate', amt: 100}],
    ans: [['What is the certificate for?', 'Check-up or consultation'], ['Full name', ''], ['Mobile', ''], ['Purpose', 'Employment']], files: [{label: 'Valid ID', file: 'national-id.jpg', size: '540 KB'}]},
  {who: 'walkFix', state: 'fix', ref: 'ASM-2026-310617', svc: 'assess', title: 'Real property — Certified copy of a tax declaration',
    ans: [['What do you need?', 'Certified copy of a tax declaration'], ['Full name', ''], ['Mobile', ''], ['Name of the property owner', 'Benjie Flores'], ['Kind of property', 'Residential']], files: [{label: 'Valid ID', file: 'drivers-license.jpg', size: '540 KB'}, {label: 'Title or deed of the property', file: 'land-title.pdf', size: '1.4 MB'}],
    fix: {label: 'Title or deed of the property', why: 'Blurry or hard to read', note: 'The title number can’t be read.'}}
];

/* ---------- help chat: words people type, in English and Filipino ---------- */
const CHAT = {
  machinery: 'tractor|machine|machinery|rental|rent|araro|harvester',
  seeds: 'seed|seedling|fertili[sz]er|binhi|abono|punla|crop|farm help',
  vet: 'vet|rabies|deworm|livestock|animal|aso|baka|kalabaw|kambing',
  tax: 'amilyar|property tax|land tax|local tax|pay.*\\btax|buwis|\\brpt\\b',
  assess: 'assess|apprais|tax declaration|property value|lupa|title of land',
  aid: 'relief|aid|crisis|burial|libing|ayuda|tulong|financial assistance|medical assistance|social welfare',
  medcert: 'medical cert|med ?cert|medical certificate|hospital record',
  training: 'training|dressmaking|curtain|bag making|cookery|livelihood|kabuhayan',
  coop: 'coop|cooperative|kooperatiba',
  ask: 'ask|complain|reklamo|inquiry|feedback|tanong',
  'resid-app': 'resident verif|verif|resident no|proof of residency'
};
/* buttons shown on the login page */
const POPULAR = [['tax', 'peso', 'Pay local tax'], ['machinery', 'build', 'Rent a tractor'], ['aid', 'heart', 'Relief and aid'], ['medcert', 'file', 'Medical certificate'], ['ask', 'msg', 'Ask an office']];
const QUICK = ['tax', 'machinery', 'aid', 'medcert'];
const DESK_TOP = ['aid', 'seeds', 'medcert', 'machinery', 'resid-app'];


return {TBC, CATS, SV, GUEST_OK, REF, PERMITS, BILL, TERMS, FORMS, BRGY, OUTSIDE, TOWNS, MAP, CONTACT, PEOPLE, EVALUATOR, seed, PAYMENTS, DECISIONS, OWN_PAYMENTS, TRANSFERS, UNMATCHED, COUNTER, WALKINS, CHAT, POPULAR, QUICK, DESK_TOP};
})();
