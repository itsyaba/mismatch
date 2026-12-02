// Minimal consent banner for the two seeded demo sites.
// data-on-accept: space-separated script URLs to load only after "Accept all".
(function () {
  var script = document.currentScript;
  var onAccept = (script.getAttribute("data-on-accept") || "").split(" ").filter(Boolean);
  if (localStorage.getItem("demo-consent")) return;

  var bar = document.createElement("div");
  bar.id = "demo-consent";
  bar.setAttribute("role", "dialog");
  bar.setAttribute("aria-label", "Cookie consent");
  bar.style.cssText =
    "position:fixed;left:0;right:0;bottom:0;padding:16px;background:#fff;border-top:1px solid #bbb;font:14px system-ui;display:flex;gap:12px;align-items:center;flex-wrap:wrap";
  bar.innerHTML =
    '<span style="flex:1;min-width:200px">We use cookies to measure visits.</span>' +
    '<button id="demo-refuse" type="button">Refuse all</button>' +
    '<button id="demo-accept" type="button">Accept all</button>';

  function close(choice) {
    localStorage.setItem("demo-consent", choice);
    bar.remove();
  }
  bar.querySelector("#demo-refuse").addEventListener("click", function () {
    close("refused");
  });
  bar.querySelector("#demo-accept").addEventListener("click", function () {
    close("accepted");
    onAccept.forEach(function (src) {
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      document.head.appendChild(s);
    });
  });
  document.addEventListener("DOMContentLoaded", function () {
    document.body.appendChild(bar);
  });
})();
