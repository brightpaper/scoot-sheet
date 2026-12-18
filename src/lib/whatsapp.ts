/**
 * WhatsApp message to the customer — started as a copy of whatsappMessage_() in Code.gs.
 * Devanagari, corporate tone, NO EMOJI (emoji show as "?" on the customer's phone).
 * Never mention our rate: the customer reads it as an opening to push the price down,
 * so the lines speak of quality, delivery and priority supply instead (differs from Code.gs on purpose).
 */

export const WA_CFG = {
  ITEM_WORD: 'grade', // CFG.ITEM_WORD
  COMPANY_TAGLINE: 'Kraft Paper & Duplex Board', // CFG.COMPANY_TAGLINE
  COMPANY_PHONE: '', // CFG.COMPANY_PHONE
  COMPANY_LINE: '', // CFG.COMPANY_LINE — no divider line (user asked to drop the dashes)
};

export function whatsappMessage(companyName: string, missedList: string[], cur3Qty: number, bigDrop: boolean,
                          monthsText: string, dormant: boolean): string {

  const L = WA_CFG.COMPANY_LINE || "";
  const W = WA_CFG.ITEM_WORD || "grade";
  const M = monthsText || "";
  const t: string[] = [];

  // ---- header ----
  t.push("*" + companyName.toUpperCase() + "*");
  if (WA_CFG.COMPANY_TAGLINE) t.push(WA_CFG.COMPANY_TAGLINE);
  if (L) t.push(L);
  t.push("");

  t.push("\u0928\u092e\u0938\u094d\u0924\u0947");
  t.push("");

  const bullets = function () {
    missedList.slice(0, 6).forEach(function (i) { t.push("\u2022  " + i); });
    if (missedList.length > 6) {
      t.push("\u2022  ... \u090f\u0935\u0902 " + (missedList.length - 6) + " \u0905\u0928\u094d\u092f " + W);
    }
  };

  // ---- beech ka hissa ----

  if (missedList.length && cur3Qty > 0) {

    t.push("\u0906\u092a\u0915\u0947 \u0928\u093f\u0930\u0902\u0924\u0930 \u0935\u094d\u092f\u093e\u092a\u093e\u0930 \u0915\u0947 \u0932\u093f\u090f \u0939\u092e \u0906\u092d\u093e\u0930\u0940 \u0939\u0948\u0902\u0964");
    t.push("");
    t.push("\u0939\u092e\u093e\u0930\u0947 \u0930\u093f\u0915\u0949\u0930\u094d\u0921 \u0915\u0947 \u0905\u0928\u0941\u0938\u093e\u0930 \u092f\u0947 " + W + " \u092a\u0939\u0932\u0947 \u0906\u092a\u0915\u0940 \u0928\u093f\u092f\u092e\u093f\u0924 \u0938\u092a\u094d\u0932\u093e\u0908 \u092e\u0947\u0902 \u0936\u093e\u092e\u093f\u0932 \u0925\u0947, \u091c\u094b " + "\u092b\u093c\u093f\u0932\u0939\u093e\u0932 \u092c\u0902\u0926 \u0939\u0948\u0902:");
    t.push("");
    bullets();
    t.push("");
    t.push(M + " \u092e\u0947\u0902 \u092d\u0940 \u0907\u0928 \u092a\u0930 \u0915\u094b\u0908 \u0911\u0930\u094d\u0921\u0930 \u0926\u0930\u094d\u091c \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("इनमें से किसी भी " + W + " की आवश्यकता हो तो कृपया बताइए — हम *प्राथमिकता* से सप्लाई की व्यवस्था करेंगे।");
    t.push("");
    t.push("*क्वालिटी* या *डिलीवरी* से जुड़ा कोई सुझाव हो तो अवश्य बताइए, हम उसे तुरंत ध्यान में लेंगे।");

  } else if (missedList.length) {

    t.push("\u0906\u092a \u0939\u092e\u093e\u0930\u0947 \u092a\u0941\u0930\u093e\u0928\u0947 \u090f\u0935\u0902 \u092e\u0942\u0932\u094d\u092f\u0935\u093e\u0928 \u0917\u094d\u0930\u093e\u0939\u0915 \u0939\u0948\u0902\u0964");
    t.push("");
    t.push("\u0939\u092e\u093e\u0930\u0947 \u0930\u093f\u0915\u0949\u0930\u094d\u0921 \u0915\u0947 \u0905\u0928\u0941\u0938\u093e\u0930 \u092f\u0947 " + W + " \u092a\u0939\u0932\u0947 \u0906\u092a\u0915\u0940 \u0938\u092a\u094d\u0932\u093e\u0908 \u092e\u0947\u0902 \u0936\u093e\u092e\u093f\u0932 \u0925\u0947:");
    t.push("");
    bullets();
    t.push("");
    t.push(M + " \u092e\u0947\u0902 \u0906\u092a\u0915\u093e \u0915\u094b\u0908 \u0911\u0930\u094d\u0921\u0930 \u0926\u0930\u094d\u091c \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("यदि *क्वालिटी* या *डिलीवरी* में कोई असुविधा रही हो तो कृपया हमें बताइए, हम तुरंत समाधान करेंगे।");

  } else if (dormant) {

    t.push("\u0906\u092a \u0939\u092e\u093e\u0930\u0947 \u092a\u0941\u0930\u093e\u0928\u0947 \u0917\u094d\u0930\u093e\u0939\u0915 \u0939\u0948\u0902, \u092a\u0930\u0902\u0924\u0941 \u0915\u093e\u092b\u093c\u0940 \u0938\u092e\u092f \u0938\u0947 \u0939\u092e\u093e\u0930\u093e \u0935\u094d\u092f\u093e\u092a\u093e\u0930 \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("हम आपसे दोबारा जुड़ना चाहेंगे। कृपया अपनी आवश्यकता बताइए — हम *अच्छी क्वालिटी* एवं *समय पर डिलीवरी* की पूरी व्यवस्था करेंगे।");

  } else if (cur3Qty === 0) {

    t.push("\u0906\u092a \u0939\u092e\u093e\u0930\u0947 \u092e\u0942\u0932\u094d\u092f\u0935\u093e\u0928 \u0917\u094d\u0930\u093e\u0939\u0915 \u0939\u0948\u0902, \u092a\u0930\u0902\u0924\u0941 " + M + " \u092e\u0947\u0902 \u0906\u092a\u0915\u093e \u0915\u094b\u0908 \u0911\u0930\u094d\u0921\u0930 \u0926\u0930\u094d\u091c \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 \u0939\u0948\u0964");
    t.push("");
    t.push("यदि *क्वालिटी* या *डिलीवरी* में कोई असुविधा रही हो तो कृपया हमें बताइए, हम तुरंत समाधान करेंगे।");

  } else if (bigDrop) {

    t.push(M + " \u092e\u0947\u0902 \u0906\u092a\u0915\u093e \u0911\u0930\u094d\u0921\u0930 \u092a\u0939\u0932\u0947 \u0915\u0940 \u0924\u0941\u0932\u0928\u093e \u092e\u0947\u0902 \u0915\u092e \u0930\u0939\u093e \u0939\u0948\u0964");
    t.push("");
    t.push("यदि *क्वालिटी* या *डिलीवरी* से जुड़ी कोई बात हो तो कृपया बताइए — हम आपके लिए बेहतर व्यवस्था करेंगे।");

  } else {

    t.push("\u0906\u092a\u0915\u0947 \u0928\u093f\u0930\u0902\u0924\u0930 \u0938\u0939\u092f\u094b\u0917 \u090f\u0935\u0902 \u0935\u093f\u0936\u094d\u0935\u093e\u0938 \u0915\u0947 \u0932\u093f\u090f \u0939\u092e \u0906\u092d\u093e\u0930\u0940 \u0939\u0948\u0902\u0964");
    t.push("");
    t.push("\u0906\u092a\u0915\u0940 \u0938\u092a\u094d\u0932\u093e\u0908 \u0938\u092e\u092f \u092a\u0930 \u090f\u0935\u0902 \u0917\u0941\u0923\u0935\u0924\u094d\u0924\u093e \u0915\u0947 \u0938\u093e\u0925 \u091c\u093e\u0930\u0940 \u0930\u0939\u0947, \u092f\u0939\u0940 \u0939\u092e\u093e\u0930\u093e \u092a\u094d\u0930\u092f\u093e\u0938 \u0939\u0948\u0964");
  }

  // ---- closing ----
  t.push("");
  t.push("\u0915\u0943\u092a\u092f\u093e *\u0905\u0917\u0932\u0947 \u092e\u0939\u0940\u0928\u0947 \u0915\u0940 \u0906\u0935\u0936\u094d\u092f\u0915\u0924\u093e* \u092c\u0924\u093e\u0907\u090f, \u0939\u092e \u0924\u0941\u0930\u0902\u0924 \u0915\u094b\u091f\u0947\u0936\u0928 \u092d\u0947\u091c \u0926\u0947\u0902\u0917\u0947\u0964");
  t.push("");
  if (L) t.push(L);
  t.push("\u0927\u0928\u094d\u092f\u0935\u093e\u0926");
  t.push("*" + companyName + "*");
  if (WA_CFG.COMPANY_PHONE) t.push(WA_CFG.COMPANY_PHONE);

  return t.join("\n");
}
