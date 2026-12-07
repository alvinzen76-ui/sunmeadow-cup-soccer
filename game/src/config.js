/* Sunmeadow Cup — Shared Configuration & Constants (Single Source of Truth) */

var SM = {
  // ---- Canvas & Layout ----
  W: 1280,
  H: 720,
  HUD_H: 56,

  // ---- Pitch Geometry ----
  PITCH: {
    left: 56,
    top: 88,
    right: 1224,
    bottom: 688,
    width: 1168,
    height: 600,
    cx: 640,
    cy: 388
  },

  // ---- Pitch Markings ----
  CENTER_CIRCLE_R: 78,
  PENALTY_W: 152,
  PENALTY_H: 296,
  GOAL_AREA_W: 64,
  GOAL_AREA_H: 184,

  // ---- Goal Geometry ----
  GOAL_H: 132,
  GOAL_DEPTH: 22,
  GOAL: {
    height: 132,
    depth: 22,
    top: 322,    // PITCH.cy - GOAL_H / 2
    bottom: 454  // PITCH.cy + GOAL_H / 2
  },

  // ---- Match Timing ----
  MATCH_LEN: 120,           // Seconds per match
  GOAL_CELEBRATE_SEC: 2.4,  // Goal celebration pause before kickoff reset
  CONTROL_SWITCH_SEC: 1.0,  // Re-evaluate nearest Turtles player interval

  // ---- Entity Radii ----
  PLAYER_R: 13,
  BALL_R: 8,

  // ---- Team Definitions (Index 0 = Player Team, Index 1 = AI Team) ----
  TEAMS: [
    {
      id: 0,
      key: "turtles",
      name: "TEAL TURTLES",
      short: "TEA",
      shirt: "#0ea5a4",
      shirtAccent: "#5eead4",
      shorts: "#0b3b3a",
      keeperShirt: "#facc15",
      homeSide: "left",
      attackDir: 1
    },
    {
      id: 1,
      key: "comets",
      name: "CORAL COMETS",
      short: "COR",
      shirt: "#ff6f61",
      shirtAccent: "#ffb4aa",
      shorts: "#571f1a",
      keeperShirt: "#60a5fa",
      homeSide: "right",
      attackDir: -1
    }
  ],

  // ---- Movement & Ball Physics ----
  WALK_SPEED: 150,          // Human player normal speed (px/s)
  SPRINT_SPEED: 225,        // Human player sprint speed (px/s)
  AI_SPEED: 138,            // Outfield AI movement speed (px/s)
  KEEPER_SPEED: 170,        // Goalkeeper tracking speed (px/s)
  BALL_FRICTION: 0.35,      // Velocity retained per second (exponential: v *= 0.35^dt)
  SHOOT_POWER: 560,         // Shot launch speed (px/s)
  DRIBBLE_KICK: 190,        // Dribble touch speed in facing direction (px/s)
  WALL_RESTITUTION: 0.72,   // Speed retained on pitch boundary bounce
  BALL_STOP_SPEED: 5,       // Clamp residual ball creep below this speed
  SHOOT_RANGE: 40,          // Max center-to-center distance for shooting
  TOUCH_COOLDOWN: 0.14,     // Seconds before same player re-triggers dribble kick

  // ---- Shared Visual Palette ----
  COLORS: {
    surround: "#114728",
    turfLight: "#2e8b47",
    turfDark: "#277d3e",
    line: "rgba(244, 252, 246, 0.88)",
    goalNet: "rgba(255, 255, 255, 0.22)",
    goalPost: "#f8fafc",
    hudBg: "#0a2216",
    hudBorder: "#1e4d34",
    gold: "#fbbf24",
    white: "#f8fafc"
  },

  // ---- Deterministic Seeded PRNG (Mulberry32) ----
  rng: function (seed) {
    var a = (seed === undefined ? 1 : seed) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
};
