const ScriptApp={getScriptId:()=>'unit-test-project'};
const fakeBookId='S'.repeat(32);
Object.assign(props,{CLINIC_PROJECT_ID:ScriptApp.getScriptId(),CLINIC_BOOK_ID:fakeBookId,
 CLINIC_APPROVAL:'sandbox-v1',CLINIC_WEB_APP_URL:'https://script.google.com/macros/s/'+'A'.repeat(81)+'/exec',
 CLINIC_AUTH_V2:mockConfig('release'),CLINIC_PEPPER_V2:mk()});
ss.getName=()=>'Dental Operations Sandbox';ss.getId=()=>fakeBookId;
