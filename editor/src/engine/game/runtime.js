// PLATFORM 2D runtime: obyektlar, chizish va script API. Fizika C++ (WebAssembly) da.
(function () {
  var TYPES = { none: 0, solid: 1, dynamic: 2 };
  var STEP = 1 / 60;
  var bytes = Uint8Array.from(atob(window.__platformPhysics), function (c) {
    return c.charCodeAt(0);
  });
  var worlds = {};

  function createWorld(canvas, config) {
    var context = canvas.getContext("2d");
    var overlay = canvas.parentElement.querySelector("[data-platform-overlay]");
    var objects = [], images = {};
    var held = {}, fresh = {};
    var starts = [], updates = [], collisions = [];
    var touching = new Set();
    var physics = null, visible = false, restarting = false;
    var last = 0, rest = 0, time = 0, target = null;

    function image(name) {
      if (!name) return null;
      if (!images[name]) {
        images[name] = new Image();
        images[name].src = window.platform.asset(name);
      }
      return images[name];
    }

    function guard(fn, a, b) {
      try { fn(a, b); }
      catch (error) { console.error("O'yin scripti: " + (error && error.message || error)); }
    }

    function make(source) {
      var object = Object.assign({ vx: 0, vy: 0, grounded: false, visible: !source.hidden, direction: 1 }, source);
      object.alive = true;
      object.destroy = function () { object.alive = false; };
      return object;
    }

    var game = {
      width: config.width,
      height: config.height,
      find: function (name) {
        return objects.find(function (o) { return o.alive && o.name === name; }) || null;
      },
      findAll: function (name) {
        return objects.filter(function (o) { return o.alive && o.name === name; });
      },
      // Sahnadagi obyektdan nusxa: game.clone("tanga", 100, 200)
      clone: function (name, x, y) {
        var source = game.find(name) || config.objects.find(function (o) { return o.name === name; });
        if (!source) { console.error("Obyekt topilmadi: " + name); return null; }
        var copy = make(source);
        copy.id = String(Math.random());
        copy.x = x;
        copy.y = y;
        objects.push(copy);
        return copy;
      },
      key: function (code) { return !!held[code]; },
      pressed: function (code) { return !!fresh[code]; },
      start: function (fn) { starts.push(fn); if (objects.length) guard(fn); },
      update: function (fn) { updates.push(fn); },
      onCollide: function (first, second, fn) { collisions.push([first, second, fn]); },
      restart: function () { restarting = true; },
      camera: {
        x: 0,
        y: 0,
        follow: function (object) { target = object; },
      },
    };

    function reset() {
      objects = config.objects.map(make);
      touching = new Set();
      held = {};
      fresh = {};
      target = null;
      restarting = false;
      rest = 0;
      game.camera.x = game.camera.y = 0;
      starts.forEach(function (fn) { guard(fn); });
    }

    function collide() {
      var stride = physics.stride();
      var list = objects.filter(function (o) { return o.alive && o.kind !== "text"; })
        .slice(0, physics.capacity());
      var values = new Float32Array(physics.memory.buffer, physics.bodies(), list.length * stride);

      list.forEach(function (o, i) {
        values.set([TYPES[o.body] || 0, o.x, o.y, o.w, o.h, o.vx, o.vy, 0], i * stride);
      });
      var found = physics.step(list.length, STEP, config.gravity);

      list.forEach(function (o, i) {
        if (o.body !== "dynamic") return;
        var at = i * stride;
        o.x = values[at + 1];
        o.y = values[at + 2];
        o.vx = values[at + 5];
        o.vy = values[at + 6];
        o.grounded = values[at + 7] === 1;
        if (o.vx) o.direction = o.vx > 0 ? 1 : -1;
      });

      var pairs = new Int32Array(physics.memory.buffer, physics.pairs(), found * 2).slice();
      var now = new Set();
      for (var p = 0; p < found; ++p) {
        var a = list[pairs[p * 2]], b = list[pairs[p * 2 + 1]];
        var key = a.id + "|" + b.id;
        now.add(key);
        // onCollide faqat tegish boshlanganda chaqiriladi
        if (touching.has(key)) continue;
        collisions.forEach(function (entry) {
          if (!a.alive || !b.alive) return;
          if (a.name === entry[0] && b.name === entry[1]) guard(entry[2], a, b);
          else if (b.name === entry[0] && a.name === entry[1]) guard(entry[2], b, a);
        });
      }
      touching = now;
    }

    function update() {
      updates.forEach(function (fn) { guard(fn, STEP); });
      fresh = {};
      if (!restarting) collide();
      if (restarting) reset();
      else objects = objects.filter(function (o) { return o.alive; });
    }

    function drawObject(o) {
      context.globalAlpha = o.opacity === undefined ? 1 : o.opacity;
      if (o.kind === "text") {
        context.fillStyle = o.color;
        context.font = "bold " + Math.round(o.h * 0.6) + "px Arial";
        context.textBaseline = "middle";
        context.fillText(String(o.text), o.x, o.y + o.h / 2);
        return;
      }

      var picture = image(o.sprite);
      if (picture && picture.complete && picture.naturalWidth) {
        var frames = Math.max(1, o.frames | 0);
        var width = picture.naturalWidth / frames;
        var frame = o.body === "dynamic" && o.vx === 0 ? 0 : Math.floor(time * 10) % frames;
        context.save();
        context.translate(o.x + o.w / 2, o.y);
        if ((o.direction < 0) !== !!o.flipX) context.scale(-1, 1);
        context.drawImage(picture, frame * width, 0, width, picture.naturalHeight, -o.w / 2, 0, o.w, o.h);
        context.restore();
        return;
      }

      context.fillStyle = o.color;
      if (o.kind === "circle") {
        context.beginPath();
        context.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillRect(o.x, o.y, o.w, o.h);
      }
    }

    function draw() {
      var width = canvas.clientWidth, height = canvas.clientHeight;
      var ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }

      var viewW = config.viewWidth, viewH = config.viewHeight;
      var scale = Math.min(width / viewW, height / viewH) || 1;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.fillStyle = "#000";
      context.fillRect(0, 0, width, height);
      var left = (width - viewW * scale) / 2, top = (height - viewH * scale) / 2;
      context.translate(left, top);
      context.scale(scale, scale);
      // UI qatlami o'yin ekrani bilan birga kattalashadi
      if (overlay) {
        overlay.style.width = viewW + "px";
        overlay.style.height = viewH + "px";
        overlay.style.transform = "translate(" + left + "px," + top + "px) scale(" + scale + ")";
      }

      context.save();
      context.beginPath();
      context.rect(0, 0, viewW, viewH);
      context.clip();
      context.fillStyle = config.background;
      context.fillRect(0, 0, viewW, viewH);

      if (target) {
        game.camera.x = Math.max(0, Math.min(target.x + target.w / 2 - viewW / 2, config.width - viewW));
        game.camera.y = Math.max(0, Math.min(target.y + target.h / 2 - viewH / 2, config.height - viewH));
      }

      context.save();
      context.translate(-game.camera.x, -game.camera.y);
      objects.forEach(function (o) { if (o.visible && o.kind !== "text") drawObject(o); });
      context.restore();
      // Matnlar ekranda turadi, kamera bilan surilmaydi
      objects.forEach(function (o) { if (o.visible && o.kind === "text") drawObject(o); });
      context.restore();
    }

    function frame(now) {
      var shown = canvas.getClientRects().length > 0;
      if (shown && !visible) {
        reset();
        last = now;
        window.focus();
      }
      visible = shown;

      if (shown) {
        var passed = Math.min(0.1, Math.max(0, (now - last) / 1000));
        last = now;
        rest += passed;
        time += passed;
        while (rest >= STEP) {
          update();
          rest -= STEP;
        }
        draw();
      }
      requestAnimationFrame(frame);
    }

    window.addEventListener("keydown", function (event) {
      if (!visible || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      if (event.code === "Space" || event.code.indexOf("Arrow") === 0) event.preventDefault();
      if (!event.repeat) fresh[event.code] = true;
      held[event.code] = true;
    });
    window.addEventListener("keyup", function (event) { held[event.code] = false; });
    window.addEventListener("blur", function () { held = {}; });
    canvas.addEventListener("pointerdown", function () { window.focus(); });

    objects = config.objects.map(make);
    // Har sahnaga alohida xotira
    WebAssembly.instantiate(bytes, {})
      .then(function (module) {
        physics = module.instance.exports;
        requestAnimationFrame(frame);
      })
      .catch(function (error) { console.error("2D o'yin ishga tushmadi: " + error.message); });

    return game;
  }

  // Scriptlar o'z sahnasining "game" obyektini shu yerdan oladi
  window.__platformGame = function (id) { return worlds[id]; };

  document.querySelectorAll("canvas[data-platform-game]").forEach(function (canvas) {
    var id = canvas.getAttribute("data-platform-game");
    var config = window.__platformGames[id];
    if (config) worlds[id] = createWorld(canvas, config);
  });
})();
