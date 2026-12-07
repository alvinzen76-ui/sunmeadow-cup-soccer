/* Sunmeadow Cup — Deterministic 6-a-Side Match Engine (No DOM / No Canvas) */

SM.Engine = (function () {
  "use strict";

  var P = SM.PITCH;
  var G = SM.GOAL;
  var MAX_SUBSTEP = 1 / 60;
  var POST_R = 4;

  // 6-a-side formation template defined for the left-hand side (attackDir = +1).
  // Right-hand side mirrors across P.cx.
  var FORMATION = [
    { role: "gk",  number: 1,  dx: -552, dy: 0 },
    { role: "def", number: 2,  dx: -374, dy: -125 },
    { role: "def", number: 3,  dx: -374, dy: 125 },
    { role: "mid", number: 8,  dx: -189, dy: -145 },
    { role: "mid", number: 10, dx: -189, dy: 145 },
    { role: "fwd", number: 9,  dx: -88,  dy: 0 }
  ];

  var ROSTER_NAMES = [
    ["Shelly", "Moss", "Pebble", "Ripple", "Finn", "Tide"],
    ["Blaze", "Ember", "Cinder", "Nova", "Spark", "Flare"]
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function distSq(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return dx * dx + dy * dy;
  }

  function createRoster() {
    var players = [];
    var teams = [[], []];
    var id = 0;

    for (var t = 0; t < 2; t++) {
      var dir = SM.TEAMS[t].attackDir; // +1 for Turtles (left), -1 for Comets (right)
      var defaultFacing = dir > 0 ? 0 : Math.PI;
      for (var i = 0; i < FORMATION.length; i++) {
        var slot = FORMATION[i];
        var hx = P.cx + slot.dx * dir;
        var hy = P.cy + slot.dy;
        var player = {
          id: id++,
          team: t,
          slot: i,
          number: slot.number,
          role: slot.role,
          name: ROSTER_NAMES[t][i],
          homeX: hx,
          homeY: hy,
          x: hx,
          y: hy,
          vx: 0,
          vy: 0,
          facing: defaultFacing,
          cooldown: 0,
          stride: 0,
          isControlled: false
        };
        players.push(player);
        teams[t].push(player);
      }
    }

    return { players: players, teams: teams };
  }

  function findNearestOutfield(teamPlayers, bx, by) {
    var best = null;
    var bestD2 = Infinity;
    for (var i = 0; i < teamPlayers.length; i++) {
      var p = teamPlayers[i];
      if (p.role === "gk") continue;
      var d2 = distSq(p.x, p.y, bx, by);
      if (d2 < bestD2 || (d2 === bestD2 && (!best || p.id < best.id))) {
        bestD2 = d2;
        best = p;
      }
    }
    return best || teamPlayers[0];
  }

  function setControlledPlayer(state, player) {
    var turtles = state.teams[0];
    for (var i = 0; i < turtles.length; i++) {
      turtles[i].isControlled = (turtles[i] === player);
    }
    state.controlledId = player ? player.id : -1;
    state.controlledPlayer = player || null;
  }

  function resetKickoff(state, concedingTeam) {
    var kickoffTeam = (concedingTeam === 1) ? 1 : 0;

    for (var i = 0; i < state.players.length; i++) {
      var p = state.players[i];
      var dir = SM.TEAMS[p.team].attackDir;
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.facing = dir > 0 ? 0 : Math.PI;
      p.cooldown = 0;

      // Position the kickoff-taking team's striker right next to the centre spot.
      if (p.role === "fwd" && p.team === kickoffTeam) {
        p.x = P.cx - dir * 24;
        p.y = P.cy;
      }
    }

    state.ball.x = P.cx;
    state.ball.y = P.cy;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = null;
    state.ball.lastTouchTeam = -1;
    state.ball.lastTouchPlayer = null;
    state.lastTouchByTeam = [null, null];

    state.phase = "play";
    state.goalTimer = 0;
    state.controlTimer = 0;

    var nearest = findNearestOutfield(state.teams[0], state.ball.x, state.ball.y);
    setControlledPlayer(state, nearest);

    return state;
  }

  function createState(seed) {
    var seedVal = (seed === undefined ? 20261207 : seed) >>> 0;
    var roster = createRoster();

    var state = {
      seed: seedVal,
      rng: SM.rng(seedVal),
      phase: "play",
      clock: SM.MATCH_LEN,
      elapsed: 0,
      scores: [0, 0],
      ball: {
        x: P.cx,
        y: P.cy,
        vx: 0,
        vy: 0,
        owner: null,
        lastTouchTeam: -1,
        lastTouchPlayer: null,
        spin: 0
      },
      players: roster.players,
      teams: roster.teams,
      controlledId: -1,
      controlledPlayer: null,
      controlTimer: 0,
      goalTimer: 0,
      concedingTeam: 0,
      lastScorer: null,
      lastTouchByTeam: [null, null],
      events: []
    };

    resetKickoff(state, 0);
    return state;
  }

  function movePlayerToward(p, tx, ty, maxSpeed, dt, arriveRadius) {
    var dx = tx - p.x;
    var dy = ty - p.y;
    var dist = Math.hypot(dx, dy);
    var slowZone = arriveRadius || 12;

    if (dist < 1.5) {
      p.vx = 0;
      p.vy = 0;
      return;
    }

    var speed = dist < slowZone ? maxSpeed * (dist / slowZone) : maxSpeed;
    p.vx = (dx / dist) * speed;
    p.vy = (dy / dist) * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (speed > 8) {
      p.facing = Math.atan2(p.vy, p.vx);
      p.stride += speed * dt;
    }
  }

  function clampPlayerToPitch(p) {
    var r = SM.PLAYER_R;
    p.x = clamp(p.x, P.left + r, P.right - r);
    p.y = clamp(p.y, P.top + r, P.bottom - r);
  }

  function updateKeeper(p, ball, dt) {
    var r = SM.PLAYER_R;
    var isLeft = (p.team === 0);
    var goalLineX = isLeft ? P.left : P.right;
    var dir = isLeft ? 1 : -1;

    // Track ball's y inside the goal area, anticipating fast incoming shots.
    var ballDistX = Math.abs(ball.x - goalLineX);
    var baseOffset = ballDistX < SM.PENALTY_W ? 34 : 24;
    var tx = goalLineX + dir * baseOffset;
    var incoming = isLeft ? (ball.vx < -140) : (ball.vx > 140);
    var leadY = incoming ? ball.y + ball.vy * Math.min(0.22, ballDistX / (Math.abs(ball.vx) + 1)) : ball.y;
    var ty = clamp(leadY, G.top + r, G.bottom - r);

    // If the ball sits loose inside the goal area, step toward it to clear.
    var inGoalAreaX = isLeft
      ? (ball.x < P.left + SM.GOAL_AREA_W)
      : (ball.x > P.right - SM.GOAL_AREA_W);
    var inGoalAreaY = (ball.y > P.cy - SM.GOAL_AREA_H * 0.5 && ball.y < P.cy + SM.GOAL_AREA_H * 0.5);

    if (inGoalAreaX && inGoalAreaY) {
      tx = clamp(ball.x, isLeft ? P.left + r : P.right - SM.GOAL_AREA_W + r,
                         isLeft ? P.left + SM.GOAL_AREA_W - r : P.right - r);
      ty = clamp(ball.y, P.cy - SM.GOAL_AREA_H * 0.5 + r, P.cy + SM.GOAL_AREA_H * 0.5 - r);
    }

    movePlayerToward(p, tx, ty, SM.KEEPER_SPEED, dt, 8);

    // Keep goalkeeper confined to their goal area.
    if (isLeft) {
      p.x = clamp(p.x, P.left + r, P.left + SM.GOAL_AREA_W - r);
    } else {
      p.x = clamp(p.x, P.right - SM.GOAL_AREA_W + r, P.right - r);
    }
    p.y = clamp(p.y, P.cy - SM.GOAL_AREA_H * 0.5 + r, P.cy + SM.GOAL_AREA_H * 0.5 - r);

    // When stationary, look toward the ball.
    if (Math.hypot(p.vx, p.vy) <= 8) {
      p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
    }
  }

  function formationTarget(p, ball) {
    var offX = ball.x - P.cx;
    var offY = ball.y - P.cy;
    var xShift = p.role === "def" ? 0.34 : (p.role === "mid" ? 0.44 : 0.48);
    var yShift = 0.28;
    var marginX = SM.GOAL_AREA_W + SM.PLAYER_R + 8;
    var marginY = SM.PLAYER_R + 22;

    return {
      x: clamp(p.homeX + offX * xShift, P.left + marginX, P.right - marginX),
      y: clamp(p.homeY + offY * yShift, P.top + marginY, P.bottom - marginY)
    };
  }

  function readInputVector(input) {
    var ix = 0;
    var iy = 0;
    if (input) {
      if (typeof input.dx === "number" || typeof input.dy === "number") {
        ix = input.dx || 0;
        iy = input.dy || 0;
      } else {
        if (input.left) ix -= 1;
        if (input.right) ix += 1;
        if (input.up) iy -= 1;
        if (input.down) iy += 1;
      }
    }
    var mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }
    return {
      dx: ix,
      dy: iy,
      sprint: Boolean(input && input.sprint),
      shoot: Boolean(input && input.shoot)
    };
  }

  function updateTurtles(state, inp, dt) {
    var turtles = state.teams[0];
    var ball = state.ball;

    // Recompute nearest outfield Turtles player every SM.CONTROL_SWITCH_SEC (1s).
    state.controlTimer += dt;
    if (!state.controlledPlayer || state.controlTimer >= SM.CONTROL_SWITCH_SEC) {
      if (state.controlTimer >= SM.CONTROL_SWITCH_SEC) {
        state.controlTimer -= SM.CONTROL_SWITCH_SEC;
      }
      var nearest = findNearestOutfield(turtles, ball.x, ball.y);
      setControlledPlayer(state, nearest);
    }

    for (var i = 0; i < turtles.length; i++) {
      var p = turtles[i];
      if (p.role === "gk") {
        updateKeeper(p, ball, dt);
        continue;
      }

      if (p === state.controlledPlayer) {
        var speed = inp.sprint ? SM.SPRINT_SPEED : SM.WALK_SPEED;
        p.vx = inp.dx * speed;
        p.vy = inp.dy * speed;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        clampPlayerToPitch(p);

        var moveSpeed = Math.hypot(p.vx, p.vy);
        if (moveSpeed > 5) {
          p.facing = Math.atan2(p.vy, p.vx);
          p.stride += moveSpeed * dt;
        }
      } else {
        var target = formationTarget(p, ball);
        movePlayerToward(p, target.x, target.y, SM.AI_SPEED, dt, 18);
        clampPlayerToPitch(p);
        if (Math.hypot(p.vx, p.vy) <= 8) {
          p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
        }
      }
    }
  }

  function updateComets(state, dt) {
    var comets = state.teams[1];
    var ball = state.ball;

    // Rank outfield Comets by distance to the ball (deterministic tie-break by id).
    var outfield = [];
    for (var i = 0; i < comets.length; i++) {
      var p = comets[i];
      if (p.role === "gk") {
        updateKeeper(p, ball, dt);
      } else {
        outfield.push(p);
      }
    }

    outfield.sort(function (a, b) {
      var da = distSq(a.x, a.y, ball.x, ball.y);
      var db = distSq(b.x, b.y, ball.x, ball.y);
      return da !== db ? da - db : a.id - b.id;
    });

    var chaser = outfield[0];
    var supporter = outfield[1];

    // Nearest Comet: chase the ball from its attacking (right) side toward Turtles' goal.
    if (chaser) {
      var distToBall = Math.hypot(chaser.x - ball.x, chaser.y - ball.y);
      var cx = ball.x;
      var cy = ball.y;

      if (chaser.x < ball.x + 2 && distToBall < 110) {
        // Arc around the ball onto its right side so the dribble heads toward Turtles' goal.
        cx = clamp(ball.x + 28, P.left + 20, P.right - 20);
        cy = clamp(ball.y + (chaser.y < ball.y ? -32 : 32), P.top + 20, P.bottom - 20);
      } else if (distToBall > 34) {
        // Approach slightly behind the ball on the goal-attack line.
        cx = clamp(ball.x + 12, P.left + 20, P.right - 20);
        cy = clamp(ball.y + (ball.y - P.cy) * 0.04, P.top + 20, P.bottom - 20);
      } else {
        // Drive through the ball toward the Turtles' goal mouth.
        var toGoalAngle = Math.atan2(P.cy - ball.y, P.left - ball.x);
        cx = ball.x + Math.cos(toGoalAngle) * 18;
        cy = ball.y + Math.sin(toGoalAngle) * 18;
      }

      movePlayerToward(chaser, cx, cy, SM.AI_SPEED, dt, 4);
      clampPlayerToPitch(chaser);
    }

    // Second-nearest Comet: take a supporting channel ahead and offset from the ball.
    if (supporter) {
      var homeSup = formationTarget(supporter, ball);
      var wingOffset = ball.y < P.cy ? 115 : -115;
      var sx = clamp((ball.x - 110) * 0.55 + homeSup.x * 0.45, P.left + 90, P.right - 90);
      var sy = clamp((ball.y + wingOffset) * 0.5 + homeSup.y * 0.5, P.top + 40, P.bottom - 40);
      movePlayerToward(supporter, sx, sy, SM.AI_SPEED, dt, 18);
      clampPlayerToPitch(supporter);
      if (Math.hypot(supporter.vx, supporter.vy) <= 8) {
        supporter.facing = Math.atan2(ball.y - supporter.y, ball.x - supporter.x);
      }
    }

    // Remaining outfield Comets hold formation homes shifted toward the ball.
    for (var k = 2; k < outfield.length; k++) {
      var mate = outfield[k];
      var target = formationTarget(mate, ball);
      movePlayerToward(mate, target.x, target.y, SM.AI_SPEED, dt, 18);
      clampPlayerToPitch(mate);
      if (Math.hypot(mate.vx, mate.vy) <= 8) {
        mate.facing = Math.atan2(ball.y - mate.y, ball.x - mate.x);
      }
    }
  }

  function separatePlayers(players) {
    var minDist = SM.PLAYER_R * 2;
    var minDistSq = minDist * minDist;

    for (var i = 0; i < players.length; i++) {
      var a = players[i];
      for (var j = i + 1; j < players.length; j++) {
        var b = players[j];
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var d2 = dx * dx + dy * dy;
        if (d2 >= minDistSq) continue;

        var d = Math.sqrt(d2);
        var nx = d > 0.001 ? dx / d : 1;
        var ny = d > 0.001 ? dy / d : 0;
        var push = (minDist - d) * 0.5;

        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;

        clampPlayerToPitch(a);
        clampPlayerToPitch(b);
      }
    }
  }

  function recordTouch(state, player) {
    state.ball.owner = player;
    state.ball.lastTouchTeam = player.team;
    state.ball.lastTouchPlayer = player;
    state.lastTouchByTeam[player.team] = player;
  }

  function handleControlledShot(state, inp) {
    if (!inp.shoot) return;
    var p = state.controlledPlayer;
    if (!p || p.cooldown > 0) return;

    var ball = state.ball;
    var d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d > SM.SHOOT_RANGE) return;

    // Aim toward the right (Comets) goal, allowing slight vertical placement via input.
    var aimY = P.cy + inp.dy * (SM.GOAL_H * 0.34) + (state.rng() - 0.5) * 14;
    var aimX = P.right + SM.GOAL_DEPTH * 0.4;
    var angle = Math.atan2(aimY - ball.y, aimX - ball.x);

    ball.vx = Math.cos(angle) * SM.SHOOT_POWER;
    ball.vy = Math.sin(angle) * SM.SHOOT_POWER;

    // Ensure ball launches cleanly outside player radius.
    var minDist = SM.PLAYER_R + SM.BALL_R + 1;
    if (d < minDist) {
      ball.x = p.x + Math.cos(angle) * minDist;
      ball.y = p.y + Math.sin(angle) * minDist;
    }

    p.facing = angle;
    p.cooldown = SM.TOUCH_COOLDOWN * 1.5;
    recordTouch(state, p);
    state.events.push({ type: "shoot", team: p.team, x: ball.x, y: ball.y });
  }

  function handlePlayerBallContacts(state) {
    var ball = state.ball;
    var players = state.players;
    var contactDist = SM.PLAYER_R + SM.BALL_R;
    var contactDistSq = contactDist * contactDist;

    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      var dx = ball.x - p.x;
      var dy = ball.y - p.y;
      var d2 = dx * dx + dy * dy;
      if (d2 >= contactDistSq) continue;

      var d = Math.sqrt(d2);
      var nx = d > 0.001 ? dx / d : Math.cos(p.facing);
      var ny = d > 0.001 ? dy / d : Math.sin(p.facing);

      // Push ball cleanly outside the player's body.
      ball.x = p.x + nx * (contactDist + 0.5);
      ball.y = p.y + ny * (contactDist + 0.5);

      if (p.cooldown > 0) continue;

      if (p.role === "gk") {
        // Goalkeepers clear the ball forward away from their own goal.
        var dir = SM.TEAMS[p.team].attackDir;
        var spread = (state.rng() - 0.5) * 0.7;
        var clearAngle = (dir > 0 ? 0 : Math.PI) + spread;
        var clearSpeed = SM.SHOOT_POWER * 0.72;
        ball.vx = Math.cos(clearAngle) * clearSpeed;
        ball.vy = Math.sin(clearAngle) * clearSpeed;
        p.facing = clearAngle;
        p.cooldown = SM.TOUCH_COOLDOWN * 1.6;
        recordTouch(state, p);
        state.events.push({ type: "kick", team: p.team, role: "gk", x: ball.x, y: ball.y });
      } else if (p.team === 1 && ball.x < P.cx - 90) {
        // Comets AI shoots toward the Turtles' goal when in attacking range.
        var targetY = P.cy + (state.rng() - 0.5) * (SM.GOAL_H * 0.76);
        var shotAngle = Math.atan2(targetY - ball.y, P.left - ball.x);
        var aiShotPower = SM.SHOOT_POWER * 0.88;
        ball.vx = Math.cos(shotAngle) * aiShotPower;
        ball.vy = Math.sin(shotAngle) * aiShotPower;
        p.facing = shotAngle;
        p.cooldown = SM.TOUCH_COOLDOWN * 1.8;
        recordTouch(state, p);
        state.events.push({ type: "shoot", team: p.team, x: ball.x, y: ball.y });
      } else {
        // Standard dribble: small kick in the player's facing direction.
        var kickAngle = p.facing;
        if (p.team === 1) {
          // Keep Comets AI dribbling generally toward the Turtles' goal with slight seeded spread.
          if (Math.cos(kickAngle) > 0.15) {
            kickAngle = Math.atan2(P.cy - ball.y, P.left - ball.x);
            p.facing = kickAngle;
          }
          kickAngle += (state.rng() - 0.5) * 0.16;
        } else if (p !== state.controlledPlayer) {
          // Non-controlled Turtles teammates nudge forward cleanly with slight seeded spread.
          kickAngle += (state.rng() - 0.5) * 0.12;
        }
        ball.vx = Math.cos(kickAngle) * SM.DRIBBLE_KICK;
        ball.vy = Math.sin(kickAngle) * SM.DRIBBLE_KICK;
        p.cooldown = SM.TOUCH_COOLDOWN;
        recordTouch(state, p);
        state.events.push({ type: "kick", team: p.team, role: p.role, x: ball.x, y: ball.y });
      }
    }
  }

  function bounceOffPost(state, px, py) {
    var ball = state.ball;
    var minDist = SM.BALL_R + POST_R;
    var dx = ball.x - px;
    var dy = ball.y - py;
    var d2 = dx * dx + dy * dy;
    if (d2 >= minDist * minDist) return;

    var d = Math.sqrt(d2);
    var nx = d > 0.001 ? dx / d : 1;
    var ny = d > 0.001 ? dy / d : 0;

    ball.x = px + nx * minDist;
    ball.y = py + ny * minDist;

    var vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + SM.WALL_RESTITUTION) * vn * nx;
      ball.vy -= (1 + SM.WALL_RESTITUTION) * vn * ny;
      state.events.push({ type: "bounce", post: true, x: px, y: py });
    }
  }

  function buildLastScorer(state, scoringTeam) {
    var last = state.ball.lastTouchPlayer;
    var ownGoal = false;
    var scorer = null;

    if (last && last.team === scoringTeam) {
      scorer = last;
    } else if (state.lastTouchByTeam[scoringTeam]) {
      scorer = state.lastTouchByTeam[scoringTeam];
      ownGoal = Boolean(last && last.team !== scoringTeam);
    } else {
      // Fallback to scoring team's striker if ball entered without prior touch.
      scorer = state.teams[scoringTeam][5];
      ownGoal = Boolean(last && last.team !== scoringTeam);
    }

    return {
      team: scoringTeam,
      playerId: scorer.id,
      number: scorer.number,
      name: scorer.name,
      role: scorer.role,
      ownGoal: ownGoal
    };
  }

  function stepBallPhysics(state, dt, allowGoal) {
    var ball = state.ball;
    var r = SM.BALL_R;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    var damp = Math.pow(SM.BALL_FRICTION, dt);
    ball.vx *= damp;
    ball.vy *= damp;

    var speed = Math.hypot(ball.vx, ball.vy);
    if (speed < SM.BALL_STOP_SPEED) {
      ball.vx = 0;
      ball.vy = 0;
      speed = 0;
    } else {
      ball.spin += (speed * dt) / r;
    }

    // Bounce off the four goalposts so shots near the corner behave crisply.
    bounceOffPost(state, P.left, G.top);
    bounceOffPost(state, P.left, G.bottom);
    bounceOffPost(state, P.right, G.top);
    bounceOffPost(state, P.right, G.bottom);

    // Top and bottom pitch touchlines.
    if (ball.y - r < P.top) {
      ball.y = P.top + r;
      ball.vy = Math.abs(ball.vy) * SM.WALL_RESTITUTION;
      state.events.push({ type: "bounce", x: ball.x, y: P.top });
    } else if (ball.y + r > P.bottom) {
      ball.y = P.bottom - r;
      ball.vy = -Math.abs(ball.vy) * SM.WALL_RESTITUTION;
      state.events.push({ type: "bounce", x: ball.x, y: P.bottom });
    }

    var inMouth = (ball.y >= G.top && ball.y <= G.bottom);

    if (!inMouth) {
      // Outside the goal mouth: bounce off the left and right endlines.
      if (ball.x - r < P.left) {
        ball.x = P.left + r;
        ball.vx = Math.abs(ball.vx) * SM.WALL_RESTITUTION;
        state.events.push({ type: "bounce", x: P.left, y: ball.y });
      } else if (ball.x + r > P.right) {
        ball.x = P.right - r;
        ball.vx = -Math.abs(ball.vx) * SM.WALL_RESTITUTION;
        state.events.push({ type: "bounce", x: P.right, y: ball.y });
      }
      return;
    }

    // Inside the goal mouth: confine ball inside the net box if it enters deeply.
    if (ball.x < P.left || ball.x > P.right) {
      if (ball.y - r < G.top) {
        ball.y = G.top + r;
        ball.vy = Math.abs(ball.vy) * 0.35;
      } else if (ball.y + r > G.bottom) {
        ball.y = G.bottom - r;
        ball.vy = -Math.abs(ball.vy) * 0.35;
      }

      if (ball.x - r < P.left - SM.GOAL_DEPTH) {
        ball.x = P.left - SM.GOAL_DEPTH + r;
        ball.vx = Math.abs(ball.vx) * 0.3;
      } else if (ball.x + r > P.right + SM.GOAL_DEPTH) {
        ball.x = P.right + SM.GOAL_DEPTH - r;
        ball.vx = -Math.abs(ball.vx) * 0.3;
      }
    }

    if (!allowGoal) return;

    // Goal detection when ball crosses a goal line inside the mouth.
    if (ball.x < P.left - r * 0.5) {
      // Ball crossed left goal line -> Coral Comets (team 1) score!
      state.scores[1] += 1;
      state.concedingTeam = 0;
      state.phase = "goal";
      state.goalTimer = SM.GOAL_CELEBRATE_SEC;
      state.lastScorer = buildLastScorer(state, 1);
      state.events.push({ type: "goal", team: 1, scorer: state.lastScorer });
    } else if (ball.x > P.right + r * 0.5) {
      // Ball crossed right goal line -> Teal Turtles (team 0) score!
      state.scores[0] += 1;
      state.concedingTeam = 1;
      state.phase = "goal";
      state.goalTimer = SM.GOAL_CELEBRATE_SEC;
      state.lastScorer = buildLastScorer(state, 0);
      state.events.push({ type: "goal", team: 0, scorer: state.lastScorer });
    }
  }

  function stepSubtick(state, inp, dt) {
    state.elapsed += dt;

    if (state.phase === "fulltime") {
      return;
    }

    if (state.phase === "goal") {
      // Let the ball settle in the net during celebration; clock is paused.
      stepBallPhysics(state, dt, false);
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        resetKickoff(state, state.concedingTeam);
        state.events.push({ type: "kickoff", team: state.concedingTeam });
      }
      return;
    }

    // Phase: "play" — advance match clock.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = "fulltime";
      state.events.push({
        type: "fulltime",
        scores: [state.scores[0], state.scores[1]]
      });
      return;
    }

    // Decrement per-player touch cooldowns.
    for (var i = 0; i < state.players.length; i++) {
      if (state.players[i].cooldown > 0) {
        state.players[i].cooldown = Math.max(0, state.players[i].cooldown - dt);
      }
    }

    // Update both teams and resolve body collisions.
    updateTurtles(state, inp, dt);
    updateComets(state, dt);
    separatePlayers(state.players);

    // Handle controlled shot, player-ball dribbles, ball physics, and goals.
    handleControlledShot(state, inp);
    handlePlayerBallContacts(state);
    stepBallPhysics(state, dt, true);
  }

  function step(state, input, dt) {
    state.events.length = 0;
    if (!dt || dt <= 0) return state;

    var inp = readInputVector(input);
    var remaining = dt;

    while (remaining > 1e-9) {
      var slice = remaining > MAX_SUBSTEP ? MAX_SUBSTEP : remaining;
      stepSubtick(state, inp, slice);
      remaining -= slice;
      if (state.phase === "fulltime") break;
    }

    return state;
  }

  return {
    createState: createState,
    resetKickoff: resetKickoff,
    step: step
  };
})();
