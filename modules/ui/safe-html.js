// Rich text from documents and the shared journal is data, never application UI.
window.afCleanRichText = function (html) {
  if (!window.DOMPurify || !window.DOMPurify.isSupported) throw new Error('Filtre de documents indisponible');
  return window.DOMPurify.sanitize(String(html || ''), {
    USE_PROFILES: {html:true},
    FORBID_TAGS: ['style','form','input','button','select','textarea','video','audio','source','template','iframe','object','embed','link','meta','base'],
    FORBID_ATTR: ['srcset','formaction','autofocus','is','contenteditable'],
    ALLOW_DATA_ATTR: false,
    SANITIZE_NAMED_PROPS: true
  });
};
document.addEventListener('error', function (event) {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.closest('#afHomeLogoPlayer') && img.parentElement.querySelector('source')) {
    img.parentElement.querySelectorAll('source').forEach(source => source.remove());
    img.src='logo.svg?v=2';
  } else if (img.src.startsWith('https://flagcdn.com/')) {
    img.style.visibility='hidden';
  } else if (img.getAttribute('src') === 'logo.svg?v=2') {
    img.src='logo.png';
  }
},true);
