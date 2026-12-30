// Public reference build. No account, database or URL fallback.
function authSettings_(raw,pepper,env){
 const stop=()=>{throw Error('Clinic authentication is not configured.')};
 let a;try{a=JSON.parse(raw)}catch(_){stop()}
 const code=x=>typeof x==='string'&&/^[A-Za-z0-9+/]{43}=$/.test(x);
 const names=['Manager','Reception','Secretary'];
 // Existing installations may supply the compatible bound-v1 format.
 const migrated=!!a && a.format==='bound-v1';
 if(a && a.format!==undefined&&!migrated)stop();
 if(migrated && (!a.userSalts||!names.every(n=>typeof a.userSalts[n]==='string'&&/^[0-9a-f]{32}$/i.test(a.userSalts[n]))))stop();
 if(!a||a.v!==2||a.env!==env||!code(pepper)||!/^[a-f0-9]{48}$/.test(a.seed||'')||
    !a.accounts||Object.keys(a.accounts).length!==3||!names.every(n=>a.accounts[n]&&code(a.accounts[n].login))||
    !code(a.accounts.Manager.view)||new Set([...names.map(n=>a.accounts[n].login),a.accounts.Manager.view]).size!==4||
    !a.vault||!(migrated?/^[A-Za-z0-9+/]{22}==$/:/^[A-Za-z0-9+/]{32}$/).test(a.vault.salt||'')||!/^[A-Za-z0-9+/]{16}$/.test(a.vault.iv||'')||
    !/^[A-Za-z0-9+/]{65,2600}={0,2}$/.test(a.vault.blob||''))stop();
 // Return only expected fields. Only the authenticated manager can receive the sealed payload.
 const userSalts=migrated?Object.fromEntries(names.map(n=>[n.toLowerCase(),a.userSalts[n]])):null;
 return {accounts:a.accounts,seed:a.seed,pepper,userSalts,vault:{iv:a.vault.iv,salt:a.vault.salt,blob:a.vault.blob,compat:migrated},env}
}
function accessPage_(){
 const page=HtmlService.createHtmlOutputFromFile('Index').getContent();
 // HtmlService can remove JS comments before substitution. Match the declaration instead.
 const slot=/\bconst\s+accountSalts\s*=[^;\r\n]*\bnull\s*;/g;
 if((page.match(/__CLINIC_PUBLIC_SALT__/g)||[]).length!==1||(page.match(slot)||[]).length!==1)
   throw Error('Authentication page mismatch.');
 const declaration='const accountSalts='+JSON.stringify(authConfig_.userSalts)+';';
 const rendered=page.replace('__CLINIC_PUBLIC_SALT__',authConfig_.seed).replace(slot,()=>declaration);
 return HtmlService.createHtmlOutput(rendered)
}
function clinicReleaseConfig_(p,scriptId){
 const stop=()=>{throw Error('Clinic release is not configured or approved.')};
 if(!p||p.CLINIC_APPROVAL!=='sandbox-v1'||!scriptId||p.CLINIC_PROJECT_ID!==scriptId||
    !/^[a-zA-Z0-9_-]{20,150}$/.test(p.CLINIC_BOOK_ID||'')||
    !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,170}\/exec$/.test(p.CLINIC_WEB_APP_URL||''))stop();
 let config;
 try{config=authSettings_(p.CLINIC_AUTH_V2,p.CLINIC_PEPPER_V2,'release')}catch(_){stop()}
 return {id:p.CLINIC_BOOK_ID,url:p.CLINIC_WEB_APP_URL,auth:config}
}
const release_=clinicReleaseConfig_(PropertiesService.getScriptProperties().getProperties(),ScriptApp.getScriptId());
const SPREADSHEET_ID=release_.id;
let clinicBook_;
function confirmClinicBook_(book){
 const required=['Equipment','Users','Maintenance Requests','Setting','Materials','Suppliers','Purchase orders','Purchase Order Items'];
 if(!book||book.getId()!==SPREADSHEET_ID||book.getName()!=='Dental Operations Sandbox'||
    !required.every(k=>{const s=book.getSheetByName(k);return s&&s.getLastRow()>=1}))throw Error('Clinic workbook mismatch. Access stopped.');
 return book
}
function clinicBookAccess_(){
 if(!clinicBook_)clinicBook_=confirmClinicBook_(SpreadsheetApp.openById(SPREADSHEET_ID));
 return clinicBook_
}
function clinicDate_(value){
  if(!value)return '';
  if(value instanceof Date)return Utilities.formatDate(value,clinicBookAccess_().getSpreadsheetTimeZone(),'yyyy-MM-dd');
  const text=String(value);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||!Number.isFinite(Date.parse(text))||new Date(text).toISOString().slice(0,10)!==text)throw Error('Invalid date. Use YYYY-MM-DD.');
  return text;
}
function clinicEquipmentDates_(e){
  const purchase=clinicDate_(e.purchaseDate),end=clinicDate_(e.warrantyExpiry);
  if(purchase&&end&&end<purchase)throw Error('Warranty expiry cannot be earlier than purchase date.');
}
function doGet() {
  return accessPage_()
    .setTitle('Clinic Management System').addMetaTag('viewport','width=device-width, initial-scale=1');
}

function addMaterial_(material) {


  try {
    const ss = clinicBookAccess_();
    const sheet = ss.getSheetByName('Materials');

    if (!sheet) {
      throw new Error('Materials sheet not found');
    }

    if (!material || typeof material !== 'object') {
  throw new Error('Invalid material data.');
}

if (
  typeof material.name !== 'string' ||
  !material.name.trim() ||
  !material.category ||
  !material.unit
) {
  throw new Error('Name, Category and Unit are required.');
}

const options = getMaterialFormOptions_();

if (!options.categories.includes(material.category)) {
  throw new Error('Invalid material category.');
}

if (!options.units.includes(material.unit)) {
  throw new Error('Invalid material unit.');
}

if (!options.statuses.includes(material.active || 'Active')) {
  throw new Error('Invalid material status.');
}

    const currentStock = numberStock_(material.currentStock||0);
    const minimumStock = numberStock_(material.minimumStock||0);

    if (
      !Number.isFinite(currentStock) ||
      !Number.isFinite(minimumStock) ||
      currentStock < 0 ||
      minimumStock < 0
    ) {
      throw new Error('Stock values must be valid non-negative numbers.');
    }

    const lastRow = sheet.getLastRow();
    let maxId = 0;

    if (lastRow >= 2) {
      const ids = sheet.getRange(2, 1, lastRow - 1, 1)
        .getDisplayValues();

      ids.forEach(row => {
        const match = row[0].match(/^MAT-(\d+)$/);

        if (match) {
          maxId = Math.max(maxId, Number(match[1]));
        }
      });
    }

    const newId = 'MAT-' + String(maxId + 1).padStart(3, '0');

    sheet.appendRow([
      newId,
      material.name.trim(),
      material.category,
      material.unit,
      currentStock,
      minimumStock,
      material.location || '',
      material.notes || '',
      material.active || 'Active'
    ]);

    return {
      success: true,
      materialId: newId
    };

  } finally {
    /* Serialized in clinicCall */
  }
}
function getMaterialFormOptions_() {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Setting');

  if (!sheet) {
    throw new Error('Setting sheet not found');
  }

  const getOptions=column=>settingCol_(column-1);
  return {
    categories: getOptions(2),
    units: getOptions(3),
    statuses: getOptions(9)
  };
}
function getPurchaseOrderFormOptions_() {
  const ss = clinicBookAccess_();

  function getRows(sheetName, columns) {
    const sheet = ss.getSheetByName(sheetName);

    if (!sheet) {
      throw new Error('Sheet not found: ' + sheetName);
    }

    const lastRow = sheet.getLastRow();

    if (lastRow < 2) return [];

    return sheet.getRange(2, 1, lastRow - 1, columns)
      .getDisplayValues()
      .filter(row => row[0].trim() !== '');
  }

  const suppliers = getRows('Suppliers', 9)
    .filter(row => row[8] === 'Active')
    .map(row => ({
      id: row[0],
      name: row[1]
    }));

  const users = getRows('Users', 8)
    .filter(row => row[6] === 'Active')
    .map(row => ({
      id: row[0],
      name: row[1]
    }));

  const materials = getRows('Materials', 9)
    .filter(row => row[8] === 'Active')
    .map(row => ({
      id: row[0],
      name: row[1],
      unit: row[3]
    }));

  const setting = ss.getSheetByName('Setting');

  return {
    suppliers: suppliers,
    users: users,
    materials: materials,
    departments: settingCol_(0),
    statuses: settingCol_(3)
  };
}
function getNextItemNumber_(sheet) {
  const values = sheet.getRange(
    2, 1, sheet.getMaxRows() - 1, 1
  ).getDisplayValues().flat();

  let maxNumber = 0;

  values.forEach(value => {
    const match = value.match(/^POI-(\d+)$/);

    if (match) {
      maxNumber = Math.max(maxNumber, Number(match[1]));
    }
  });

  return maxNumber + 1;
}

function getEquipment_() {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Equipment');

  if (!sheet) {
    throw new Error('Equipment sheet not found.');
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) return [];

  const data = sheet.getRange(2, 1, lastRow - 1, 14)
    .getDisplayValues();

  return data
    .filter(row => row[0].trim() !== '')
    .map(row => ({
      id: row[0],
      name: row[1],
      category: row[2],
      brand: row[3],
      model: row[4],
      serialNumber: row[5],
      department: row[6],
      location: row[7],
      purchaseDate: row[8],
      warrantyExpiry: row[9],
      status: row[10],
      notes: row[11],
      equipmentType: row[12],
      amount: row[13]
    }));
}

function getEquipmentFormOptions_() {
  const ss = clinicBookAccess_();
  const settingsSheet = ss.getSheetByName('Setting');

  if (!settingsSheet) {
    throw new Error('Setting sheet not found.');
  }

  const departments = settingCol_(0);

  const statuses = settingCol_(6);

  return {
    departments: departments,
    statuses: statuses
  };
}

function addEquipment_(equipment) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Equipment');

  if (!sheet) {
    throw new Error('Equipment sheet not found.');
  }

  if (!equipment.name || !equipment.name.trim()) {
    throw new Error('Equipment name is required.');
  }

  if (!['Device', 'Instrument'].includes(equipment.equipmentType)) {
    throw new Error('Invalid equipment type.');
  }

  clinicEquipmentDates_(equipment);
  const amount = Number(equipment.amount);

  if (!Number.isInteger(amount) || amount < 1) {
    throw new Error('Amount must be a positive whole number.');
  }

  const settings = getEquipmentFormOptions_();

  if (!settings.departments.includes(equipment.department)) {
    throw new Error('Invalid department.');
  }

  if (!settings.statuses.includes(equipment.status)) {
    throw new Error('Invalid equipment status.');
  }



  try {
    const lastRow = sheet.getLastRow();
    const ids = lastRow >= 2
      ? sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues().flat()
      : [];

    let maxNumber = 0;

    ids.forEach(id => {
      const match = id.match(/^EQ-(\d+)$/);
      if (match) {
        maxNumber = Math.max(maxNumber, Number(match[1]));
      }
    });

    const newId = 'EQ-' + String(maxNumber + 1).padStart(3, '0');

    const newRow = [
      newId,
      equipment.name.trim(),
      equipment.category || '',
      equipment.brand || '',
      equipment.model || '',
      equipment.serialNumber || '',
      equipment.department,
      equipment.location || '',
      equipment.purchaseDate || '',
      equipment.warrantyExpiry || '',
      equipment.status,
      equipment.notes || '',
      equipment.equipmentType,
      amount
    ];

    const nextRow = Math.max(lastRow + 1, 2);

    sheet.getRange(nextRow, 1, 1, 14).setValues([newRow]);

    return {
      success: true,
      equipmentId: newId
    };

  } finally {
    /* Serialized in clinicCall */
  }
}

function getMaintenanceFormOptions_() {
  const ss = clinicBookAccess_();

  const equipmentSheet = ss.getSheetByName('Equipment');
  const usersSheet = ss.getSheetByName('Users');
  const settingsSheet = ss.getSheetByName('Setting');

  if (!equipmentSheet || !usersSheet || !settingsSheet) {
    throw new Error('Required sheets were not found.');
  }

  const equipmentData = equipmentSheet.getDataRange().getDisplayValues();
  const usersData = usersSheet.getDataRange().getDisplayValues();

  const equipment = equipmentData.slice(1)
    .filter(row => row[0] && row[10] !== 'Retired')
    .map(row => ({
      id: row[0],
      name: row[1],
      department: row[6]
    }));

  const users = usersData.slice(1)
    .filter(row => row[0] && row[6] === 'Active')
    .map(row => ({
      id: row[0],
      name: row[1],
      role: row[2]
    }));

  const departments = settingCol_(0);

  const priorities = settingCol_(5);

  const statuses = settingCol_(4);

  return {
    equipment: equipment,
    users: users,
    departments: departments,
    priorities: priorities,
    statuses: statuses
  };
}
function saveMaintenanceRequest_(request) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Maintenance Requests');

  if (!sheet) {
    throw new Error('Maintenance Requests sheet not found.');
  }

  // Validate required fields
  if (
    !request.equipmentId ||
    !request.reportedBy ||
    !request.department ||
    !request.priority ||
    !request.status ||
    !request.problem ||
    !request.problem.trim()
  ) {
    throw new Error('Please complete all required fields.');
  }

  // Validate dropdown values
  const options = getMaintenanceFormOptions_();

  if (!options.equipment.some(item => item.id === request.equipmentId)) {
    throw new Error('Invalid equipment selected.');
  }

  if (!options.users.some(user => user.id === request.reportedBy)) {
    throw new Error('Invalid reporting user selected.');
  }

  if (
    request.assignedTo &&
    !options.users.some(user => user.id === request.assignedTo)
  ) {
    throw new Error('Invalid assigned user selected.');
  }

  if (!options.departments.includes(request.department)) {
    throw new Error('Invalid department.');
  }

  if (!options.priorities.includes(request.priority)) {
    throw new Error('Invalid priority.');
  }

  if (!options.statuses.includes(request.status)) {
    throw new Error('Invalid maintenance status.');
  }



  try {
    const lastRow = sheet.getLastRow();

    const ids = lastRow >= 2
      ? sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues().flat()
      : [];

    let maxNumber = 0;

    ids.forEach(id => {
      const match = id.match(/^MR-(\d+)$/);

      if (match) {
        maxNumber = Math.max(maxNumber, Number(match[1]));
      }
    });

    const newId = 'MR-' + String(maxNumber + 1).padStart(3, '0');

    const newRow = [
      newId,
      request.equipmentId,
      request.reportedBy,
      request.department,
      new Date(),
      request.problem.trim(),
      request.priority,
      request.assignedTo || '',
      request.status,
      '',
      '',
      '',
      request.notes || ''
    ];

    sheet.getRange(lastRow + 1, 1, 1, 13).setValues([newRow]);

    return {
      success: true,
      requestId: newId
    };

  } finally {
    /* Serialized in clinicCall */
  }
}
function getMaintenanceRequestById_(requestId) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Maintenance Requests');

  if (!sheet) {
    throw new Error('Maintenance Requests sheet not found.');
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    throw new Error('No maintenance requests found.');
  }

  const data = sheet.getRange(2, 1, lastRow - 1, 13)
    .getDisplayValues();

  const row = data.find(item => item[0] === requestId);

  if (!row) {
    throw new Error('Maintenance request not found.');
  }

  return {
    id: row[0],
    equipmentId: row[1],
    reportedBy: row[2],
    department: row[3],
    requestDate: row[4],
    problem: row[5],
    priority: row[6],
    assignedTo: row[7],
    status: row[8],
    actionTaken: row[9],
    completionDate: clinicDate_(sheet.getRange(data.indexOf(row)+2,11).getValues()[0][0]),
    cost: sheet.getRange(data.indexOf(row)+2,12).getValues()[0][0],
    notes: row[12]
  };
}
function updateMaintenanceRequest_(request) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Maintenance Requests');

  if (!sheet) {
    throw new Error('Maintenance Requests sheet not found.');
  }

  if (!request.id || !request.status) {
    throw new Error('Request ID and status are required.');
  }

  const options = getMaintenanceFormOptions_();

  if (!options.statuses.includes(request.status)) {
    throw new Error('Invalid maintenance status.');
  }

  if (
    request.assignedTo &&
    !options.users.some(user => user.id === request.assignedTo)
  ) {
    throw new Error('Invalid assigned user.');
  }

  let cost = '';

  if (request.cost !== '' && request.cost !== null && request.cost !== undefined) {
    cost = Number(request.cost);

    if (!Number.isFinite(cost) || cost < 0) {
      throw new Error('Maintenance cost must be a valid non-negative number.');
    }
  }



  try {
    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      throw new Error('No maintenance requests found.');
    }

    const ids = sheet.getRange(2, 1, lastRow - 1, 1)
      .getDisplayValues()
      .flat();

    const index = ids.findIndex(id => id === request.id);

    if (index === -1) {
      throw new Error('Maintenance request not found.');
    }

    const rowNumber = index + 2;

    let completionDate = '';

    if (request.completionDate) {
      completionDate = Utilities.parseDate(clinicDate_(request.completionDate),ss.getSpreadsheetTimeZone(),'yyyy-MM-dd');
    }

    const updatedValues = [[
      request.assignedTo || '',
      request.status,
      request.actionTaken || '',
      completionDate,
      cost,
      request.notes || ''
    ]];

    // Update columns H:M only.
    sheet.getRange(rowNumber, 8, 1, 6).setValues(updatedValues);

    return {
      success: true,
      requestId: request.id
    };

  } finally {
    /* Serialized in clinicCall */
  }
}


function updateEquipment_(equipment) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Equipment');

  if (!sheet) {
    throw new Error('Equipment sheet not found.');
  }

  if (!equipment.id) {
    throw new Error('Equipment ID is required.');
  }

  if (!equipment.name || !equipment.name.trim()) {
    throw new Error('Equipment name is required.');
  }

  if (!['Device', 'Instrument'].includes(equipment.equipmentType)) {
    throw new Error('Invalid equipment type.');
  }

  clinicEquipmentDates_(equipment);
  const amount = Number(equipment.amount);

  if (!Number.isInteger(amount) || amount < 1) {
    throw new Error('Amount must be a positive whole number.');
  }

  const settings = getEquipmentFormOptions_();

  if (!settings.departments.includes(equipment.department)) {
    throw new Error('Invalid department.');
  }

  if (!settings.statuses.includes(equipment.status)) {
    throw new Error('Invalid equipment status.');
  }



  try {
    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      throw new Error('No equipment records found.');
    }

    const ids = sheet.getRange(2, 1, lastRow - 1, 1)
      .getDisplayValues()
      .flat();

    const index = ids.findIndex(id => id === equipment.id);

    if (index === -1) {
      throw new Error('Equipment not found.');
    }

    const rowNumber = index + 2;

    const updatedData = [
      equipment.id,
      equipment.name.trim(),
      equipment.category || '',
      equipment.brand || '',
      equipment.model || '',
      equipment.serialNumber || '',
      equipment.department,
      equipment.location || '',
      equipment.purchaseDate || '',
      equipment.warrantyExpiry || '',
      equipment.status,
      equipment.notes || '',
      equipment.equipmentType,
      amount
    ];

    sheet.getRange(rowNumber, 1, 1, 14).setValues([updatedData]);

    return {
      success: true,
      equipmentId: equipment.id
    };

  } finally {
    /* Serialized in clinicCall */
  }
}



function getEquipmentById_(equipmentId) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Equipment');

  if (!sheet) {
    throw new Error('Equipment sheet not found.');
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    throw new Error('No equipment records found.');
  }

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  const index = ids.findIndex(item => item[0] === String(equipmentId));
  const row = index < 0 ? null : sheet.getRange(index + 2, 1, 1, 14).getValues()[0];

  if (!row) {
    throw new Error('Equipment not found.');
  }

  return {
    id: row[0],
    name: row[1],
    category: row[2],
    brand: row[3],
    model: row[4],
    serialNumber: row[5],
    department: row[6],
    location: row[7],
    purchaseDate: clinicDate_(row[8]),
    warrantyExpiry: clinicDate_(row[9]),
    status: row[10],
    notes: row[11],
    equipmentType: row[12],
    amount: row[13]
  };
}


function getUsers_() {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Users');

  if (!sheet) {
    throw new Error('Users sheet not found.');
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return [];
  }

  const data = sheet.getRange(2, 1, lastRow - 1, 8)
    .getDisplayValues();

  return data
    .filter(row => row[0].trim() !== '')
    .map(row => ({
      id: row[0],
      name: row[1],
      role: row[2],
      department: row[3],
      phone: row[4],
      email: row[5],
      active: row[6],
      notes: row[7]
    }));
}

function addUser_(user) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Users');

  if (!sheet) {
    throw new Error('Users sheet not found.');
  }

  if (!user.name || !user.name.trim()) {
    throw new Error('User name is required.');
  }

  const settingsSheet = ss.getSheetByName('Setting');

  const roles = settingCol_(7);

  const departments = settingCol_(0);

  const activeStatuses = settingCol_(8);

  if (!roles.includes(user.role)) {
    throw new Error('Invalid user role.');
  }

  if (!departments.includes(user.department)) {
    throw new Error('Invalid department.');
  }

  if (!activeStatuses.includes(user.active)) {
    throw new Error('Invalid user status.');
  }



  try {
    const lastRow = sheet.getLastRow();

    const ids = lastRow >= 2
      ? sheet.getRange(2, 1, lastRow - 1, 1)
          .getDisplayValues().flat()
      : [];

    let maxNumber = 0;

    ids.forEach(id => {
      const match = id.match(/^USR-(\d+)$/);
      if (match) {
        maxNumber = Math.max(maxNumber, Number(match[1]));
      }
    });

    const newId = 'USR-' + String(maxNumber + 1).padStart(3, '0');

    const newRow = [
      newId,
      user.name.trim(),
      user.role,
      user.department,
      user.phone || '',
      user.email || '',
      user.active,
      user.notes || ''
    ];

    const nextRow = Math.max(lastRow + 1, 2);

    sheet.getRange(nextRow, 1, 1, 8).setValues([newRow]);

    return {
      success: true,
      userId: newId
    };

  } finally {
    /* Serialized in clinicCall */
  }
}

function getUserFormOptions_() {
  const ss = clinicBookAccess_();
  const settingsSheet = ss.getSheetByName('Setting');

  if (!settingsSheet) {
    throw new Error('Setting sheet not found.');
  }

  const roles = settingCol_(7);

  const departments = settingCol_(0);

  const statuses = settingCol_(8);

  return {
    roles: roles,
    departments: departments,
    statuses: statuses
  };
}

function getUserById_(userId) {
  const sheet = clinicBookAccess_()
    .getSheetByName('Users');

  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === userId) {
      const row = data[i];

      return {
        id: row[0],
        name: row[1],
        role: row[2],
        department: row[3],
        phone: row[4],
        email: row[5],
        active: row[6],
        notes: row[7]
      };
    }
  }

  throw new Error('User not found: ' + userId);
}

function updateUser_(user) {
  if (!user || !user.id || !user.name || !user.role ||
      !user.department || !user.active) {
    throw new Error('Please fill in all required fields.');
  }

  const options = getUserFormOptions_();

  if (!options.roles.includes(user.role)) {
    throw new Error('Invalid user role.');
  }

  if (!options.departments.includes(user.department)) {
    throw new Error('Invalid department.');
  }

  if (!options.statuses.includes(user.active)) {
    throw new Error('Invalid user status.');
  }



  try {
    const sheet = clinicBookAccess_()
      .getSheetByName('Users');

    const data = sheet.getDataRange().getValues();
    let userRow = -1;

    for (let i = 1; i < data.length; i++) {
      if (data[i][0] === user.id) {
        userRow = i + 1;
        break;
      }
    }

    if (userRow === -1) {
      throw new Error('User not found: ' + user.id);
    }

    sheet.getRange(userRow, 1, 1, 8).setValues([[
      user.id,
      user.name.trim(),
      user.role,
      user.department,
      user.phone || '',
      user.email || '',
      user.active,
      user.notes || ''
    ]]);

    return {
      success: true,
      userId: user.id
    };

  } finally {
    /* Serialized in clinicCall */
  }
}

function getSettings_() {
  const sheet = clinicBookAccess_()
    .getSheetByName('Setting');

  const data = sheet.getRange(2,1,Math.max(1,sheet.getLastRow()-1),9).getValues();

  return {
    departments: data.map(row => row[0]).filter(String),
    materialCategories: data.map(row => row[1]).filter(String),
    units: data.map(row => row[2]).filter(String),
    orderStatuses: data.map(row => row[3]).filter(String),
    maintenanceStatuses: data.map(row => row[4]).filter(String),
    priorities: data.map(row => row[5]).filter(String),
    equipmentStatuses: data.map(row => row[6]).filter(String),
    userRoles: data.map(row => row[7]).filter(String),
    activeStatuses: data.map(row => row[8]).filter(String)
  };
}

function addSettingItem_(category, value) {
  if (!category || !value || !value.trim()) {
    throw new Error('Please enter a valid setting value.');
  }

  const columnMap = {
    departments: 1,
    materialCategories: 2,
    units: 3,
    orderStatuses: 4,
    maintenanceStatuses: 5,
    priorities: 6,
    equipmentStatuses: 7,
    userRoles: 8,
    activeStatuses: 9
  };

  const column = columnMap[category];

  if (!column) {
    throw new Error('Invalid settings category.');
  }



  try {
    const sheet = clinicBookAccess_()
      .getSheetByName('Setting');

    const lastRow = sheet.getMaxRows();
    const values = sheet
      .getRange(2, column, lastRow - 1, 1)
      .getValues();

    const newValue = value.trim();

    const duplicate = values.some(row =>
      String(row[0]).trim().toLowerCase() === newValue.toLowerCase()
    );

    if (duplicate) {
      const duplicateError=new Error('This value already exists.');duplicateError.settingDuplicate=true;throw duplicateError;
    }

    const emptyIndex = values.findIndex(row => !row[0]);

    if (emptyIndex === -1) {
      throw new Error('No empty rows available in settings sheet.');
    }

    const targetRow = emptyIndex + 2;

    sheet.getRange(targetRow, column).setValue(newValue);

    return {
      success: true,
      value: newValue
    };

  } finally {
    /* Serialized in clinicCall */
  }
}

function deleteSettingItem_(category, value) {
  const columnMap = {
    departments: 1,
    materialCategories: 2,
    units: 3,
    orderStatuses: 4,
    maintenanceStatuses: 5,
    priorities: 6,
    equipmentStatuses: 7,
    userRoles: 8,
    activeStatuses: 9
  };

  const column = columnMap[category];

  if (!column || !value) {
    throw new Error('Invalid settings category or value.');
  }

  const references = {
    departments: [
      ['Users', 4],
      ['Equipment', 7],
      ['Purchase orders', 5],
      ['Maintenance Requests', 4]
    ],
    materialCategories: [['Materials', 3]],
    units: [['Materials', 4]],
    orderStatuses: [['Purchase orders', 6]],
    maintenanceStatuses: [['Maintenance Requests', 9]],
    priorities: [['Maintenance Requests', 7]],
    equipmentStatuses: [['Equipment', 11]],
    userRoles: [['Users', 3]],
    activeStatuses: [['Users', 7]]
  };



  try {
    const ss = clinicBookAccess_();
    const settingsSheet = ss.getSheetByName('Setting');

    const settingsValues = settingsSheet
      .getRange(2, column, settingsSheet.getMaxRows() - 1, 1)
      .getValues();

    const index = settingsValues.findIndex(row =>
      String(row[0]).trim() === String(value).trim()
    );

    if (index === -1) {
      throw new Error('Setting value not found.');
    }

    for (const [sheetName, referenceColumn] of references[category]) {
      const sheet = ss.getSheetByName(sheetName);
      const lastRow = sheet.getLastRow();

      if (lastRow < 2) continue;

      const usedValues = sheet
        .getRange(2, referenceColumn, lastRow - 1, 1)
        .getDisplayValues()
        .flat();

      if (usedValues.some(item =>
        String(item).trim() === String(value).trim()
      )) {
        throw new Error(
          'Cannot delete this value because it is used in ' + sheetName + '.'
        );
      }
    }

    settingsSheet.getRange(index + 2, column).clearContent();

    return {
      success: true,
      value: value
    };

  } finally {
    /* Serialized in clinicCall */
  }
}
function getMaterialById_(materialId) {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Materials');

  if (!sheet) {
    throw new Error('Materials sheet not found');
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    throw new Error('Material not found');
  }

  const data = sheet.getRange(2, 1, lastRow - 1, 9).getValues();

  const rowIndex = data.findIndex(row => row[0] === materialId);

  if (rowIndex === -1) {
    throw new Error('Material not found');
  }

  const row = data[rowIndex];

  return {
    id: row[0],
    name: row[1],
    category: row[2],
    unit: row[3],
    currentStock: row[4],
    minimumStock: row[5],
    location: row[6],
    notes: row[7],
    active: row[8]
  };
}
function updateMaterial_(material) {


  try {
    if (!material || !material.id) {
      throw new Error('Invalid material data.');
    }

    if (
      typeof material.name !== 'string' ||
      !material.name.trim() ||
      !material.category ||
      !material.unit
    ) {
      throw new Error('Name, Category and Unit are required.');
    }

    const options = getMaterialFormOptions_();

    if (!options.categories.includes(material.category)) {
      throw new Error('Invalid material category.');
    }

    if (!options.units.includes(material.unit)) {
      throw new Error('Invalid material unit.');
    }

    const active = material.active || 'Active';

    if (!options.statuses.includes(active)) {
      throw new Error('Invalid material status.');
    }

    const currentStock = Number(material.currentStock);
    const minimumStock = numberStock_(material.minimumStock);

    if (
      !Number.isFinite(currentStock) ||
      !Number.isFinite(minimumStock) ||
      currentStock < 0 ||
      minimumStock < 0
    ) {
      throw new Error('Stock values must be valid non-negative numbers.');
    }

    const sheet = clinicBookAccess_()
      .getSheetByName('Materials');

    if (!sheet) {
      throw new Error('Materials sheet not found');
    }

    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
      throw new Error('Material not found.');
    }

    const ids = sheet.getRange(2, 1, lastRow - 1, 1)
      .getDisplayValues();

    const index = ids.findIndex(row => row[0] === material.id);

    if (index === -1) {
      throw new Error('Material not found.');
    }

    const rowNumber = index + 2;

    const old=sheet.getRange(rowNumber,1,1,9).getValues()[0];
    if(currentStock!==Number(old[4]))throw Error('Stock changed. Use Stock control to post movements.');
    if(sheet.getRange(rowNumber,5).getFormulas()[0][0])throw Error('Balance has a protected formula.');
    if(String(old[3])!==String(material.unit)&&(currentStock||stockRead_().some(r=>r[3]===material.id)))throw Error('The unit cannot change while there is stock or movement history.');
    sheet.getRange(rowNumber, 1, 1, 9).setValues([[
      material.id,
      material.name.trim(),
      material.category,
      material.unit,
      currentStock,
      minimumStock,
      material.location || '',
      material.notes || '',
      active
    ]]);

    return {
      success: true,
      materialId: material.id
    };

  } finally {
    /* Serialized in clinicCall */
  }
}
function deleteMaterial_(materialId) {
  if (!materialId) {
    throw new Error('Material ID is required.');
  }



  try {
    const ss = clinicBookAccess_();

    const materialsSheet = ss.getSheetByName('Materials');
    const itemsSheet = ss.getSheetByName('Purchase Order Items');

    if (!materialsSheet || !itemsSheet) {
      throw new Error('Required sheet not found.');
    }

    const materialsData = materialsSheet
      .getRange(2, 1, Math.max(materialsSheet.getLastRow() - 1, 0), 1)
      .getDisplayValues()
      .flat();

    const materialRow = materialsData.findIndex(id => id === materialId);

    if (materialRow === -1) {
      throw new Error('Material not found.');
    }

    const itemsLastRow = itemsSheet.getLastRow();

    if (itemsLastRow >= 2) {
      const usedMaterials = itemsSheet
        .getRange(2, 3, itemsLastRow - 1, 1)
        .getDisplayValues()
        .flat();

      if (usedMaterials.includes(materialId)) {
        throw new Error(
          'This material is linked to a purchase order and cannot be deleted. You can mark it as Inactive instead.'
        );
      }
    }

    if(stockRead_().some(r=>r[3]===materialId)||Number(materialsSheet.getRange(materialRow+2,5).getValues()[0][0]))throw Error('This material has stock or movement history. Deactivate it instead.');
    materialsSheet.deleteRow(materialRow + 2);

    return {
      success: true,
      message: 'Material deleted successfully.'
    };

  } finally {
    /* Serialized in clinicCall */
  }
}

function getMaintenanceRequests_() {
  const ss = clinicBookAccess_();

  const maintenanceSheet = ss.getSheetByName('Maintenance Requests');
  const equipmentSheet = ss.getSheetByName('Equipment');
  const usersSheet = ss.getSheetByName('Users');

  if (!maintenanceSheet || !equipmentSheet || !usersSheet) {
    throw new Error('One or more required sheets were not found.');
  }

  const maintenanceLastRow = maintenanceSheet.getLastRow();
  const equipmentLastRow = equipmentSheet.getLastRow();
  const usersLastRow = usersSheet.getLastRow();

  if (maintenanceLastRow < 2) return [];

  const requests = maintenanceSheet
    .getRange(2, 1, maintenanceLastRow - 1, 13)
    .getDisplayValues();

  const equipment = equipmentLastRow > 1
    ? equipmentSheet.getRange(2, 1, equipmentLastRow - 1, 2).getDisplayValues()
    : [];

  const users = usersLastRow > 1
    ? usersSheet.getRange(2, 1, usersLastRow - 1, 2).getDisplayValues()
    : [];

  const equipmentMap = {};
  equipment.forEach(row => {
    if (row[0]) equipmentMap[row[0]] = row[1];
  });

  const userMap = {};
  users.forEach(row => {
    if (row[0]) userMap[row[0]] = row[1];
  });

  const result = requests
  .filter(row => row[0])
  .map(row => ({
    id: row[0],
    equipmentName: equipmentMap[row[1]] || row[1],
    reportedBy: userMap[row[2]] || row[2],
    department: row[3],
    requestDate: row[4],
    problem: row[5],
    priority: row[6],
    assignedTo: userMap[row[7]] || row[7],
    status: row[8]
  }));

return result;
}









/* Clinic development: dashboard, equipment paging, follow-up filters. */
const OPEN_MAINTENANCE_STATUSES = ['Reported','Pending','In Progress','Waiting for Parts'];

function clinicRows_(ss, name, columns, raw) {
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Missing sheet: ' + name);
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  const range = sheet.getRange(2,1,count,columns);
  return (raw ? range.getValues() : range.getDisplayValues()).filter(r => String(r[0]).trim());
}

function isLowStock_(stock, minimum) {
  if (stock === '' || minimum === '' || stock == null || minimum == null) return false;
  const s = Number(stock), m = Number(minimum);
  return Number.isFinite(s) && Number.isFinite(m) && s <= m;
}

function getDashboardStats_() {
  const ss = clinicBookAccess_();
  const materials = clinicRows_(ss,'Materials',9,true);
  const orders = clinicRows_(ss,'Purchase orders',8,true);
  const equipment = clinicRows_(ss,'Equipment',1,false);
  const maintenance = clinicRows_(ss,'Maintenance Requests',9,true);
  const activity = [];
  function addActivity(rows, dateCol, statusCol, kind) {
    rows.forEach(r => {
      const d = r[dateCol] instanceof Date ? r[dateCol] : new Date(r[dateCol]);
      if (!Number.isNaN(d.getTime())) activity.push({
        id:String(r[0]), kind:kind, status:String(r[statusCol]||''),
        date:Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
        timestamp:d.getTime()
      });
    });
  }
  addActivity(orders,1,5,'Purchase order');
  addActivity(maintenance,4,8,'Maintenance request');
  activity.sort((a,b)=>b.timestamp-a.timestamp || a.id.localeCompare(b.id));
  return {
    materials:materials.length, purchaseOrders:orders.length,
    equipment:equipment.length, maintenanceRequests:maintenance.length,
    lowStock:getMaterials_().filter(m=>m.active==='Active'&&m.isLowStock).length,
    openMaintenance:maintenance.filter(r=>OPEN_MAINTENANCE_STATUSES.includes(String(r[8]).trim())).length,
    activity:activity.slice(0,6)
  };
}

function getEquipmentPage_(query) {
  query = query || {};
  const start=Date.now(),{data,source}=deviceIndex_(query.fresh===true);
  const search = String(query.search||'').trim().toLowerCase();
  const matches = data.filter(r =>
    (!search || (String(r[0])+' '+String(r[1])).toLowerCase().includes(search)) &&
    (!query.type || r[2]===query.type) &&
    (!query.status || r[4]===query.status) &&
    (!query.department || r[3]===query.department)
  ).sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}));
  const pageSize=Math.max(1,Math.min(100,Math.floor(Number(query.pageSize)||25)));
  const total=matches.length, pages=Math.max(1,Math.ceil(total/pageSize));
  const page=Math.max(1,Math.min(pages,Math.floor(Number(query.page)||1)));
  const unique=(i)=>Array.from(new Set(data.map(r=>r[i]).filter(Boolean))).sort();
  return {
    page, pageSize, total, pages,serverMs:Date.now()-start,source,
    filters:{types:unique(2),statuses:unique(4),departments:unique(3)},
    rows:matches.slice((page-1)*pageSize,page*pageSize).map(r=>({
      id:r[0],name:r[1],equipmentType:r[2],
      department:r[3],status:r[4]
    }))
  };
}

function getMaterials_() {
  const ss = clinicBookAccess_();
  const sheet = ss.getSheetByName('Materials');
  if (!sheet) throw new Error('Materials sheet not found');
  const count=sheet.getLastRow()-1;
  if(count<1) return [];
  const range=sheet.getRange(2,1,count,9), shown=range.getDisplayValues(), raw=range.getValues();
  const groups=stockGroup_(stockRead_()),today=todayCairo_();
  return shown.map((r,i)=>{const used=groups.get(String(r[0]));const info=used?stockBuild_(raw[i],used,today,false):null;
  return {usable:info?.usable??raw[i][4],expired:info?.expired||0,id:r[0],name:r[1],category:r[2],unit:r[3],currentStock:r[4],minimumStock:r[5],location:r[6],notes:r[7],active:r[8],isLowStock:info?info.low:isLowStock_(raw[i][4],raw[i][5])}}).filter(r=>r.id.trim());
}

function deactivateMaterial_(materialId) {

  try {
    const ss=clinicBookAccess_();
    const sheet=ss.getSheetByName('Materials');
    const n=sheet.getLastRow()-1;
    if(n<1) throw new Error('Material not found');
    const i=sheet.getRange(2,1,n,1).getDisplayValues().findIndex(r=>r[0]===String(materialId));
    if(i<0) throw new Error('Material not found');
    if(!getMaterialFormOptions_().statuses.includes('Inactive')) throw new Error('Inactive status is not configured');
    sheet.getRange(i+2,9).setValue('Inactive');
    return {success:true,message:'Material marked Inactive.'};
  } finally {/* Serialized in clinicCall */}
}


function savePurchaseOrder_(order) {
  return savePurchaseOrderCore_(order,false);
}
function savePurchaseOrderCore_(order,simulateFailure) {
  if(!order||typeof order!=='object'||!Array.isArray(order.items)||!order.items.length||order.items.length>100)
    throw new Error('Please enter 1–100 valid order items.');
  const requestId=String(order.requestId||'');
  if(!/^[A-Za-z0-9_-]{16,100}$/.test(requestId)) throw new Error('Missing or invalid request ID. Reopen the order form.');
  const clean={
    supplierId:String(order.supplierId||''),createdById:String(order.createdById||''),department:String(order.department||''),
    status:String(order.status||''),expectedDeliveryDate:String(order.expectedDeliveryDate||''),notes:String(order.notes||''),
    items:order.items.map(i=>{
      if(!i||String(i.quantity??'').trim()===''||String(i.unitPrice??'').trim()==='')throw new Error('Quantity and unit price are required.');
      const quantity=Number(i.quantity),unitPrice=Number(i.unitPrice);
      if(!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(unitPrice)||unitPrice<0)throw new Error('Invalid quantity or unit price.');
      if(!Number.isFinite(quantity*unitPrice))throw new Error('Item total exceeds allowed numeric range.');
      return {materialId:String(i.materialId||''),quantity,unitPrice,notes:String(i.notes||'')};
    })
  };
  if([clean.supplierId,clean.createdById,clean.department,clean.status,clean.notes,...clean.items.flatMap(i=>[i.materialId,i.notes])].some(v=>v.startsWith('=')))throw new Error('Formula-like input is not allowed.');
  if(clean.expectedDeliveryDate&&!/^\d{4}-\d{2}-\d{2}$/.test(clean.expectedDeliveryDate))throw new Error('Invalid expected date.');
  clinicDate_(clean.expectedDeliveryDate);
  const digest=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(clean)));

  const props=PropertiesService.getScriptProperties(),key='clinicPO:'+requestId;
  try {
    const ss=clinicBookAccess_(),orders=ss.getSheetByName('Purchase orders'),items=ss.getSheetByName('Purchase Order Items');
    if(!orders||!items)throw new Error('Purchase order sheets not found.');
    let entry=JSON.parse(props.getProperty(key)||'null');
    if(entry&&entry.digest!==digest)throw new Error('This save request already exists with different values. Retry the original values or check the order list.');
    if(entry&&entry.state==='done')return {success:true,poId:entry.poId,replayed:true};
    const opts=getPurchaseOrderFormOptions_();
    if(!opts.suppliers.some(s=>s.id===clean.supplierId)||!opts.users.some(u=>u.id===clean.createdById)||
       !opts.departments.includes(clean.department)||!opts.statuses.includes(clean.status)||
       clean.items.some(i=>!opts.materials.some(m=>m.id===i.materialId)))throw new Error('Invalid supplier, user, department, status or material.');
    const allProps=props.getProperties();
    const journal=Object.keys(allProps).filter(k=>k.startsWith('clinicPO:')).map(k=>({key:k,...JSON.parse(allProps[k])}));
    const blank=v=>v===''||v===null||v===undefined;
    const padded=(prefix,n)=>prefix+'-'+String(n).padStart(3,'0');
    const maxNumber=(values,prefix)=>values.reduce((max,value)=>{
      const match=String(value).match(new RegExp('^'+prefix+'-(\\d+)$'));
      return match?Math.max(max,Number(match[1])):max;
    },0);
    function scan(sheet,cols,ignored) {
      const n=sheet.getMaxRows()-1;
      if(n<1)throw new Error('No available rows in '+sheet.getName());
      const range=sheet.getRange(2,1,n,cols);
      const vals=range.getValues(),formulas=range.getFormulas();
      const free=vals.map((row,i)=>row.every((v,j)=>ignored.includes(j)?Boolean(formulas[i][j]):(blank(v)&&!formulas[i][j])));
      return {vals,free};
    }
    function freeRun(scan,needed,reserved,sheetName){
      let count=0;
      for(let i=0;i<scan.free.length;i++){
        if(scan.free[i]&&!reserved.has(i+2))count++;else count=0;
        if(count===needed)return i+3-needed;
      }
      throw new Error('Not enough contiguous empty rows in '+sheetName+'. No order was written.');
    }
    if(!entry){
      const o=scan(orders,9,[8]),p=scan(items,7,[5]),oReserved=new Set(),iReserved=new Set();
      journal.filter(j=>j.state==='pending').forEach(j=>{
        oReserved.add(j.orderRow);for(let n=0;n<j.itemCount;n++)iReserved.add(j.itemRow+n);
      });
      const poNo=maxNumber(o.vals.map(r=>r[0]).concat(journal.map(j=>j.poId)),'PO')+1;
      const itemNo=Math.max(maxNumber(p.vals.map(r=>r[0]),'POI'),...journal.map(j=>j.itemStartNo+j.itemCount-1),0)+1;
      entry={digest,state:'pending',poId:padded('PO',poNo),itemStartNo:itemNo,itemCount:clean.items.length,
        orderRow:freeRun(o,1,oReserved,orders.getName()),itemRow:freeRun(p,clean.items.length,iReserved,items.getName())};
      props.setProperty(key,JSON.stringify(entry)); // Durable reservation before any sheet write.
    }
    const itemIds=clean.items.map((_,i)=>padded('POI',entry.itemStartNo+i));
    const orderRange=orders.getRange(entry.orderRow,1,1,8);
    const itemRange=items.getRange(entry.itemRow,1,entry.itemCount,5);
    const noteRange=items.getRange(entry.itemRow,7,entry.itemCount,1);
    function inspect() {
      if(!orders.getRange(entry.orderRow,9).getFormulas()[0][0]||items.getRange(entry.itemRow,6,entry.itemCount,1).getFormulas().some(r=>!r[0]))throw Error('Missing calculated cells. Review the reserved rows.');
      const ov=orderRange.getValues()[0],iv=itemRange.getValues(),nv=noteRange.getValues();
      const of=orderRange.getFormulas()[0],inf=itemRange.getFormulas(),nf=noteRange.getFormulas();
      if(of.some(Boolean)||inf.some(r=>r.some(Boolean))||nf.some(r=>r.some(Boolean)))throw new Error('Protected formula in a reserved input cell. Manual review required.');
      const orderEmpty=ov.every(blank),orderOwned=String(ov[0])===entry.poId;
      if(!orderEmpty&&!orderOwned)throw new Error('Reserved order row has changed. Manual review required.');
      const owned=iv.map((r,i)=>{
        const isEmpty=r.every(blank)&&blank(nv[i][0]),isOwned=String(r[0])===itemIds[i]&&(blank(r[1])||String(r[1])===entry.poId);
        if(!isEmpty&&!isOwned)throw new Error('Reserved item row has changed. Manual review required.');
        return isOwned;
      });
      const complete=orderOwned&&String(ov[7]??'')===clean.notes&&clinicDate_(ov[6])===clean.expectedDeliveryDate&&String(ov[2])===clean.supplierId&&String(ov[3])===clean.createdById&&
        String(ov[4])===clean.department&&String(ov[5])===clean.status&&owned.every(Boolean)&&iv.every((r,i)=>
          String(r[1])===entry.poId&&String(r[2])===clean.items[i].materialId&&Number(r[3])===clean.items[i].quantity&&
          Number(r[4])===clean.items[i].unitPrice&&String(nv[i][0]??'')===clean.items[i].notes);
      return {complete,orderOwned,owned};
    }
    function rollback() {
      const snapshot=inspect();
      if(snapshot.orderOwned)orderRange.clearContent();
      snapshot.owned.forEach((yes,i)=>{if(yes){items.getRange(entry.itemRow+i,1,1,5).clearContent();items.getRange(entry.itemRow+i,7).clearContent();}});
      SpreadsheetApp.flush();
    }
    function finish(replayed) {
      entry.state='done';props.setProperty(key,JSON.stringify(entry));
      return {success:true,poId:entry.poId,replayed};
    }
    const initial=inspect();
    if(initial.complete)return finish(true);
    // An interrupted earlier attempt can be recovered using only its reserved IDs.
    if(initial.orderOwned||initial.owned.some(Boolean))rollback();
    try {
      itemRange.setValues(clean.items.map((i,n)=>[itemIds[n],entry.poId,i.materialId,i.quantity,i.unitPrice]));
      noteRange.setValues(clean.items.map(i=>[i.notes]));
      SpreadsheetApp.flush();
      if(simulateFailure)throw new Error('Synthetic failure before writing the order header.');
      orderRange.setValues([[entry.poId,new Date(),clean.supplierId,clean.createdById,clean.department,
        clean.status,clean.expectedDeliveryDate,clean.notes]]);
      SpreadsheetApp.flush();
      if(!inspect().complete)throw new Error('Could not verify all saved items.');
    } catch(error) {
      try {rollback();} catch(rollbackError) {
        throw new Error('Save incomplete; retry the same request only. '+rollbackError.message);
      }
      throw new Error('Order not completed. Retry safely: '+error.message);
    }
    return finish(false);
  } finally {/* Serialized in clinicCall */}
}

function getPurchaseOrderDetails_(orderId) {
  const order=getPurchaseOrders_().find(o=>String(o.id)===String(orderId));
  if(!order)throw new Error('Purchase order not found.');
  const ss=clinicBookAccess_();
  const materials=new Map(clinicRows_(ss,'Materials',2,false).map(r=>[r[0],r[1]]));
  const items=clinicRows_(ss,'Purchase Order Items',7,true).filter(r=>String(r[1])===String(orderId)).map(r=>{
    const qty=Number(r[3]),price=Number(r[4]);
    return {id:String(r[0]),materialId:String(r[2]),materialName:materials.get(String(r[2]))||String(r[2]),quantity:qty,unitPrice:price,total:qty*price,notes:String(r[6]||'')};
  });
  return {...order,items,total:items.reduce((s,i)=>s+i.total,0)};
}

function getPurchaseOrders_() {
  const ss=clinicBookAccess_();
  const orders=clinicRows_(ss,'Purchase orders',9,false);
  const items=clinicRows_(ss,'Purchase Order Items',5,true);
  const suppliers=new Map(clinicRows_(ss,'Suppliers',2,false).map(r=>[r[0],r[1]]));
  const users=new Map(clinicRows_(ss,'Users',2,false).map(r=>[r[0],r[1]]));
  const itemMap=new Map();
  items.forEach(r=>{
    const key=String(r[1]);if(!key)return;
    const t=itemMap.get(key)||{count:0,total:0};t.count++;
    const sub=Number(r[3])*Number(r[4]);if(Number.isFinite(sub))t.total+=sub;
    itemMap.set(key,t);
  });
  return orders.map(r=>{
    const t=itemMap.get(r[0])||{count:0,total:0};
    return {id:r[0],date:r[1],supplier:suppliers.get(r[2])||r[2],createdBy:users.get(r[3])||r[3],department:r[4],status:r[5],
      expectedDate:r[6],notes:r[7],total:t.total.toFixed(2),itemsCount:t.count};
  });
}



const auditActions_={
 addMaterial:['Inventory','Create'],updateMaterial:['Inventory','Update'],deleteMaterial:['Inventory','Delete'],deactivateMaterial:['Inventory','Deactivate'],
 addEquipment:['Equipment','Create'],updateEquipment:['Equipment','Update'],
 saveMaintenanceRequest:['Maintenance','Create'],updateMaintenanceRequest:['Maintenance','Update'],
 savePurchaseOrder:['Purchase Orders','Create'],addUser:['Users','Create'],updateUser:['Users','Update'],
 addSettingItem:['Settings','Create'],deleteSettingItem:['Settings','Delete']
};
const authConfig_=release_.auth;
const own_=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function digest_(s){return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8))}
function serial_(fn,waitMs=25000,mutates=false){
 const lock=LockService.getScriptLock();
 try{lock.waitLock(waitMs)}catch(e){throw Error('WORKSPACE_BUSY')}
 try{return fn()}finally{try{SpreadsheetApp.flush()}finally{if(mutates)forgetOverview_();lock.releaseLock()}}
}
function mutate_(fn){return serial_(fn,25000,true)}
// PBKDF2 is performed by Web Crypto. Treat each derived input as a password over TLS.
function verify_(name,proof,purpose='login'){
 const wrong=()=>{throw Error('Incorrect username or password.')};
 if(typeof name!=='string'||name.length>40||!name.trim())return wrong();
 const user=Object.keys(authConfig_.accounts).find(k=>k.toLowerCase()===name.trim().toLowerCase());
 const idx=user||'Manager',props=PropertiesService.getScriptProperties(),now=Date.now();
 const key='clinic-limit-v2:'+authConfig_.env+':'+(user||'other');
 const raw=props.getProperty(key);
 const prior=raw?JSON.parse(raw):null;
 const tries=prior&&prior.until>now?prior.count:0;
 if(tries>=7)throw Error('Too many attempts. Try again in 10 minutes.');
 const valid=typeof proof==='string'&&/^[A-Za-z0-9+/]{43}=$/.test(proof);
 const computed=Utilities.base64Encode(Utilities.computeHmacSha256Signature(idx+':'+purpose+':'+(valid?proof:''),authConfig_.pepper,Utilities.Charset.UTF_8));
 const target=authConfig_.accounts[idx][purpose]||authConfig_.accounts.Manager.view;
 let diff=0;for(let i=0;i<computed.length;i++)diff|=computed.charCodeAt(i)^target.charCodeAt(i);
 if(!user||!valid||diff!==0||(purpose==='view'&&user!=='Manager')){
   props.setProperty(key,JSON.stringify({count:tries+1,until:now+600000}));return wrong()
 }
 if(raw)props.deleteProperty(key);
 return user
}
function sessionKey_(t){
 if(typeof t!=='string'||t.length!==72)throw Error('SESSION_EXPIRED');
 return 'clinic-auth:v2:'+authConfig_.env+':'+authConfig_.seed+':'+digest_(t)
}
// The identity key is written only at sign-in. Touching idle time cannot revive logout.
const sessionLifetime_ = 14400, sessionIdle_ = 3600;
function issueSession_(who){
 const token=Utilities.getUuid()+Utilities.getUuid(),cache=CacheService.getScriptCache();
 const now=Date.now(),k=sessionKey_(token);
 const identity=JSON.stringify({who,issued:now});
 // The explicit server checks enforce both limits even when storage lasts longer.
 if(typeof cache.putAll==='function')cache.putAll({[k]:identity,[k+':seen']:String(now)},sessionLifetime_);
 else {cache.put(k,identity,sessionLifetime_);cache.put(k+':seen',String(now),sessionIdle_)}
 return token;
}
function actor_(t,activityAge){
 const c=CacheService.getScriptCache(),k=sessionKey_(t),now=Date.now();
 const info=typeof c.getAll==='function'?c.getAll([k,k+':seen']):{[k]:c.get(k),[k+':seen']:c.get(k+':seen')};
 let user;
 try{user=JSON.parse(info[k]||'null')}catch(e){}
 const seen=Number(info[k+':seen']);
 if(!user||!own_(authConfig_.accounts,user.who)||!Number.isFinite(user.issued)||!Number.isFinite(seen)
   ||seen<user.issued||seen>now||now-user.issued>=sessionLifetime_*1000||now-seen>=sessionIdle_*1000){
  throw Error('SESSION_EXPIRED')
 }
 if(activityAge!==undefined&&now-activityAge>seen){
  c.put(k+':seen',String(now-activityAge),sessionIdle_);
 }
 return user.who;
}
function accessRecord_(who,action){
 event_(who,'Access',action,'—','Success','');
}
function clinicLogin(name,pw,initial){
 const started=Date.now();
 const who=serial_(()=>{
  const identity=verify_(name,pw);
  accessRecord_(identity,'Sign in');
  return identity
 },6000);
 const token=issueSession_(who),reply={who,token,deviceUrl:release_.url,accessMs:Date.now()-started};
 // No dashboard scan on the interactive sign-in path. Legacy callers can still request a full overview.
 if(initial==='open'){
  const cached=loginOverview_();
  if(cached){reply.dashboard=cached.data;reply.overviewAge=cached.seconds}
 }
 if(initial===true) {
  try{reply.dashboard=getExecutiveOverview_()}catch(e){reply.retryDashboard=true}
 }
 reply.elapsedMs=Date.now()-started;
 return reply
}
function clinicLogout(t){
 let who;
 try{who=actor_(t)}catch(err){if(err.message==='SESSION_EXPIRED')return true;throw err}
 const cache=CacheService.getScriptCache(),k=sessionKey_(t);
 cache.remove(k);cache.remove(k+':seen');
 return serial_(()=>{accessRecord_(who,'Sign out');return true})
}
const auditHeaders_=['Cairo time','Account','Area','Action','Record','Result','Changes'];
function ledger_(){
 const ss=clinicBookAccess_();let sh=ss.getSheetByName('Governance');
 if(!sh){
  sh=ss.insertSheet('Governance');
  sh.getRange(1,1,1,7).setValues([auditHeaders_]).setBackground('#133754').setFontColor('#ffffff').setFontWeight('bold');
  sh.setFrozenRows(1);sh.setColumnWidth(1,180);sh.setColumnWidth(7,420);
 }
 if(sh.getRange(1,1,1,7).getDisplayValues()[0].join('|')!==auditHeaders_.join('|'))throw Error('Governance sheet mismatch.');
 return sh
}
function event_(who,area,action,id,status,changes){
 const sh=ledger_(),n=sh.getLastRow()+1;
 if(n>sh.getMaxRows())sh.insertRowsAfter(n-1,500);
 const stamp=Utilities.formatDate(new Date(),'Africa/Cairo','yyyy-MM-dd HH:mm:ss');
 const row=[stamp,who,area,action,id,status,changes].map(x=>String(x??'').replace(/^(\s*[=+@-])/,"'$1").slice(0,8000));
 sh.getRange(n,1,1,7).setNumberFormat('@').setValues([row]);
 if(status==='Pending')SpreadsheetApp.flush();
 return sh.getRange(n,5,1,3)
}

function clinicVault(t,pw){
 return serial_(()=>{
  const who=actor_(t);if(who!=='Manager')throw Error('Access denied');
  verify_(who,pw,'view');event_(who,'Access','View credentials','Accounts','Success','Manager re-authenticated');
  actor_(t);return authConfig_.vault
 })
}
function historyPage_(f){
 const sh=ledger_(),last=sh.getLastRow(),page=Math.max(1,Math.floor(Number(f.page)||1)),rows=[];
 let matches=0;
 for(let end=last;end>1&&matches<=page*30;end-=300){
  const start=Math.max(2,end-299),data=sh.getRange(start,1,end-start+1,7).getDisplayValues().reverse();
  for(const r of data){
   if((f.user&&r[1]!==f.user)||(f.date&&!r[0].startsWith(f.date))||(f.action&&r[3]!==f.action)||(f.area&&r[2]!==f.area)||(f.search&&!r[4].toLowerCase().includes(String(f.search).trim().toLowerCase())))continue;
   matches++;if(matches>(page-1)*30&&matches<=page*30)rows.push(r);
   if(matches>page*30)break;
  }
 }
 return {rows,page,more:matches>page*30}
}
const readCalls_={getMaterialFormOptions:getMaterialFormOptions_,getPurchaseOrderFormOptions:getPurchaseOrderFormOptions_,getEquipment:getEquipment_,getEquipmentFormOptions:getEquipmentFormOptions_,getMaintenanceFormOptions:getMaintenanceFormOptions_,getMaintenanceRequestById:getMaintenanceRequestById_,getEquipmentById:getEquipmentById_,getUsers:getUsers_,getUserFormOptions:getUserFormOptions_,getUserById:getUserById_,getSettings:getSettings_,getMaterialById:getMaterialById_,getMaintenanceRequests:getMaintenanceRequests_,getDashboardStats:getDashboardStats_,getEquipmentPage:getEquipmentPage_,getMaterials:getMaterials_,getPurchaseOrderDetails:getPurchaseOrderDetails_,getPurchaseOrders:getPurchaseOrders_};
const writeCalls_={addMaterial:addMaterial_,addEquipment:addEquipment_,saveMaintenanceRequest:saveMaintenanceRequest_,updateMaintenanceRequest:updateMaintenanceRequest_,updateEquipment:updateEquipment_,addUser:addUser_,updateUser:updateUser_,addSettingItem:addSettingItem_,deleteSettingItem:deleteSettingItem_,updateMaterial:updateMaterial_,deleteMaterial:deleteMaterial_,deactivateMaterial:deactivateMaterial_,savePurchaseOrder:savePurchaseOrder_};
function safeInput_(v,depth=0){
 if(typeof v==='number'&&!Number.isFinite(v))throw Error('Invalid numeric quantity or amount.');
 if(depth>5||Array.isArray(v)&&v.length>100)throw Error('Invalid input');
 if(typeof v==='string'&&(/^\s*=/.test(v)||v.length>8000))throw Error('Invalid value');
 if(v&&typeof v==='object')Object.keys(v).forEach(k=>{if(['__proto__','prototype','constructor'].includes(k))throw Error('Invalid field');safeInput_(v[k],depth+1)})
}
function auditSnapshot_(area,id){
 if(!id)return {};
 const get={'Equipment':getEquipmentById_,'Inventory':getMaterialById_,'Maintenance':getMaintenanceRequestById_,'Users':getUserById_,'Purchase Orders':getPurchaseOrderDetails_}[area];
 if(!get)return {};
 const data=get(id)||{},out={};
 for(const k of Object.keys(data)){
  if(['phone','email','notes','problem','actionTaken'].includes(k))continue;
  if(k==='items'){out.items=data.items.map(i=>i.materialId+' × '+i.quantity).join(', ');continue}
  out[k]=String(data[k]??'').slice(0,150)
 }
 return out
}
function clinicCall(t,method,args){
 if(method==='sessionActivity'){
  if(!Array.isArray(args)||args.length!==1||!Number.isSafeInteger(args[0])||args[0]<0||args[0]>=sessionIdle_*1000)throw Error('SESSION_EXPIRED');
  actor_(t,args[0]);return true
 }
 const user=actor_(t);
 if(typeof method!=='string'||!Array.isArray(args)||args.length>2)throw Error('Invalid request');
 if(method==='governance'){
  if(user!=='Manager')throw Error('Access denied');
  safeInput_(args);
  return historyPage_(args[0]||{});
 }
 if(method==='postStock'||method==='saveSupplier')return stockWrite_(t,method,args[0]||{});
 if(method==='saveService'||method==='attachDeviceFile'){
  const data=args[0]||{};
  if(method==='saveService')safeInput_(data);
  else {
   if(typeof data.data!=='string'||data.data.length>2796204)throw Error('Invalid file. Use a file up to 2 MB.');
   const {data:body,...metadata}=data;
   safeInput_(metadata);
  }
  return assetChange_(t,method,data);
 }
 if(own_(readCalls_,method)){
  safeInput_(args);
  if(method==='deviceFile'&&(!args.every(a=>typeof a==='string')||args.length!==2))throw Error('Invalid file selection.');
  return readCalls_[method](...args);
 }
 if(!own_(writeCalls_,method))throw Error('Access denied');
 safeInput_(args);
 return mutate_(()=>{
  const who=actor_(t),[area,action]=auditActions_[method],x=args[0],setting=area==='Settings';
  let id=setting?String(x):action==='Create'?'':typeof x==='string'?x:x.id;
  const before=setting?(action==='Delete'?{value:args[1]}:{}):auditSnapshot_(area,id);
  const row=event_(who,area,action,id||'—','Pending','');
  let saved=false;
  try{
   const result=writeCalls_[method](...args);saved=true;SpreadsheetApp.flush();
   if(area==='Equipment')forgetIndex_();
   id=String(result.materialId||result.userId||result.requestId||result.equipmentId||result.poId||id||'—');
   const after=setting?(action==='Delete'?{}:{value:args[1]}):action==='Delete'?{}:auditSnapshot_(area,id);
   const changes=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k]).map(k=>k+': '+(before[k]??'—')+' → '+(after[k]??'—')).join('\n');
   row.setValues([[id,result.replayed?'Replay':'Success',changes.slice(0,7600)||'No public field changes']]);
   return result
  }catch(e){
   row.setValues([[/^\s*=/.test(id)?'—':String(id||'—'),saved?'Review':e.settingDuplicate?'Rejected':'Unconfirmed',e.settingDuplicate?'Duplicate value. No change saved.':'Check record before retrying']]);
   if(saved)throw Error('Record saved. Check Governance before retrying.');
   throw e
  }
 })
}

/* Clinic: executive dashboard and read-only operational notifications. */
function clinicExecDate_(v) {
  if (!v) return '';
  if (v instanceof Date && Number.isFinite(v.getTime())) return Utilities.formatDate(v,'Africa/Cairo','yyyy-MM-dd');
  const s=String(v).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const n=Date.parse(s);
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?s:'';
}
function clinicExecNumber_(v) {
  if (v===null||v===undefined||String(v).trim()==='') return null;
  const n=Number(v);
  return Number.isFinite(n)&&n>=0?n:null;
}
function clinicExecCompute_(d,today) {
  const text=v=>String(v??'').trim(), lower=v=>text(v).toLowerCase();
  const cancelled=v=>['cancelled','canceled'].includes(lower(v));
  const months=[];
  const first=new Date(today+'T00:00:00Z');
  for(let i=5;i>=0;i--){
    const m=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()-i,1)).toISOString().slice(0,7);
    months.push({month:m,purchases:0,maintenance:0});
  }
  const monthMap=new Map(months.map(x=>[x.month,x])),current=months[5];
  const activeStock=d.materials.filter(r=>lower(r[8])==='active');
  const materialNames=new Map(d.materials.map(r=>[text(r[0]),text(r[1])]));
  const equipmentNames=new Map(d.equipment.map(r=>[text(r[0]),text(r[1])]));
  const orderMap=new Map(d.orders.filter(r=>!cancelled(r[5])).map(r=>[text(r[0]),clinicExecDate_(r[1])]));
  const top=new Map(),activity=[],alerts=[];
  const addAlert=(type,severity,id,name,title,detail)=>alerts.push({type,severity,id:text(id),name:text(name)||text(id),title,detail});
  for(const r of d.items){
    const date=orderMap.get(text(r[1])), qty=clinicExecNumber_(r[3]), price=clinicExecNumber_(r[4]);
    if(!date||qty===null||price===null||!Number.isFinite(qty*price))continue;
    const m=monthMap.get(date.slice(0,7));
    if(m&&Number.isFinite(m.purchases+qty*price))m.purchases+=qty*price;
    if(date.slice(0,7)===current.month){
      const id=text(r[2]); if(id&&Number.isFinite((top.get(id)||0)+qty))top.set(id,(top.get(id)||0)+qty);
    }
  }
  const stockByItem=stockGroup_(d.movements||[]);
  for(const r of activeStock){
    const vis=stockByItem.get(text(r[0]));
    let stock=clinicExecNumber_(r[4]),min=clinicExecNumber_(r[5]);
    if(vis){
      const state=stockBuild_(r,vis,today,false);
      stock=state.usable;
      if(state.issue)addAlert('Stock review','Critical',r[0],r[1],'Review stock balance',state.issue);
      for(const lot of state.lots)if(lot.qty>0&&lot.days!==null&&lot.days<=30)
        addAlert('Expiry',lot.days<=7?'Critical':'Attention',r[0],r[1],lot.days<0?'Expired batch':'Batch expiring',
          lot.code+' · '+lot.qty+' '+text(r[3])+' · '+lot.expiry+' · '+(lot.days<0?'Expired':lot.days===0?'Due today':lot.days+' days left'));
    }
    if(stock!==null&&min!==null&&stock<=min)
      addAlert('Inventory',stock===0?'Critical':'Attention',r[0],r[1],stock===0?'Out of stock':'Low stock',
        'Usable: '+stock+' '+text(r[3])+' · Minimum: '+min+' '+text(r[3]));
  }
  let available=0,service=0,expiring=0,expired=0;
  const statuses=new Map();
  const operational=['available','operational','working','active','in use','functional','good'];
  const serviceStatuses=['out of service','under maintenance','not working','faulty','damaged','broken','inactive'];
  for(const r of d.equipment){
    const status=text(r[10])||'Not specified',s=lower(status);
    statuses.set(status,(statuses.get(status)||0)+1);
    if(operational.includes(s))available++;
    if(serviceStatuses.includes(s))service++;
    const expiry=clinicExecDate_(r[9]);
    if(!expiry)continue;
    const days=Math.round((Date.parse(expiry)-Date.parse(today))/86400000);
    if(days<0){expired++;addAlert('Warranty','Attention',r[0],r[1],'Warranty expired','Expired '+expiry+' · '+Math.abs(days)+' day(s) ago');}
    else if(days<=30){expiring++;addAlert('Warranty',days<=7?'Critical':'Attention',r[0],r[1],'Warranty expiring','Expires '+expiry+' · '+days+' day(s) remaining');}
  }
  let openMaintenance=0;
  const open=['reported','pending','in progress','waiting for parts'];
  for(const r of d.maintenance){
    const request=clinicExecDate_(r[4]), completion=clinicExecDate_(r[10]), status=lower(r[8]), priority=lower(r[6]);
    if(request)activity.push({id:text(r[0]),kind:'Maintenance request',status:text(r[8]),date:request});
    if(!cancelled(status)){
      const cost=clinicExecNumber_(r[11]),m=monthMap.get((completion||request).slice(0,7));
      if(m&&cost!==null&&Number.isFinite(m.maintenance+cost))m.maintenance+=cost;
    }
    if(open.includes(status)){
      openMaintenance++;
      addAlert('Maintenance',['urgent','high'].includes(priority)?'Critical':'Attention',r[0],equipmentNames.get(text(r[1]))||text(r[1]),'Open maintenance request',
        'Status: '+text(r[8])+' · Priority: '+(text(r[6])||'Not specified')+(request?' · Reported '+request:''));
    }
  }
  for(const r of d.orders){
    const date=clinicExecDate_(r[1]);
    if(date)activity.push({id:text(r[0]),kind:'Purchase order',status:text(r[5]),date});
  }

  const serviceRows=d.serviceRows||[];
  for(const [id,p] of serviceStates_(serviceRows)){
    if(!p.enabled||!p.next||!equipmentNames.has(id))continue;
    const due=dueInfo_(p.next,today);
    if(due.days<=30)addAlert('Service',due.days<=0?'Critical':'Attention',id,equipmentNames.get(id),'Preventive service',p.next+' · '+due.label);
  }
  for(const row of serviceRows)if(row[2]==='Complete'){
    const date=clinicExecDate_(row[6]),cost=clinicExecNumber_(row[8]),m=monthMap.get(date.slice(0,7));
    if(m&&cost!==null)m.maintenance+=cost;
    if(date)activity.push({id:row[0],kind:'Preventive service',status:'Completed',date});
  }
  alerts.sort((a,b)=>(a.severity==='Critical'?0:1)-(b.severity==='Critical'?0:1)||a.type.localeCompare(b.type)||a.id.localeCompare(b.id,undefined,{numeric:true}));
  activity.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id,undefined,{numeric:true}));
  const alertCounts={Inventory:0,Maintenance:0,Warranty:0,Service:0,Expiry:0,'Stock review':0,Critical:0};
  alerts.forEach(a=>{alertCounts[a.type]++;if(a.severity==='Critical')alertCounts.Critical++;});
  return {materials:d.materials.length,purchaseOrders:d.orders.length,equipment:d.equipment.length,maintenanceRequests:d.maintenance.length,
    lowStock:alertCounts.Inventory,openMaintenance,activity:activity.slice(0,6),
    executive:{today,month:current.month,purchases:current.purchases,maintenance:current.maintenance,months,available,service,expiring,expired,
      equipmentStatuses:Array.from(statuses,([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)),
      topPurchased:Array.from(top,([id,quantity])=>({id,name:materialNames.get(id)||id,quantity})).sort((a,b)=>b.quantity-a.quantity||a.id.localeCompare(b.id)).slice(0,5),
      alertTotal:alerts.length,alertCounts,preview:alerts.slice(0,4)},alerts};
}
function clinicExecSnapshot_(){
  const ss=clinicBookAccess_(),today=Utilities.formatDate(new Date(),'Africa/Cairo','yyyy-MM-dd');
  return clinicExecCompute_({
    movements:stockRead_(),serviceRows:assetRead_(svcHeaders_),materials:clinicRows_(ss,'Materials',9,true),
    orders:clinicRows_(ss,'Purchase orders',9,true),
    items:clinicRows_(ss,'Purchase Order Items',5,true),
    equipment:clinicRows_(ss,'Equipment',14,true),
    maintenance:clinicRows_(ss,'Maintenance Requests',13,true)
  },today);
}
// Only the common, read-only dashboard summary is eligible for short reuse.
// Auth, session, Governance, and stock/notification detail never use this cache.
const overviewSeconds_=90;
const overviewKey_='clinic:overview:gen:v2:'+SPREADSHEET_ID;
function overviewSlot_(allocate){
 try{
  const c=CacheService.getScriptCache();
  let gen=c.get(overviewKey_);
  if(!gen&&allocate){gen=Utilities.getUuid();c.put(overviewKey_,gen,300)}
  return gen?'clinic:overview:v2:'+gen:''
 }catch(e){return ''}
}
function forgetOverview_(){
 // Removing the pointer also isolates readers that started before a mutation.
 try{CacheService.getScriptCache().remove(overviewKey_)}catch(e){}
}
function loginOverview_(){
 try{
  const key=overviewSlot_(false);if(!key)return null;
  const item=JSON.parse(CacheService.getScriptCache().get(key)||'null');
  if(!item||!item.data||!item.data.executive||!Number.isFinite(item.at))return null;
  const age=Date.now()-item.at;
  if(age<0||age>=overviewSeconds_*1000||item.data.executive.today!==Utilities.formatDate(new Date(),'Africa/Cairo','yyyy-MM-dd'))return null;
  return {data:item.data,seconds:Math.floor(age/1000)}
 }catch(e){return null}
}
function getExecutiveOverview_(){
 // Explicit refresh and ordinary dashboard navigation always read the workbook.
 const key=overviewSlot_(true),at=Date.now();
 const snapshot=clinicExecSnapshot_();delete snapshot.alerts;
 if(key)try{
  const body=JSON.stringify({at,data:snapshot});
  if(body.length<=24000)CacheService.getScriptCache().put(key,body,overviewSeconds_)
 }catch(e){}
 return snapshot;
}
function getExecutiveNotifications_(query){
  query=query||{};
  const data=clinicExecSnapshot_(),q=String(query.search||'').trim().toLowerCase().slice(0,120);
  const list=data.alerts.filter(a=>(!query.type||a.type===query.type)&&(!query.severity||a.severity===query.severity)&&
    (!q||[a.id,a.name,a.title,a.detail].join(' ').toLowerCase().includes(q)));
  const size=30,pages=Math.max(1,Math.ceil(list.length/size)),page=Math.max(1,Math.min(pages,Math.floor(Number(query.page)||1)));
  return {rows:list.slice((page-1)*size,page*size),page,pages,total:list.length,alertTotal:data.executive.alertTotal,counts:data.executive.alertCounts,today:data.executive.today};
}
// These functions are exposed only through the existing authenticated read allowlist.
readCalls_.getExecutiveOverview=getExecutiveOverview_;
readCalls_.getExecutiveNotifications=getExecutiveNotifications_;


/* Clinic | Equipment registry and recurring service. No Drive permission. */
const svcHeaders_=['Equipment','Version','Action','Next visit','Interval months','Instructions','Date done','Technician','Cost','Work performed','Account','Timestamp'];
const docHeaders_=['Equipment','File ID','Category','Name','Type','Bytes','Added','Account','Related service','Checksum','Parts'];
function todayCairo_(){return Utilities.formatDate(new Date(),'Africa/Cairo','yyyy-MM-dd')}
function eqKey_(id){
  id=String(id||'').trim();
  if(!/^[A-Za-z0-9][\w.-]{0,63}$/.test(id))throw Error('Select an equipment record.');
  return id;
}
function assetSheet_(headers,create){
  const ss=clinicBookAccess_(),name=headers===svcHeaders_?'Device Service Log':'Device Documents';
  let sh=ss.getSheetByName(name);
  if(!sh&&create){
    sh=ss.insertSheet(name);
    sh.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold').setBackground('#10495b').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  if(sh&&sh.getRange(1,1,1,headers.length).getDisplayValues()[0].join('|')!==headers.join('|'))throw Error('Review columns in '+name+'. No write allowed.');
  return sh;
}
function assetRead_(headers){
  const sh=assetSheet_(headers,false), n=sh?sh.getLastRow()-1:0;
  return n>0?sh.getRange(2,1,n,headers.length).getValues():[];
}
function assetAppend_(headers,row){
  const sh=assetSheet_(headers,true),n=sh.getLastRow()+1;
  if(n>sh.getMaxRows())sh.insertRowsAfter(n-1,100);
  if(sh.getMaxColumns()<row.length)sh.insertColumnsAfter(sh.getMaxColumns(),row.length-sh.getMaxColumns());
  const values=row.map(x=>typeof x==='string'&&/^\s*[=+@-]/.test(x)?"'"+x:x);
  sh.getRange(n,1,1,values.length).setNumberFormat('@').setValues([values]);
}
function serviceStates_(rows){
  const map=new Map();
  for(const r of rows)map.set(String(r[0]),{version:String(r[1]),next:clinicExecDate_(r[3]),months:Number(r[4]),instructions:String(r[5]||''),enabled:r[2]!=='Pause'});
  return map;
}
function addMonths_(date,months){
  const d=new Date(date+'T00:00:00Z'),day=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
  d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
  return d.toISOString().slice(0,10);
}
function dueInfo_(next,today){
  const days=Math.round((Date.parse(next)-Date.parse(today))/86400000);
  return {days,label:days<0?'Overdue by '+(-days)+'d':days===0?'Due today':'In '+days+'d'};
}
function serviceAgenda_(){
  const states=serviceStates_(assetRead_(svcHeaders_)), today=todayCairo_();
  const list=clinicRows_(clinicBookAccess_(),'Equipment',7,false).map(r=>{
    const id=String(r[0]),p=states.get(id);
    return {id,name:r[1],department:r[6],plan:p||null,due:p&&p.enabled?dueInfo_(p.next,today):null};
  });
  list.sort((a,b)=>(a.due?.days??1e7)-(b.due?.days??1e7)||a.name.localeCompare(b.name));
  return {today,list};
}
function assetProfile_(key){
  const id=eqKey_(key),device=getEquipmentById_(id),today=todayCairo_(),ss=clinicBookAccess_();
  const svc=assetRead_(svcHeaders_).filter(r=>String(r[0])===id);
  const plan=serviceStates_(svc).get(id)||null;
  const users=new Map(clinicRows_(ss,'Users',2,false).map(r=>[String(r[0]),r[1]]));
  const history=clinicRows_(ss,'Maintenance Requests',13,true).filter(r=>String(r[1])===id).map(r=>({
    id:String(r[0]),type:'Repair',reportedBy:users.get(String(r[2]))||r[2],department:r[3],reported:clinicExecDate_(r[4]),problem:r[5],priority:r[6],
    technician:users.get(String(r[7]))||r[7],status:r[8],work:r[9],done:clinicExecDate_(r[10]),cost:clinicExecNumber_(r[11]),notes:r[12]
  }));
  for(const r of svc)if(r[2]==='Complete')history.push({id:String(r[1]),type:'Preventive',status:'Completed',done:clinicExecDate_(r[6]),technician:r[7],cost:clinicExecNumber_(r[8]),work:r[9],reportedBy:r[10]});
  history.sort((a,b)=>String(b.done||b.reported||'').localeCompare(String(a.done||a.reported||''))||b.id.localeCompare(a.id));
  const total=history.reduce((n,r)=>n+(/^(cancelled|canceled)$/i.test(String(r.status).trim())?0:r.cost||0),0);
  const files=assetRead_(docHeaders_).filter(r=>String(r[0])===id).map(r=>({key:r[1],kind:r[2],name:r[3],mime:r[4],bytes:Number(r[5]),date:r[6],by:r[7],ref:r[8]})).reverse();
  return {device,history,total,today,files,plan,due:plan&&plan.enabled?dueInfo_(plan.next,today):null};
}
function svcText_(x,max){
  const v=String(x??'').trim();
  if(v.length>max||/^[=]/.test(v))throw Error('Invalid text or length.');
  return v;
}
function saveService_(u,x){
  const id=eqKey_(x.id),action=x.action,now=todayCairo_(),ver='SV-'+Utilities.getUuid().slice(0,12);
  getEquipmentById_(id);
  const old=serviceStates_(assetRead_(svcHeaders_)).get(id);
  if((old?.version||'')!==(x.version||''))throw Error('The schedule changed. Reopen this device and try again.');
  let next,months,instructions,done='',tech='',cost='',work='';
  if(action==='Schedule'){
    next=clinicDate_(x.next);months=Number(x.months);instructions=svcText_(x.instructions,600);
    if(!next||next<'2000-01-01'||next>'2099-12-31'||!Number.isInteger(months)||months<1||months>60)throw Error('Choose a due date and an interval of 1–60 months.');
  }else{
    if(!old?.enabled||!['Pause','Complete'].includes(action))throw Error('Schedule a service first.');
    ({next,months,instructions}=old);
    if(action==='Complete'){
      done=clinicDate_(x.done);tech=svcText_(x.technician,100);work=svcText_(x.work,1200);
      if(!work||!done||done>now||done<'2000-01-01')throw Error('Enter the completed work and a valid service date.');
      if(String(x.cost??'').trim()){
        cost=clinicExecNumber_(x.cost);
        if(cost===null||cost>1e9||Math.abs(cost*100-Math.round(cost*100))>0.0001)throw Error('Enter a valid EGP amount.');
      }
      next=addMonths_(done,months);
    }
  }
  assetAppend_(svcHeaders_,[id,ver,action,next,months,instructions,done,tech,cost,work,u,new Date().toISOString()]);
  return {id,ref:ver,description:action+' · '+(action==='Pause'?'paused':'next '+next)+(cost!==''?' · EGP '+cost:'')};
}
function fileChecksumMatches_(stored,value){
 // Old sheets may keep the leading text marker on plus-prefixed checksums.
 return stored==='sha256:'+value||stored===value||(value.startsWith('+')&&stored==="'"+value)
}
function assetUpload_(u,x){
  const id=eqKey_(x.id),kind=String(x.kind),mime=String(x.mime),b64=String(x.data||''),name=svcText_(x.name,140),ref=svcText_(x.ref,64);
  const signatures={'image/jpeg':'/9j/','image/png':'iVBORw0KGgo','application/pdf':'JVBERi0'};
  if(!['Photo','Invoice','Warranty'].includes(kind)||!own_(signatures,mime)||!b64.startsWith(signatures[mime])||(kind==='Photo'&&mime==='application/pdf'))throw Error('Use a JPG or PNG photo, or a PDF or image for documents.');
  if(!name||/[\\/\x00-\x1f]/.test(name)||b64.length>2796204||b64.length%4||/[^A-Za-z0-9+/=]/.test(b64))throw Error('Invalid file. Use a file up to 2 MB.');
  const bytes=Utilities.base64Decode(b64).length;
  if(bytes<16||bytes>2097152)throw Error('File must be at most 2 MB.');
  getEquipmentById_(id);
  const allowedNames={'image/jpeg':/\.jpe?g$/i,'image/png':/\.png$/i,'application/pdf':/\.pdf$/i};
  if(!allowedNames[mime].test(name))throw Error('Choose a filename matching the document type.');
  if(ref&&!assetProfile_(id).history.some(r=>r.id===ref))throw Error('Select a service for this device.');
  const hash=digest_(b64),existing=assetRead_(docHeaders_).find(r=>r[0]===id&&r[2]===kind&&r[8]===ref&&fileChecksumMatches_(r[9],hash));
  if(existing)return {id,ref:existing[1],description:'Already attached',duplicate:true};
  const parts=b64.match(/.{1,40000}/g).map(p=>'~'+p),key='F-'+Utilities.getUuid();
  assetAppend_(docHeaders_,[id,key,kind,name,mime,bytes,todayCairo_(),u,ref,'sha256:'+hash,parts.length,...parts]);
  return {id,ref:key,description:kind+' · '+bytes+' bytes'+(ref?' · '+ref:'')};
}
function assetDownload_(id,key){
  const list=assetRead_(docHeaders_),pos=list.findIndex(r=>r[0]===eqKey_(id)&&r[1]===key);
  if(pos<0)throw Error('File unavailable.');
  const r=list[pos],n=Number(r[10]);
  if(!Number.isInteger(n)||n<1||n>70||!['image/png','image/jpeg','application/pdf'].includes(r[4]))throw Error('Invalid document.');
  const data=assetSheet_(docHeaders_,false).getRange(pos+2,12,1,n).getValues()[0].map(x=>String(x).slice(1)).join('');
  if(data.length>2796204||!data.startsWith(({'image/png':'iVBORw0KGgo','image/jpeg':'/9j/','application/pdf':'JVBERi0'})[r[4]]))throw Error('File content unavailable.');
  if(!fileChecksumMatches_(r[9],digest_(data)))throw Error('File incomplete.');
  return {name:r[3],mime:r[4],data};
}
function assetChange_(token,method,x){
  return mutate_(()=>{
    const user=actor_(token),id=eqKey_(x.id),file=method==='attachDeviceFile';
    const log=event_(user,file?'Equipment':'Maintenance',file?'Attach':'Service',id,'Pending','');
    let result;
    try{
      result=file?assetUpload_(user,x):saveService_(user,x);
      SpreadsheetApp.flush();
      log.setValues([[id,result.duplicate?'Replay':'Success',result.description+' · '+result.ref]]);
      return result;
    }catch(e){
      log.setValues([[id,'Review','Check the device file before retrying.']]);
      if(result)throw Error('Check this device before retrying.');
      throw e;
    }
  });
}
readCalls_.assetProfile=assetProfile_;
readCalls_.deviceFile=assetDownload_;
readCalls_.serviceAgenda=serviceAgenda_;

// Cache only the five display columns, never files, serial numbers or notes.
function deviceIndex_(fresh){
  const cache=CacheService.getScriptCache(),stamp=cache.get('eq-generation'),key='clinic.eq.v3.'+SPREADSHEET_ID+':'+(stamp||'0');
  if(!fresh){
    try{const raw=cache.get(key);if(raw)return {data:JSON.parse(raw),source:'index'};}catch(e){}
  }
  const data=clinicRows_(clinicBookAccess_(),'Equipment',13,false).map(r=>[r[0],r[1],r[12],r[6],r[10]]);
  try{const json=JSON.stringify(data);if(json.length<=24000&&stamp===cache.get('eq-generation'))cache.put(key,json,45)}catch(e){}
  return {data,source:'sheet'};
}
function forgetIndex_(){try{CacheService.getScriptCache().put('eq-generation',Utilities.getUuid(),21600)}catch(e){}}


readCalls_.equipmentEditor=id=>({record:getEquipmentById_(id),options:getEquipmentFormOptions_()});
readCalls_.maintenanceEditor=id=>({record:getMaintenanceRequestById_(id),options:getMaintenanceFormOptions_()});
readCalls_.materialEditor=id=>({record:getMaterialById_(id),options:getMaterialFormOptions_()});
readCalls_.userEditor=id=>({record:getUserById_(id),options:getUserFormOptions_()});


let clinicSettingsRows_;
function settingCol_(index){
  if(!clinicSettingsRows_){
    const sh=clinicBookAccess_().getSheetByName('Setting');
    clinicSettingsRows_=sh.getLastRow()<2?[]:sh.getRange(2,1,sh.getLastRow()-1,9).getDisplayValues();
  }
  return clinicSettingsRows_.map(r=>r[index]).filter(v=>String(v).trim()!=='');
}



/* Clinic | Audited, batched inventory. Quantities are stored to three decimals. */
const stockCols_=['Movement','Cairo time','Account','Material','Operation','Quantity','Before','After','Lot changes','Reason','Supplier','Reference','Request','Fingerprint','State','Unit'];
function stockTable_(create){
  const ss=clinicBookAccess_();let sh=ss.getSheetByName('Inventory Ledger');
  if(!sh&&create){
    sh=ss.insertSheet('Inventory Ledger');
    sh.getRange(1,1,1,stockCols_.length).setValues([stockCols_]).setBackground('#10495b').setFontColor('#ffffff').setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if(sh&&sh.getRange(1,1,1,stockCols_.length).getDisplayValues()[0].join('|')!==stockCols_.join('|'))throw Error('Inventory ledger columns have changed. No data was overwritten.');
  return sh;
}
function stockRead_(){
  const sh=stockTable_(false),n=sh?sh.getLastRow()-1:0;
  return n>0?sh.getRange(2,1,n,stockCols_.length).getValues():[];
}
function numberStock_(v,allowZero=true){
  const n=Number(v);
  if(!['string','number'].includes(typeof v)||!String(v).trim()||typeof v==='string'&&!/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(v.trim())||!Number.isFinite(n)||n<0||(!allowZero&&!n)||n>1e9||Math.abs(n*1000-Math.round(n*1000))>.0001)throw Error('Enter a valid quantity with at most 3 decimal places.');
  return Math.round(n*1000)/1000;
}
function sumStock_(a,b){return Math.round((a+b)*1000)/1000}
function stockGroup_(rows){
  const map=new Map();
  rows.forEach(r=>{const id=String(r[3]);if(!map.has(id))map.set(id,[]);map.get(id).push(r)});
  return map;
}
function stockBuild_(m,rows,today,detail=true){
  const balance=numberStock_(m[4]===''?0:m[4]),min=numberStock_(m[5]===''?0:m[5]);
  const from=new Date(Date.parse(today)-29*86400000).toISOString().slice(0,10);
  const start=rows.length?Number(rows[0][6]):balance;
  const lots=new Map([['OPENING',{code:'OPENING',qty:start,expiry:'',supplier:''}]]);
  const history=[],monthly={};let used30=0,computed=start,last='',issue='';
  for(const r of rows){
    const [key,time,actor,mid,type,q,before,after,json,note,supplier,ref,req,hash,status,unit]=r;
    if(status==='Pending'){issue='Unfinished movement. Retry the same save or use Recover.';continue}
    if(status!=='Posted')throw Error('Unexpected movement status.');
    if(computed!==Number(before))issue='The recorded balance does not match the ledger.';
    const parts=JSON.parse(json);
    for(const part of parts){
      const lot=lots.get(part.code)||{code:part.code,qty:0,expiry:part.expiry||'',supplier:part.supplier||''};
      if(lot.expiry!==(part.expiry||'')||lot.supplier!==(part.supplier||''))issue='Inconsistent batch information.';
      lot.qty=sumStock_(lot.qty,Number(part.delta));computed=sumStock_(computed,Number(part.delta));
      if(lot.qty<0)issue='Review the negative batch balance.';
      lots.set(lot.code,lot);
    }
    if(computed!==Number(after))issue='Review ledger totals.';
    if(type==='Issue'){
      const day=String(time).slice(0,10),month=day.slice(0,7);
      monthly[month]=sumStock_(monthly[month]||0,Number(q));
      if(day>=from&&day<=today)used30=sumStock_(used30,Number(q));
    }
    last=String(key);
    if(detail)history.push({key,time,actor,type,qty:Number(q),before:Number(before),after:Number(after),note,supplier,ref,parts,unit});
  }
  if(!issue&&balance!==computed)issue='Sheet balance differs from the ledger. Check direct sheet edits before posting.';
  const active=String(m[8]).trim().toLowerCase()==='active';
  const all=Array.from(lots.values()).map(l=>({...l,days:l.expiry?dueInfo_(l.expiry,today).days:null})).sort((a,b)=>(a.expiry||'9999-12-31').localeCompare(b.expiry||'9999-12-31')||a.code.localeCompare(b.code));
  const expired=all.filter(l=>l.days!==null&&l.days<0).reduce((n,l)=>sumStock_(n,l.qty),0);
  const soon=all.filter(l=>l.qty>0&&l.days!==null&&l.days>=0&&l.days<=30).length;
  const usable=Math.max(0,sumStock_(balance,-expired));
  const suggest=active&&!issue?Math.max(0,Math.ceil(sumStock_(min,used30)-usable-1e-8)):0;
  const months=[];
  if(detail)for(let i=5;i>=0;i--){const month=addMonths_(today.slice(0,7)+'-01',-i).slice(0,7);months.push({month,qty:monthly[month]||0})}
  return {id:String(m[0]),name:m[1],category:m[2],unit:m[3],balance,min,location:m[6],active,usable,expired,soon,suggest,used30,monthUse:monthly[today.slice(0,7)]||0,
    lots:all,history:history.reverse(),opening:start,monthly,months,issue,low:usable<=min,version:[last,balance,m[3],m[8]].join('|'),today,pending:rows.some(r=>r[14]==='Pending')};
}
function stockView_(id){
  const ss=clinicBookAccess_(),today=todayCairo_(),groups=stockGroup_(stockRead_());
  const items=clinicRows_(ss,'Materials',9,true).filter(r=>!id||String(r[0])===id).map(m=>stockBuild_(m,groups.get(String(m[0]))||[],today,!!id));
  const suppliers=id?supplierIndex_().map(({id,name,active})=>({id,name,active})):[];
  if(id){if(items.length!==1)throw Error('Choose one existing material.');return {...items[0],suppliers}}
  return {items:items.map(({history,monthly,lots,months,...r})=>({...r,lots:lots.filter(l=>l.qty>0).map(({code,supplier})=>({code,supplier}))})),suppliers,today};
}
function stockChanges_(item,x){
  const type=x.type,qty=numberStock_(x.qty,type==='Count'),batch=svcText_(x.batch,50).toUpperCase(),supplier=svcText_(x.supplier,64);
  const expiry=clinicDate_(x.expiry),note=svcText_(x.note,450),ref=svcText_(x.ref,100);
  if(!item.active)throw Error('Reactivate the material first.');
  if(item.issue)throw Error(item.issue);
  if(!['Receive','Issue','Count','Assign','Discard'].includes(type))throw Error('Unknown movement.');
  if(['Count','Discard'].includes(type)&&!note)throw Error('Enter a reason for this change.');
  if(type==='Issue'&&(x.supplier||x.expiry))throw Error('Issue must use a recorded batch.');
  let target=item.lots.find(l=>l.code===batch),parts=[];
  const change=(lot,delta)=>parts.push({code:lot.code,delta,expiry:lot.expiry,supplier:lot.supplier});
  if(type==='Receive'||type==='Assign'){
    if(!batch||batch==='OPENING'||/[\x00-\x1F]/.test(batch))throw Error('Enter a new batch code other than OPENING.');
    if(expiry&&(expiry<'1900-01-01'||expiry>'2199-12-31'))throw Error('Review the expiry date.');
    if(type==='Receive'&&expiry&&expiry<item.today)throw Error('Do not receive expired stock.');
    if(supplier&&!supplierIndex_().some(v=>v.id===supplier&&v.active))throw Error('Select an active supplier.');
    if(target&&(target.expiry!==expiry||target.supplier!==supplier))throw Error('This batch has a different supplier or expiry. Use the original details or a new code.');
    if(type==='Assign'){
      const opening=item.lots.find(l=>l.code==='OPENING');
      if(qty>opening.qty)throw Error('Not enough unassigned opening stock.');
      change(opening,-qty);
    }
    change(target||{code:batch,expiry,supplier},qty);
  }else if(type==='Issue'){
    if(batch&&!target)throw Error('Choose a batch.');
    if(target&&target.days!==null&&target.days<0)throw Error('Cannot issue an expired batch.');
    let remaining=qty;
    for(const lot of target?[target]:item.lots){
      if(!remaining)break;
      if(lot.qty<=0||lot.days!==null&&lot.days<0)continue;
      const take=Math.min(lot.qty,remaining);change(lot,-take);remaining=sumStock_(remaining,-take);
    }
    if(remaining>0)throw Error('Not enough available stock to issue this quantity.');
  }else{
    if(!target)throw Error('Choose a batch to count or discard.');
    if(type==='Discard'&&qty>target.qty)throw Error('Quantity exceeds the batch balance.');
    change(target,type==='Count'?sumStock_(qty,-target.qty):-qty)
  }
  if(JSON.stringify(parts).length>44000)throw Error('Issue fewer batches in one movement.');
  const after=numberStock_(parts.reduce((n,r)=>sumStock_(n,r.delta),item.balance));
  return {after,before:item.balance,qty,parts,type,ref,note,supplier};
}
function stockTextCell_(x){return typeof x==='string'&&/^\s*[=+@-]/.test(x)?"'"+x:x}
function stockId_(id){
  const value=String(id||'').trim();
  if(!/^[A-Za-z0-9][\w.-]{0,63}$/.test(value))throw Error('Select a material.');
  return value;
}
function stockPost_(user,x){
  const id=stockId_(x.id),ss=clinicBookAccess_(),sheet=ss.getSheetByName('Materials');
  const mat=sheet.getRange(2,1,Math.max(1,sheet.getLastRow()-1),9).getValues();
  const i=mat.findIndex(r=>String(r[0])===id);
  if(i<0||mat.filter(r=>String(r[0])===id).length!==1)throw Error('Identify a unique material.');
  const cell=sheet.getRange(i+2,5);
  if(cell.getFormulas()[0][0])throw Error('Balance has a formula. No changes saved.');
  const rows=stockRead_(),request=String(x.request||''),recover=x.type==='Recover';
  const fingerprint='fp_'+digest_(JSON.stringify([user,id,x.type,x.qty,x.batch||'',x.expiry||'',x.supplier||'',x.ref||'',x.note||'',x.version]));
  let idx;
  if(recover)idx=rows.findIndex(r=>r[3]===id&&r[14]==='Pending');
  else{
    if(!/^[A-Za-z0-9_-]{12,100}$/.test(request))throw Error('Missing request identifier.');
    idx=rows.findIndex(r=>r[12]===request);
  }
  let sh;
  let row=rows[idx];
  if(row){
    sh=stockTable_(false);
    if(!recover&&row[13]!==fingerprint)throw Error('Request already used with different values.');
    if(row[14]==='Posted')return {id,key:row[0],after:Number(row[7]),replay:true};
    if(row[14]!=='Pending'||row[3]!==id||rows.slice(idx+1).some(r=>r[3]===id)||String(row[15])!==String(mat[i][3]))throw Error('Review this transaction before retrying.');
    numberStock_(row[7]);
  }else{
    if(recover)throw Error('No pending entry. Refresh the item.');
    const item=stockBuild_(mat[i],rows.filter(r=>r[3]===id),todayCairo_());
    if(x.version!==item.version)throw Error('Stock changed. Reload the item and verify the new balance.');
    const op=stockChanges_(item,x),key='MV-'+Utilities.getUuid().slice(0,12);
    const now=Utilities.formatDate(new Date(),'Africa/Cairo','yyyy-MM-dd HH:mm:ss');
    row=[key,now,user,id,op.type,op.qty,op.before,op.after,JSON.stringify(op.parts),op.note,op.supplier,op.ref,request,fingerprint,'Pending',item.unit];
    idx=rows.length;sh=stockTable_(true);
    if(idx+2>sh.getMaxRows())sh.insertRowsAfter(idx+1,150);
    sh.getRange(idx+2,1,1,stockCols_.length).setNumberFormat('@').setValues([row.map(stockTextCell_)]);
    SpreadsheetApp.flush();
  }
  const current=Number(cell.getValues()[0][0]),after=Number(row[7]);
  if(current!==Number(row[6])&&current!==after)throw Error('Balance changed outside the app. Check this entry before retrying.');
  if(current!==after){cell.setValues([[after]]);SpreadsheetApp.flush()}
  if(Number(cell.getValues()[0][0])!==after)throw Error('Balance verification failed. Retry this transaction.');
  sh.getRange(idx+2,15).setValues([['Posted']]);SpreadsheetApp.flush();
  return {id,key:row[0],type:row[4],after,before:Number(row[6]),recovered:recover};
}


function supplierLayout_(){
  const sh=clinicBookAccess_().getSheetByName('Suppliers');
  if(!sh)throw Error('Missing supplier sheet.');
  const labels=sh.getRange(1,1,1,9).getDisplayValues()[0];
  return {sh,fields:labels.slice(2,8).map((l,i)=>({label:String(l||['Contact person','Phone','Email','Address','Category','Notes'][i]),index:i+2}))};
}
function supplierIndex_(){
  const {sh,fields}=supplierLayout_(),n=sh.getLastRow()-1;
  return (n>0?sh.getRange(2,1,n,9).getDisplayValues():[]).filter(r=>r[0]).map(r=>({
    id:r[0],name:r[1],active:r[8]==='Active',fields:fields.map(f=>({...f,value:r[f.index]})),version:'v_'+digest_(JSON.stringify(r))
  }));
}
function supplierPage_(){
  const list=supplierIndex_(),orders=clinicRows_(clinicBookAccess_(),'Purchase orders',9,true);
  for(const v of list){
    const own=orders.filter(r=>String(r[2])===v.id);
    v.orders=own.length;v.last=own.map(r=>clinicExecDate_(r[1])).sort().pop()||'';
  }
  return {list,fields:supplierLayout_().fields};
}
function supplierSave_(x){
  const {sh,fields}=supplierLayout_(),list=supplierIndex_(),name=svcText_(x.name,120);
  if(!name||!Array.isArray(x.fields)||x.fields.length!==6||typeof x.active!=='boolean')throw Error('Enter a supplier name and review its fields.');
  if(list.some(r=>r.id!==x.id&&r.name.trim().toLowerCase()===name.toLowerCase()))throw Error('Supplier already exists.');
  const values=fields.map((f,i)=>{
    const v=svcText_(x.fields[i],450);
    if(v&&/mail/i.test(f.label)&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))throw Error('Enter a valid email address.');
    return v;
  });
  const current=x.id?list.find(r=>r.id===x.id):null;
  if(x.id&&list.filter(r=>r.id===x.id).length!==1)throw Error('Supplier ID missing or duplicated.');
  if(x.id&&(!current||current.version!==x.version))throw Error('Supplier changed. Reopen it and try again.');
  let pos=sh.getLastRow()+1,id=current?.id;
  if(current){
    pos=sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues().findIndex(r=>r[0]===id)+2;
    if(pos<2)throw Error('Supplier missing.');
  }else{
    const max=list.reduce((n,v)=>Math.max(n,Number((v.id.match(/^SUP-(\d+)$/i)||[])[1])||0),0);
    id='SUP-'+String(max+1).padStart(3,'0');
    if(pos>sh.getMaxRows())sh.insertRowsAfter(pos-1,100);
  }
  const target=sh.getRange(pos,1,1,9);
  if(target.getFormulas()[0].some(Boolean))throw Error('This supplier contains a formula. No changes saved.');
  const vals=[id,name,...values,x.active?'Active':'Inactive'];
  target.setNumberFormat('@').setValues([vals.map(stockTextCell_)]);
  return {id,description:(current?'Updated':'Added')+' supplier · '+vals[8]};
}
function stockWrite_(token,method,x){
  safeInput_(x);
  if(x.id!=null&&typeof x.id!=='string')throw Error('Invalid record.');
  return mutate_(()=>{
    const user=actor_(token),supplier=method==='saveSupplier',action=supplier?(x.id?'Update':'Create'):x.type;
    if(!supplier&&!['Receive','Issue','Assign','Count','Discard','Recover'].includes(action))throw Error('Unknown stock action.');
    const event=event_(user,supplier?'Suppliers':'Inventory',action,x.id||'—','Pending','');
    let result;
    try{
      result=supplier?supplierSave_(x):stockPost_(user,x);
      SpreadsheetApp.flush();
      const message=supplier?result.description:result.key+(result.replay?' · Already posted':' · '+result.before+' → '+result.after);
      event.setValues([[result.id,result.replay?'Replay':'Success',message]]);
      return result;
    }catch(e){
      event.setValues([[x.id||'—','Review','Verify the current balance or supplier before retrying.']]);
      if(result)throw Error('Saved. Check the record before retrying.');
      throw e;
    }
  })
}
readCalls_.stockOverview=()=>stockView_('');
readCalls_.stockCard=id=>stockView_(stockId_(id));
readCalls_.supplierPage=supplierPage_;
