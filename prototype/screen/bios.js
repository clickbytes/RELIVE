// RELIVE prototype: the BIOS shell shown in the window (pure, no DOM). EZ and Advanced modes, tabs,
// sub-pages, dialogs, changes that wait for F10, the RELIVE Firmware Update screen, the lifetime
// report and the event log. Every value comes from the simulation and every action changes it.
// view(m) describes the screen; both window renderers (modern and retro) draw that description.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const need = (n, p) => (isNode ? require(p) : root[n]);
  const HW = need('RELIVE_HW', '../sim/hardware.js'), SIM = need('RELIVE_SIM', '../sim/engine.js'), P = need('RELIVE_PROBES', '../sim/probes.js'), V = need('RELIVE_VOCAB', '../sim/vocab.js');
  const F = need('RELIVE_FW', '../sim/firmware.js'), NET = need('RELIVE_NET', '../sim/net.js'), FL = need('RELIVE_FLASH', '../sim/flash.js');
  const { CATALOG, SLOT_NAMES } = HW, { fmt } = V;

  const TABS = [['main', 'Main'], ['tweaker', 'Tweaker'], ['advanced', 'Advanced'], ['monitor', 'Monitor'], ['boot', 'Boot'], ['tool', 'Tool'], ['exit', 'Exit']];
  const LIFE_TABS = [['F1', 'Help', 'help'], ['F2', 'Live', 'live'], ['F3', 'Probes', 'probes'], ['F4', 'RAM', 'ram'], ['F5', 'History', 'timeline'], ['F6', 'Privacy', 'privacy'], ['F9', 'Verify', 'verify']];
  const BOOT_DEVICES = ['NVMe drive', 'USB drive', 'Network (PXE)'];
  const relive = (m) => CATALOG.board[m.sim.build.board].relive;

  // ---- boot settings live in the simulation too
  function bootOf(s) { if (!s.boot) s.boot = { first: 'NVMe drive', fast: false, countdown: 6 }; return s.boot; }

  // ---- settings: what can be changed, where it lives, who may change it
  const eng = (key) => ({ get: (s) => s.settings[key], put: (s, v) => SIM.apply(s, { type: 'set', key, value: v }) });
  const cpuLock = (m) => (!relive(m) ? 'this board has no RELIVE: changes would not be recorded, so none are offered' : !CATALOG.cpu[m.sim.build.cpu].unlocked ? 'this processor is locked' : null);
  const SETTINGS = {
    mult: Object.assign(eng('mult'), { label: 'CPU core ratio', type: 'num', step: 1, unit: '×', dec: 0, range: (m) => [CATALOG.cpu[m.sim.build.cpu].mult - 12, CATALOG.cpu[m.sim.build.cpu].mult + 10], stock: (s) => s.stock.mult, locked: cpuLock, help: 'The multiplier of the processor. Above stock is overclocking: allowed, and recorded with its date.' }),
    vcore: Object.assign(eng('vcore'), { label: 'CPU core voltage', type: 'num', step: 0.01, unit: ' V', dec: 2, range: (m) => [+(m.sim.stock.vcore - 0.15).toFixed(2), +(m.sim.stock.vcore + 0.15).toFixed(2)], stock: (s) => s.stock.vcore, locked: cpuLock, help: 'More voltage, more heat. The lifetime report keeps how long a raised voltage was used.' }),
    power: Object.assign(eng('power'), { label: 'CPU package power limit', type: 'num', step: 5, unit: ' W', dec: 0, range: () => [35, 300], stock: (s) => s.stock.power, locked: cpuLock, help: 'Long-term power limit of the processor.' }),
    dramProfile: Object.assign(eng('dramProfile'), { label: 'Memory profile', type: 'enum', options: ['vendor', 'jedec', 'manual'], stock: () => 'vendor', locked: (m) => (!relive(m) ? 'this board has no RELIVE' : null), help: 'vendor: the profile stored on the module. jedec: the safe standard. manual: your own values.' }),
    dramV: Object.assign(eng('dramV'), { label: 'Memory voltage', type: 'num', step: 0.01, unit: ' V', dec: 2, range: () => [1.1, 1.6], stock: (s) => s.stock.dramV, locked: (m) => (!relive(m) ? 'this board has no RELIVE' : null), help: 'Memory module voltage.' }),
    gpuPower: Object.assign(eng('gpuPower'), { label: 'Graphics power limit', type: 'num', step: 5, unit: ' W', dec: 0, range: () => [100, 320], stock: (s) => s.stock.gpuPower, locked: (m) => (m.sim.build.gpu === 'none' ? 'no graphics card' : !CATALOG.gpu[m.sim.build.gpu].relive ? 'this card has no RELIVE' : !relive(m) ? 'this board has no RELIVE' : null), help: 'Power limit of the graphics card, if it accepts one from the board.' }),
    'net.stack': { label: 'Network Stack', type: 'bool', get: (s) => NET.ensure(s).stack, put: (s, v) => { NET.ensure(s).stack = v; if (!v) NET.ensure(s).ip = null; }, stock: () => false, help: 'UEFI network support. Off by default. Normal boot never needs it; RELIVE uses it only to reach a mirror you enabled.' },
    'net.ipv4': { label: 'IPv4 support', type: 'bool', get: (s) => NET.ensure(s).ipv4, put: (s, v) => { NET.ensure(s).ipv4 = v; }, stock: () => true, help: 'IPv4 for the firmware network stack.' },
    'net.ipv6': { label: 'IPv6 support', type: 'bool', get: (s) => NET.ensure(s).ipv6, put: (s, v) => { NET.ensure(s).ipv6 = v; }, stock: () => false, help: 'IPv6 for the firmware network stack.' },
    'net.dhcp': { label: 'Address by DHCP', type: 'bool', get: (s) => NET.ensure(s).dhcp, put: (s, v) => { NET.ensure(s).dhcp = v; }, stock: () => true, help: 'Off: a static address of this model is used.' },
    'fw.tpm': { label: 'TPM device', type: 'bool', get: (s) => F.ensure(s).settings.tpm, put: (s, v) => { F.ensure(s).settings.tpm = v; }, stock: () => true, help: 'A BIOS update changes TPM measurements: keys sealed to the old values need resealing.' },
    'fw.secureBoot': { label: 'Secure Boot', type: 'bool', get: (s) => F.ensure(s).settings.secureBoot, put: (s, v) => { F.ensure(s).settings.secureBoot = v; }, stock: () => true, help: 'Only signed boot loaders start. Its keys are kept across a BIOS update.' },
    'boot.first': { label: 'Boot option #1', type: 'enum', options: BOOT_DEVICES, get: (s) => bootOf(s).first, put: (s, v) => { bootOf(s).first = v; }, stock: () => 'NVMe drive', help: 'What the normal boot starts first.' },
    'boot.fast': { label: 'Fast Boot', type: 'bool', get: (s) => bootOf(s).fast, put: (s, v) => { bootOf(s).fast = v; }, stock: () => false, help: 'Skips the boot menu countdown. F11, F12 and DEL still work during POST.' },
    'boot.countdown': { label: 'Boot menu countdown', type: 'num', step: 1, unit: ' s', dec: 0, range: () => [1, 10], get: (s) => bootOf(s).countdown, put: (s, v) => { bootOf(s).countdown = v; }, stock: () => 6, help: 'Seconds before the normal boot starts by itself.' },
    'src.vendor': { label: 'Source: vendor mirror', type: 'bool', get: (s) => F.ensure(s).sources.vendor, put: (s, v) => { F.ensure(s).sources.vendor = v; }, stock: () => true, help: 'Packages from the board vendor. Needs the network stack.' },
    'src.community': { label: 'Source: community mirror', type: 'bool', get: (s) => F.ensure(s).sources.community, put: (s, v) => { F.ensure(s).sources.community = v; }, stock: () => false, help: 'Packages built by a community lab. Their publisher must also be trusted below.' },
    'src.legacy': { label: 'Source: legacy archive', type: 'bool', get: (s) => F.ensure(s).sources.legacy, put: (s, v) => { F.ensure(s).sources.legacy = v; }, stock: () => false, help: 'Old releases, kept for boards the vendor no longer serves.' },
    'trust.community': { label: 'Trust publisher "community-lab"', type: 'bool', get: (s) => F.ensure(s).trust.includes('community-lab'), put: (s, v) => { const fw = F.ensure(s); fw.trust = v ? [...new Set([...fw.trust, 'community-lab'])] : fw.trust.filter((x) => x !== 'community-lab'); }, stock: () => false, help: "The owner's trust policy: whose signatures are accepted." },
  };
  const isEngine = (id) => !id.includes('.');

  // ---- state
  function init(m, where) {
    const b = { mode: 'ez', tab: 'main', stack: [], idx: 0, dialog: null, pending: {}, plan: [], check: null, msg: null, entry: where || 'ez' };
    if (where === 'life') Object.assign(b, { mode: 'adv', tab: 'tool', stack: ['life'] });
    if (where === 'update') Object.assign(b, { mode: 'adv', tab: 'tool', stack: ['update'] });
    m.bios = b; m.tab = 'live'; m.scroll = 0; b.idx = firstSel(m);
    return b;
  }
  const page = (m) => (m.bios.mode === 'ez' ? 'ez' : m.bios.stack.length ? m.bios.stack[m.bios.stack.length - 1] : m.bios.tab);
  const value = (m, id) => (id in m.bios.pending ? m.bios.pending[id] : SETTINGS[id].get(m.sim));
  function show(st, v) { return st.type === 'bool' ? (v ? 'Enabled' : 'Disabled') : st.type === 'num' ? `${(+v).toFixed(st.dec)}${st.unit}` : String(v); }

  // ---- rows of each page
  const info = (label, val, tone, help) => ({ kind: 'info', label, value: val == null ? 'unknown' : String(val), tone: val == null ? 'unk' : tone, help });
  const head = (label) => ({ kind: 'head', label });
  const link = (label, to, val, help, tone) => ({ kind: 'link', label, page: to, value: val || '', help, tone });
  const act = (label, run, help, tone, val, key) => ({ kind: 'act', label, run, help, tone, value: val || '', key: key && 'act:' + key });
  function set(m, id) {
    const st = SETTINGS[id], v = value(m, id), lock = st.locked ? st.locked(m) : null;
    return { kind: 'set', id, label: st.label, value: lock ? 'locked' : show(st, v), tone: lock ? 'unk' : id in m.bios.pending ? 'warn' : String(v) !== String(st.stock(m.sim)) ? 'acc' : '', pending: id in m.bios.pending, locked: lock, help: (lock ? `Locked: ${lock}. ` : '') + st.help + (st.stock ? ` Default: ${show(st, st.stock(m.sim))}.` : '') };
  }

  const PAGES = {
    ez(m) {
      const s = m.sim, b = s.build, T = SIM.temps(s), n = updatesAvailable(m);
      return [info('BIOS', `v${s.parts.board.version} · ${CATALOG.board[b.board].firmware}`), info('Processor', CATALOG.cpu[b.cpu].name), info('Memory', `${fmt(m.post.memoryMB || 0)} MB · ${m.post.memorySpeed || '?'} MT/s`),
        info('CPU temperature', `${Math.round(T.cpu)} °C`), set(m, 'boot.first'),
        relive(m) ? link('RELIVE Firmware Update', 'update', F.ensure(s).catalog ? (n ? `${n} update(s) available` : 'up to date') : 'not checked yet', 'Devices, their firmware, available updates and the network.', n ? 'acc' : '') : info('RELIVE', 'not present on this board', 'unk'),
        relive(m) ? link('RELIVE Life', 'life', `${P.summary(s).flags} worth a look`, 'The lifetime report of this computer.') : null,
        act('Advanced Mode (F7)', (mm) => { mm.bios.mode = 'adv'; mm.bios.idx = firstSel(mm); }, 'All settings, tabs and tools.'),
        act('Save & Exit (F10)', (mm) => saveDialog(mm), 'Save the changes and restart.')].filter(Boolean);
    },
    main(m) {
      const s = m.sim, b = s.build, fw = F.ensure(s), board = CATALOG.board[b.board], cpu = CATALOG.cpu[b.cpu];
      return [head('BIOS information'), info('Vendor', 'Hypothetica (hypothetical)'), info('Version', `${board.firmware} · v${s.parts.board.version}`), info('Board', board.name), info('Board revision', fw.revKnown ? fw.rev : null, '', 'Unknown stays unknown: a generic PCI identity does not establish the exact revision.'),
        info('RELIVE layer', board.relive ? 'present' : 'not present', board.relive ? 'ok' : 'unk'),
        head('Processor and memory'), info('Processor', `${cpu.name} · ${(s.settings.mult / 10).toFixed(2)} GHz · ${cpu.cores} cores`), info('Total memory', `${fmt(m.post.memoryMB || 0)} MB · ${m.post.memorySpeed || '?'} MT/s`),
        head('System'), info('System date', SIM.dateOf(s)), info('Power-on hours', `${fmt(s.parts.cpu.onH)} h`), info('Language', 'English'),
        link('System information (SMBIOS, PCI, FMP, ESRT)', 'sysinfo', '', 'What this platform reports about itself, read only.')];
    },
    sysinfo(m) {
      const i = F.identity(m.sim);
      return [info('', i.note, i.boardRevisionKnown ? 'ok' : 'warn'), head('SMBIOS'), ...i.smbios.map(([k, v]) => info(k, v)), head('PCI'), ...i.pci.map(([a, d, n]) => info(`${a} ${d}`, n)),
        head('Firmware (FMP)'), ...i.fmp.map(([k, v]) => info(k, v)), head('Pending capsules (ESRT)'), ...i.esrt.map(([k, v]) => info(k, v, /1/.test(v) ? 'warn' : ''))];
    },
    tweaker(m) {
      if (!relive(m)) return [info('Tweaker', 'not offered: this board has no RELIVE, changes would not be recorded', 'unk')];
      const r = [head('Processor'), set(m, 'mult'), set(m, 'vcore'), set(m, 'power'), head('Memory'), set(m, 'dramProfile'), set(m, 'dramV')];
      if (m.sim.build.gpu !== 'none') r.push(head('Graphics'), set(m, 'gpuPower'));
      r.push(head(''), act('Load optimized defaults', (mm) => defaultsDialog(mm), 'Clears CMOS: every setting goes back to its default. The reset itself is recorded.', 'warn'));
      return r;
    },
    advanced(m) {
      return [link('CPU configuration', 'cpu'), link('Memory configuration', 'memory'), link('PCI subsystem', 'pci'), link('Storage', 'storage'),
        link('Network Stack', 'network', NET.status(m.sim).text, 'UEFI network support for RELIVE remote sources.', NET.status(m.sim).level === 'ok' ? 'ok' : ''),
        link('Trusted Computing and Secure Boot', 'trust'), relive(m) ? link('RELIVE', 'relive', '', 'Sources, trust policy, security floor, privacy.') : info('RELIVE', 'not present on this board', 'unk')];
    },
    cpu(m) { const c = CATALOG.cpu[m.sim.build.cpu]; return [info('Processor', c.name), info('Cores', c.cores), info('Unlocked', c.unlocked ? 'yes' : 'no'), info('Integrated graphics', c.igpu ? 'yes' : 'no'), info('Socket', c.sockets.join(', ')), info('Current ratio', `${m.sim.settings.mult}×`, m.sim.settings.mult !== m.sim.stock.mult ? 'warn' : '')]; },
    memory(m) {
      const s = m.sim; return [...SLOT_NAMES.map((n, i) => { const id = s.build.ram[i], md = id && CATALOG.ram[id]; return info(`Slot ${n}`, md ? `${md.name} · ${md.mts} MT/s${md.relive ? '' : ' · no RELIVE'}` : 'empty', md ? (md.relive ? '' : 'warn') : 'unk'); }),
        info('Running at', `${m.post.memorySpeed || '?'} MT/s`), ...(m.post.warnings || []).map((w) => info('Warning', w, 'warn'))];
    },
    pci(m) { return F.identity(m.sim).pci.map(([a, d, n]) => info(`${a} ${d}`, n)); },
    storage(m) { return m.sim.build.disk.map((d, i) => info(`NVMe ${i}`, `${CATALOG.disk[d].name} · ${fmt(m.sim.parts.disk[i].hours)} h · ${m.sim.parts.disk[i].writtenTB.toFixed(1)} TB written`)); },
    network(m) {
      const st = NET.status(m.sim), n = NET.ensure(m.sim);
      return [info('Status', st.text, st.level === 'ok' ? 'ok' : st.level === 'bad' ? 'bad' : 'unk'), info('Cable', n.cable ? 'connected' : 'unplugged', n.cable ? '' : 'bad'), set(m, 'net.stack'), set(m, 'net.ipv4'), set(m, 'net.ipv6'), set(m, 'net.dhcp'),
        info('Address', n.ip || 'none yet: assigned during an update check'), info('Note', 'Normal boot never waits for the network.', 'ok')];
    },
    trust(m) { return [set(m, 'fw.tpm'), set(m, 'fw.secureBoot'), info('Disk encryption', F.ensure(m.sim).settings.diskEncryption ? 'in use by the operating system' : 'not detected', F.ensure(m.sim).settings.diskEncryption ? 'warn' : '', 'Reported for the update warnings; the firmware cannot read the disk.')]; },
    relive(m) {
      const fw = F.ensure(m.sim);
      return [head('Sources'), info('Local disk', 'always on: package files on the disk, no network'), set(m, 'src.vendor'), set(m, 'src.community'), set(m, 'src.legacy'),
        head('Trust policy'), info('Trusted publishers', fw.trust.join(', ')), set(m, 'trust.community'), info('Security floor', Object.entries(fw.floor).map(([k, v]) => `${k} ≥ ${v}`).join(' · '), '', 'Older versions are never installed.'),
        head('Privacy'), info('Lifetime report', 'stays on this device; export only with consent'), info('Never recorded', 'location, names, accounts, serial numbers, network addresses')];
    },
    monitor(m) {
      const s = m.sim, T = SIM.temps(s), g = s.parts.gpu, psu = CATALOG.psu[s.build.psu];
      return [head('Temperatures'), info('CPU', `${Math.round(T.cpu)} °C`, T.cpu > 95 ? 'warn' : ''), info('GPU memory', s.build.gpu === 'none' ? 'no card' : `${Math.round(T.vram)} °C`, T.vram > 95 ? 'warn' : ''), info('Room (simulated)', `${s.ambient} °C`),
        head('Fans'), info('GPU fan', g.sensorOk ? `${fmt(g.fanHours)} h · rpm drift ${(g.fanDrift * -100).toFixed(1)}%` : null, g.fanDrift > 0.04 ? 'warn' : ''),
        head('Voltages and power'), info('CPU core', `${s.settings.vcore.toFixed(2)} V`, s.settings.vcore !== s.stock.vcore ? 'warn' : ''), info('Memory', `${s.settings.dramV.toFixed(2)} V`), info('Power supply', psu.telemetry ? 'telemetry: reported' : null, '', 'A power supply without telemetry reports nothing: unknown, not zero.'),
        info('Workload', s.profile)];
    },
    boot(m) { return [set(m, 'boot.first'), set(m, 'boot.fast'), set(m, 'boot.countdown'), info('Normal boot', 'never needs RELIVE or the network', 'ok'), act('Boot the operating system now', (mm) => exitTo(mm, 'os'), 'Boot override: start the operating system without saving.')]; },
    tool(m) {
      if (!relive(m)) return [info('RELIVE tools', 'not present on this board', 'unk'), link('Event log', 'log', `${m.sim.journal.length} entries`)];
      const n = updatesAvailable(m);
      return [link('RELIVE Firmware Update', 'update', F.ensure(m.sim).catalog ? (n ? `${n} update(s) available` : 'up to date') : 'not checked yet', 'Devices, firmware versions, updates and the network.', n ? 'acc' : ''),
        link('RELIVE Life', 'life', `${P.summary(m.sim).flags} worth a look`, 'The lifetime report of this computer.'), link('Event log', 'log', `${m.sim.journal.length} entries`, 'Every setting change, update, recovery, sale and power loss, with its date.')];
    },
    exit(m) {
      const n = Object.keys(m.bios.pending).length;
      return [act('Save changes and reset', (mm) => saveDialog(mm), 'Write the changes and restart the computer.', n ? 'acc' : '', n ? `${n} change(s)` : ''),
        act('Discard changes and exit', (mm) => { mm.bios.pending = {}; exitTo(mm, 'menu'); }, 'Forget the changes and go back to the boot menu.'),
        act('Load optimized defaults', (mm) => defaultsDialog(mm), 'Every setting back to default (a CMOS reset, recorded).', 'warn'),
        act('Boot the operating system', (mm) => exitTo(mm, 'os'), 'Start the operating system now, without saving.'),
        head('Changes waiting for F10'), ...(n ? Object.entries(m.bios.pending).map(([id, v]) => info(SETTINGS[id].label, `${show(SETTINGS[id], SETTINGS[id].get(m.sim))} → ${show(SETTINGS[id], v)}`, 'warn')) : [info('', 'none')])];
    },
    update(m) { return updateRows(m); },
    life(m) { return P.summary(m.sim).rows.filter((r) => !r.skip).map((r) => info(r.label, `${r.result} [${r.state}]`, r.state === '!!' ? 'warn' : r.state === '--' ? 'unk' : '')); },
    log(m) { return m.sim.journal.slice().reverse().map((j) => info(SIM.dateOf(m.sim, j.t), j.text)); },
  };
  const TITLES = { ez: 'EZ Mode', sysinfo: 'System information', cpu: 'CPU configuration', memory: 'Memory configuration', pci: 'PCI subsystem', storage: 'Storage', network: 'Network Stack', trust: 'Trusted Computing', relive: 'RELIVE', update: 'RELIVE Firmware Update', life: 'RELIVE Life', log: 'Event log' };

  // ---- the firmware update page
  function updatesAvailable(m) { return F.devicesOf(m.sim.build).filter((d) => (F.deviceStatus(m.sim, d.id) || {}).status === 'update available').length; }
  const inPlan = (m, id, src) => m.bios.plan.some((p) => p.id === id && (!src || p.source === src));
  function updateRows(m) {
    const s = m.sim, fw = F.ensure(s), st = NET.status(s), b = m.bios, r = [];
    r.push(head('Status'), info('Network', st.text, st.level === 'ok' ? 'ok' : st.level === 'bad' ? 'bad' : 'unk'), info('Last check', fw.checkedAt == null ? 'never' : SIM.dateOf(s, fw.checkedAt)));
    if (b.check) b.check.steps.forEach((x) => r.push(info(x.label, x.status === 'ok' ? '✓ ' + x.detail : x.status === 'fail' ? '✗ ' + x.detail : x.status === 'skip' ? '– ' + x.detail : x.status === 'run' ? '…' : '', x.status === 'ok' ? 'ok' : x.status === 'fail' ? 'bad' : 'unk')));
    else Object.entries(fw.sourceStatus || {}).forEach(([k, v]) => r.push(info(F.SOURCES[k].label, v, /not reached|does not answer/.test(v) ? 'bad' : v === 'disabled' ? 'unk' : 'ok')));
    if (fw.pendingOs) r.push(info('Operating system', 'has a firmware update queued (ESRT)', 'warn'));
    r.push(act(b.check && !b.check.done ? 'Checking…' : 'Check for updates (F5)', (mm) => startCheck(mm), 'Scan the local disk; with the network stack on, ask every enabled mirror.', 'acc', '', 'check'));
    if (!NET.ensure(s).stack && Object.entries(fw.sources).some(([k, v]) => k !== 'local' && v)) r.push(link('Network Stack is off: remote sources cannot be reached', 'network', 'change', 'Enable it in Advanced › Network Stack, then save (F10).', 'warn'));
    r.push(head('Devices'));
    F.devicesOf(s.build).forEach((d) => {
      const ds = F.deviceStatus(s, d.id), tone = { 'update available': 'acc', 'up to date': 'ok', refused: 'bad', 'needs another update': 'warn', 'read-only': 'unk', 'not checked': 'unk' }[ds.status];
      r.push({ kind: 'dev', id: d.id, label: `${d.label}`, value: `${ds.version == null ? 'version not reported' : 'v' + ds.version} · ${d.relive ? 'RELIVE' : 'no RELIVE'} · ${ds.status}`, tone, help: `${d.name}. ${ds.text}. ${d.recovery ? 'Independent recovery: yes.' : 'Independent recovery: no.'}` });
      ds.candidates.forEach((c) => r.push({ kind: 'pkg', id: c.pkg.id, source: c.source, label: `   ${c.pkg.name}`, value: `${F.SOURCES[c.source].label} · ${c.check.ok ? (inPlan(m, c.pkg.id, c.source) ? '✓ in plan' : 'passes all checks') : 'refused'}`, tone: c.check.ok ? (inPlan(m, c.pkg.id, c.source) ? 'acc' : 'ok') : 'bad', help: `${c.pkg.notes} Signed by ${c.pkg.signer}. ${c.check.ok ? 'Space adds it to the plan.' : 'Refused: ' + c.check.why.join('; ') + '.'}` }));
    });
    r.push(head('Plan'));
    const pl = F.plan(s, b.plan.map((p) => p.id));
    if (!b.plan.length) r.push(info('', 'empty: select a package and press Space'));
    else { pl.order.forEach((p, i) => r.push(info(`${i + 1}.`, `${p.name} (${p.target})`))); pl.problems.forEach((p) => r.push(info('Problem', p, 'bad'))); pl.warnings.forEach((w) => r.push(info('Warning', w, 'warn'))); }
    r.push(act('Review and apply the plan', (mm) => reviewDialog(mm), 'Shows the order, the warnings and the time, and asks for your approval.', b.plan.length && pl.ok ? 'acc' : 'unk'));
    if (b.plan.length) r.push(act('Clear the plan', (mm) => { mm.bios.plan = []; }, 'Remove every package from the plan.'));
    r.push(head('History'));
    if (!fw.history.length) r.push(info('', 'no firmware changes yet'));
    fw.history.slice(-6).reverse().forEach((h) => r.push(info(SIM.dateOf(s, h.t), `${h.target} ${h.id}: v${h.from == null ? '?' : h.from} → v${h.to == null ? '?' : h.to} · ${h.outcome}`, h.outcome === 'applied' ? 'ok' : 'warn')));
    return r;
  }
  function startCheck(m) {
    if (m.bios.check && !m.bios.check.done) return;
    m.bios.check = NET.createCheck(m.sim, F.ensure(m.sim).sources);
  }
  function togglePlan(m, row) {
    const c = F.deviceStatus(m.sim, F.PACKAGES[row.id].target).candidates.find((x) => x.pkg.id === row.id && x.source === row.source);
    if (!c.check.ok) return infoDialog(m, c.pkg.name, ['Refused:', ...c.check.why.map((w) => '• ' + w)], 'bad');
    if (inPlan(m, row.id, row.source)) m.bios.plan = m.bios.plan.filter((p) => !(p.id === row.id && p.source === row.source));
    else m.bios.plan = [...m.bios.plan.filter((p) => F.PACKAGES[p.id].target !== c.pkg.target), { id: row.id, source: row.source }];
  }
  function reviewDialog(m) {
    const s = m.sim, pl = F.plan(s, m.bios.plan.map((p) => p.id));
    if (!m.bios.plan.length) return infoDialog(m, 'Nothing to apply', ['Select a package and press Space to add it to the plan.']);
    if (!pl.ok) return infoDialog(m, 'The plan is not valid', pl.problems, 'bad');
    const src = Object.fromEntries(m.bios.plan.map((p) => [p.id, p.source]));
    const secs = pl.order.reduce((a, p) => { const it = { pkg: p, target: p.target, source: src[p.id] }; return a + ['download', 'verify', 'copy', 'switch', 'selftest'].reduce((x, st) => x + (st === 'download' && src[p.id] === 'local' ? FL.msOf(s, it, 'read') : FL.msOf(s, it, st)), 0); }, 0) / 1000;
    m.bios.dialog = { title: 'Apply firmware updates?', tone: 'acc', lines: [...pl.order.map((p, i) => `${i + 1}. ${p.name} · ${F.SOURCES[src[p.id]].label}`), `About ${Math.ceil(secs)} s${pl.order.some((p) => p.target === 'board') ? ', with one restart' : ''}. Do not switch the computer off.`, ...pl.warnings.map((w) => '⚠ ' + w), 'Only the owner can approve. Nothing is written before you do.'],
      buttons: [{ label: 'I approve: apply', run: (mm) => startJob(mm), tone: 'acc' }, { label: 'Cancel', run: () => {} }], sel: 1 };
  }
  function startJob(m) {
    const r = FL.create(m.sim, m.bios.plan, { consent: true });
    if (r.refused) return infoDialog(m, 'Not applied', [r.refused], 'bad');
    m.job = r.job; m.bios.plan = []; m.phase = 'flash';
  }

  // ---- dialogs
  function infoDialog(m, title, lines, tone) { m.bios.dialog = { title, lines, tone, buttons: [{ label: 'OK', run: () => {} }], sel: 0 }; }
  function saveDialog(m) {
    const ch = Object.entries(m.bios.pending);
    m.bios.dialog = { title: 'Save & Exit', tone: 'acc', lines: ch.length ? ch.map(([id, v]) => `${SETTINGS[id].label}: ${show(SETTINGS[id], SETTINGS[id].get(m.sim))} → ${show(SETTINGS[id], v)}`) : ['No changes. The computer restarts.'],
      buttons: [{ label: 'Save and reset', run: (mm) => save(mm), tone: 'acc' }, { label: 'Cancel', run: () => {} }], sel: 0 };
  }
  function defaultsDialog(m) {
    m.bios.dialog = { title: 'Load optimized defaults?', tone: 'warn', lines: ['Every setting goes back to its default, as a CMOS reset.', 'The reset is recorded in the lifetime report.'],
      buttons: [{ label: 'Load defaults', run: (mm) => defaults(mm), tone: 'warn' }, { label: 'Cancel', run: () => {} }], sel: 1 };
  }
  function save(m) {
    const ch = Object.entries(m.bios.pending);
    ch.forEach(([id, v]) => { SETTINGS[id].put(m.sim, v); if (!isEngine(id)) SIM.log(m.sim, `setting: ${SETTINGS[id].label} ${show(SETTINGS[id], v)}`); });
    if (ch.length) SIM.log(m.sim, `setup: ${ch.length} change(s) saved, restarting`);
    m.bios.pending = {}; m.restart = true;
  }
  function defaults(m) {
    SIM.apply(m.sim, { type: 'cmosReset' }); m.sim.boot = null; bootOf(m.sim);
    const n = NET.ensure(m.sim); n.stack = false; n.ipv4 = true; n.ipv6 = false; n.dhcp = true; n.ip = null;
    m.bios.pending = {};
  }
  function exitTo(m, where) {
    if (Object.keys(m.bios.pending).length && where !== 'force') {
      m.bios.dialog = { title: 'Discard changes?', tone: 'warn', lines: [`${Object.keys(m.bios.pending).length} change(s) are not saved.`], buttons: [{ label: 'Save and reset', run: (mm) => save(mm), tone: 'acc' }, { label: 'Discard', run: (mm) => { mm.bios.pending = {}; mm.exit = where; } }, { label: 'Cancel', run: () => {} }], sel: 0 };
      return;
    }
    m.exit = where;
  }
  function editDialog(m, id) {
    const st = SETTINGS[id], lock = st.locked && st.locked(m);
    if (lock) return infoDialog(m, st.label, [`Locked: ${lock}.`]);
    if (st.type === 'bool') { m.bios.pending[id] = !value(m, id); clean(m, id); return; }
    const dlg = { title: st.label, edit: { id, value: value(m, id) }, lines: [st.help], buttons: [{ label: 'OK', run: (mm) => { mm.bios.pending[id] = dlg.edit.value; clean(mm, id); }, tone: 'acc' }, { label: 'Cancel', run: () => {} }], sel: 0 };
    m.bios.dialog = dlg;
  }
  function nudge(m, id, dir) {
    const st = SETTINGS[id];
    if (st.locked && st.locked(m)) return;
    m.bios.pending[id] = step(m, st, value(m, id), dir); clean(m, id);
  }
  function step(m, st, v, dir) {
    if (st.type === 'bool') return !v;
    if (st.type === 'enum') { const i = st.options.indexOf(v); return st.options[(i + dir + st.options.length) % st.options.length]; }
    const [lo, hi] = st.range(m); return Math.min(hi, Math.max(lo, +(v + dir * st.step).toFixed(2)));
  }
  // A pending value equal to the current one is not a change.
  function clean(m, id) { if (String(m.bios.pending[id]) === String(SETTINGS[id].get(m.sim))) delete m.bios.pending[id]; }

  // ---- navigation
  const selectable = (r) => r && ['set', 'link', 'act', 'pkg', 'dev'].includes(r.kind);
  // The selection follows its row, not its position: rows appear and disappear while a check runs.
  const rowKey = (r) => (!r ? '' : r.key || `${r.kind}:${r.id || r.page || r.label}:${r.source || ''}`);
  function rowsOf(m) {
    const r = PAGES[page(m)](m), b = m.bios;
    if (b.selKey && b.idx === b.selAt && rowKey(r[b.idx]) !== b.selKey) { const i = r.findIndex((x) => rowKey(x) === b.selKey); if (i >= 0) b.idx = i; } // an index set from outside wins
    if (r[b.idx]) { b.selKey = rowKey(r[b.idx]); b.selAt = b.idx; }
    return r;
  }
  function firstSel(m) { m.bios.selKey = null; const r = PAGES[page(m)](m); const i = r.findIndex(selectable); m.bios.selKey = rowKey(r[i]); m.bios.selAt = Math.max(0, i); return i < 0 ? 0 : i; }
  function move(m, dir) { const r = rowsOf(m); let i = m.bios.idx; for (let n = 0; n < r.length; n++) { i = (i + dir + r.length) % r.length; if (selectable(r[i])) { m.bios.idx = i; m.bios.selKey = rowKey(r[i]); m.bios.selAt = i; return; } } }
  function push(m, to) { m.bios.stack.push(to); m.bios.idx = firstSel(m); m.scroll = 0; if (to === 'life') m.tab = 'live'; }
  function activate(m, r) {
    if (!r) return;
    if (r.kind === 'link') { if (m.bios.mode === 'ez') { m.bios.mode = 'adv'; m.bios.tab = r.page === 'network' ? 'advanced' : 'tool'; m.bios.stack = []; } push(m, r.page); return; }
    if (r.kind === 'act') { r.run(m); return; }
    if (r.kind === 'set') { editDialog(m, r.id); return; }
    if (r.kind === 'pkg') { togglePlan(m, r); return; }
    if (r.kind === 'dev') { const ds = F.deviceStatus(m.sim, r.id); infoDialog(m, ds.dev.label, [ds.dev.name, `Installed: ${ds.version == null ? 'not reported' : 'v' + ds.version}`, `Status: ${ds.status} (${ds.text})`, `Independent recovery: ${ds.dev.recovery ? 'yes' : 'no'}`, `RELIVE counters: ${ds.dev.relive ? 'yes' : 'no'}`, ...ds.candidates.map((c) => `${c.pkg.name} (${F.SOURCES[c.source].label}): ${c.check.ok ? 'passes' : c.check.why.join('; ')}`)]); }
  }
  function back(m) {
    const direct = m.bios.stack.length === 1 && m.bios.stack[0] === m.bios.entry; // opened straight from the boot menu (F11, F12)
    if (m.bios.stack.length && !direct) { m.bios.stack.pop(); m.bios.idx = firstSel(m); return; }
    if (m.bios.mode === 'adv' && m.bios.entry === 'ez') { m.bios.mode = 'ez'; m.bios.idx = firstSel(m); return; }
    exitTo(m, 'menu');
  }

  // Keys. Returns true when the key was used.
  function key(m, k) {
    const b = m.bios, d = b.dialog;
    if (d) {
      if (d.edit) {
        const st = SETTINGS[d.edit.id];
        if (['ArrowUp', 'ArrowRight', '+'].includes(k)) { d.edit.value = step(m, st, d.edit.value, 1); return true; }
        if (['ArrowDown', 'ArrowLeft', '-'].includes(k)) { d.edit.value = step(m, st, d.edit.value, -1); return true; }
      } else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Tab') { d.sel = (d.sel + (k === 'ArrowLeft' ? d.buttons.length - 1 : 1)) % d.buttons.length; return true; }
      if (k === 'Enter') { b.dialog = null; d.buttons[d.edit ? 0 : d.sel].run(m); return true; }
      if (k === 'Escape') { b.dialog = null; return true; }
      if (k === 'y' || k === 'Y') { b.dialog = null; d.buttons[0].run(m); return true; }
      return true;
    }
    const pg = page(m), rows = rowsOf(m), row = rows[b.idx];
    if (k === 'F7') { b.mode = b.mode === 'ez' ? 'adv' : 'ez'; b.stack = []; b.idx = firstSel(m); return true; }
    if (k === 'F10') { saveDialog(m); return true; }
    if (k === 'F1' && pg !== 'life') { infoDialog(m, 'Help', ['←→ tabs (Advanced) · ↑↓ items · Enter select or change · +/- change a value', 'Esc back · F7 EZ/Advanced · F10 save and reset', 'Changes wait until F10: they are marked in amber.', 'Firmware Update: F5 check · Space add a package to the plan']); return true; }
    if (k === 'Escape') { back(m); return true; }
    if (pg === 'life') {
      const tab = LIFE_TABS.find((t) => t[0] === k);
      if (tab) { m.tab = tab[2]; m.scroll = 0; return true; }
      const ti = LIFE_TABS.findIndex((t) => t[2] === m.tab);
      if (k === 'ArrowRight' || k === 'ArrowLeft') { m.tab = LIFE_TABS[(ti + (k === 'ArrowRight' ? 1 : LIFE_TABS.length - 1)) % LIFE_TABS.length][2]; m.scroll = 0; return true; }
      if (k === 'ArrowDown') { m.scroll++; return true; }
      if (k === 'ArrowUp') { m.scroll = Math.max(0, m.scroll - 1); return true; }
      return false;
    }
    if (pg === 'log') { if (k === 'ArrowDown') { m.scroll++; return true; } if (k === 'ArrowUp') { m.scroll = Math.max(0, m.scroll - 1); return true; } }
    if (pg === 'update' && k === 'F5') { startCheck(m); return true; }
    if (b.mode === 'adv' && !b.stack.length && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      const i = TABS.findIndex((t) => t[0] === b.tab); b.tab = TABS[(i + (k === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]; b.idx = firstSel(m); return true;
    }
    if (k === 'ArrowDown') { move(m, 1); return true; }
    if (k === 'ArrowUp') { move(m, -1); return true; }
    if ((k === '+' || k === '-' || k === 'ArrowRight' || k === 'ArrowLeft') && row && row.kind === 'set') { nudge(m, row.id, k === '+' || k === 'ArrowRight' ? 1 : -1); return true; }
    if (k === ' ' && row && row.kind === 'pkg') { togglePlan(m, row); return true; }
    if (k === 'Enter') { activate(m, row); return true; }
    return false;
  }

  // Clicks from the renderer: 'tab:id', 'row:i', 'btn:i', 'life:id', or a key.
  function click(m, target) {
    const b = m.bios;
    if (target.startsWith('btn:')) { const d = b.dialog; if (!d) return; b.dialog = null; d.buttons[+target.slice(4)].run(m); return; }
    if (b.dialog) return;
    if (target.startsWith('tab:')) { b.mode = 'adv'; b.tab = target.slice(4); b.stack = []; b.idx = firstSel(m); return; }
    if (target.startsWith('life:')) { m.tab = target.slice(5); m.scroll = 0; return; }
    if (target.startsWith('row:')) { const i = +target.slice(4), r = rowsOf(m)[i]; if (!selectable(r)) return; const again = b.idx === i; b.idx = i; b.selKey = rowKey(r); b.selAt = i; if (again || r.kind === 'link' || r.kind === 'act') activate(m, r); return; }
    key(m, target);
  }

  // A network check runs while the BIOS is open.
  function tick(m, dtMs) {
    const c = m.bios && m.bios.check;
    if (c && !c.done) { NET.advance(c, m.sim, dtMs); if (c.done) { F.catalogFrom(m.sim, c); m.bios.checkDoneAt = Date.now(); } }
  }

  function hints(m) {
    const b = m.bios, pg = page(m);
    if (b.dialog) return b.dialog.edit ? [['↑↓', 'Change'], ['Enter', 'OK'], ['Esc', 'Cancel']] : [['←→', 'Choose'], ['Enter', 'OK'], ['Esc', 'Cancel']];
    if (pg === 'life') return [['←→', 'Tab'], ['↑↓', 'Scroll'], ['Esc', 'Back'], ['F10', 'Save & Exit']];
    const h = [];
    if (b.mode === 'adv' && !b.stack.length) h.push(['←→', 'Tab']);
    h.push(['↑↓', 'Select'], ['Enter', 'Open']);
    if (pg === 'update') h.push(['F5', 'Check'], ['Space', 'Plan']);
    else h.push(['+/-', 'Change']);
    h.push(['F7', b.mode === 'ez' ? 'Advanced' : 'EZ Mode'], ['F10', 'Save & Exit'], ['Esc', b.stack.length ? 'Back' : 'Exit']);
    return h;
  }

  // What the screen shows, for any renderer.
  function view(m) {
    const b = m.bios, pg = page(m), rows = rowsOf(m), sel = rows[b.idx];
    return { mode: b.mode, page: pg, tab: b.tab, tabs: TABS.map(([id, label]) => ({ id, label, sel: id === b.tab })), crumbs: b.mode === 'ez' ? ['EZ Mode'] : [TABS.find((t) => t[0] === b.tab)[1], ...b.stack.map((p) => TITLES[p] || p)],
      title: TITLES[pg] || (TABS.find((t) => t[0] === pg) || [0, pg])[1], rows, idx: b.idx, help: sel ? sel.help || '' : '', pending: Object.keys(b.pending).length, dialog: b.dialog, check: b.check, net: NET.status(m.sim), hints: hints(m), planSize: b.plan.length };
  }

  const api = { TABS, LIFE_TABS, SETTINGS, PAGES, BOOT_DEVICES, init, key, click, tick, view, hints, page, rowsOf, value, bootOf, updatesAvailable, startCheck };
  if (isNode) module.exports = api; else root.RELIVE_BIOS = api;
})(typeof window !== 'undefined' ? window : globalThis);
