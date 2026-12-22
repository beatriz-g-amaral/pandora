// Desenho e gestos do medidor. A moeda, de diâmetro conhecido, dá a escala da foto.
type Ponto = { x: number; y: number };
type Marca = { mm: number; p: Ponto[] };
type Alca = { mover: (dx: number, dy: number) => void; fixar: () => void; foco?: () => Ponto };
type Arraste = { de: Ponto; em: Ponto; alca?: Alca; moveu: boolean; vista: { s: number; x: number; y: number } };

const PRETO = "#131213", OURO = "#cbb996", CINZA = "#77736e";
const dist = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);

export class Motor {
  modo: "moeda" | "unha" = "moeda";
  moedaOk = false;
  moedaMm = 27;
  sel = "E1";
  marcas: Record<string, Marca> = {};
  foto: HTMLCanvasElement | null = null;
  avisar: () => void = () => {};
  private moeda = { x: 0, y: 0, r: 1 };
  private vista = { s: 1, x: 0, y: 0 };
  private inteira = true;
  private L = 0;
  private A = 0;
  private cv: HTMLCanvasElement | null = null;
  private c!: CanvasRenderingContext2D;
  private dedos = new Map<number, Ponto>();
  private arraste: Arraste | null = null;
  private ultima: Alca | null = null;

  constructor(salvas: Record<string, number>) {
    for (const [k, mm] of Object.entries(salvas)) this.marcas[k] = { mm, p: [] };
  }

  get medidas() { return Object.fromEntries(Object.entries(this.marcas).filter(([, m]) => m.mm).map(([k, m]) => [k, Math.round(m.mm * 10) / 10])); }
  get pontos() { return this.marcas[this.sel]?.p.length ?? 0; }
  get moedaPequena() { return !!this.foto && this.moeda.r < 50; }

  ligar(cv: HTMLCanvasElement) {
    this.cv = cv; this.c = cv.getContext("2d")!;
    const ro = new ResizeObserver(() => {
      const d = devicePixelRatio || 1, antes = this.L;
      this.L = cv.clientWidth; this.A = cv.clientHeight; cv.width = this.L * d; cv.height = this.A * d;
      if (this.inteira || !antes) this.encaixar(); else this.desenhar();
    });
    ro.observe(cv);
    const fim = new AbortController(), o = { signal: fim.signal };
    cv.addEventListener("pointerdown", (e) => this.desce(e), o);
    cv.addEventListener("pointermove", (e) => this.move(e), o);
    cv.addEventListener("pointerup", (e) => this.sobe(e, true), o);
    cv.addEventListener("pointercancel", (e) => this.sobe(e, false), o);
    cv.addEventListener("keydown", (e) => this.tecla(e), o);
    cv.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); const p = this.onde(e); this.zoom(Math.exp(-e.deltaY * 0.01), p.x, p.y);
    }, { ...o, passive: false });
    return () => { ro.disconnect(); fim.abort(); };
  }

  usarFoto(foto: HTMLCanvasElement) {
    this.foto = foto;
    for (const m of Object.values(this.marcas)) m.p = [];
    this.moeda = { x: foto.width / 2, y: foto.height / 2, r: Math.min(foto.width, foto.height) * 0.12 };
    this.moedaOk = false; this.modo = "moeda"; this.ultima = null; this.encaixar(); this.avisar();
  }
  confirmarMoeda() { this.moedaOk = true; this.modo = "unha"; this.ultima = null; this.encaixar(); this.avisar(); }
  ajustarMoeda() { this.modo = "moeda"; this.ultima = null; this.mudou(); }
  escolher(chave: string) { this.sel = chave; this.modo = "unha"; this.ultima = null; this.mudou(); }
  remarcar() { delete this.marcas[this.sel]; this.ultima = null; this.mudou(); }
  trocarMoeda(v: number) { this.moedaMm = v; this.mudou(); }
  apagar() { const antes = this.marcas; this.marcas = {}; this.ultima = null; this.mudou(); return () => { this.marcas = antes; this.mudou(); }; }

  encaixar() {
    if (!this.foto || !this.L) return;
    const s = Math.min(this.L / this.foto.width, this.A / this.foto.height);
    this.vista = { s, x: (this.L - this.foto.width * s) / 2, y: (this.A - this.foto.height * s) / 2 };
    this.inteira = true; this.desenhar();
  }
  zoom(f: number, x = this.L / 2, y = this.A / 2) {
    if (!this.foto) return;
    const v = this.vista, min = Math.min(this.L / this.foto.width, this.A / this.foto.height) * 0.8;
    const s = Math.max(min, Math.min(12, v.s * f)); f = s / v.s;
    this.vista = { s, x: x - (x - v.x) * f, y: y - (y - v.y) * f }; this.inteira = false; this.desenhar();
  }

  private mudou() {
    for (const m of Object.values(this.marcas)) if (m.p.length === 2) m.mm = dist(m.p[0], m.p[1]) * this.moedaMm / (2 * this.moeda.r);
    this.desenhar(); this.avisar();
  }
  private tela = (p: Ponto) => ({ x: p.x * this.vista.s + this.vista.x, y: p.y * this.vista.s + this.vista.y });
  private bolas(m: Marca) {
    const [a, b] = m.p.map(this.tela), d = dist(a, b) || 1, x = (b.x - a.x) / d * 26, y = (b.y - a.y) / d * 26;
    return [{ x: a.x - x, y: a.y - y }, { x: b.x + x, y: b.y + y }];
  }

  // ---- desenho ----
  private risco(cor: string) { const c = this.c; c.lineWidth = 6; c.strokeStyle = "#fff"; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = cor; c.stroke(); }
  private bola(q: Ponto) { const c = this.c; c.beginPath(); c.arc(q.x, q.y, 11, 0, 7); c.fillStyle = OURO; c.fill(); c.lineWidth = 3; c.strokeStyle = PRETO; c.stroke(); }
  private cruz(q: Ponto, cor: string) { const c = this.c; c.beginPath(); c.moveTo(q.x - 9, q.y); c.lineTo(q.x + 9, q.y); c.moveTo(q.x, q.y - 9); c.lineTo(q.x, q.y + 9); this.risco(cor); }
  private alcaMoeda() { const q = this.tela(this.moeda), r = (this.moeda.r * this.vista.s + 18) * Math.SQRT1_2; return { x: q.x + r, y: q.y + r }; }
  private marcacoes(alcas: boolean) {
    const c = this.c;
    if (this.modo === "moeda") {
      const q = this.tela(this.moeda);
      c.beginPath(); c.arc(q.x, q.y, this.moeda.r * this.vista.s, 0, 7); this.risco(PRETO); this.cruz(q, PRETO);
      if (alcas) this.bola(this.alcaMoeda());
      return;
    }
    for (const [k, m] of Object.entries(this.marcas)) {
      const cor = k === this.sel ? PRETO : CINZA;
      if (m.p.length === 1) this.cruz(this.tela(m.p[0]), cor);
      if (m.p.length !== 2) continue;
      const [a, b] = m.p.map(this.tela), d = dist(a, b) || 1, nx = -(b.y - a.y) / d * 13, ny = (b.x - a.x) / d * 13;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
      for (const q of [a, b]) { c.moveTo(q.x - nx, q.y - ny); c.lineTo(q.x + nx, q.y + ny); }
      this.risco(cor);
      if (alcas && k === this.sel) this.bolas(m).forEach((q) => this.bola(q));
    }
  }
  private desenhar() {
    const { c, foto } = this;
    if (!this.cv || !foto || !this.L) return;
    const d = devicePixelRatio || 1, pinta = () => c.drawImage(foto, this.vista.x, this.vista.y, foto.width * this.vista.s, foto.height * this.vista.s);
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.L, this.A); pinta(); this.marcacoes(true);
    const foco = this.arraste?.alca?.foco;
    if (!this.arraste || !foco) return;
    // Lupa no canto oposto ao dedo.
    const p = this.tela(foco()), R = 62, Z = 3, x = this.arraste.em.x > this.L / 2 ? R + 10 : this.L - R - 10, y = R + 10, v = this.vista;
    c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = "#fff"; c.fill(); c.clip(); c.translate(x - p.x * Z, y - p.y * Z);
    this.vista = { s: v.s * Z, x: v.x * Z, y: v.y * Z }; pinta(); this.marcacoes(false); this.vista = v; c.restore();
    c.beginPath(); c.arc(x, y, R, 0, 7); c.lineWidth = 4; c.strokeStyle = OURO; c.stroke();
  }

  // ---- gestos ----
  private onde(e: MouseEvent) { const r = this.cv!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  private alcaDoPonto(q: Ponto, foco = true): Alca {
    let o = { ...q };
    return { mover: (x, y) => { q.x = o.x + x; q.y = o.y + y; }, fixar: () => { o = { ...q }; }, foco: foco ? () => q : undefined };
  }
  private pegar(p: Ponto): Alca | undefined {
    if (this.modo === "moeda") {
      const m = this.moeda, q = this.tela(m), r = m.r * this.vista.s, d = dist(p, q);
      if (dist(p, this.alcaMoeda()) < 26 || (Math.abs(d - r) < 18 && d > r * 0.6)) {
        const u = { x: (p.x - q.x) / (d || 1), y: (p.y - q.y) / (d || 1) }; let r0 = m.r;
        return { mover: (x, y) => { m.r = Math.max(8, r0 + x * u.x + y * u.y); }, fixar: () => { r0 = m.r; }, foco: () => ({ x: m.x + u.x * m.r, y: m.y + u.y * m.r }) };
      }
      return d < r ? this.alcaDoPonto(m, false) : undefined;
    }
    const m = this.marcas[this.sel];
    if (!m?.p.length) return;
    const b = m.p.length === 2 ? this.bolas(m) : m.p.map(this.tela), ds = m.p.map((q, i) => Math.min(dist(p, b[i]), dist(p, this.tela(q)))), i = ds[1] < ds[0] ? 1 : 0;
    return ds[i] < (m.p.length === 2 ? 30 : 14) ? this.alcaDoPonto(m.p[i]) : undefined;
  }
  private desce(e: PointerEvent) {
    if (!this.foto) return;
    this.cv!.setPointerCapture(e.pointerId);
    const p = this.onde(e); this.dedos.set(e.pointerId, p);
    if (this.dedos.size > 1) { this.arraste = null; this.desenhar(); return; }
    const alca = this.pegar(p);
    if (alca) this.ultima = alca;
    this.arraste = { de: p, em: p, alca, moveu: false, vista: { ...this.vista } }; this.desenhar();
  }
  private move(e: PointerEvent) {
    const antes = this.dedos.get(e.pointerId);
    if (!antes) return;
    const p = this.onde(e); this.dedos.set(e.pointerId, p);
    if (this.dedos.size === 2) {
      const o = [...this.dedos].find(([id]) => id !== e.pointerId)![1], mx = (p.x + o.x) / 2, my = (p.y + o.y) / 2;
      this.vista.x += (p.x - antes.x) / 2; this.vista.y += (p.y - antes.y) / 2;
      this.zoom(dist(p, o) / (dist(antes, o) || 1), mx, my); return;
    }
    const a = this.arraste;
    if (!a) return;
    a.em = p; const x = p.x - a.de.x, y = p.y - a.de.y;
    if (!a.moveu && Math.hypot(x, y) < (a.alca ? 1 : 6)) return;
    a.moveu = true;
    if (a.alca) { a.alca.mover(x / this.vista.s, y / this.vista.s); this.mudou(); }
    else { this.vista.x = a.vista.x + x; this.vista.y = a.vista.y + y; this.inteira = false; this.desenhar(); }
  }
  private sobe(e: PointerEvent, valeu: boolean) {
    if (!this.dedos.delete(e.pointerId)) return;
    const a = this.arraste; this.arraste = null; a?.alca?.fixar();
    if (valeu && a && !a.moveu && !a.alca && this.modo === "unha" && this.foto) {
      const m = (this.marcas[this.sel] ??= { mm: 0, p: [] }), q = { x: (a.em.x - this.vista.x) / this.vista.s, y: (a.em.y - this.vista.y) / this.vista.s };
      if (m.p.length < 2 && q.x >= 0 && q.y >= 0 && q.x <= this.foto.width && q.y <= this.foto.height) { m.p.push(q); this.ultima = this.alcaDoPonto(q); this.mudou(); }
    }
    this.desenhar();
  }
  private tecla(e: KeyboardEvent) {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d || !this.ultima) return;
    e.preventDefault(); this.ultima.mover(d[0] / this.vista.s, d[1] / this.vista.s); this.ultima.fixar(); this.mudou();
  }
}
