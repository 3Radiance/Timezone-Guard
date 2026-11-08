const tzSelect = document.getElementById('tzSelect');
const uaPresetSelect = document.getElementById('uaPresetSelect');
const uaInput = document.getElementById('uaInput');
const enabledToggle = document.getElementById('enabledToggle');
const spoofHeadersToggle = document.getElementById('spoofHeadersToggle');
const whitelistInput = document.getElementById('whitelistInput');
const btn = document.getElementById('saveBtn');
const status = document.getElementById('status');


uaPresetSelect.addEventListener('change', () => {
  uaInput.value = uaPresetSelect.value;
});

// Same approach as the "Spoof Timezone" addon: popular zones on top,
// then the full canonical IANA set of the running browser, each option
// labelled with its current GMT offset.
const FAMOUS_TZS = [
  'UTC', 'Atlantic/Reykjavik', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'Europe/Moscow', 'Europe/Kyiv', 'Europe/Helsinki', 'America/New_York',
  'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto',
  'America/Sao_Paulo', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo',
  'Asia/Seoul', 'Asia/Singapore', 'Asia/Jerusalem', 'Australia/Sydney', 'Pacific/Auckland'
];

const tzOffsetLabelCache = new Map();

function tzOffsetLabel(tz) {
  if (tzOffsetLabelCache.has(tz)) return tzOffsetLabelCache.get(tz);
  let label = '';
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date());
    const gmt = parts.find(p => p.type === 'timeZoneName');
    label = gmt ? gmt.value : '';
  } catch (e) {}
  tzOffsetLabelCache.set(tz, label);
  return label;
}

function makeTzOption(tz) {
  const opt = document.createElement('option');
  opt.value = tz;
  const gmt = tzOffsetLabel(tz);
  opt.textContent = gmt ? tz + ' (' + gmt + ')' : tz;
  return opt;
}

function allIanaZones() {
  try {
    return Intl.supportedValuesOf('timeZone').filter(z => !z.startsWith('Etc/'));
  } catch (e) {
    // very old Firefox — fall back to the popular set only
    return FAMOUS_TZS.slice();
  }
}

function fillTzOptions(select) {
  const famous = new Set(FAMOUS_TZS);
  const zones = allIanaZones();
  const others = zones.filter(z => !famous.has(z));

  const popularGroup = document.createElement('optgroup');
  popularGroup.label = 'Popular';
  for (const tz of FAMOUS_TZS) popularGroup.appendChild(makeTzOption(tz));

  const allGroup = document.createElement('optgroup');
  allGroup.label = 'All timezones';
  for (const tz of others) allGroup.appendChild(makeTzOption(tz));

  select.appendChild(popularGroup);
  select.appendChild(allGroup);
}

fillTzOptions(tzSelect);

(async function init() {
  try {
    const { tz, ua, enabled, spoofHeaders, whitelist } = await browser.storage.local.get(['tz', 'ua', 'enabled', 'spoofHeaders', 'whitelist']);
    if (tz) {
      // saved zone might be missing from this browser's canonical list — keep it reachable
      if (tz !== '' && !tzSelect.querySelector('option[value="' + tz.replace(/"/g, '\\"') + '"]')) {
        const allGroup = tzSelect.querySelectorAll('optgroup')[1] || tzSelect;
        allGroup.appendChild(makeTzOption(tz));
      }
      tzSelect.value = tz;
    }
    if (ua) uaInput.value = ua;
    if (enabled !== undefined) enabledToggle.checked = enabled;
    if (spoofHeaders !== undefined) spoofHeadersToggle.checked = spoofHeaders;
    if (Array.isArray(whitelist)) whitelistInput.value = whitelist.join('\n');
  } catch (e) {
    status.textContent = 'Error loading settings';
    status.style.color = '#f38ba8';
  }
})();

function parseWhitelist(raw) {
  const seen = new Set();
  const list = [];
  for (const line of String(raw || '').split('\n')) {
    let entry = line.trim().toLowerCase();
    // strip scheme / path / port if user pasted a full URL
    entry = entry.replace(/^https?:\/\//, '').split(/[/:?#]/)[0].replace(/^\*\.?/, '');
    if (!entry || seen.has(entry)) continue;
    seen.add(entry);
    list.push(entry);
  }
  return list;
}

btn.addEventListener('click', async () => {
  try {
    const tz = tzSelect.value;
    const ua = uaInput.value.trim();
    const enabled = enabledToggle.checked;
    const spoofHeaders = spoofHeadersToggle.checked;
    const whitelist = parseWhitelist(whitelistInput.value);
    await browser.storage.local.set({ tz, ua, enabled, spoofHeaders, whitelist });
    status.textContent = 'Saved! Reload the tab.';
    status.style.color = '#a6e3a1';
    setTimeout(() => { status.textContent = ''; }, 3000);
  } catch (e) {
    status.textContent = 'Error saving settings';
    status.style.color = '#f38ba8';
  }
});