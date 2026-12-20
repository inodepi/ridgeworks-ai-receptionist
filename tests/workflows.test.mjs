import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const load = (f) => JSON.parse(fs.readFileSync(`${dir}/workflows/${f}`, 'utf8'));
const token = load('ridgeworks-web-call-token.json');
const estimate = load('ridgeworks-estimate-intake.json');
const summary = load('ridgeworks-call-summary-email.json');
const node = (wf, name) => wf.nodes.find((n) => n.name === name);

test('exports use placeholders, not live keys, chat ids or credential ids', () => {
  const raw = JSON.stringify([token, estimate, summary]);
  assert.doesNotMatch(raw, /key_[a-f0-9]{16,}/i);
  assert.doesNotMatch(raw, /agent_[a-f0-9]{16,}/i);
  assert.doesNotMatch(raw, /rw_[a-f0-9]{16,}/i);
  assert.ok(raw.includes('YOUR_GOOGLE_SHEET_ID'));
  assert.ok(raw.includes('YOUR_TELEGRAM_CHAT_ID'));
  assert.ok(raw.includes('YOUR_WEBHOOK_SECRET'));
  for (const wf of [token, estimate, summary]) assert.ok(wf.nodes.every((n) => !n.credentials));
  const call = node(token, 'Create Retell Web Call').parameters;
  assert.equal(call.authentication, 'genericCredentialType');
  assert.equal(call.genericAuthType, 'httpHeaderAuth');
  assert.equal(call.headerParameters, undefined);
  assert.ok(!JSON.stringify(token).includes('Bearer '), 'no inline Bearer header');
});

test('web-call limiter uses the rightmost proxy IP, prunes stale buckets and caps 3/10min + 30/hour', () => {
  const code = node(token, 'Rate Limit Check').parameters.jsCode;
  let store = {};
  const run = (xff, now) => {
    const RealDate = Date;
    class MockDate extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
    return new Function('$json', '$getWorkflowStaticData', 'Date', code)({ headers: { 'x-forwarded-for': xff } }, () => store, MockDate);
  };
  const t0 = 1_800_000_000_000;
  for (let i = 0; i < 3; i++) assert.equal(run(`10.0.0.${i}, 203.0.113.50`, t0)[0].json.limited, 'no');
  assert.equal(run('10.0.0.99, 203.0.113.50', t0)[0].json.limited, 'yes');
  assert.equal(Object.hasOwn(store.perIp, '10.0.0.0'), false);
  // After 10 minutes the per-IP bucket resets.
  assert.equal(run('203.0.113.50', t0 + 600001)[0].json.limited, 'no');
  // 30/hour global cap applies across distinct IPs.
  store = {};
  for (let i = 0; i < 30; i++) {
    const r = run(`203.0.113.${60 + i}`, t0 + 600001);
    assert.equal(r[0].json.limited, 'no');
  }
  assert.equal(run('203.0.113.200', t0 + 600001)[0].json.limited, 'yes');
});

test('estimate gate validates fields and honeypot; normalization drops tg_message', () => {
  const code = node(estimate, 'Validate & Limit').parameters.jsCode;
  let store = {};
  const run = (body) => new Function('$json', '$getWorkflowStaticData', code)({ body, headers: { 'x-forwarded-for': '203.0.113.30' } }, () => store);
  const good = { name: 'Sarah', phone: '(941) 555-0138', zip: 'Sarasota 34232', roof: 'Clay tile', age: '20+ years', when: 'Morning', issue: 'A leak near the chimney.' };
  assert.equal(run(good)[0].json.rejected, false);
  assert.deepEqual(run({ ...good, phone: 'call me' }), [{ json: { rejected: true, rejectStatus: 400 } }]);
  assert.equal(run({ ...good, website: 'bot' })[0].json.rejected, true);
  assert.equal(run({ ...good, issue: '' })[0].json.rejected, true);

  const normCode = node(estimate, 'Normalize Input').parameters.jsCode;
  const norm = new Function('$json', normCode)({ body: good })[0].json;
  assert.equal(Object.hasOwn(norm, 'tg_message'), false);
  assert.equal(norm.Phone, '(941) 555-0138');
  assert.doesNotMatch(node(estimate, 'Notify Telegram').parameters.text, /tg_message/);
});

test('summary email accepts boolean true and string "true" call_successful', () => {
  const code = node(summary, 'Format Summary Email').parameters.jsCode;
  const call = (flag) => {
    const payload = {
      query: { key: 'YOUR_WEBHOOK_SECRET' },
      body: {
        call: {
          call_id: 'c1', from_number: '+15550100', transcript: 'hello', start_timestamp: 0, end_timestamp: 30000,
          call_analysis: {
            call_successful: flag, call_summary: 'Leak on roof', user_sentiment: 'positive',
            custom_analysis_data: { caller_name: 'Sam', caller_email: 'sam@example.com', intent: 'repair', roof_type: 'shingle', roof_size_sqft: '2200' },
          },
        },
      },
    };
    const out = new Function('$json', code)(payload);
    return out.length === 1 && out[0].json.to === 'sam@example.com' && out[0].json.html.includes('$');
  };
  assert.equal(call(true), true);
  assert.equal(call('true'), true);
  assert.equal(call(false), false);
});
