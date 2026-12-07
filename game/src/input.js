/* Sunmeadow Cup — Keyboard & Canvas Pointer Input (Classic Global Script) */

SM.Input = (function () {
  "use strict";

  var keys = new Set();
  var shootQueued = false;
  var cleanupFns = [];

  var SCROLL_KEYS = {
    ArrowUp: true,
    ArrowDown: true,
    ArrowLeft: true,
    ArrowRight: true,
    Space: true
  };

  function normalizeKey(e) {
    var code = e.code || "";
    var key = e.key || "";

    if (code === "ArrowUp" || key === "ArrowUp") return "ArrowUp";
    if (code === "ArrowDown" || key === "ArrowDown") return "ArrowDown";
    if (code === "ArrowLeft" || key === "ArrowLeft") return "ArrowLeft";
    if (code === "ArrowRight" || key === "ArrowRight") return "ArrowRight";

    if (code === "KeyW" || key === "w" || key === "W") return "KeyW";
    if (code === "KeyS" || key === "s" || key === "S") return "KeyS";
    if (code === "KeyA" || key === "a" || key === "A") return "KeyA";
    if (code === "KeyD" || key === "d" || key === "D") return "KeyD";

    if (code === "Space" || key === " " || key === "Spacebar") return "Space";
    if (code === "ShiftLeft" || code === "ShiftRight" || key === "Shift") {
      return code || "Shift";
    }
    return null;
  }

  function unlockAudio() {
    if (SM.Audio && typeof SM.Audio.init === "function") {
      SM.Audio.init();
    }
  }

  function detach() {
    for (var i = 0; i < cleanupFns.length; i++) {
      cleanupFns[i]();
    }
    cleanupFns.length = 0;
    keys.clear();
    shootQueued = false;
  }

  function attach(canvas, handlers) {
    detach();

    var onClick = (handlers && typeof handlers.onClick === "function")
      ? handlers.onClick
      : null;

    function handleKeyDown(e) {
      var id = normalizeKey(e);
      if (!id) return;

      if (SCROLL_KEYS[id]) {
        e.preventDefault();
      }

      unlockAudio();

      if (id === "Space") {
        if (!keys.has("Space") && !e.repeat) {
          shootQueued = true;
        }
        keys.add("Space");
        return;
      }

      keys.add(id);
    }

    function handleKeyUp(e) {
      var id = normalizeKey(e);
      if (!id) return;
      keys.delete(id);
    }

    function handleBlur() {
      keys.clear();
      shootQueued = false;
    }

    function handleWindowClick() {
      unlockAudio();
    }

    function handleCanvasClick(e) {
      unlockAudio();
      if (!onClick || !canvas) return;

      var rect = canvas.getBoundingClientRect();
      var scaleX = rect.width > 0 ? (canvas.width / rect.width) : 1;
      var scaleY = rect.height > 0 ? (canvas.height / rect.height) : 1;
      var x = (e.clientX - rect.left) * scaleX;
      var y = (e.clientY - rect.top) * scaleY;

      onClick(x, y);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("click", handleWindowClick);

    cleanupFns.push(function () {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("click", handleWindowClick);
    });

    if (canvas) {
      canvas.addEventListener("click", handleCanvasClick);
      cleanupFns.push(function () {
        canvas.removeEventListener("click", handleCanvasClick);
      });
    }
  }

  function read() {
    var left = keys.has("KeyA") || keys.has("ArrowLeft");
    var right = keys.has("KeyD") || keys.has("ArrowRight");
    var up = keys.has("KeyW") || keys.has("ArrowUp");
    var down = keys.has("KeyS") || keys.has("ArrowDown");

    var dx = (right ? 1 : 0) - (left ? 1 : 0);
    var dy = (down ? 1 : 0) - (up ? 1 : 0);

    if (dx !== 0 && dy !== 0) {
      var inv = 1 / Math.hypot(dx, dy);
      dx *= inv;
      dy *= inv;
    }

    var shoot = shootQueued;
    shootQueued = false;

    var sprint = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("Shift");

    return {
      dx: dx,
      dy: dy,
      shoot: shoot,
      sprint: sprint
    };
  }

  return {
    attach: attach,
    detach: detach,
    read: read
  };
})();
