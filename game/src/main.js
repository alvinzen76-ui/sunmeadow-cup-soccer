/* Sunmeadow Cup — Boot Sequence & Main Frame Loop (Classic Global Script) */

(function () {
  "use strict";

  var MAX_DT = 0.05;

  function hasControlledShot(events) {
    if (!events || !events.length) return false;
    for (var i = 0; i < events.length; i++) {
      if (events[i].type === "shoot" && events[i].team === 0) {
        return true;
      }
    }
    return false;
  }

  function boot() {
    var canvas = document.getElementById("game");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Screenshot mode: render one deterministic frame and halt.
    if (SM.Shots && typeof SM.Shots.getParams === "function") {
      var params = SM.Shots.getParams();
      if (params && params.name && SM.Shots.setup(params.name, params.seed)) {
        var shotState = SM.Shots.getState();
        SM.Render.draw(ctx, shotState);
        SM.Hud.draw(ctx, shotState);
        window.__SHOT_READY = true;
        return;
      }
    }

    // Live match mode: start immediately with a time-seeded state.
    var state = SM.Engine.createState(Date.now() >>> 0);
    var lastTimestamp = 0;

    SM.Input.attach(canvas, {
      onClick: function () {
        if (state.phase === "fulltime") {
          SM.Audio.click();
          state = SM.Engine.createState(Date.now() >>> 0);
          SM.Audio.whistle(1);
        }
      }
    });

    function frame(timestamp) {
      var dt = lastTimestamp ? (timestamp - lastTimestamp) / 1000 : (1 / 60);
      lastTimestamp = timestamp;
      if (dt < 0) dt = 0;
      if (dt > MAX_DT) dt = MAX_DT;

      if (dt > 0) {
        var input = SM.Input.read();
        var prevPhase = state.phase;

        SM.Engine.step(state, input, dt);

        // Trigger audio cues from observed state transitions and shot events.
        if (hasControlledShot(state.events)) {
          SM.Audio.kick();
        }
        if (prevPhase !== "goal" && state.phase === "goal") {
          SM.Audio.goal();
        } else if (prevPhase !== "fulltime" && state.phase === "fulltime") {
          SM.Audio.whistle(3);
        } else if (prevPhase === "goal" && state.phase === "play") {
          SM.Audio.whistle(1);
        }
      }

      SM.Render.draw(ctx, state);
      SM.Hud.draw(ctx, state);

      window.requestAnimationFrame(frame);
    }

    // Draw initial frame immediately and start the animation loop.
    SM.Render.draw(ctx, state);
    SM.Hud.draw(ctx, state);
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
