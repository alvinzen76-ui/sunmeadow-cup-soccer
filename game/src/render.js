/* Sunmeadow Cup — Top-Down 2D Pitch, Ball & Player Renderer (Classic Global Script) */

SM.Render = (function () {
  "use strict";

  var P = SM.PITCH;
  var G = SM.GOAL;
  var C = SM.COLORS;
  var STRIPE_COUNT = 16;
  var CORNER_ARC_R = 16;
  var PENALTY_SPOT_OFFSET = 108;
  var PENALTY_ARC_R = 64;
  var POST_CAP_R = 4;
  var FONT_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  // Fictional stadium perimeter boards in alternating team-adjacent colours.
  var AD_BRANDS = [
    { name: "TEAL TEA CO.", bg: "#0c6b6d", accent: "#5eead4", text: "#f0fdfa" },
    { name: "CORAL COLA",   bg: "#b8453d", accent: "#ffb4aa", text: "#fff5f5" },
    { name: "SUNMEADOW",    bg: "#152a38", accent: "#fbbf24", text: "#fbbf24" },
    { name: "PIXEL BOOTS",  bg: "#0b5257", accent: "#5eead4", text: "#f8fafc" },
    { name: "MEADOW AIR",   bg: "#9a3b34", accent: "#ffb4aa", text: "#fff5f5" }
  ];

  // Three dim muted crowd dot colours that sit quietly on the dark apron.
  var CROWD_COLORS = [
    "#267a6c",
    "#8a5049",
    "#82764f"
  ];

  function roundedRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  }

  function drawCenteredTrackedText(ctx, text, cx, cy, tracking) {
    var total = 0;
    for (var i = 0; i < text.length; i++) {
      total += ctx.measureText(text.charAt(i)).width;
      if (i < text.length - 1) total += tracking;
    }
    var curX = cx - total * 0.5;
    ctx.textAlign = "left";
    for (var j = 0; j < text.length; j++) {
      var ch = text.charAt(j);
      ctx.fillText(ch, curX, cy);
      curX += ctx.measureText(ch).width + tracking;
    }
  }

  function drawEllipseFill(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function getPlayers(state) {
    if (!state) return [];
    if (state.players && state.players.length) return state.players;
    var list = [];
    if (state.teams) {
      for (var t = 0; t < state.teams.length; t++) {
        var squad = state.teams[t];
        if (!squad) continue;
        for (var i = 0; i < squad.length; i++) {
          list.push(squad[i]);
        }
      }
    }
    return list;
  }

  function isPlayerControlled(state, p) {
    if (!p || p.team !== 0) return false;
    if (p.isControlled) return true;
    if (state && state.controlledPlayer && state.controlledPlayer.id === p.id) return true;
    if (state && typeof state.controlledId === "number" && state.controlledId === p.id) return true;
    return false;
  }

  function drawPitchAndApron(ctx) {
    // Full-canvas deep stadium green apron.
    ctx.fillStyle = C.surround;
    ctx.fillRect(0, 0, SM.W, SM.H);

    // Subtle darker grass apron border immediately framing the pitch touchlines.
    ctx.fillStyle = "rgba(5, 24, 13, 0.24)";
    ctx.fillRect(P.left - 8, P.top - 8, P.width + 16, P.height + 16);

    // Pitch turf with 16 symmetric alternating vertical mowing stripes (73px each).
    var stripeW = P.width / STRIPE_COUNT;
    for (var i = 0; i < STRIPE_COUNT; i++) {
      ctx.fillStyle = (i % 2 === 0) ? C.turfLight : C.turfDark;
      ctx.fillRect(P.left + i * stripeW, P.top, stripeW + 0.5, P.height);
    }

    // Gentle warm sunlit radial sheen across the meadow turf.
    var sunGlow = ctx.createRadialGradient(P.cx, P.cy - 20, 40, P.cx, P.cy, P.width * 0.62);
    sunGlow.addColorStop(0, "rgba(255, 248, 210, 0.07)");
    sunGlow.addColorStop(0.7, "rgba(255, 248, 210, 0.0)");
    sunGlow.addColorStop(1, "rgba(6, 26, 14, 0.10)");
    ctx.fillStyle = sunGlow;
    ctx.fillRect(P.left, P.top, P.width, P.height);
  }

  function drawCrowdDots(ctx) {
    ctx.save();

    // Sprinkle tiny deterministic spectator dots in the four dark apron corners
    // outside the pitch, goals, HUD bar, and advertising boards (pure integer arithmetic).
    for (var corner = 0; corner < 4; corner++) {
      var isRight = (corner === 1 || corner === 3);
      var isBottom = (corner === 2 || corner === 3);

      for (var col = 0; col < 4; col++) {
        var baseX = isRight ? (SM.W - 10 - col * 11) : (10 + col * 11);
        var maxRow = 20 - col * 3;

        for (var row = 0; row <= maxRow; row++) {
          var baseY = isBottom
            ? (SM.H - 10 - row * 10)
            : (SM.HUD_H + 10 + row * 10);

          // Deterministic integer hash for seat occupancy, jitter, radius, and colour.
          var h = ((corner + 1) * 977 + row * 131 + col * 313) & 0xffff;
          h = ((h ^ (h >> 5)) * 73 + row * 19 + col * 41) & 0xffff;

          // Leave natural empty pockets, thinning slightly toward the goal end.
          if ((h & 15) < 4) continue;
          if (row > maxRow - 3 && (h & 7) < 4) continue;

          var jx = (((h >> 4) & 7) - 3.5) * 0.65;
          var jy = (((h >> 7) & 7) - 3.5) * 0.65;
          var dotX = baseX + jx;
          var dotY = baseY + jy;
          var dotR = 1.8 + ((h >> 10) & 3) * 0.24;

          // Safety guard: never cross onto the pitch border or into the HUD bar.
          if (dotY <= SM.HUD_H + 4 || dotY >= SM.H - 4) continue;
          if (dotX >= P.left - 8 && dotX <= P.right + 8) continue;

          var colorIdx = ((h >> 3) + row + col) % CROWD_COLORS.length;
          ctx.fillStyle = CROWD_COLORS[colorIdx];
          ctx.beginPath();
          ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  function drawBoardRow(ctx, y, height, order, pitchIsBelow) {
    var count = order.length;
    var gap = 6;
    var totalW = P.width;
    var boardW = (totalW - gap * (count - 1)) / count;

    ctx.save();
    ctx.font = "800 10.5px " + FONT_SANS;
    ctx.textBaseline = "middle";

    for (var i = 0; i < count; i++) {
      var brand = AD_BRANDS[order[i]];
      var bx = P.left + i * (boardW + gap);

      // Soft cast shadow beneath the hoarding board.
      roundedRectPath(ctx, bx, y + 1.5, boardW, height, 3);
      ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
      ctx.fill();

      // Main hoarding panel fill.
      roundedRectPath(ctx, bx, y, boardW, height, 3);
      ctx.fillStyle = brand.bg;
      ctx.fill();

      // Subtle vertical sheen for crisp physical board depth.
      var grad = ctx.createLinearGradient(0, y, 0, y + height);
      grad.addColorStop(0, "rgba(255, 255, 255, 0.14)");
      grad.addColorStop(0.5, "rgba(255, 255, 255, 0.0)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0.22)");
      ctx.fillStyle = grad;
      ctx.fill();

      // Slim team-adjacent accent rail on the pitch-facing edge.
      ctx.save();
      roundedRectPath(ctx, bx, y, boardW, height, 3);
      ctx.clip();
      ctx.fillStyle = brand.accent;
      var railY = pitchIsBelow ? (y + height - 2.2) : y;
      ctx.fillRect(bx, railY, boardW, 2.2);
      ctx.restore();

      // Crisp dark outline framing the board.
      roundedRectPath(ctx, bx, y, boardW, height, 3);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(6, 18, 12, 0.72)";
      ctx.stroke();

      // Subtle flank pips bracketing the brand name.
      var pipY = y + height * 0.5;
      ctx.fillStyle = brand.accent;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(bx + 12, pipY, 1.8, 0, Math.PI * 2);
      ctx.arc(bx + boardW - 12, pipY, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Bold fictional brand lettering with subtle drop shadow for legibility.
      var textY = y + height * 0.5 + (pitchIsBelow ? -0.3 : 0.9);
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      drawCenteredTrackedText(ctx, brand.name, bx + boardW * 0.5, textY + 0.8, 1.3);
      ctx.fillStyle = brand.text;
      drawCenteredTrackedText(ctx, brand.name, bx + boardW * 0.5, textY, 1.3);
    }

    ctx.restore();
  }

  function drawAdBoards(ctx) {
    var boardH = 18;
    var topApronH = P.top - SM.HUD_H;
    var botApronH = SM.H - P.bottom;

    // Bottom apron row below the pitch touchline (leaves pitch rectangle clear).
    if (botApronH >= boardH + 8) {
      var botY = P.bottom + 8;
      drawBoardRow(ctx, botY, boardH, [4, 3, 2, 1, 0], false);
    }

    // Top apron row between the HUD bar (top 56 px) and the pitch.
    // Falls back to a thin gold trim line under the HUD bar if top apron is too thin.
    if (topApronH >= boardH + 10) {
      var topY = SM.HUD_H + 6;
      drawBoardRow(ctx, topY, boardH, [0, 1, 2, 3, 4], true);
    } else {
      ctx.save();
      ctx.fillStyle = C.gold;
      ctx.fillRect(0, SM.HUD_H, SM.W, 2);
      ctx.restore();
    }
  }

  function drawPitchMarkings(ctx) {
    ctx.save();
    ctx.strokeStyle = C.line;
    ctx.fillStyle = C.line;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "miter";

    // Outer pitch boundary rectangle.
    ctx.strokeRect(P.left, P.top, P.width, P.height);

    // Halfway line.
    ctx.beginPath();
    ctx.moveTo(P.cx, P.top);
    ctx.lineTo(P.cx, P.bottom);
    ctx.stroke();

    // Centre circle and centre spot.
    ctx.beginPath();
    ctx.arc(P.cx, P.cy, SM.CENTER_CIRCLE_R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(P.cx, P.cy, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Left and right penalty boxes.
    var penTop = P.cy - SM.PENALTY_H * 0.5;
    ctx.strokeRect(P.left, penTop, SM.PENALTY_W, SM.PENALTY_H);
    ctx.strokeRect(P.right - SM.PENALTY_W, penTop, SM.PENALTY_W, SM.PENALTY_H);

    // Left and right goal areas (6-yard boxes).
    var gaTop = P.cy - SM.GOAL_AREA_H * 0.5;
    ctx.strokeRect(P.left, gaTop, SM.GOAL_AREA_W, SM.GOAL_AREA_H);
    ctx.strokeRect(P.right - SM.GOAL_AREA_W, gaTop, SM.GOAL_AREA_W, SM.GOAL_AREA_H);

    // Left and right penalty spots.
    var leftSpotX = P.left + PENALTY_SPOT_OFFSET;
    var rightSpotX = P.right - PENALTY_SPOT_OFFSET;

    ctx.beginPath();
    ctx.arc(leftSpotX, P.cy, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(rightSpotX, P.cy, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Penalty D-arcs extending outside each penalty box.
    var dxBox = SM.PENALTY_W - PENALTY_SPOT_OFFSET;
    var arcSpan = Math.acos(dxBox / PENALTY_ARC_R);

    ctx.beginPath();
    ctx.arc(leftSpotX, P.cy, PENALTY_ARC_R, -arcSpan, arcSpan);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rightSpotX, P.cy, PENALTY_ARC_R, Math.PI - arcSpan, Math.PI + arcSpan);
    ctx.stroke();

    // Four corner arcs.
    ctx.beginPath();
    ctx.arc(P.left, P.top, CORNER_ARC_R, 0, Math.PI * 0.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(P.right, P.top, CORNER_ARC_R, Math.PI * 0.5, Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(P.right, P.bottom, CORNER_ARC_R, Math.PI, Math.PI * 1.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(P.left, P.bottom, CORNER_ARC_R, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawSingleGoal(ctx, x, y, w, h, isLeft) {
    ctx.save();

    // Slightly darker goal pocket backing so the net and frame stand out clearly.
    ctx.fillStyle = "rgba(6, 26, 15, 0.38)";
    ctx.fillRect(x, y, w, h);

    // Light net mesh pattern clipped inside the goal box.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.strokeStyle = "rgba(248, 250, 252, 0.32)";
    ctx.lineWidth = 1;

    var step = 9;
    ctx.beginPath();
    for (var gx = x + step; gx < x + w; gx += step) {
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
    }
    for (var gy = y + step; gy < y + h; gy += step) {
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
    }
    ctx.stroke();

    // Subtle diagonal tie lines in the back corners for net depth.
    ctx.strokeStyle = "rgba(248, 250, 252, 0.18)";
    ctx.beginPath();
    for (var d = -h; d < w + h; d += 14) {
      ctx.moveTo(x + d, y);
      ctx.lineTo(x + d + 20, y + h);
    }
    ctx.stroke();
    ctx.restore();

    // White goal frame around the three outer sides (back, top bar, bottom bar).
    ctx.strokeStyle = C.goalPost;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(x + w, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
    }
    ctx.stroke();

    // Crisp circular goalpost caps on the goal line.
    var postX = isLeft ? (x + w) : x;
    var postsY = [y, y + h];
    for (var i = 0; i < postsY.length; i++) {
      ctx.beginPath();
      ctx.arc(postX, postsY[i], POST_CAP_R, 0, Math.PI * 2);
      ctx.fillStyle = C.goalPost;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawGoals(ctx) {
    drawSingleGoal(ctx, P.left - G.depth, G.top, G.depth, G.height, true);
    drawSingleGoal(ctx, P.right, G.top, G.depth, G.height, false);
  }

  function drawDropShadows(ctx, ball, players) {
    ctx.save();

    // Ball soft drop shadow.
    if (ball) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
      drawEllipseFill(ctx, ball.x + 2, ball.y + 4, SM.BALL_R * 0.96, SM.BALL_R * 0.62);
    }

    // Player soft shadow ellipses.
    var r = SM.PLAYER_R;
    ctx.fillStyle = "rgba(0, 0, 0, 0.30)";
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      drawEllipseFill(ctx, p.x + 1.5, p.y + 4.5, r * 0.98, r * 0.62);
    }

    ctx.restore();
  }

  function drawSelectionRing(ctx, player, elapsed) {
    var r = SM.PLAYER_R;
    var pulse = Math.sin((elapsed || 0) * 6.0) * 0.9;
    var ringR = r + 5.5 + pulse;

    ctx.save();

    // Soft outer halo so the selection ring pops cleanly on grass and pitch lines.
    ctx.beginPath();
    ctx.arc(player.x, player.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.30)";
    ctx.lineWidth = 6;
    ctx.stroke();

    // Crisp bright yellow primary selection ring.
    ctx.beginPath();
    ctx.arc(player.x, player.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawSelectionMarker(ctx, player, elapsed) {
    var r = SM.PLAYER_R;
    var bob = Math.sin((elapsed || 0) * 6.0) * 1.4;
    var tipY = player.y - r - 7 + bob;
    var baseY = tipY - 8.5;
    var halfW = 6.2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(player.x, tipY);
    ctx.lineTo(player.x - halfW, baseY);
    ctx.lineTo(player.x + halfW, baseY);
    ctx.closePath();

    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  function tracePolygon(ctx, cx, cy, radius, sides, angleOffset) {
    ctx.beginPath();
    for (var i = 0; i < sides; i++) {
      var a = angleOffset + (i * Math.PI * 2) / sides;
      var px = cx + Math.cos(a) * radius;
      var py = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBall(ctx, ball) {
    if (!ball) return;
    var r = SM.BALL_R;
    var spin = (ball.spin || 0) * 0.45;

    ctx.save();
    ctx.translate(ball.x, ball.y);

    // Shaded bright white soccer ball sphere.
    var grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.12, 0, 0, r);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.72, "#f1f5f9");
    grad.addColorStop(1, "#cbd5e1");

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Dark pentagon patches clipped to the ball circumference.
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.3, 0, Math.PI * 2);
    ctx.clip();

    // Subtle panel seam lines connecting centre pentagon vertices to outer patches.
    ctx.strokeStyle = "rgba(30, 41, 59, 0.35)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (var s = 0; s < 5; s++) {
      var seamA = spin + (s * Math.PI * 2) / 5;
      ctx.moveTo(Math.cos(seamA) * (r * 0.36), Math.sin(seamA) * (r * 0.36));
      ctx.lineTo(Math.cos(seamA) * (r * 0.98), Math.sin(seamA) * (r * 0.98));
    }
    ctx.stroke();

    // Central dark pentagon patch.
    ctx.fillStyle = "#1e293b";
    tracePolygon(ctx, 0, 0, r * 0.39, 5, spin);
    ctx.fill();

    // Five outer dark pentagon patches around the perimeter.
    for (var k = 0; k < 5; k++) {
      var a = spin + (k * Math.PI * 2) / 5;
      var ox = Math.cos(a) * (r * 0.96);
      var oy = Math.sin(a) * (r * 0.96);
      tracePolygon(ctx, ox, oy, r * 0.36, 5, a + Math.PI);
      ctx.fill();
    }
    ctx.restore();

    // Crisp outer rim stroke so the ball stays unmistakable over white pitch lines.
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.78)";
    ctx.stroke();

    ctx.restore();
  }

  function drawPlayer(ctx, p) {
    var team = SM.TEAMS[p.team] || SM.TEAMS[0];
    var r = SM.PLAYER_R;
    var isKeeper = (p.role === "gk");
    var shirtColor = isKeeper ? C.gold : team.shirt;
    var accentColor = isKeeper ? "#fef08a" : team.shirtAccent;
    var shortsColor = team.shorts;
    var facing = typeof p.facing === "number" ? p.facing : 0;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Thin direction tick showing facing direction.
    var fx = Math.cos(facing);
    var fy = Math.sin(facing);
    var tickInner = r - 1.5;
    var tickOuter = r + 6.5;

    ctx.beginPath();
    ctx.moveTo(fx * tickInner, fy * tickInner);
    ctx.lineTo(fx * tickOuter, fy * tickOuter);
    ctx.lineCap = "round";
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = "rgba(10, 22, 18, 0.65)";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(fx * tickInner, fy * tickInner);
    ctx.lineTo(fx * tickOuter, fy * tickOuter);
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = "#f8fafc";
    ctx.stroke();

    // Body circle clipped for shirt + subtle upper highlight + lower-third shorts band.
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    // Shirt fill.
    ctx.fillStyle = shirtColor;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    // Subtle top jersey accent sheen so kits look crisp and sporty.
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(-r, -r, r * 2, r * 0.40);
    ctx.globalAlpha = 1;

    // Darker shorts band across the lower edge so the centred shirt number sits cleanly on the shirt.
    var shortsTop = r * 0.46;
    ctx.fillStyle = shortsColor;
    ctx.fillRect(-r, shortsTop, r * 2, r - shortsTop + 1);

    // Crisp waistband divider between shirt and shorts.
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(-r, shortsTop - 0.8, r * 2, 1.2);

    // For goalkeepers, add a subtle team-colour trim stripe below the waistband to tie team identity.
    if (isKeeper) {
      ctx.fillStyle = team.shirt;
      ctx.fillRect(-r, shortsTop + 0.4, r * 2, 1.8);
    }

    ctx.restore();

    // Crisp dark player body outline.
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "rgba(10, 22, 18, 0.82)";
    ctx.stroke();

    // Skin-tone head dot seated near the upper edge of the body circle, keeping the centred number clear.
    var headX = fx * 1.2;
    var headY = -8.4 + fy * 0.6;
    var headR = 3.4;

    ctx.beginPath();
    ctx.arc(headX, headY, headR, 0, Math.PI * 2);
    ctx.fillStyle = "#f3c69f";
    ctx.fill();
    ctx.lineWidth = 1.0;
    ctx.strokeStyle = "rgba(45, 25, 14, 0.68)";
    ctx.stroke();

    // Subtle warm crown highlight on the head dot.
    ctx.beginPath();
    ctx.arc(headX - 0.8, headY - 0.8, 1.0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 244, 232, 0.48)";
    ctx.fill();

    // Small bold white shirt number centred on the body circle, over the shirt colour and under nothing else.
    if (p.number !== undefined && p.number !== null) {
      var numText = String(p.number);
      ctx.font = "800 10px " + FONT_SANS;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "rgba(10, 22, 18, 0.72)";
      ctx.strokeText(numText, 0, 0.8);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(numText, 0, 0.8);
    }

    ctx.restore();
  }

  function draw(ctx, state) {
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, SM.W, SM.H);

    // (a) Stadium apron, corner crowd dots, perimeter ad boards, mowed pitch, markings, and goals.
    drawPitchAndApron(ctx);
    drawCrowdDots(ctx);
    drawAdBoards(ctx);
    drawPitchMarkings(ctx);
    drawGoals(ctx);

    var players = getPlayers(state);
    var ball = state ? state.ball : null;
    var elapsed = state ? state.elapsed : 0;

    // Identify controlled human Turtles player for selection ring + overhead marker.
    var controlled = null;
    for (var i = 0; i < players.length; i++) {
      if (isPlayerControlled(state, players[i])) {
        controlled = players[i];
        break;
      }
    }

    // (b) Ground drop shadows (plus controlled ground ring) then the soccer ball.
    drawDropShadows(ctx, ball, players);
    if (controlled) {
      drawSelectionRing(ctx, controlled, elapsed);
    }
    drawBall(ctx, ball);

    // (c) All players sorted softly by y so natural overlap reads cleanly, then overhead marker.
    var ordered = players.slice().sort(function (a, b) {
      return a.y !== b.y ? a.y - b.y : a.id - b.id;
    });
    for (var j = 0; j < ordered.length; j++) {
      drawPlayer(ctx, ordered[j]);
    }

    if (controlled) {
      drawSelectionMarker(ctx, controlled, elapsed);
    }

    ctx.restore();
  }

  return {
    draw: draw
  };
})();
