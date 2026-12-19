// SRI for classic scripts, stylesheets and fetch(). Unknown URLs fail closed.
(function () {
  'use strict';
  const pins = Object.freeze({
  "https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js": "sha384-wlK04bYFr3nyu6ipQq5N4n7KKGByMS1Yu1T8IrNtEnHiJ5WcGDt9dZBZFpRZjXEE",
  "https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/loaders/GLTFLoader.js": "sha384-pruSYK4z+QWVljsaokHLetUVwnCWtJ5BeY6FhdR123KIJHhgWaQbhKKhpNFXfe8R",
  "https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js": "sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i",
  "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js": "sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67",
  "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json": "sha384-yOCJ+8ShBm8UDqtAVtAvxTDDf4gXo5edxl/YG0FmVC5OTmqVLl7utuVGBDEeZWHf",
  "https://cdn.jsdelivr.net/npm/html-docx-js@0.3.1/dist/html-docx.js": "sha384-TtrQp5nveof/QP1+f/OLiEHL3GuOIRyl3IfsGxu5X45VO2vHeT4HRNmQuTR3Ea3w",
  "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js": "sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw",
  "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js": "sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk",
  "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js": "sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3",
  "https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js": "sha384-nFoSjZIoH3CCp8W639jJyQkuPHinJ2NHe7on1xvlUA7SuGfJAfvMldrsoAVm6ECz",
  "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js": "sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e",
  "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js": "sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.10/dist/umd/supabase.js": "sha384-EEWG1PYA07wEJ6H4elS8joZ3gkqvl6aCK2/C7303O5v/px9//3rW+W9xtVMvqVpZ",
  "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js": "sha384-7zkQWkzuo3B5mTepMUcHkMB5jZaolc2xDwL6VFqjFALcbeS9Ggm/Yr2r3Dy4lfFg",
  "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css": "sha384-nB0miv6/jRmo5UMMR1wu3Gz6NLsoTkbqJghGIsx//Rlm+ZU03BU6SQNC66uf4l5+",
  "https://cdn.jsdelivr.net/npm/livekit-client@2.15.6/dist/livekit-client.umd.min.js": "sha384-q3RIS2hdqSUUJyfKjLY7XL13pdapMLYRnU1QFufByuw2/zfHdFrffgVB7teCt2Vk"
});
  function integrity(url) {
    if (!Object.hasOwn(pins, url)) throw new Error("Dépendance inconnue");
    return pins[url];
  }
  window.afIntegrity = integrity;
  window.afPin = function (element, url) {
    element.integrity = integrity(url);
    element.crossOrigin = "anonymous";
  };
})();
