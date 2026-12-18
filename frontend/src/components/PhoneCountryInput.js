import React, { useEffect, useMemo, useState } from 'react';
import { Input } from './ui/input';

// الدول الأكثر استخداماً أولاً ثم باقي دول العالم — الاسم والعلم يُولَّدان من رمز الدولة
const PRIORITY = ['IQ:964', 'SA:966', 'AE:971', 'EG:20', 'JO:962', 'KW:965', 'QA:974', 'BH:973', 'OM:968',
  'LB:961', 'SY:963', 'YE:967', 'PS:970', 'TR:90', 'US:1', 'GB:44'];
const OTHERS = ('AF:93 AL:355 DZ:213 AD:376 AO:244 AR:54 AM:374 AU:61 AT:43 AZ:994 BD:880 BY:375 BE:32 BJ:229 BO:591 '
  + 'BA:387 BW:267 BR:55 BN:673 BG:359 BF:226 BI:257 KH:855 CM:237 CA:1 CF:236 TD:235 CL:56 CN:86 CO:57 KM:269 '
  + 'CG:242 CD:243 CR:506 HR:385 CU:53 CY:357 CZ:420 DK:45 DJ:253 DO:1 EC:593 SV:503 ER:291 EE:372 ET:251 FI:358 '
  + 'FR:33 GA:241 GM:220 GE:995 DE:49 GH:233 GR:30 GT:502 GN:224 HT:509 HN:504 HK:852 HU:36 IS:354 IN:91 ID:62 '
  + 'IR:98 IE:353 IT:39 CI:225 JM:1 JP:81 KZ:7 KE:254 KG:996 LA:856 LV:371 LS:266 LR:231 LY:218 LT:370 LU:352 '
  + 'MO:853 MG:261 MW:265 MY:60 MV:960 ML:223 MT:356 MR:222 MU:230 MX:52 MD:373 MC:377 MN:976 ME:382 MA:212 '
  + 'MZ:258 MM:95 NA:264 NP:977 NL:31 NZ:64 NI:505 NE:227 NG:234 MK:389 NO:47 PK:92 PA:507 PY:595 PE:51 PH:63 '
  + 'PL:48 PT:351 RO:40 RU:7 RW:250 SN:221 RS:381 SL:232 SG:65 SK:421 SI:386 SO:252 ZA:27 KR:82 SS:211 ES:34 '
  + 'LK:94 SD:249 SE:46 CH:41 TW:886 TJ:992 TZ:255 TH:66 TG:228 TN:216 TM:993 UG:256 UA:380 UY:598 UZ:998 '
  + 'VE:58 VN:84 ZM:260 ZW:263').split(' ');

let _names = null;
try { _names = new Intl.DisplayNames(['ar'], { type: 'region' }); } catch (_) { _names = null; }
const flagOf = (code) => code.replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));

const toEntry = (s) => {
  const [code, dial] = s.split(':');
  return { code, dial: `+${dial}`, name: (_names && _names.of(code)) || code, flag: flagOf(code) };
};
const rest = OTHERS.map(toEntry).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
export const COUNTRY_CODES = [...PRIORITY.map(toEntry), ...rest];

const DEFAULT_DIAL = '+964';
const BY_LENGTH = [...COUNTRY_CODES].sort((a, b) => b.dial.length - a.dial.length);

// تفكيك رقم كامل إلى رمز دولة + الرقم المحلي (بلا أصفار بادئة)
function parseValue(fullValue) {
  const v = (fullValue || '').toString().trim().replace(/[\s-]/g, '');
  if (!v) return { dial: DEFAULT_DIAL, local: '' };
  let norm = v.startsWith('00') ? '+' + v.slice(2) : v;
  if (norm.startsWith('+')) {
    const match = BY_LENGTH.find((c) => norm.startsWith(c.dial));
    if (match) return { dial: match.dial, local: norm.slice(match.dial.length).replace(/^0+/, '') };
    return { dial: DEFAULT_DIAL, local: norm.replace('+', '') };
  }
  // رقم محلي بلا رمز دولة → العراق افتراضياً
  return { dial: DEFAULT_DIAL, local: norm.replace(/^0+/, '') };
}

const build = (dial, local) => {
  const digits = (local || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
  return digits ? `${dial}${digits}` : '';
};

export default function PhoneCountryInput({ value, onChange, placeholder = '7xxxxxxxx', testId = 'phone-input' }) {
  const parsed = useMemo(() => parseValue(value), [value]);
  const local = parsed.local;
  // الدولة المختارة تُحفظ محلياً حتى لو كان الرقم فارغاً (وإلا تعود للعراق عند اختيار الدولة قبل كتابة الرقم)
  const [picked, setPicked] = useState(null); // "dial|code"
  const pickedDial = picked ? picked.split('|')[0] : null;
  const dial = (pickedDial && (!local || pickedDial === parsed.dial)) ? pickedDial : parsed.dial;
  const selectValue = (picked && pickedDial === dial) ? picked
    : dial + '|' + (COUNTRY_CODES.find((c) => c.dial === dial) || {}).code;

  // رقم قديم محفوظ بلا رمز دولة → يُصحَّح تلقائياً ليُحفظ بالصيغة الدولية
  useEffect(() => {
    const fixed = build(dial, local);
    if (value && fixed && fixed !== value) onChange(fixed);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex gap-2" dir="ltr">
      <select
        value={selectValue}
        onChange={(e) => { setPicked(e.target.value); onChange(build(e.target.value.split('|')[0], local)); }}
        className="w-[130px] shrink-0 rounded-md bg-background border border-input text-foreground text-sm px-2 py-2 focus:outline-none focus:ring-1 focus:ring-ring"
        data-testid={`${testId}-country`}
      >
        {COUNTRY_CODES.map((c) => (
          <option key={c.code} value={`${c.dial}|${c.code}`} title={c.name}>
            {c.flag} {c.dial} {c.name}
          </option>
        ))}
      </select>
      <Input
        type="tel"
        inputMode="numeric"
        placeholder={placeholder}
        value={local}
        onChange={(e) => onChange(build(dial, e.target.value))}
        className="flex-1"
        dir="ltr"
        data-testid={testId}
      />
    </div>
  );
}
