// Reads the text found in an image (message, screenshot, poster, QR) and looks for scam patterns.
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"')]+|\b(?:[a-z0-9-]+\.)+(?:com|in|co|org|net|xyz|top|info|online|site|click|link|live|shop|app|vip|buzz|icu|tk|ml|ga|cf|gq|me|io|ly|gl|co\.in)(?:\/[^\s<>"')]*)?/gi;
const UPI_RE = /\b[a-z0-9._-]{2,}@(?:ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|ibl|axl|upi|apl|sbi|hdfcbank|icici|axisbank|pnb|kotak|fbl|barodampay|ikwik|airtel|freecharge|postbank|aubank|yesbank|idfcbank|cnrb|boi)\b/gi;

const RULES = [
  ['urgency', 10, /\b(urgent(ly)?|immediately|within \d+ ?(hours?|hrs|minutes?|mins)|last (chance|day)|expires? (today|soon)|final (notice|warning)|act now|limited time|today only)\b/i, 'Uses urgency or threats to rush you into acting'],
  ['otp', 22, /\b(share|send|enter|provide|tell|give)\b.{0,30}\b(otp|pin|cvv|password|passcode)\b|\botp\b.{0,20}\b(share|send|tell)\b/i, 'Asks you to share an OTP, PIN, CVV or password'],
  ['kyc', 18, /\bkyc\b|update (your )?(pan|aadhaar|aadhar|account|bank|details)|(account|card|upi|wallet).{0,30}(will be |has been |is )?(blocked|suspended|closed|deactivated)/i, 'Matches the fake KYC / "account will be blocked" message pattern', 'Bank / KYC alert'],
  ['prize', 22, /\b(you('| ha)ve won|congratulations|lucky (winner|draw|customer)|lottery|prize|cashback offer|gift (card|voucher)|claim (your )?(prize|reward|gift|bonus)|free (iphone|laptop|recharge))\b/i, 'Claims you won a prize or reward you never entered for', 'Prize / lottery claim'],
  ['payfirst', 20, /(processing|registration|delivery|customs|clearance|advance|refundable|tax|gst|insurance) (fee|charge|payment|deposit)|pay (a )?(small )?(fee|amount)|(send|pay|transfer) (₹|rs\.?|inr)\s?\d+/i, 'Asks you to pay a fee first before you receive anything'],
  ['upi_refund', 22, /(scan|approve|accept|enter).{0,30}(qr|collect request|request|pin).{0,40}(receive|refund|get (your )?money|credit)|to receive (money|payment|refund)/i, 'Asks you to scan, approve or enter a PIN to RECEIVE money (money only ever goes out that way)', 'UPI / refund request'],
  ['job', 16, /(work from home|part[- ]time|earn (₹|rs\.?|up to)?\s?\d|per day|daily (income|payout)|like (and )?(subscribe|videos)|simple tasks?|typing job).{0,80}(earn|income|salary|pay|profit)?/i, 'Looks like a "easy money / work-from-home" job scam', 'Job / earn-money offer'],
  ['invest', 16, /guaranteed (return|profit)|double your (money|investment)|100% (profit|return)|insider tip|trading signals?|crypto (giveaway|airdrop)|high returns?/i, 'Promises guaranteed or very high investment returns', 'Investment offer'],
  ['authority', 20, /\b(cbi|customs|police|narcotics|trai|rbi|income tax|cyber ?crime|ed officer)\b.{0,80}(arrest|case|warrant|fir|illegal|parcel|seized|drugs|money laundering)/i, 'Pretends to be a government agency threatening arrest ("digital arrest" scam)', 'Fake authority / digital arrest'],
  ['delivery', 14, /(parcel|package|courier|shipment|delivery|post office).{0,60}(held|failed|pending|address|fee|reschedule|customs|unable)/i, 'Fake parcel / delivery problem pattern', 'Parcel / delivery notice'],
  ['utility', 16, /(electricity|power|bijli|gas|water).{0,50}(disconnect|cut|bill (is )?(unpaid|pending|overdue))/i, 'Threatens to cut a utility unless you pay now', 'Utility bill threat'],
  ['shortlink', 10, /\b(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|rb\.gy|shorturl\.at|goo\.gl)\b/i, 'Uses a shortened link that hides the real destination'],
  ['apk', 22, /\.apk\b|install (this |the )?(app|apk)|download (this |the )?(app|apk)/i, 'Asks you to install an app file outside the Play Store'],
  ['remote', 24, /anydesk|teamviewer|quick ?support|rustdesk|screen shar/i, 'Asks you to install a remote-access / screen-sharing app'],
  ['secrecy', 10, /(do not|don't|dont) (tell|share|inform).{0,25}(anyone|family|bank)|keep (this )?(confidential|secret)/i, 'Tells you to keep it secret from family or the bank']
];
const NAMES = { urgency: 'Urgency or threats', otp: 'Asks for OTP / PIN / password', kyc: 'Fake KYC or account-blocked wording', prize: 'Prize or lottery claim', payfirst: 'Asks for a fee first',
  upi_refund: 'Scan / approve to receive money', job: 'Easy-money job offer', invest: 'Guaranteed investment returns', authority: 'Pretends to be police or a government agency',
  delivery: 'Fake parcel or delivery notice', utility: 'Utility disconnection threat', shortlink: 'Shortened link', apk: 'Install an app outside the Play Store', remote: 'Remote-access app request', secrecy: 'Asks you to keep it secret' };
const BANKISH = /\b(debited|credited|a\/c|account no|upi ref|utr|txn|transaction id|available bal|avl bal)\b/i;
const GENUINE = [/do not share (this )?(otp|code|pin)|never share (your )?(otp|pin)/i, /(official|verified) (app|website)/i];

function extractEntities(text) {
  const t = text || '';
  const upis = [...new Set((t.match(UPI_RE) || []).map((x) => x.toLowerCase()))].slice(0, 5);
  const urls = [...new Set((t.match(URL_RE) || []).map((u) => u.replace(/[.,;:!?)]+$/, '')))]
    .filter((u) => !upis.some((p) => p.includes(u.toLowerCase())) && !/^\d+(\.\d+)+$/.test(u)).slice(0, 5);
  return {
    urls,
    phones: [...new Set((t.match(/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g) || []).map((p) => p.replace(/[\s-]/g, '')))].slice(0, 5),
    upis,
    emails: [...new Set((t.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || []).filter((e) => !UPI_RE.test(e)).map((e) => e.toLowerCase()))].slice(0, 5),
    amounts: [...new Set(t.match(/(?:₹|rs\.?|inr)\s?[\d,]+(?:\.\d+)?/gi) || [])].slice(0, 5)
  };
}

function analyzeText(text = '') {
  const t = String(text).replace(/\s+/g, ' ').trim();
  const indicators = [];
  const hit = [];
  RULES.forEach(([id, pts, re, label, category]) => { if (re.test(t)) { indicators.push({ points: pts, text: label }); hit.push([id, pts, category]); } });
  if (hit.length >= 3) indicators.push({ points: 15, text: 'Several scam tactics appear together in one message, which is typical of real scams' });
  const entities = extractEntities(t);
  if (entities.upis.length && /(pay|send|transfer|refund|receive)/i.test(t)) indicators.push({ points: 8, text: `Contains a UPI ID to pay (${entities.upis[0]}). Check the name shown before paying` });
  if (entities.phones.length && hit.length) indicators.push({ points: 5, text: 'Asks you to call or message a mobile number found in the image' });
  const genuineSignals = GENUINE.filter((re) => re.test(t)).map(() => 'Includes a "never share OTP" style warning, which genuine banks also print');

  const top = hit.filter((h) => h[2]).sort((a, b) => b[1] - a[1])[0];
  let kind = top ? top[2] : (BANKISH.test(t) ? 'Bank / payment message or screenshot' : (t.length > 30 ? 'Message or document screenshot' : 'Image with little readable text'));
  if (BANKISH.test(t) && !top) indicators.push({ points: 0, text: 'Payment screenshots are easy to fake. Always confirm in your own bank app or SMS before handing over goods or money' });

  const score = Math.min(100, indicators.reduce((s, i) => s + i.points, 0));
  const checks = RULES.map(([id, pts]) => ({ id, name: NAMES[id], found: hit.some((h) => h[0] === id), weight: pts }));
  return { checks, text: t, entities, indicators: indicators.sort((a, b) => b.points - a.points), genuineSignals, kind, score };
}

const levelOf = (s) => (s >= 70 ? 'high' : s >= 35 ? 'medium' : 'low');
const verdictOf = (level) => ({ high: 'Likely a scam', medium: 'Suspicious', low: 'No scam signs found' }[level]);

module.exports = { analyzeText, extractEntities, levelOf, verdictOf };
