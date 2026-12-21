/* APPSILON logo intro timing (same as appsilon.co.kr apx-early: min 1750ms, fade 0.35s). */
(function () {
  var d = document.documentElement;
  var t0 = performance.now();
  var MIN = 1750;
  var fin = 0;
  d.classList.add('apx-ld-js');
  function done() {
    if (!fin) {
      fin = 1;
      d.classList.add('apx-ld-done');
    }
  }
  setTimeout(done, MIN);
  setTimeout(done, 8000);
})();
