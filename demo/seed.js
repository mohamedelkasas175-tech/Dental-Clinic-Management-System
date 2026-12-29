// Executed with the repository's Sheet test doubles, after loading Code.gs.
// Use new values on each run so no persistent credentials ship in the repository.
// The application uses ISO calendar dates and Cairo wall time in the audit log.
Utilities.parseDate = value => new Date(value + 'T12:00:00Z');
Utilities.formatDate = (date, timeZone, pattern) => {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map(v => [v.type,v.value]));
  return [p.year,p.month,p.day].join('-') + (pattern.includes('HH') ? ' ' + [p.hour,p.minute,p.second].join(':') : '');
};
const sample = Object.fromEntries(['Manager', 'Reception', 'Secretary'].map(role =>
  [role, crypto.randomBytes(9).toString('hex')]));
for (const [role, secret] of Object.entries(sample)) {
  authConfig_.accounts[role] = qaAccount(role, secret);
}
const salt = crypto.randomBytes(24);
const iv = crypto.randomBytes(12);
const key = crypto.pbkdf2Sync(sample.Manager, salt, 1000000, 32, 'sha256');
const seal = crypto.createCipheriv('aes-256-gcm', key, iv);
seal.setAAD(Buffer.from('Clinic-v2:manager-vault'));
const sealed = Buffer.concat([seal.update(JSON.stringify(sample)), seal.final(), seal.getAuthTag()]);
authConfig_.vault = {
  iv: iv.toString('base64'), salt: salt.toString('base64'), blob: sealed.toString('base64')
};
key.fill(0);

add('Setting', [
  ['Ortho', 'Supplies', 'box', 'Draft', 'Reported', 'High', 'Active', 'Manager', 'Active'],
  ['Sterilization', 'Hygiene', 'pack', 'Ordered', 'In Progress', 'Medium', 'Under Maintenance', 'Reception', 'Inactive'],
  ['Surgery', 'Restorative', 'unit', 'Received', 'Completed', 'Low', 'Inactive', 'Secretary'],
  ['', '', '', 'Cancelled', 'Cancelled']
]);
add('Equipment', [
  ['EQ-001','Dental chair','Treatment','','','','Ortho','Room 1',iso(-320),iso(6),'Active','','Station',1],
  ['EQ-002','Autoclave','Sterilization','','','','Sterilization','Room 2',iso(-60),iso(300),'Active','','Unit',1],
  ['EQ-003','Curing light','Restorative','','','','Surgery','Room 3',iso(-48),iso(40),'Active','','Instrument',1]
]);
add('Users', [
  ['U1','Sample manager','Manager','Ortho','','','Active'],
  ['U2','Front desk','Reception','Surgery','','','Active'],
  ['U3','Office desk','Secretary','Sterilization','','','Active']
]);
add('Suppliers', [['S1','Example Supply','','','','','Supplies','','Active']]);
add('Materials', [
  ['M1','Face masks','Supplies','box',0,1,'Cabinet A','','Active'],
  ['M2','Nitrile gloves','Supplies','box',5,5,'Cabinet B','','Active'],
  ['M3','Sterilization pouches','Hygiene','pack',12,4,'Cabinet C','','Active'],
  ['M4','Composite resin','Restorative','unit',8,3,'Cabinet D','','Active']
]);
add('Maintenance Requests',[
  ['MR-001','EQ-001','U1','Ortho',iso(-1),'Check foot pedal','High','U2','Reported','','','',''],
  ['MR-002','EQ-002','U3','Sterilization',iso(-10),'Seal inspection','Low','U1','Completed','Replaced seal',iso(-7),42,'']
]);
const HtmlService = {
  createHtmlOutputFromFile: () => ({ getContent: () => template }),
  createHtmlOutput: body => ({ body, setTitle(){return this}, addMetaTag(){return this} })
};
({ sample, html: doGet().body, endpoints: { clinicLogin, clinicCall, clinicLogout, clinicVault } });

