/* Sunmeadow Cup — Deterministic Screenshot Scenes (Classic Global Script) */

SM.Shots = (function () {
  "use strict";

  var P = SM.PITCH;
  var G = SM.GOAL;
  var DEFAULT_SEED = 20261207;
  var currentState = null;

  function angleTo(ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  }

  function placePlayer(p, x, y, facing) {
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.facing = facing;
    p.cooldown = 0;
    p.stride = 0;
  }

  function placePlayerFacing(p, x, y, tx, ty) {
    placePlayer(p, x, y, angleTo(x, y, tx, ty));
  }

  function setControlled(state, player) {
    var turtles = state.teams[0];
    for (var i = 0; i < turtles.length; i++) {
      turtles[i].isControlled = (turtles[i] === player);
    }
    state.controlledPlayer = player || null;
    state.controlledId = player ? player.id : -1;
  }

  function arrangeKickoff(state) {
    SM.Engine.resetKickoff(state, 0);
    state.phase = "play";
    state.clock = SM.MATCH_LEN;
    state.elapsed = 0;
    state.scores[0] = 0;
    state.scores[1] = 0;
    state.ball.spin = 0;
    state.goalTimer = 0;
    state.lastScorer = null;
  }

  function arrangeAttack(state) {
    var tea = state.teams[0];
    var cor = state.teams[1];
    var ball = state.ball;
    var penX = P.right - SM.PENALTY_W;

    state.phase = "play";
    state.scores[0] = 1;
    state.scores[1] = 0;
    state.clock = 72; // 1:12 remaining
    state.elapsed = 48;
    state.goalTimer = 0;
    state.lastScorer = null;

    // Teal midfielder (#7, slot 3) dribbling just outside the Coral penalty box.
    var dribX = penX - 38;
    var dribY = P.cy - 24;
    var dribFacing = angleTo(dribX, dribY, P.right, P.cy);
    placePlayer(tea[3], dribX, dribY, dribFacing);
    setControlled(state, tea[3]);

    // Ball tucked ahead of the dribbler's feet, still outside the penalty area.
    var dribbleDist = SM.PLAYER_R + SM.BALL_R + 6;
    ball.x = dribX + Math.cos(dribFacing) * dribbleDist;
    ball.y = dribY + Math.sin(dribFacing) * dribbleDist;
    ball.vx = Math.cos(dribFacing) * SM.DRIBBLE_KICK;
    ball.vy = Math.sin(dribFacing) * SM.DRIBBLE_KICK;
    ball.spin = 1.4;
    ball.owner = tea[3];
    ball.lastTouchTeam = 0;
    ball.lastTouchPlayer = tea[3];
    state.lastTouchByTeam[0] = tea[3];

    // Two Teal teammates making supporting runs on upper and lower channels.
    placePlayerFacing(tea[5], penX - 6, P.cy - 118, P.right, P.cy - 24);
    placePlayerFacing(tea[4], penX - 74, P.cy + 102, P.right - 108, P.cy + 18);

    // Remaining Teal squad maintaining attacking shape behind play.
    placePlayer(tea[0], P.left + 44, P.cy, 0);
    placePlayerFacing(tea[1], P.cx + 26, P.cy - 112, ball.x, ball.y);
    placePlayerFacing(tea[2], P.cx - 18, P.cy + 108, ball.x, ball.y);

    // Coral keeper set directly on his goal line tracking the ball.
    placePlayerFacing(cor[0], P.right - SM.PLAYER_R - 3, P.cy - 10, ball.x, ball.y);

    // Coral defenders and midfielders closing down the attack.
    placePlayerFacing(cor[1], penX + 46, P.cy - 54, ball.x, ball.y);
    placePlayerFacing(cor[2], penX + 58, P.cy + 58, ball.x, ball.y);
    placePlayerFacing(cor[3], penX - 118, P.cy - 104, ball.x, ball.y);
    placePlayerFacing(cor[4], penX - 156, P.cy + 36, ball.x, ball.y);
    placePlayerFacing(cor[5], P.cx + 124, P.cy - 22, ball.x, ball.y);
  }

  function arrangeGoal(state) {
    var tea = state.teams[0];
    var cor = state.teams[1];
    var ball = state.ball;
    var penX = P.right - SM.PENALTY_W;

    state.phase = "goal";
    state.scores[0] = 2;
    state.scores[1] = 1;
    state.clock = 47; // 0:47 remaining
    state.elapsed = 73;
    state.goalTimer = SM.GOAL_CELEBRATE_SEC * 0.5;
    state.concedingTeam = 1;

    // Ball settled inside the Coral goal net.
    ball.x = P.right + G.depth - SM.BALL_R - 2;
    ball.y = P.cy - 16;
    ball.vx = 0;
    ball.vy = 0;
    ball.spin = 2.6;
    ball.owner = null;
    ball.lastTouchTeam = 0;
    ball.lastTouchPlayer = tea[5];
    state.lastTouchByTeam[0] = tea[5];
    state.lastScorer = {
      team: 0,
      playerId: tea[5].id,
      number: tea[5].number,
      name: tea[5].name,
      role: tea[5].role,
      ownGoal: false
    };

    // Teal players celebrating near the Coral penalty box, all facing the ball.
    placePlayerFacing(tea[5], penX + 26, P.cy - 110, ball.x, ball.y);
    setControlled(state, tea[5]);
    placePlayerFacing(tea[3], penX - 46, P.cy - 134, ball.x, ball.y);
    placePlayerFacing(tea[4], penX - 14, P.cy + 118, ball.x, ball.y);
    placePlayerFacing(tea[1], penX - 186, P.cy - 106, ball.x, ball.y);
    placePlayerFacing(tea[2], penX - 162, P.cy + 132, ball.x, ball.y);
    placePlayerFacing(tea[0], P.left + 58, P.cy, ball.x, ball.y);

    // Coral keeper and outfield players looking toward the ball in the net.
    placePlayerFacing(cor[0], P.right - SM.GOAL_AREA_W + 24, P.cy + 36, ball.x, ball.y);
    placePlayerFacing(cor[1], penX + 74, P.cy - 102, ball.x, ball.y);
    placePlayerFacing(cor[2], penX + 56, P.cy + 108, ball.x, ball.y);
    placePlayerFacing(cor[3], penX - 102, P.cy - 116, ball.x, ball.y);
    placePlayerFacing(cor[4], penX - 108, P.cy + 114, ball.x, ball.y);
    placePlayerFacing(cor[5], P.cx + 112, P.cy - 118, ball.x, ball.y);
  }

  function arrangeFulltime(state) {
    var tea = state.teams[0];
    var cor = state.teams[1];
    var ball = state.ball;

    state.phase = "fulltime";
    state.scores[0] = 2;
    state.scores[1] = 1;
    state.clock = 0;
    state.elapsed = SM.MATCH_LEN;
    state.goalTimer = 0;
    state.concedingTeam = 1;
    state.lastScorer = {
      team: 0,
      playerId: tea[5].id,
      number: tea[5].number,
      name: tea[5].name,
      role: tea[5].role,
      ownGoal: false
    };

    // Ball resting peacefully on the lower pitch after the final whistle.
    ball.x = P.cx + 68;
    ball.y = P.cy + 194;
    ball.vx = 0;
    ball.vy = 0;
    ball.spin = 0.8;
    ball.owner = null;

    // Loose end-of-match standing positions across the meadow pitch.
    placePlayer(tea[0], P.left + 84, P.cy - 22, 0.15);
    placePlayer(tea[1], P.left + 216, P.cy - 182, 0.42);
    placePlayer(tea[2], P.left + 244, P.cy + 192, -0.35);
    placePlayer(tea[3], P.cx - 328, P.cy + 52, -0.18);
    placePlayer(tea[4], P.cx - 88, P.cy + 204, -0.48);
    placePlayer(tea[5], P.cx + 96, P.cy - 210, 1.25);
    setControlled(state, tea[5]);

    placePlayer(cor[0], P.right - 78, P.cy + 24, Math.PI - 0.14);
    placePlayer(cor[1], P.right - 196, P.cy - 188, Math.PI - 0.45);
    placePlayer(cor[2], P.right - 222, P.cy + 176, Math.PI + 0.36);
    placePlayer(cor[3], P.right - 274, P.cy - 32, Math.PI + 0.12);
    placePlayer(cor[4], P.cx + 224, P.cy + 206, -2.45);
    placePlayer(cor[5], P.cx - 178, P.cy - 204, 0.85);
  }

  var SCENES = {
    kickoff: arrangeKickoff,
    attack: arrangeAttack,
    goal: arrangeGoal,
    fulltime: arrangeFulltime
  };

  function parseQuery(searchStr) {
    var result = { name: "", seed: DEFAULT_SEED };
    var raw = typeof searchStr === "string"
      ? searchStr
      : (typeof window !== "undefined" && window.location ? window.location.search : "");

    if (!raw) return result;

    if (typeof URLSearchParams === "function") {
      var params = new URLSearchParams(raw);
      var shotVal = params.get("shot");
      var seedVal = params.get("seed");
      if (shotVal) result.name = String(shotVal).trim().toLowerCase();
      if (seedVal !== null && seedVal !== "") {
        var parsed = parseInt(seedVal, 10);
        if (!isNaN(parsed)) result.seed = parsed >>> 0;
      }
      return result;
    }

    var trimmed = raw.charAt(0) === "?" ? raw.slice(1) : raw;
    var pairs = trimmed.split("&");
    for (var i = 0; i < pairs.length; i++) {
      var eq = pairs[i].indexOf("=");
      if (eq === -1) continue;
      var k = decodeURIComponent(pairs[i].slice(0, eq));
      var v = decodeURIComponent(pairs[i].slice(eq + 1));
      if (k === "shot") {
        result.name = v.trim().toLowerCase();
      } else if (k === "seed") {
        var n = parseInt(v, 10);
        if (!isNaN(n)) result.seed = n >>> 0;
      }
    }
    return result;
  }

  function setup(name, seed) {
    var key = typeof name === "string" ? name.trim().toLowerCase() : "";
    var arrange = SCENES[key];
    if (!arrange) {
      currentState = null;
      api.state = null;
      return false;
    }

    var seedNum = (typeof seed === "number" && isFinite(seed))
      ? (seed >>> 0)
      : DEFAULT_SEED;

    var state = SM.Engine.createState(seedNum);
    arrange(state);

    currentState = state;
    api.state = state;
    return true;
  }

  function getState() {
    return currentState;
  }

  var api = {
    NAMES: ["kickoff", "attack", "goal", "fulltime"],
    DEFAULT_SEED: DEFAULT_SEED,
    state: null,
    getParams: parseQuery,
    setup: setup,
    getState: getState
  };

  return api;
})();
