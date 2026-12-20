(() => {
  function methods(info) {
    const result = [];
    if (info.kofi === 'https://ko-fi.com/retropunk94')
      result.push(['kofi', info.kofi]);
    // El enlace de PayPal Empresas sustituye al intermediario cuando esté disponible.
    if (typeof info.paypal === 'string' && /^https:\/\/www\.paypal\.com\/ncp\/payment\/[A-Za-z0-9]+$/.test(info.paypal))
      return [['direct', info.paypal]];
    if (typeof info.stripe === 'string' && /^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]+$/.test(info.stripe))
      result.push(['stripe', info.stripe]);
    if (info.paypal === 'https://streamelements.com/retropunk94/tip')
      result.push(['paypal', info.paypal]);
    return result;
  }
  function show(info, translate = (es) => es) {
    const rows = methods(info);
    if (!rows.length || document.getElementById('rl-support')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'rl-support';
    dialog.setAttribute('aria-labelledby','support-title');
    const add = (tag,text,parent = dialog) => {
      const el = document.createElement(tag);
      el.textContent = text;
      parent.appendChild(el);
      return el;
    };
    add('small', 'RETROLIMPIA');
    add('h2', translate('Apoya el desarrollo','Support development')).id = 'support-title';
    add('p', translate('Si RetroLimpia te ayudó, puedes hacer una aportación voluntaria. Elige el monto en tu navegador.','If RetroLimpia helped you, you can leave a tip. Choose your amount in your browser.'));
    if (rows[0][0] === 'kofi') {
      add('p', translate('Para usar Visa o Mastercard, pulsa «Tip» en Ko-fi y busca «Debit or Credit Card». La opción depende de tu país y de PayPal.', 'For Visa or Mastercard, select Tip on Ko-fi and look for Debit or Credit Card. Availability depends on your country and PayPal.'));
    } else if (rows[0][0] === 'direct') {
      add('p', translate('Si PayPal te ofrece pagar como invitado, puedes usar una tarjeta de crédito o débito sin iniciar sesión.', 'If PayPal offers guest checkout, you can use a credit or debit card without signing in.'));
    }
    const status = document.createElement('p');
    status.setAttribute('role','status');
    for (const [id,url] of rows) {
      const card = id === 'stripe' || id === 'kofi';
      const btn = add('button','');
      btn.className = 'rl-method';
      add('strong',card ? translate('Tarjeta de débito o crédito','Credit or debit card') : 'PayPal',btn);
      add('span',id === 'kofi' ? 'Ko-fi ↗' : id === 'direct' ? 'paypal.com ↗' : card ? 'Stripe ↗' : 'StreamElements ↗',btn);
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          if (await window.rl.open(url) === false) throw Error();
          dialog.close();
        } catch {
          status.textContent = translate('No se pudo abrir el navegador. Inténtalo de nuevo.','Could not open your browser. Try again.');
        } finally { btn.disabled = false; }
      };
    }
    dialog.appendChild(status);
    add('p',translate('Los datos de pago se introducen fuera de RetroLimpia.','Payment details are entered outside RetroLimpia.'));
    add('button',translate('Cerrar','Close')).onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
  }
  window.rlSupport = { methods, show };
  const quick = document.getElementById('supportQuick');
  if (quick) window.__TAURI__.core.invoke('desk',{op:'support',arg:null}).then(info => {
    if (methods(info).length) {
      quick.hidden = false;
      quick.onclick = () => show(info);
    }
  }).catch(() => {});
})();
