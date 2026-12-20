const q = $json.query || {};
if (q.key !== 'YOUR_WEBHOOK_SECRET') { return []; }
const body = $json.body || $json;
const call = body.call || body;
const analysis = call.call_analysis || {};
const custom = analysis.custom_analysis_data || {};
const s = (v) => (v === null || v === undefined) ? '' : String(v);
const esc = (v) => s(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const durSec = Math.max(0, Math.round(((call.end_timestamp || 0) - (call.start_timestamp || 0)) / 1000));
if (!(String(call.call_analysis && call.call_analysis.call_successful) === 'true' || (call.call_analysis && call.call_analysis.call_successful) === true)) { return []; }
const dur = durSec >= 60 ? Math.floor(durSec / 60) + 'm ' + (durSec % 60) + 's' : durSec + 's';
const caller = s(custom.caller_name) || s(call.from_number) || 'Unknown caller';
const intent = (s(custom.intent) || 'unknown').toLowerCase();
const rawEmail = s(custom.caller_email).trim();
const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail);
const to = rawEmail;
const succeeded = analysis.call_successful === true || String(analysis.call_successful) === 'true';
const shouldSend = emailOk && succeeded;
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const rt = s(custom.roof_type).toLowerCase();
const mats = {
  shingle: { label: 'Asphalt shingle', low: 5.5, high: 8, life: 25 },
  metal: { label: 'Standing-seam metal', low: 13, high: 19, life: 45 },
  tile: { label: 'Clay tile', low: 16, high: 24, life: 50 }
};
const matKey = rt.includes('metal') ? 'metal' : rt.includes('tile') ? 'tile' : 'shingle';
const mat = mats[matKey];
// Callback number: PH mobile 09XXXXXXXXX -> +63 9XXXXXXXXX
const cbRaw = s(custom.callback_number || call.from_number).replace(/[^0-9+]/g, '');
let cb = cbRaw;
if (/^09\d{9}$/.test(cbRaw)) cb = '+63' + cbRaw.slice(1);
else if (/^639\d{9}$/.test(cbRaw)) cb = '+' + cbRaw;
// Roof size: accept sq ft or sq metres and convert to sq ft
const sizeText = s(custom.roof_size_sqft).toLowerCase();
const numMatch = sizeText.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
let size = NaN;
if (numMatch) {
  size = parseFloat(numMatch[1]);
  if (/m2|m²|sqm|square met|square metre|square meter|sq met/.test(sizeText)) size = Math.round(size * 10.764);
  else size = Math.round(size);
}
const sizeOk = isFinite(size) && size >= 300 && size <= 12000;
const usedSize = sizeOk ? size : 2200;
const sizeAssumed = !sizeOk;
const sizeDisplay = sizeOk ? usedSize.toLocaleString('en-US') + ' sq ft' + (/m2|m²|sqm|square met|square metre|square meter|sq met/.test(sizeText) ? ' (converted from ' + sizeText + ')' : '') : 'not given';
let quoteLabel, quoteRange, quoteNote;
if (intent === 'repair') {
  quoteLabel = 'Repair ballpark';
  quoteRange = '$450 - $1,200';
  quoteNote = 'Typical repair range (flashing, a section of shingles, a leak chase) on a ' + mat.label.toLowerCase() + ' roof. Final scope after the 12-point inspection.';
} else {
  quoteLabel = 'Replacement ballpark';
  quoteRange = money.format(mat.low * usedSize) + ' - ' + money.format(mat.high * usedSize);
  quoteNote = mat.label + ' at $' + mat.low + '-$' + mat.high + ' per sq ft x ' + usedSize.toLocaleString('en-US') + ' sq ft' + (sizeAssumed ? ' (size assumed, not given on the call)' : '') + '. Expected life about ' + mat.life + ' years. Final quote after the 12-point inspection.';
}
const rows = [
  ['Caller name', custom.caller_name],
  ['Email', emailOk ? rawEmail : 'not captured'],
  ['Callback number', cb],
  ['Homeowner', custom.homeowner],
  ['Roof type', custom.roof_type],
  ['Roof age', custom.roof_age],
  ['Roof size', sizeDisplay],
  ['Issue', custom.issue],
  ['Intent', intent],
  ['Appointment slot', custom.appointment_slot],
  ['Sentiment', analysis.user_sentiment],
  ['Call successful', analysis.call_successful],
  ['Duration', dur],
  ['Call ID', call.call_id]
];
let table = '';
for (const r of rows) {
  table += '<tr><td style="padding:6px 12px 6px 0;color:#5b6878;vertical-align:top;white-space:nowrap">' + esc(r[0]) + '</td><td style="padding:6px 0;color:#131a24"><strong>' + esc(r[1] || '-') + '</strong></td></tr>';
}
const transcript = esc(call.transcript || '(no transcript)').replace(/\n/g, '<br>');
const recording = call.recording_url ? '<p><a href="' + esc(call.recording_url) + '">Listen to the recording</a></p>' : '';
const html = '<div style="font-family:Inter,Arial,sans-serif;max-width:640px;color:#131a24">' +
  '<p style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#9a5200;margin:0 0 6px">Ridgeline Roof Works · demo call</p>' +
  '<h2 style="margin:0 0 14px;font-size:22px">Your call summary, ' + esc(caller) + '</h2>' +
  '<p style="margin:0 0 16px;line-height:1.55;color:#3c4757">' + esc(analysis.call_summary || 'No summary returned.') + '</p>' +
  '<table style="border-collapse:collapse;font-size:14px;margin-bottom:18px">' + table + '</table>' +
  '<div style="border:1px solid #f5a623;border-radius:10px;padding:14px 16px;margin:0 0 16px;background:#fffaf0">' +
    '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#9a5200">' + esc(quoteLabel) + ' · demo estimate</p>' +
    '<p style="margin:0 0 6px;font-size:26px;font-weight:700;color:#131a24">' + esc(quoteRange) + '</p>' +
    '<p style="margin:0;font-size:13px;line-height:1.5;color:#3c4757">' + esc(quoteNote) + '</p>' +
  '</div>' +
  recording +
  '<h3 style="margin:18px 0 6px;font-size:15px">Transcript</h3>' +
  '<div style="font-size:13px;line-height:1.6;color:#3c4757;background:#f5f2ea;border-radius:8px;padding:12px">' + transcript + '</div>' +
  '<p style="font-size:11px;color:#7f97b3;margin-top:16px">Ridgeline Roof Works is a fictional demo by inodepi. Ballpark numbers are not a real quote. Automated email from an n8n workflow.</p></div>';
const subject = 'Your Ridgeline Roof Works demo summary + ballpark quote';
if (!shouldSend) { return []; }
return [{ json: { to: to, subject: subject, html: html } }];
