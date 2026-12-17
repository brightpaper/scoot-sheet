/*************************************************
 * TRIGGERS — ek hi jagah se sab kuch
 *
 * === ASLI DIKKAT AUR USKA HAL ===
 *
 * LockService.getScriptLock() POORE PROJECT ka EK hi lock hai.
 * Web app (dono form) aur saare trigger — sab wahi lock maangte
 * the. Trigger 30-60 second lock pakde rehta tha, aur us beech
 * koi form Submit kare to:
 *      "another process was holding the lock for too long"
 *
 * Par form ko trigger se ladne ki zarurat hi nahi. Form ko sirf
 * DOOSRE FORM se bachna hai (do log ek saath Submit karein to ek
 * hi row par dono na likhein).
 *
 * AB BANTWARA:
 *   getScriptLock()  ->  SIRF form (submitForm, submitIndent)
 *   soft lock        ->  saare trigger
 *
 * Soft lock PropertiesService me ek nishaan rakhta hai. Ek hi
 * trigger ek waqt me chalta hai, par form ko wo kabhi nahi rokta.
 *
 * Neeche ke Safe wrapper isi liye hain — trigger seedha pushAllPO
 * nahi, pushAllPOSafe chalata hai.
 *
 *
 * FREQUENCY BHI GHATAYI
 *      pushAllPO         1 min  ->  5 min
 *      addEditUrlToData  15 min ->  30 min
 *
 * Push dheela nahi padega — EditData.gs ke updateDataRow() ke ant
 * me ppQueuePush_() lagta hai, jo edit save hote hi 10 second me
 * push chala deta hai. Time-based trigger sirf JAAL hai.
 *
 * Google minutes ke liye sirf 1, 5, 10, 15, 30 maanta hai.
 *************************************************/

var TRG_JOBS = [
  {
    fn      : 'pushAllPOSafe',
    minutes : 5,
    what    : 'PO bhejta hai aur edit hui rows sudharta hai (jaal)'
  },
  {
    fn      : 'addEditUrlToDataSafe',
    minutes : 30,
    what    : 'Data sheet ki nayi rows me Edit button lagata hai'
  }
];


/*************************************************
 * SOFT LOCK — sirf trigger ke liye
 *
 * LockService ko haath nahi lagata, isliye form kabhi nahi atakta.
 * Ek hi kaam ek waqt me chale, bas itna dekhta hai.
 *
 * maxMs ke baad nishaan apne aap bekaar maan liya jata hai — agar
 * koi run beech me mar jaye to system hamesha ke liye atak na jaye.
 *************************************************/
function softLock_(key, maxMs) {
  var p   = PropertiesService.getScriptProperties();
  var now = new Date().getTime();
  var v   = Number(p.getProperty('LOCK_' + key) || 0);

  if (v && (now - v) < maxMs) return false;      // koi aur chal raha hai

  p.setProperty('LOCK_' + key, String(now));
  return true;
}

function softUnlock_(key) {
  try { PropertiesService.getScriptProperties().deleteProperty('LOCK_' + key); } catch (e) {}
}


/*************************************************
 * SAFE WRAPPER — trigger inhe chalate hain
 *
 * Do run kabhi upar-neeche nahi chadhte. Agar pichhla run abhi
 * bhi chal raha hai to ye chup-chaap chhod deta hai — agle 5
 * minute me phir koshish ho jayegi.
 *************************************************/
function pushAllPOSafe() {
  if (!softLock_('PUSH', 9 * 60 * 1000)) {
    console.log('pichhla push abhi chal raha hai — chhod diya');
    return;
  }
  try { pushAllPO(); }
  finally { softUnlock_('PUSH'); }
}

function addEditUrlToDataSafe() {
  if (!softLock_('EDITLINK', 9 * 60 * 1000)) {
    console.log('pichhla link kaam abhi chal raha hai — chhod diya');
    return;
  }
  try { addEditUrlToData(); }
  finally { softUnlock_('EDITLINK'); }
}

/** Koi run beech me mar gaya ho to nishaan haath se hata do */
function clearSoftLocks() {
  softUnlock_('PUSH');
  softUnlock_('EDITLINK');
  softUnlock_('POASSIGN');
  Logger.log('Saare soft lock hata diye. Ab agla trigger chal jayega.');
}


/*************************************************
 * SAB TRIGGER LAGA DO — bas yahi chalana hai
 *************************************************/
function setupAllTriggers() {
  var made = [], skipped = [], removed = 0;

  try { ppClearOneShots_(); } catch (e) {}
  try { clearSoftLocks(); }  catch (e) {}

  TRG_JOBS.forEach(function (job) {
    if (!trgExists_(job.fn)) {
      skipped.push('  ' + trgPad_(job.fn, 22) + 'project me ye function mila hi nahi');
      return;
    }

    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (t.getHandlerFunction() === job.fn) { ScriptApp.deleteTrigger(t); removed++; }
    });

    var b = ScriptApp.newTrigger(job.fn).timeBased();
    if (job.hours) b.everyHours(job.hours);
    else           b.everyMinutes(job.minutes || 5);
    b.create();

    made.push('  ' + trgPad_(job.fn, 22)
            + trgPad_('har ' + (job.hours ? job.hours + ' ghante' : (job.minutes || 5) + ' minute'), 18)
            + job.what);
  });

  /* Purane naam wale trigger (bina Safe ke) bhi hata do */
  var old = ['pushAllPO', 'addEditUrlToData'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (old.indexOf(t.getHandlerFunction()) > -1) { ScriptApp.deleteTrigger(t); removed++; }
  });

  Logger.log('TRIGGER LAG GAYE\n\n' + made.join('\n')
           + (skipped.length ? '\n\nYe chhod diye:\n' + skipped.join('\n') : '')
           + '\n\nPurane hataye: ' + removed
           + '\n\nTrigger ab SOFT LOCK use karte hain — LockService ko haath'
           + '\nnahi lagate. Isliye form ka Submit inse kabhi nahi atkega.');
}


/*************************************************
 * ABHI KAUN SE TRIGGER LAGE HAIN
 *************************************************/
function listTriggers() {
  var all = ScriptApp.getProjectTriggers();
  if (!all.length) {
    Logger.log('Abhi ek bhi trigger nahi hai.\n\nsetupAllTriggers() chala dein.');
    return;
  }

  var lines = all.map(function (t) {
    return '  ' + trgPad_(t.getHandlerFunction(), 26) + t.getEventType();
  });

  Logger.log(all.length + ' trigger lage hain:\n\n' + lines.join('\n')
           + '\n\nGoogle ek script me 20 se zyada nahi banne deta.');
}


/*************************************************
 * SAB HATA DO — form turant chalu karna ho to yahi
 *************************************************/
function removeAllTriggers() {
  try { ppClearOneShots_(); } catch (e) {}
  try { clearSoftLocks(); }  catch (e) {}
  var all = ScriptApp.getProjectTriggers();
  all.forEach(function (t) { ScriptApp.deleteTrigger(t); });
  Logger.log(all.length + ' trigger hata diye.\n\n'
    + 'Ab form turant chalega. PO assign aur push haath se karne\n'
    + 'padenge — menu se ya dropdown se Run karke.');
}


/*************************************************
 * LOCK FREE HAI YA NAHI — sabse pehla test
 *************************************************/
function checkLock() {
  var lock = LockService.getScriptLock();
  var t0 = new Date().getTime();
  var ok;
  try { lock.waitLock(3000); ok = true; } catch (e) { ok = false; }
  var ms = new Date().getTime() - t0;
  if (ok) { try { lock.releaseLock(); } catch (e) {} }

  var p = PropertiesService.getScriptProperties();
  var soft = ['PUSH', 'EDITLINK', 'POASSIGN'].map(function (k) {
    var v = Number(p.getProperty('LOCK_' + k) || 0);
    return '  ' + trgPad_(k, 12) + (v
      ? Math.round((new Date().getTime() - v) / 1000) + ' second se chal raha hai'
      : 'free');
  }).join('\n');

  Logger.log((ok
      ? 'SCRIPT LOCK FREE hai — ' + ms + ' ms me mil gaya.\nForm ab nahi atkega.'
      : 'SCRIPT LOCK BUSY hai — 3 second me nahi mila.\n'
        + 'Executions kholkar dekhiye kaun sa function chal raha hai.')
    + '\n\nSoft lock (trigger wale):\n' + soft);
}


/*************************************************
 * HELPERS
 *************************************************/
function trgExists_(name) {
  try {
    var g = (typeof globalThis !== 'undefined') ? globalThis : this;
    return typeof g[name] === 'function';
  } catch (e) { return false; }
}

function trgPad_(s, n) {
  s = String(s);
  while (s.length < n) s += ' ';
  return s;
}