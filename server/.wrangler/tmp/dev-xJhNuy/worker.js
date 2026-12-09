var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../src/mp/net/room.js
var PROTO = 1;
var MAX_PLAYERS = 4;
var GRACE_MS = 2e4;
var str = /* @__PURE__ */ __name((v, n) => typeof v === "string" ? v.slice(0, n) : "", "str");
var Room = class {
  static {
    __name(this, "Room");
  }
  /**
   * @param {{now?: () => number, max?: number, grace?: number}} [o]
   */
  constructor(o = {}) {
    this.now = o.now || (() => Date.now());
    this.max = o.max || MAX_PLAYERS;
    this.grace = o.grace || GRACE_MS;
    this.seats = /* @__PURE__ */ new Map();
    this.host = 0;
    this.state = null;
    this.nextId = 1;
    this.conns = 0;
  }
  /** nobody seated and nobody connected: the room can go */
  get empty() {
    return this.seats.size === 0 && this.conns === 0;
  }
  /** a connection: { send(obj), close() }; `seat` is set here */
  open(conn) {
    conn.seat = null;
    conn.open = true;
    this.conns++;
  }
  /** a message from a connection (already parsed) */
  message(conn, m) {
    if (!m || typeof m !== "object" || typeof m.t !== "string") return;
    if (m.t === "hello") {
      this.hello(conn, m);
      return;
    }
    const seat = conn.seat;
    if (!seat || seat.conn !== conn) return;
    switch (m.t) {
      case "ping":
        conn.send({ t: "pong", c: m.c, s: this.now() });
        return;
      case "bye":
        this.free(seat);
        conn.seat = null;
        conn.close();
        return;
      case "room": {
        if (seat.id !== this.host) return;
        const s = { ...m };
        delete s.from;
        delete s.to;
        this.state = s;
        this.others(seat, { ...s, from: seat.id });
        return;
      }
      case "welcome":
      case "join":
      case "away":
      case "leave":
      case "host":
      case "pong":
      case "full":
      case "old":
      case "taken":
      case "none":
        return;
      // the relay's own words: never from a player
      default: {
        const out = { ...m, from: seat.id };
        if (Number.isInteger(m.to)) {
          delete out.to;
          const s = this.seats.get(m.to);
          if (s && s.conn) s.conn.send(out);
        } else this.others(seat, out);
      }
    }
  }
  hello(conn, m) {
    if (m.v !== PROTO) {
      conn.send({ t: "old", v: PROTO });
      conn.close();
      return;
    }
    const tok = str(m.tok, 40);
    let seat = null;
    if (tok) {
      for (const s of this.seats.values()) if (s.tok === tok) {
        seat = s;
        break;
      }
    }
    if (!seat) {
      if (m.want === "new" && this.seats.size > 0) {
        conn.send({ t: "taken" });
        conn.close();
        return;
      }
      if (m.want === "join" && this.seats.size === 0) {
        conn.send({ t: "none" });
        conn.close();
        return;
      }
      if (this.seats.size >= this.max) {
        conn.send({ t: "full" });
        conn.close();
        return;
      }
      seat = { id: this.nextId++, tok, name: "", hero: "", conn: null, awayAt: 0 };
      this.seats.set(seat.id, seat);
      if (!this.host) this.host = seat.id;
    }
    if (seat.conn && seat.conn !== conn) {
      const old = seat.conn;
      old.seat = null;
      old.close();
    }
    if (conn.seat && conn.seat !== seat) this.free(conn.seat);
    seat.conn = conn;
    seat.awayAt = 0;
    seat.name = str(m.name, 16) || "Player " + seat.id;
    seat.hero = str(m.hero, 12);
    conn.seat = seat;
    conn.send({ t: "welcome", id: seat.id, host: this.host, players: this.list(), room: this.state, s: this.now() });
    this.others(seat, { t: "join", p: this.info(seat) });
  }
  /** the connection is gone (the seat waits for the player to come back) */
  close(conn) {
    if (conn.open) {
      conn.open = false;
      this.conns--;
    }
    const seat = conn.seat;
    conn.seat = null;
    if (!seat || seat.conn !== conn) return;
    seat.conn = null;
    seat.awayAt = this.now();
    this.others(seat, { t: "away", id: seat.id });
  }
  /** frees the seats of players who did not come back in time (call every second or so) */
  tick() {
    const now = this.now();
    for (const s of [...this.seats.values()]) if (!s.conn && now - s.awayAt > this.grace) this.free(s);
  }
  free(seat) {
    if (!this.seats.delete(seat.id)) return;
    this.others(seat, { t: "leave", id: seat.id });
    if (seat.id === this.host) {
      let next = 0;
      for (const s of this.seats.values()) if (s.conn && (!next || s.id < next)) next = s.id;
      if (!next) {
        for (const s of this.seats.values()) if (!next || s.id < next) next = s.id;
      }
      this.host = next;
      if (next) this.others(null, { t: "host", id: next });
    }
    if (!this.seats.size) {
      this.state = null;
      this.host = 0;
    }
  }
  info(s) {
    return { id: s.id, name: s.name, hero: s.hero, on: !!s.conn };
  }
  list() {
    return [...this.seats.values()].map((s) => this.info(s));
  }
  others(from, m) {
    for (const s of this.seats.values()) if (s !== from && s.conn) s.conn.send(m);
  }
};

// worker.mjs
var MAX_MSG = 1024 * 1024;
var RATE = 60;
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/health") {
      return new Response("The Climbway rooms: ok\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    const m = /^\/r\/(\d{4})$/.exec(url.pathname);
    if (!m) return new Response("not found\n", { status: 404 });
    if ((req.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return new Response("a WebSocket only\n", { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  }
};
var RoomDO = class {
  static {
    __name(this, "RoomDO");
  }
  constructor(state, env) {
    this.state = state;
    this.room = new Room();
    this.timer = null;
  }
  async fetch(req) {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const conn = {
      send: /* @__PURE__ */ __name((m) => {
        try {
          ws.send(JSON.stringify(m));
        } catch {
        }
      }, "send"),
      close: /* @__PURE__ */ __name(() => {
        try {
          ws.close(1e3, "bye");
        } catch {
        }
      }, "close")
    };
    this.room.open(conn);
    let sec = 0, n = 0;
    ws.addEventListener("message", (ev) => {
      if (typeof ev.data !== "string" || ev.data.length > MAX_MSG) return;
      const s = Math.floor(Date.now() / 1e3);
      if (s !== sec) {
        sec = s;
        n = 0;
      }
      if (++n > RATE) return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      this.room.message(conn, msg);
    });
    const gone = /* @__PURE__ */ __name(() => this.room.close(conn), "gone");
    ws.addEventListener("close", gone);
    ws.addEventListener("error", gone);
    if (!this.timer) {
      this.timer = setInterval(() => {
        this.room.tick();
        if (this.room.empty) {
          clearInterval(this.timer);
          this.timer = null;
        }
      }, 1e3);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
};

// ../../../../tmp/claude-0/-home-user/b631d89b-de26-5894-b37b-add94a6c6a2c/scratchpad/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/claude-0/-home-user/b631d89b-de26-5894-b37b-add94a6c6a2c/scratchpad/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-RcIT0W/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../../tmp/claude-0/-home-user/b631d89b-de26-5894-b37b-add94a6c6a2c/scratchpad/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-RcIT0W/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  RoomDO,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
