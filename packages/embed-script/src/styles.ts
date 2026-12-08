// CSS del widget (dentro de Shadow DOM: no se mezcla con la web anfitriona).
export const CSS = `
:host{all:initial;display:block;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.5;
--bg:#fff;--card:#fff;--fg:#18181b;--muted:#71717a;--border:#e4e4e7;color:var(--fg)}
:host([data-mode=dark]){--bg:#09090b;--card:#18181b;--fg:#fafafa;--muted:#a1a1aa;--border:#3f3f46}
*{box-sizing:border-box}
.w{background:var(--bg);padding:16px;border-radius:var(--r)}
.head{display:flex;align-items:center;gap:8px;margin:0 0 14px;font-size:14px;color:var(--muted)}
.head b{color:var(--fg);font-size:20px}
.stars{color:var(--a);letter-spacing:1px;white-space:nowrap}
.grid{column-width:260px;column-gap:14px}
.c{break-inside:avoid;margin:0 0 14px;padding:16px;background:var(--card);border:1px solid var(--border);border-radius:var(--r);display:block}
.c.f{border-color:var(--a);box-shadow:0 0 0 1px var(--a)}
.t{margin:8px 0 12px;margin-inline:0;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.who{display:flex;align-items:center;gap:10px}
.av{width:36px;height:36px;border-radius:50%;object-fit:cover;flex:none;background:var(--a);color:#fff;display:flex;
align-items:center;justify-content:center;font-size:13px;font-weight:600}
.n{font-size:14px;font-weight:600}
.s{font-size:12px;color:var(--muted)}
.v{font-size:11px;color:var(--a);font-weight:600;margin-left:6px}
.m{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}
.m img{width:64px;height:64px;object-fit:cover;border-radius:calc(var(--r)/2);border:1px solid var(--border)}
.msg{padding:24px;text-align:center;font-size:14px;color:var(--muted)}
`;
