/* Ảnh và tài liệu có mật khẩu.
 * Ảnh trong trang chỉ là bản thu nhỏ đã làm mờ. Nhập mật khẩu một lần là mở được ảnh trên mọi trang trong cùng tab. */
(() => {
  const KEY = 'vtt-media-key';
  const BUNDLE = 'assets/locked/media.json';
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const locked = () => document.querySelectorAll('img[data-lk],a[data-lkhref]');
  if (!locked().length) return;

  const css = document.createElement('style');
  css.textContent = `
img[data-lk]{filter:blur(14px) saturate(.85);cursor:pointer;clip-path:inset(0 round 6px)}
.ml-pill{position:fixed;left:16px;bottom:16px;z-index:90;display:flex;align-items:center;gap:8px;padding:10px 16px;border:0;border-radius:999px;background:#0b2a5b;color:#fff;font:600 14px system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 8px 24px rgba(11,42,91,.3);cursor:pointer}
.ml-box{position:fixed;inset:0;z-index:100;display:none;place-items:center;padding:16px;background:rgba(11,42,91,.45);backdrop-filter:blur(4px)}
.ml-box.on{display:grid}
.ml-box form{width:100%;max-width:360px;background:#fff;color:#1f2937;border-radius:18px;padding:26px 22px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.25);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.ml-box h4{color:#0b2a5b;font-size:18px;margin:4px 0}
.ml-box p{color:#5b6678;font-size:14px;margin:0 0 14px}
.ml-box input{width:100%;box-sizing:border-box;font-size:16px;padding:11px 13px;border:1.5px solid #d6e0ec;border-radius:12px;outline:none}
.ml-box input:focus{border-color:#c9952f}
.ml-box .row{display:flex;gap:8px;margin-top:12px}
.ml-box button{flex:1;font-family:inherit;font-weight:600;font-size:15px;padding:11px;border-radius:12px;border:0;cursor:pointer;background:#0b2a5b;color:#fff}
.ml-box button.ghost{background:transparent;color:#5b6678;border:1.5px solid #d6e0ec}
.ml-box button[disabled]{opacity:.6;cursor:wait}
.ml-box .err{color:#d14343;font-size:13px;min-height:18px;margin-top:8px}
@media print{.ml-pill,.ml-box{display:none!important}}`;
  document.head.appendChild(css);

  const pill = document.createElement('button');
  pill.className = 'ml-pill';
  pill.type = 'button';
  pill.textContent = '🔒 Nhập mật khẩu để xem ảnh';
  const box = document.createElement('div');
  box.className = 'ml-box';
  box.innerHTML = `<form>
  <div style="font-size:28px">🔒</div>
  <h4>Ảnh và tài liệu có mật khẩu</h4>
  <p>Nhập mật khẩu để xem rõ ảnh, giấy khen, chứng chỉ và học liệu.</p>
  <input type="password" placeholder="Mật khẩu" autocomplete="current-password" required>
  <div class="err"></div>
  <div class="row"><button type="button" class="ghost">Đóng</button><button type="submit">Mở khóa</button></div>
</form>`;
  document.body.append(pill, box);
  const form = box.querySelector('form'), inp = form.querySelector('input'),
        err = form.querySelector('.err'), ok = form.querySelector('button[type=submit]');

  const show = () => { box.classList.add('on'); err.textContent = ''; inp.value = ''; setTimeout(() => inp.focus(), 50); };
  const hide = () => box.classList.remove('on');
  pill.onclick = show;
  form.querySelector('.ghost').onclick = hide;
  box.addEventListener('click', e => { if (e.target === box) hide(); });

  // Bấm vào ảnh / link còn khóa thì hỏi mật khẩu thay vì mở ảnh mờ.
  document.addEventListener('click', e => {
    if (!document.querySelector('img[data-lk],a[data-lkhref]')) return;
    const box = e.target.closest('figure,a,.ph,.imgw,.thumb');
    const hit = e.target.closest('a[data-lkhref]') || e.target.closest('img[data-lk]') ||
                (box && box.querySelector('img[data-lk]'));
    if (hit) { e.preventDefault(); e.stopPropagation(); show(); }
  }, true);

  let bundle = null;
  async function reveal(raw) {
    bundle = bundle || await (await fetch(BUNDLE, { cache: 'no-cache' })).json();
    const key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
    const M = JSON.parse(new TextDecoder().decode(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(bundle.iv) }, key, b64(bundle.data))));
    try { sessionStorage.setItem(KEY, btoa(String.fromCharCode(...raw))); } catch (e) {}
    document.querySelectorAll('img[data-lk]').forEach(img => {
      const src = M.img[img.dataset.lk];
      if (src) { img.src = src; img.removeAttribute('data-lk'); }
    });
    document.querySelectorAll('a[data-lkhref]').forEach(a => {
      const href = M.links[a.dataset.lkhref];
      if (href) { a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.removeAttribute('data-lkhref'); }
    });
    pill.remove(); hide();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    ok.disabled = true; ok.textContent = 'Đang mở…'; err.textContent = '';
    try {
      bundle = bundle || await (await fetch(BUNDLE, { cache: 'no-cache' })).json();
      const raw = await hashwasm.argon2id({ password: inp.value, salt: b64(bundle.salt), parallelism: bundle.lanes,
        iterations: bundle.iter, memorySize: bundle.mem, hashLength: 32, outputType: 'binary' });
      await reveal(raw);
    } catch (x) { err.textContent = 'Mật khẩu chưa đúng, thử lại nhé.'; }
    ok.disabled = false; ok.textContent = 'Mở khóa';
  });

  let saved = null;
  try { saved = sessionStorage.getItem(KEY); } catch (e) {}
  if (saved) reveal(b64(saved)).catch(() => { try { sessionStorage.removeItem(KEY); } catch (e) {} });
})();
