/* Sunmeadow Cup — Scoreboard HUD, Goal Banner & Full-Time Overlay (Classic Global Script) */

SM.Hud = (function () {
  "use strict";

  var C = SM.COLORS;
  var FONT_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  var PANEL_W = 560;
  var PANEL_H = 330;
  var PANEL_X = (SM.W - PANEL_W) * 0.5;
  var PANEL_Y = Math.round(SM.PITCH.cy - PANEL_H * 0.5);

  var BTN_W = 264;
  var BTN_H = 48;
  var PLAY_AGAIN_BTN = {
    x: (SM.W - BTN_W) * 0.5,
    y: PANEL_Y + PANEL_H - BTN_H - 32,
    w: BTN_W,
    h: BTN_H
  };

  function fontSpec(weight, px) {
    return weight + " " + px + "px " + FONT_SANS;
  }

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

  function measureTrackedWidth(ctx, text, tracking) {
    var total = 0;
    for (var i = 0; i < text.length; i++) {
      total += ctx.measureText(text.charAt(i)).width;
      if (i < text.length - 1) total += tracking;
    }
    return total;
  }

  function drawTrackedText(ctx, text, x, y, tracking, align) {
    var total = measureTrackedWidth(ctx, text, tracking);
    var curX = x;
    if (align === "center") curX = x - total * 0.5;
    else if (align === "right") curX = x - total;

    ctx.textAlign = "left";
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      ctx.fillText(ch, curX, y);
      curX += ctx.measureText(ch).width + tracking;
    }
  }

  function drawTeamChip(ctx, x, y, w, h, team) {
    roundedRectPath(ctx, x, y, w, h, 4);
    ctx.fillStyle = team.shirt;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = team.shirtAccent;
    ctx.stroke();
  }

  function titleCaseTeam(teamIdx) {
    var team = SM.TEAMS[teamIdx] || SM.TEAMS[0];
    var words = team.name.toLowerCase().split(" ");
    for (var i = 0; i < words.length; i++) {
      if (words[i].length > 0) {
        words[i] = words[i].charAt(0).toUpperCase() + words[i].slice(1);
      }
    }
    return words.join(" ");
  }

  function formatClockParts(clockSec) {
    var clamped = Math.max(0, typeof clockSec === "number" ? clockSec : SM.MATCH_LEN);
    var total = Math.ceil(clamped);
    var mins = Math.floor(total / 60);
    var secs = total % 60;
    var mStr = (mins < 10 ? "0" : "") + mins;
    var sStr = (secs < 10 ? "0" : "") + secs;
    return [mStr.charAt(0), mStr.charAt(1), ":", sStr.charAt(0), sStr.charAt(1)];
  }

  function drawTabularClock(ctx, clockSec, rightEdgeX, cy) {
    var parts = formatClockParts(clockSec);
    var isUrgent = (typeof clockSec === "number" && clockSec < 10);
    var digitW = 19;
    var colonW = 10;
    var totalW = digitW * 4 + colonW;
    var padX = 14;
    var pillW = totalW + padX * 2;
    var pillH = 38;
    var pillX = rightEdgeX - pillW;
    var pillY = cy - pillH * 0.5;

    // Subtle inset pill behind the clock so digits read clearly.
    roundedRectPath(ctx, pillX, pillY, pillW, pillH, 8);
    ctx.fillStyle = isUrgent ? "rgba(127, 29, 29, 0.42)" : "rgba(7, 11, 20, 0.56)";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = isUrgent ? "rgba(239, 68, 68, 0.72)" : "rgba(148, 163, 184, 0.22)";
    ctx.stroke();

    // Fixed-width character slots guarantee true tabular alignment without horizontal jitter.
    ctx.font = fontSpec(800, 27);
    ctx.fillStyle = isUrgent ? "#ef4444" : "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    var curX = pillX + padX;
    for (var i = 0; i < parts.length; i++) {
      var ch = parts[i];
      var cellW = (ch === ":") ? colonW : digitW;
      var yOffset = (ch === ":") ? -1.5 : 1;
      ctx.fillText(ch, curX + cellW * 0.5, cy + yOffset);
      curX += cellW;
    }
  }

  function drawTopBar(ctx, state) {
    var hudH = SM.HUD_H;
    var cy = hudH * 0.5;
    var cx = SM.W * 0.5;
    var scores = (state && state.scores) ? state.scores : [0, 0];
    var clock = state ? state.clock : SM.MATCH_LEN;
    var t0 = SM.TEAMS[0];
    var t1 = SM.TEAMS[1];

    ctx.save();

    // Soft drop shadow cast by the scoreboard bar onto the stadium apron.
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(0, hudH, SM.W, 4);

    // Dark slate-navy top scoreboard bar.
    var barGrad = ctx.createLinearGradient(0, 0, 0, hudH);
    barGrad.addColorStop(0, "#172236");
    barGrad.addColorStop(1, "#0d1524");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, SM.W, hudH);

    // Crisp bottom divider line.
    ctx.fillStyle = "#283954";
    ctx.fillRect(0, hudH - 2, SM.W, 2);

    // Left: small gold accent bar + letterspaced "SUNMEADOW CUP" title.
    roundedRectPath(ctx, 20, cy - 9, 3.5, 18, 2);
    ctx.fillStyle = C.gold;
    ctx.fill();

    ctx.font = fontSpec(800, 13);
    ctx.fillStyle = C.gold;
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, "SUNMEADOW CUP", 32, cy + 0.5, 2.8, "left");

    // Centre: scoreboard plate + team colour chips + short names + large bold white score.
    var plateW = 356;
    var plateH = 40;
    roundedRectPath(ctx, cx - plateW * 0.5, cy - plateH * 0.5, plateW, plateH, 9);
    ctx.fillStyle = "rgba(7, 11, 20, 0.58)";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.20)";
    ctx.stroke();

    // Centre em-dash separator.
    ctx.font = fontSpec(700, 22);
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("\u2014", cx, cy);

    // Large bold white score numerals.
    ctx.font = fontSpec(800, 30);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(String(scores[0]), cx - 22, cy + 1);
    ctx.textAlign = "left";
    ctx.fillText(String(scores[1]), cx + 22, cy + 1);

    // Team short names ("TEA" and "COR").
    ctx.font = fontSpec(800, 18);
    ctx.fillStyle = "#e2e8f0";

    var leftNameRightX = cx - 72;
    ctx.textAlign = "right";
    ctx.fillText(t0.short, leftNameRightX, cy + 0.5);
    var leftNameW = ctx.measureText(t0.short).width;

    var rightNameLeftX = cx + 72;
    ctx.textAlign = "left";
    ctx.fillText(t1.short, rightNameLeftX, cy + 0.5);
    var rightNameW = ctx.measureText(t1.short).width;

    // Colour chips beside each team short name.
    var chipW = 14;
    var chipH = 22;
    var chipGap = 10;
    drawTeamChip(ctx, leftNameRightX - leftNameW - chipGap - chipW, cy - chipH * 0.5, chipW, chipH, t0);
    drawTeamChip(ctx, rightNameLeftX + rightNameW + chipGap, cy - chipH * 0.5, chipW, chipH, t1);

    // Right: big tabular MM:SS clock turning red under 10 seconds.
    drawTabularClock(ctx, clock, SM.W - 22, cy);

    ctx.restore();
  }

  function resolveScoringTeam(state) {
    if (state && state.lastScorer && typeof state.lastScorer.team === "number") {
      return state.lastScorer.team;
    }
    if (state && typeof state.concedingTeam === "number") {
      return state.concedingTeam === 0 ? 1 : 0;
    }
    return 0;
  }

  function drawGoalBanner(ctx, state) {
    var teamIdx = resolveScoringTeam(state);
    var team = SM.TEAMS[teamIdx] || SM.TEAMS[0];
    var teamDisplay = titleCaseTeam(teamIdx);
    var cy = SM.PITCH.cy;
    var bandH = 160;
    var bandTop = cy - bandH * 0.5;
    var cx = SM.W * 0.5;

    ctx.save();

    // Full-width translucent dark band across the middle of the playfield.
    ctx.fillStyle = "rgba(10, 16, 29, 0.84)";
    ctx.fillRect(0, bandTop, SM.W, bandH);

    // Crisp horizontal rails in the scoring team's colour.
    ctx.fillStyle = team.shirt;
    ctx.fillRect(0, bandTop, SM.W, 4);
    ctx.fillRect(0, bandTop + bandH - 4, SM.W, 4);

    // Subtle inner highlight line.
    ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
    ctx.fillRect(0, bandTop + 4, SM.W, 1);
    ctx.fillRect(0, bandTop + bandH - 5, SM.W, 1);

    // Huge bold "GOAL!" headline in the scoring team's colour.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = fontSpec(900, 74);

    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillText("GOAL!", cx, cy - 16);

    ctx.fillStyle = team.shirt;
    ctx.fillText("GOAL!", cx, cy - 20);

    // Subtle bright outline on "GOAL!" for extra punch against the dark band.
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = team.shirtAccent;
    ctx.strokeText("GOAL!", cx, cy - 20);

    // Scorer line beneath.
    ctx.font = fontSpec(700, 24);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(teamDisplay + " find the net!", cx, cy + 42);

    ctx.restore();
  }

  function drawFullTimePanel(ctx, state) {
    var scores = (state && state.scores) ? state.scores : [0, 0];
    var s0 = scores[0];
    var s1 = scores[1];
    var t0 = SM.TEAMS[0];
    var t1 = SM.TEAMS[1];
    var cx = SM.W * 0.5;

    ctx.save();

    // Soft dark scrim over the pitch behind the result panel.
    ctx.fillStyle = "rgba(6, 12, 22, 0.56)";
    ctx.fillRect(0, SM.HUD_H, SM.W, SM.H - SM.HUD_H);

    // Panel shadow.
    roundedRectPath(ctx, PANEL_X, PANEL_Y + 8, PANEL_W, PANEL_H, 18);
    ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
    ctx.fill();

    // Rounded dark slate-navy panel with gold border.
    roundedRectPath(ctx, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 18);
    var panelGrad = ctx.createLinearGradient(0, PANEL_Y, 0, PANEL_Y + PANEL_H);
    panelGrad.addColorStop(0, "#162338");
    panelGrad.addColorStop(1, "#0b1322");
    ctx.fillStyle = panelGrad;
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = C.gold;
    ctx.stroke();

    // Subtle inner gold hairline frame.
    roundedRectPath(ctx, PANEL_X + 7, PANEL_Y + 7, PANEL_W - 14, PANEL_H - 14, 13);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(251, 191, 36, 0.24)";
    ctx.stroke();

    // "FULL TIME" letterspaced gold header.
    ctx.font = fontSpec(800, 22);
    ctx.fillStyle = C.gold;
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, "FULL TIME", cx, PANEL_Y + 46, 4.5, "center");

    // Short decorative gold divider.
    ctx.fillStyle = "rgba(251, 191, 36, 0.45)";
    ctx.fillRect(cx - 56, PANEL_Y + 68, 112, 2);

    // Final score in very large white numerals flanked by team chips and short labels.
    var scoreY = PANEL_Y + 138;

    ctx.font = fontSpec(700, 44);
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "center";
    ctx.fillText("\u2014", cx, scoreY - 2);

    ctx.font = fontSpec(900, 74);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(String(s0), cx - 34, scoreY + 2);
    ctx.textAlign = "left";
    ctx.fillText(String(s1), cx + 34, scoreY + 2);

    // Team short names & colour chips beside the big numerals.
    ctx.font = fontSpec(800, 18);
    ctx.fillStyle = "#cbd5e1";

    ctx.textAlign = "right";
    ctx.fillText(t0.short, cx - 146, scoreY + 1);
    var t0W = ctx.measureText(t0.short).width;
    drawTeamChip(ctx, cx - 146 - t0W - 26, scoreY - 12, 16, 24, t0);

    ctx.textAlign = "left";
    ctx.fillText(t1.short, cx + 146, scoreY + 1);
    var t1W = ctx.measureText(t1.short).width;
    drawTeamChip(ctx, cx + 146 + t1W + 10, scoreY - 12, 16, 24, t1);

    // Winner / draw line.
    var resultText;
    var resultColor;
    if (s0 > s1) {
      resultText = titleCaseTeam(0) + " win the Sunmeadow Cup!";
      resultColor = t0.shirtAccent;
    } else if (s1 > s0) {
      resultText = titleCaseTeam(1) + " win the Sunmeadow Cup!";
      resultColor = t1.shirtAccent;
    } else {
      resultText = "It's a draw \u2014 Honours even!";
      resultColor = "#fde68a";
    }

    ctx.font = fontSpec(700, 22);
    ctx.fillStyle = resultColor;
    ctx.textAlign = "center";
    ctx.fillText(resultText, cx, PANEL_Y + 212);

    // Pill button: "Click to play again".
    var bx = PLAY_AGAIN_BTN.x;
    var by = PLAY_AGAIN_BTN.y;
    var bw = PLAY_AGAIN_BTN.w;
    var bh = PLAY_AGAIN_BTN.h;

    roundedRectPath(ctx, bx, by + 3, bw, bh, bh * 0.5);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();

    roundedRectPath(ctx, bx, by, bw, bh, bh * 0.5);
    var btnGrad = ctx.createLinearGradient(0, by, 0, by + bh);
    btnGrad.addColorStop(0, "#fcd34d");
    btnGrad.addColorStop(1, "#f59e0b");
    ctx.fillStyle = btnGrad;
    ctx.fill();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fef3c7";
    ctx.stroke();

    ctx.font = fontSpec(800, 18);
    ctx.fillStyle = "#0b1322";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Click to play again", cx, by + bh * 0.5 + 0.5);

    ctx.restore();
  }

  function draw(ctx, state) {
    if (!ctx) return;

    drawTopBar(ctx, state);

    if (!state) return;
    if (state.phase === "goal") {
      drawGoalBanner(ctx, state);
    } else if (state.phase === "fulltime") {
      drawFullTimePanel(ctx, state);
    }
  }

  return {
    draw: draw,
    PLAY_AGAIN_BTN: PLAY_AGAIN_BTN
  };
})();
