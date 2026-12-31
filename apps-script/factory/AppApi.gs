/*************************************************
 * APP API — Scoot Sheet app yahan se nayi Factory enquiry bhejta hai
 *
 * Ye NAYI file hai. Baaki kisi file me kuch badla nahi gaya.
 * App ka server yahan POST bhejta hai; ye wahi submitForm() chalata
 * hai jo enquiry form (index.html) chalata hai — isliye EQ number usi
 * ginti (EQ_NEXT) se, usi taale ke saath, aur Inbox ke raaste hi jata
 * hai. Party ka naam app bhejta hai (jis party ko call kiya).
 *
 * CHALU KARNE KE LIYE (ek baar):
 *   1. Ye file Apps Script me "AppApi.gs" naam se jodiye (+ > Script).
 *   2. Project Settings -> Script Properties -> Add script property
 *        Property : APP_TOKEN
 *        Value    : (app wale ne jo token file di hai, usme likha secret)
 *   3. Deploy -> NEW deployment (purani deployment ko mat chhediye):
 *        Type          : Web app
 *        Description   : Scoot Sheet app
 *        Execute as    : Me
 *        Who has access: Anyone
 *      Deploy dabakar jo naya ".../exec" URL mile, wo app wale ko dijiye.
 *      Purana form wala link jaisa tha waisa hi chalta rahega.
 *
 * Bina sahi APP_TOKEN ke koi bhi POST wapas laut jata hai, kuch nahi likhta.
 *************************************************/

function doPost(e) {
  var out;
  try {
    var body = {};
    try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
    catch (x) { throw new Error('JSON samajh nahi aaya.'); }

    var want = String(PropertiesService.getScriptProperties().getProperty('APP_TOKEN') || '');
    if (!want || String(body.token || '') !== want) throw new Error('Token galat hai.');

    if (body.action !== 'enquiry') throw new Error('Action samajh nahi aaya: ' + body.action);
    out = { ok: true, eq: String(submitForm(body.data || {})) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
