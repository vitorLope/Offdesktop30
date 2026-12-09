// Escuta comandos enviados pelo site, usando o serviço público ntfy.sh como ponte.
const DEFAULT_BASE = 'https://ntfy.sh';

function startRemote({ getCode, controller, base = DEFAULT_BASE, log = () => {} }) {
  const seen = new Set();
  let stopped = false, abort = null;
  const topic = () => 'od-' + getCode();

  async function reply(extra = {}) {
    try {
      await fetch(`${base}/${topic()}-r`, { method: 'POST', body: JSON.stringify({ ok: true, ...controller.status(), ...extra }) });
    } catch (e) { log('resposta falhou:', e.message); }
  }

  function handle(m) {
    if (m.event !== 'message' || seen.has(m.id)) return;
    seen.add(m.id);
    if (seen.size > 200) seen.delete(seen.values().next().value);
    if (Date.now() / 1000 - m.time > 90) return; // ignora comandos antigos
    let c;
    try { c = JSON.parse(m.message); } catch { return; }
    if (c.a === 'start') {
      if (!Number.isInteger(c.s) || c.s < 10 || c.s > 86400) return reply({ ok: false, error: 'Tempo inválido' });
      controller.start(c.s);
    } else if (c.a === 'cancel') controller.cancel();
    else if (c.a !== 'ping') return;
    reply();
  }

  async function run() {
    while (!stopped) {
      const ctl = new AbortController();
      abort = ctl;
      let watchdog;
      const arm = () => { clearTimeout(watchdog); watchdog = setTimeout(() => ctl.abort(), 100000); };
      try {
        arm();
        const res = await fetch(`${base}/${topic()}/json?since=60s`, { signal: ctl.signal });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          arm();
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (line) { try { handle(JSON.parse(line)); } catch (e) { log(e.message); } }
          }
        }
      } catch (e) { log('remoto:', e.message); }
      clearTimeout(watchdog);
      if (!stopped) await new Promise((r) => setTimeout(r, 4000));
    }
  }
  run();
  return {
    stop() { stopped = true; if (abort) abort.abort(); },
    restart() { if (abort) abort.abort(); },
  };
}
module.exports = { startRemote };
