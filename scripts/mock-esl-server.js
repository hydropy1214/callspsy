#!/usr/bin/env node
/**
 * Mock FreeSWITCH ESL Server
 *
 * Speaks the Event Socket Layer (ESL) protocol on port 8021.
 * Allows the CallsPsy backend to connect, register gateways, and run
 * test-credentials / test-registration flows without a real FreeSWITCH instance.
 *
 * Supports:
 *   - ESL auth handshake (auth ClueCon)
 *   - sofia status gateway <name>  → REGED after 3s (simulates registration)
 *   - sofia profile external rescan → +OK
 *   - sofia profile external killgw <name> → +OK
 *   - sofia status → profile summary
 *   - show calls count → 0
 *   - originate → +OK <uuid>  (simulates call placement)
 *   - uuid_kill → +OK
 *   - events plain <list> → +OK
 *   - CHANNEL_ANSWER / CHANNEL_HANGUP_COMPLETE events for originate
 */

const net  = require('net');
const crypto = require('crypto');

const PORT     = parseInt(process.env.ESL_PORT     || '8021', 10);
const PASSWORD = process.env.ESL_PASSWORD || 'ClueCon';

// Registry: gateway name → { registeredAt, status }
const gateways = new Map();

function log(...args) {
  process.stdout.write(`[mock-esl] ${args.join(' ')}\n`);
}

// ── ESL frame helpers ────────────────────────────────────────────────────────

function makeFrame(headers, body = '') {
  let frame = '';
  for (const [k, v] of Object.entries(headers)) {
    frame += `${k}: ${v}\n`;
  }
  if (body) {
    frame += `Content-Length: ${Buffer.byteLength(body)}\n`;
  }
  frame += '\n';
  if (body) frame += body;
  return frame;
}

function safeSend(sock, data) {
  try {
    if (sock && sock.writable) sock.write(data);
  } catch (e) {
    log(`Write error: ${e.message}`);
  }
}

function sendAuthChallenge(sock) {
  safeSend(sock, makeFrame({ 'Content-Type': 'auth/request' }));
}

function sendReply(sock, text) {
  safeSend(sock, makeFrame({ 'Content-Type': 'command/reply', 'Reply-Text': text }));
}

function sendApiResponse(sock, body) {
  safeSend(sock, makeFrame({ 'Content-Type': 'api/response' }, body));
}

function sendEvent(sock, eventName, headers = {}, extraBody = '') {
  // For text/event-plain, ALL event data must be in the BODY (not frame headers)
  // Frame only has Content-Type and Content-Length
  const eventLines = [`Event-Name: ${eventName}`];
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && v !== null && v !== '') {
      eventLines.push(`${k}: ${v}`);
    }
  }
  if (extraBody) eventLines.push(extraBody);
  const body = eventLines.join('\n') + '\n\n';
  safeSend(sock, makeFrame({ 'Content-Type': 'text/event-plain' }, body));
}

// ── Command handlers ─────────────────────────────────────────────────────────

function handleApiCommand(sock, command, args, subscribedEvents) {
  log(`api: ${command} ${args}`);

  if (command === 'sofia' && args.startsWith('status gateway')) {
    const gwName = args.replace('status gateway', '').trim();
    const gw     = gateways.get(gwName);

    if (!gw) {
      sendApiResponse(sock, `Invalid Profile [${gwName}]\n`);
      return;
    }

    const age = Date.now() - gw.registeredAt;
    // Simulate registration completing after 2s
    const status = age >= 2000 ? 'REGED' : 'TRYING';
    if (age >= 2000) gw.status = 'REGED';

    const resp =
      `=================================================================================================\n` +
      `Name    Type   Data                         State      \n` +
      `-------------------------------------------------------------------------------------------------\n` +
      `${gwName.padEnd(8)} gateway  sip:VHNVhdzLwFuSAhkJoCsA@edge3-tlssbc2va.prod.vonedge.com  ${status}\n` +
      `=================================================================================================\n`;
    sendApiResponse(sock, resp);
    return;
  }

  if (command === 'sofia' && args.startsWith('status')) {
    const resp =
      `                     Name      Type   Data                    State\n` +
      `=================================================================================\n` +
      `                 external  profile  sip:mod_sofia@0.0.0.0:5080  RUNNING (0)\n` +
      `=================================================================================\n` +
      `${gateways.size} profile${gateways.size !== 1 ? 's' : ''} ${gateways.size} gateway${gateways.size !== 1 ? 's' : ''}\n`;
    sendApiResponse(sock, resp);
    return;
  }

  if (command === 'sofia' && args.includes('rescan')) {
    const gwName = args.match(/killgw\s+(\S+)/)?.[1];
    if (gwName) {
      gateways.delete(gwName);
      log(`Removed gateway: ${gwName}`);
    } else {
      // Re-scan directory and register any new gateway XML files
      try {
        const files = fs.readdirSync(GATEWAY_DIR).filter(f => f.endsWith('.xml'));
        for (const file of files) {
          const name = file.replace('.xml', '');
          if (!gateways.has(name)) {
            gateways.set(name, { registeredAt: Date.now(), status: 'TRYING' });
            log(`Rescan: registered gateway ${name}`);
          }
        }
        log(`Sofia rescan complete — ${gateways.size} gateway(s) active`);
      } catch (e) {
        log(`Rescan error: ${e.message}`);
      }
    }
    sendApiResponse(sock, '+OK\n');
    return;
  }

  if (command === 'sofia' && args.includes('killgw')) {
    const gwName = args.match(/killgw\s+(\S+)/)?.[1];
    if (gwName) {
      gateways.delete(gwName);
      log(`Killed gateway: ${gwName}`);
    }
    sendApiResponse(sock, '+OK\n');
    return;
  }

  if (command === 'xml_reload') {
    log('xml_reload');
    sendApiResponse(sock, '+OK [Success]\n');
    return;
  }

  if (command === 'show' && args.includes('calls')) {
    sendApiResponse(sock, '0 total.\n');
    return;
  }

  if (command === 'originate') {
    // Parse the originate dial string to extract gateway and destination
    const uuid = crypto.randomUUID();
    log(`Originate: ${args} → uuid=${uuid}`);

    sendApiResponse(sock, `+OK ${uuid}\n`);

    // Simulate call lifecycle if events subscribed
    if (subscribedEvents.has('CHANNEL_ANSWER') || subscribedEvents.has('ALL')) {
      const destMatch = args.match(/sofia\/gateway\/([^/]+)\/(\S+)/);
      const gwId  = destMatch?.[1] || 'unknown';
      const dest  = destMatch?.[2] || 'unknown';
      const vars  = {};

      // Extract channel variables from {var1=v1,var2=v2}
      const varMatch = args.match(/^\{([^}]+)\}/);
      if (varMatch) {
        varMatch[1].split(',').forEach(pair => {
          const [k, v] = pair.split('=');
          if (k) vars[k.trim()] = (v || '').trim();
        });
      }

      setTimeout(() => {
        // CHANNEL_PROGRESS
        if (subscribedEvents.has('CHANNEL_PROGRESS') || subscribedEvents.has('ALL')) {
          sendEvent(sock, 'CHANNEL_PROGRESS', {
            'Unique-ID':        uuid,
            'Caller-Destination-Number': dest,
            'variable_callspsy_gateway': gwId,
            ...Object.fromEntries(Object.entries(vars).map(([k,v])=>[`variable_${k}`,v])),
          });
        }
      }, 800);

      setTimeout(() => {
        // CHANNEL_ANSWER
        sendEvent(sock, 'CHANNEL_ANSWER', {
          'Unique-ID':        uuid,
          'Answer-State':     'answered',
          'Caller-Destination-Number': dest,
          'variable_callspsy_gateway':  gwId,
          'variable_callspsy_campaign': vars['callspsy_campaign'] || '',
          'variable_callspsy_contact':  vars['callspsy_contact']  || '',
          'variable_callspsy_audio':    vars['callspsy_audio']    || '',
          ...Object.fromEntries(Object.entries(vars).map(([k,v])=>[`variable_${k}`,v])),
        });
        log(`CHANNEL_ANSWER uuid=${uuid} dest=${dest}`);
      }, 2000);

      // Randomize duration 3-12s for realistic mix
      const callDuration = 3000 + Math.floor(Math.random() * 9000);
      // Realistic call outcome distribution:
      //   10% NO_ANSWER, 5% USER_BUSY, 5% CALL_REJECTED, 80% answered (NORMAL_CLEARING)
      //   Of answered: 70% human, 20% machine (voicemail), 10% unsure
      const rand = Math.random();
      const hangupCause = rand < 0.10 ? 'NO_ANSWER'
                        : rand < 0.15 ? 'USER_BUSY'
                        : rand < 0.20 ? 'CALL_REJECTED'
                        : 'NORMAL_CLEARING';
      const isAnswered  = hangupCause === 'NORMAL_CLEARING';
      // AMD result is only meaningful for answered calls (runs after answer)
      const amdRand   = Math.random();
      const amdResult = !isAnswered ? ''
                      : amdRand < 0.70 ? 'HUMAN'
                      : amdRand < 0.90 ? 'MACHINE'
                      : 'NOTSURE';
      const billsec = isAnswered ? Math.floor(callDuration / 1000 - 2) : 0;

      setTimeout(() => {
        // CHANNEL_HANGUP_COMPLETE
        sendEvent(sock, 'CHANNEL_HANGUP_COMPLETE', {
          'Unique-ID':             uuid,
          'Hangup-Cause':          hangupCause,
          'Answer-State':          'hangup',
          'variable_duration':     String(Math.floor(callDuration / 1000)),
          'variable_billsec':      String(billsec),
          'variable_answer_epoch': String(Math.floor((Date.now() - billsec * 1000) / 1000)),
          'variable_hangup_cause': hangupCause,
          'variable_amd_result':   amdResult,
          'variable_callspsy_gateway':  gwId,
          'variable_callspsy_campaign': vars['callspsy_campaign'] || '',
          'variable_callspsy_contact':  vars['callspsy_contact']  || '',
          ...Object.fromEntries(Object.entries(vars).map(([k,v])=>[`variable_${k}`,v])),
        });
        log(`CHANNEL_HANGUP_COMPLETE uuid=${uuid} cause=${hangupCause} dur=${Math.floor(callDuration/1000)}s`);
      }, callDuration);
    }
    return;
  }

  if (command === 'uuid_kill') {
    sendApiResponse(sock, '+OK\n');
    return;
  }

  // Default: unknown command
  log(`Unknown API: ${command} ${args}`);
  sendApiResponse(sock, `-ERR Unknown command: ${command}\n`);
}

// ── XML gateway file watcher (register new gateways) ─────────────────────────

const fs   = require('fs');
const path = require('path');

const GATEWAY_DIR = process.env.FREESWITCH_GATEWAY_DIR || '/var/callspsy/gateways';

function watchGatewayDir() {
  if (!fs.existsSync(GATEWAY_DIR)) {
    fs.mkdirSync(GATEWAY_DIR, { recursive: true });
  }

  // Register any existing gateways on startup
  for (const file of fs.readdirSync(GATEWAY_DIR)) {
    if (file.endsWith('.xml')) {
      const name = file.replace('.xml', '');
      if (!gateways.has(name)) {
        gateways.set(name, { registeredAt: Date.now(), status: 'TRYING' });
        log(`Loaded existing gateway: ${name}`);
      }
    }
  }

  fs.watch(GATEWAY_DIR, (event, filename) => {
    if (!filename || !filename.endsWith('.xml')) return;
    const name     = filename.replace('.xml', '');
    const filepath = path.join(GATEWAY_DIR, filename);

    if (event === 'rename') {
      if (fs.existsSync(filepath)) {
        gateways.set(name, { registeredAt: Date.now(), status: 'TRYING' });
        log(`New gateway registered: ${name}`);
      } else {
        gateways.delete(name);
        log(`Gateway removed: ${name}`);
      }
    } else if (event === 'change') {
      gateways.set(name, { registeredAt: Date.now(), status: 'TRYING' });
      log(`Gateway updated: ${name}`);
    }
  });

  log(`Watching gateway dir: ${GATEWAY_DIR} (${gateways.size} pre-loaded)`);
}

// ── Client connection handler ─────────────────────────────────────────────────

function handleClient(sock) {
  const remote = `${sock.remoteAddress}:${sock.remotePort}`;
  log(`Client connected: ${remote}`);

  let authed           = false;
  let buf              = '';
  const subscribedEvents = new Set();

  sendAuthChallenge(sock);

  sock.on('data', chunk => {
    const raw = chunk.toString();
    log(`RAW from ${remote}: ${JSON.stringify(raw.slice(0, 120))}`);
    // Normalize CRLF to LF so both ESL clients and netcat work
    buf += raw.replace(/\r\n/g, '\n');
    processBuffer();
  });

  sock.on('close', () => log(`Client disconnected: ${remote}`));
  sock.on('error', err => log(`Client error [${remote}]: ${err.message}`));

  function processBuffer() {
    // ESL frames end with \n\n
    let idx;
    while ((idx = buf.indexOf('\n\n')) !== -1) {
      const frame = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      processFrame(frame.trim());
    }
  }

  function processFrame(frame) {
    if (!authed) {
      if (frame.startsWith('auth ')) {
        const pass = frame.slice(5).trim();
        if (pass === PASSWORD) {
          authed = true;
          sendReply(sock, '+OK accepted');
          log(`Auth OK from ${remote}`);
        } else {
          sendReply(sock, '-ERR invalid');
          log(`Auth FAILED from ${remote} (got: ${pass})`);
          sock.destroy();
        }
      }
      return;
    }

    // modesl sends "event plain ..." (no trailing 's'), some clients send "events plain ..."
    if (frame.startsWith('event plain ') || frame.startsWith('events plain ')) {
      const rest = frame.startsWith('event plain ') ? frame.slice('event plain '.length) : frame.slice('events plain '.length);
      const events = rest.split(/\s+/).filter(Boolean);
      events.forEach(e => subscribedEvents.add(e.trim()));
      sendReply(sock, '+OK event listener added');
      log(`Subscribed events (${subscribedEvents.size} total): ${events.slice(0,5).join(', ')}`);
      return;
    }

    if (frame.startsWith('event json ') || frame.startsWith('events json ')) {
      const rest = frame.startsWith('event json ') ? frame.slice('event json '.length) : frame.slice('events json '.length);
      const events = rest.split(/\s+/).filter(Boolean);
      events.forEach(e => subscribedEvents.add(e.trim()));
      sendReply(sock, '+OK event listener added');
      return;
    }

    if (frame.startsWith('noevents')) {
      subscribedEvents.clear();
      sendReply(sock, '+OK');
      return;
    }

    if (frame.startsWith('api ')) {
      const rest    = frame.slice(4).trim();
      const spaceIdx = rest.indexOf(' ');
      const command = spaceIdx === -1 ? rest : rest.slice(0, spaceIdx);
      const args    = spaceIdx === -1 ? ''   : rest.slice(spaceIdx + 1);
      handleApiCommand(sock, command, args, subscribedEvents);
      return;
    }

    if (frame.startsWith('bgapi ')) {
      const rest     = frame.slice(6).trim();
      const spaceIdx = rest.indexOf(' ');
      const command  = spaceIdx === -1 ? rest : rest.slice(0, spaceIdx);
      const args     = spaceIdx === -1 ? ''   : rest.slice(spaceIdx + 1);
      const jobUuid  = crypto.randomUUID();
      sendReply(sock, `+OK Job-UUID: ${jobUuid}`);
      // Execute async
      setTimeout(() => handleApiCommand(sock, command, args, subscribedEvents), 50);
      return;
    }

    log(`Unknown frame from ${remote}: ${frame.slice(0, 80)}`);
  }
}

// ── Start server ─────────────────────────────────────────────────────────────

watchGatewayDir();

const server = net.createServer(handleClient);
server.listen(PORT, '0.0.0.0', () => {
  log(`Mock FreeSWITCH ESL listening on 0.0.0.0:${PORT} (accessible from Docker at 172.20.0.1:${PORT})`);
  log(`Password: ${PASSWORD}`);
  log(`Gateway dir: ${GATEWAY_DIR}`);
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    log(`Port ${PORT} already in use — is a real FreeSWITCH running?`);
    process.exit(1);
  }
  log(`Server error: ${err.message}`);
});

// Ignore SIGHUP/SIGTERM so the server survives shell restarts
process.on('SIGHUP',  () => { log('SIGHUP — ignoring (daemon mode)'); });
process.on('SIGTERM', () => { log('SIGTERM — ignoring (daemon mode)'); });
process.on('SIGINT',  () => { log('SIGINT received — shutting down'); server.close(); process.exit(0); });
process.on('exit',    (code) => { log(`Process exiting with code ${code}`); });
process.on('uncaughtException', (err) => { log(`CRASH: ${err.message}\n${err.stack}`); });
process.on('unhandledRejection', (reason) => { log(`UNHANDLED REJECTION: ${reason}`); });
