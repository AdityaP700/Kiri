import http from 'node:http';
import type { AddressInfo } from 'node:net';

export interface Sent {
  kind: 'request' | 'tunnel';
  method: string;
  url: string;
  headers: http.IncomingHttpHeaders;
  /** Bytes in the body. */
  body: number;
  status: number;
}

/**
 * Chrome looks up what kind of form a page has here, whatever the page does. It cannot be turned off
 * from a test without losing Playwright's own switches. Only this exact address is set apart, and
 * the journey still fails if the page itself asks for it, because then it shows up as a page request.
 */
const chromesOwn = 'content-autofill.googleapis.com:443';

/**
 * Stands between the browser and everything else, and writes down what really goes past:
 * page, workers, beacons and sockets alike. Requests to our own site are passed on. Nothing
 * for another address ever leaves this computer: it is written down and answered here.
 */
export class Witness {
  readonly sent: Sent[] = [];
  /** What Chrome asks its maker by itself, on any site with a text box. See chromesOwn. */
  readonly browser: string[] = [];
  /** Refuse everything, like a pulled cable. */
  down = false;
  /** Take our policy header away, to see what the code tries when nothing stops it. */
  dropPolicy = false;
  url = '';
  private readonly server: http.Server;

  constructor(readonly own: string) {
    if (!own.startsWith('http://')) throw new Error('These tests need a plain http:// address, such as scripts/serve-out.mjs');
    this.server = http.createServer((req, res) => this.pass(req, res));
    // https, wss and ws all ask a proxy for a tunnel. Shoebox needs none of them.
    this.server.on('connect', (req, socket) => {
      if (req.url === chromesOwn) this.browser.push(req.url);
      else this.sent.push({ kind: 'tunnel', method: 'CONNECT', url: req.url ?? '', headers: req.headers, body: 0, status: 0 });
      socket.on('error', () => {});
      socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    });
  }

  async start() {
    await new Promise<void>(done => this.server.listen(0, '127.0.0.1', done));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  async stop() {
    const closed = new Promise(done => this.server.close(done));
    this.server.closeAllConnections();
    await closed;
  }

  private pass(req: http.IncomingMessage, res: http.ServerResponse) {
    const seen: Sent = { kind: 'request', method: req.method ?? '', url: req.url ?? '', headers: req.headers, body: 0, status: 0 };
    this.sent.push(seen);
    req.on('data', (part: Buffer) => { seen.body += part.length; });
    req.on('error', () => {});
    res.on('error', () => {});
    if (this.down) { req.resume(); return void res.destroy(); }
    let to: URL;
    try { to = new URL(seen.url); } catch { req.resume(); return void res.writeHead(400).end(); }
    if (to.origin !== this.own) {
      req.resume();
      seen.status = 200;
      return void res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }).end();
    }
    const on = http.request(
      { host: '127.0.0.1', port: to.port || 80, path: to.pathname + to.search, method: seen.method, headers: req.headers },
      from => {
        seen.status = from.statusCode ?? 0;
        const headers = { ...from.headers };
        if (this.dropPolicy) delete headers['content-security-policy'];
        res.writeHead(seen.status, headers);
        from.pipe(res);
      },
    );
    on.on('error', () => res.destroy());
    req.pipe(on);
  }
}
