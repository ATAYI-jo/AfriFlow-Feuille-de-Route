/* Supabase TOTP. Enrollment is explicit and becomes mandatory once verified. */
(function () {
  'use strict';
  let pending;
  function unwrap(result) {
    if (result.error || !result.data) throw new Error('Vérification indisponible. Réessayez.');
    return result.data;
  }
  async function check(client, user) {
    const factors = (user.factors || []).filter(f => f.factor_type === 'totp' && f.status === 'verified');
    if (!factors.length) return;
    if (unwrap(await client.auth.mfa.getAuthenticatorAssuranceLevel()).currentLevel === 'aal2') return;
    if (!pending) pending = promptCode(client, factors).finally(() => { pending = null; });
    await pending;
    if (unwrap(await client.auth.mfa.getAuthenticatorAssuranceLevel()).currentLevel !== 'aal2')
      throw new Error('Seconde vérification requise.');
  }
  function promptCode(client, factors, qr, manualKey) {
    return new Promise((resolve, reject) => {
      const dialog = document.createElement('dialog');
      dialog.id = 'afSecondFactor';
      dialog.setAttribute('aria-labelledby','afSecondTitle');
      dialog.style.cssText = 'background:white;color:#163c30;border:0;border-radius:20px;max-width:min(90vw,400px);padding:24px;box-sizing:border-box;font:16px/1.45 system-ui';
      function node(tag, label) {
        const el = document.createElement(tag);
        el.textContent = label;
        dialog.append(el);
        return el;
      }
      node('h2', qr ? 'Activer la double authentification' : 'Confirmer la connexion').id = 'afSecondTitle';
      if (qr) {
        node('p','Scannez ce QR code dans votre application d’authentification. Après confirmation, un code sera requis pour les prochaines connexions. Conservez un accès de secours à votre application.');
        const image = node('img','');
        image.alt = 'QR code personnel à garder confidentiel';
        image.width = 200;
        image.src = qr;
        if (manualKey) {
          const reveal = node('button','Afficher la clé de saisie manuelle');
          reveal.type='button';
          reveal.style.cssText='display:block;margin:10px 0;padding:10px';
          const value=node('code','');
          value.style.cssText='overflow-wrap:anywhere;user-select:all;-webkit-user-select:all';
          node('small','Sur ce téléphone, ajoutez cette clé dans votre application d’authentification avec le mode basé sur le temps. Ne la communiquez à personne.');
          function hideKey() {
            value.textContent='';
            reveal.setAttribute('aria-expanded','false');
            reveal.textContent='Afficher la clé de saisie manuelle';
          }
          hideKey();
          reveal.onclick=()=>{
            if(value.textContent) return hideKey();
            value.textContent=manualKey;
            reveal.setAttribute('aria-expanded','true');
            reveal.textContent='Masquer la clé';
          };
          dialog.addEventListener('close',hideKey,{once:true});
        }
      }
      const select = node('select','');
      select.setAttribute('aria-label','Application d’authentification');
      factors.forEach((f,i) => select.add(new Option(f.friendly_name || ('Application '+(i+1)), f.id)));
      select.hidden = factors.length < 2;
      node('p','Saisissez les six chiffres de votre application.');
      const input = node('input','');
      input.inputMode = 'numeric'; input.maxLength = 6; input.autocomplete = 'one-time-code';
      input.setAttribute('aria-label','Code à six chiffres');
      input.style.cssText = 'display:block;width:100%;box-sizing:border-box;padding:10px;font-size:22px;letter-spacing:5px';
      const error = node('p',''); error.setAttribute('role','alert');
      const confirm = node('button','Confirmer'), cancel = node('button','Annuler');
      confirm.style.cssText='padding:12px;background:#195c42;color:white;border:0;border-radius:10px;margin-right:10px';
      cancel.style.padding='12px';
      function close(){ input.value=''; dialog.close(); dialog.remove(); }
      cancel.onclick = () => { if (!confirm.disabled) { close(); reject(new Error('Vérification annulée.')); } };
      dialog.oncancel = event => { event.preventDefault(); cancel.click(); };
      input.onkeydown = event => { if (event.key === 'Enter') confirm.click(); };
      confirm.onclick = async () => {
        if (confirm.disabled) return;
        if (!/^\d{6}$/.test(input.value)) { error.textContent='Entrez six chiffres.'; return; }
        confirm.disabled = cancel.disabled = select.disabled = true;
        try {
          unwrap(await client.auth.mfa.challengeAndVerify({factorId:select.value,code:input.value}));
          close(); resolve();
        } catch {
          error.textContent = 'Code refusé ou service indisponible. Vérifiez le code puis réessayez.';
          confirm.disabled = cancel.disabled = select.disabled = false;
          input.value=''; input.focus();
        }
      };
      // The application shell is hidden during session restoration.
      document.documentElement.append(dialog);
      dialog.showModal(); input.focus();
    });
  }
  window.AfriSecondFactor = { check };
  window.addEventListener('afriflow:verified-role', () => {
    const parent = document.querySelector('#editStatusIndicator')?.parentElement;
    if (window.USER_ROLE !== 'admin') {
      document.getElementById('afEnableMfa')?.remove();
      document.querySelector('#afSecondFactor button:last-child')?.click();
      return;
    }
    if (!parent || document.getElementById('afEnableMfa')) return;
    const button = document.createElement('button');
    button.id='afEnableMfa'; button.type='button'; button.textContent='Double authentification';
    parent.append(button);
    button.onclick = async () => {
      if (button.disabled || window.USER_ROLE !== 'admin') return;
      button.disabled=true;
      const client=window.__sb;
      let enrolled;
      try {
        const existing=unwrap(await client.auth.mfa.listFactors()).totp || [];
        if (existing.some(f=>f.status==='verified')) { button.textContent='Double authentification active'; return; }
        enrolled=unwrap(await client.auth.mfa.enroll({factorType:'totp',issuer:'AfriFlow',friendlyName:'AfriFlow '+Date.now()}));
        await promptCode(client,[enrolled],enrolled.totp.qr_code,enrolled.totp.secret);
        enrolled=null;
        button.textContent='Double authentification active';
      } catch {
        if (enrolled) {
          try {
            const all=unwrap(await client.auth.mfa.listFactors()).all || [];
            if (all.some(f=>f.id===enrolled.id && f.status==='unverified'))
              await client.auth.mfa.unenroll({factorId:enrolled.id});
          } catch { /* Do not remove any confirmed factor. */ }
        }
        button.disabled=false; button.textContent='Activation interrompue · Réessayer';
      }
    };
  });
}());
