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
    "position:fixed;left:24px;right:24px;bottom:24px;max-width:720px;margin:0 auto;padding:18px 20px;background:#fff;color:#17211b;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.22);font:15px system-ui;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
  bar.innerHTML =
    '<span style="flex:1;min-width:200px">We use cookies to measure visits.</span>' +
    '<button id="demo-refuse" type="button" style="padding:10px 16px;border:1px solid #c4d1c7;border-radius:10px;background:#fff;font:inherit">Refuse all</button>' +
    '<button id="demo-accept" type="button" style="padding:10px 16px;border:0;border-radius:10px;background:#17211b;color:#fff;font:inherit">Accept all</button>';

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
