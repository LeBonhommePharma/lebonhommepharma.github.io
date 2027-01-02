/* Live commit-rhythm view. Reads /entropy.json. No repository names. */
(function () {
  "use strict";

  var HOUR_MAX = Math.log2(24);
  var WEEKDAY_MAX = Math.log2(7);
  var WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = {
    data: null,
    mode: "year",
    index: 0,
    playing: false,
    timer: 0,
    shownHours: null,
    shownDays: null,
    raf: 0
  };

  function $(id) { return document.getElementById(id); }

  function shannon(counts) {
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    if (!total) return 0;
    var h = 0;
    for (var i = 0; i < counts.length; i++) {
      if (!counts[i]) continue;
      var p = counts[i] / total;
      h -= p * Math.log2(p);
    }
    return h;
  }

  function sum(counts) {
    return counts.reduce(function (a, b) { return a + b; }, 0);
  }

  function fmt(n, d) { return Number(n).toFixed(d); }

  function polar(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function wedgePath(cx, cy, r0, r1, a0, a1) {
    var p0 = polar(cx, cy, r1, a0);
    var p1 = polar(cx, cy, r1, a1);
    var p2 = polar(cx, cy, r0, a1);
    var p3 = polar(cx, cy, r0, a0);
    var large = (a1 - a0) > 180 ? 1 : 0;
    return "M" + p0[0].toFixed(2) + "," + p0[1].toFixed(2) +
      " A" + r1.toFixed(2) + "," + r1.toFixed(2) + " 0 " + large + " 1 " +
      p1[0].toFixed(2) + "," + p1[1].toFixed(2) +
      " L" + p2[0].toFixed(2) + "," + p2[1].toFixed(2) +
      " A" + r0.toFixed(2) + "," + r0.toFixed(2) + " 0 " + large + " 0 " +
      p3[0].toFixed(2) + "," + p3[1].toFixed(2) + " Z";
  }

  function currentSlice() {
    var data = state.data;
    if (state.mode === "year") {
      return {
        label: "Trailing 12 months",
        n: data.n,
        hour_bins: data.hour_bins,
        weekday_bins: data.weekday_bins,
        h_hour: data.h_hour,
        h_weekday: data.h_weekday
      };
    }
    var series = state.mode === "month" ? data.months : data.weeks;
    var point = series[state.index] || series[series.length - 1];
    var label = state.mode === "month"
      ? "Month " + point.month
      : "Week of " + point.week_start;
    return {
      label: label,
      n: point.n,
      hour_bins: point.hour_bins,
      weekday_bins: point.weekday_bins,
      h_hour: point.h_hour,
      h_weekday: point.h_weekday
    };
  }

  function setLive(text) {
    $("live").textContent = text;
  }

  function drawClock(hours, hHour) {
    var svg = $("clock");
    var peak = Math.max.apply(null, hours.concat([0]));
    var total = sum(hours);
    var cx = 160, cy = 160;
    var inner = 54;
    var html = "";
    html += '<circle cx="160" cy="160" r="148" fill="none" stroke="currentColor" stroke-opacity="0.18"/>';
    for (var hour = 0; hour < 24; hour++) {
      var raw = hours[hour] || 0;
      var count = Math.round(raw);
      var outer = 62 + (peak ? 74 * raw / peak : 0);
      var a0 = hour * 15 - 6.7;
      var a1 = hour * 15 + 6.7;
      var share = total ? (100 * count / total) : 0;
      var peakClass = count && count === peak ? " peak" : "";
      html += '<path class="wedge' + peakClass + '" tabindex="0" role="img" ' +
        'data-hour="' + hour + '" data-count="' + count + '" data-share="' + share.toFixed(1) + '" ' +
        'aria-label="' + String(hour).padStart(2, "0") + ':00, ' + count + ' commits, ' + share.toFixed(1) + ' percent" ' +
        'd="' + wedgePath(cx, cy, inner + 4, outer, a0, a1) + '" fill="' +
        (peakClass ? "var(--tangerine)" : "var(--violet)") + '" fill-opacity="0.88"/>';
    }
    html += '<circle cx="160" cy="160" r="' + inner + '" fill="var(--bg)" stroke="currentColor" stroke-opacity="0.28"/>';
    [[0, "00"], [6, "06"], [12, "12"], [18, "18"]].forEach(function (pair) {
      var p = polar(cx, cy, 142, pair[0] * 15);
      html += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 4).toFixed(1) +
        '" text-anchor="middle" fill="var(--fg-muted)" font-size="12" font-family="var(--font-mono)">' +
        pair[1] + "</text>";
    });
    var centre = hHour == null ? "n/a" : fmt(hHour, 3);
    html += '<text x="160" y="156" text-anchor="middle" fill="var(--violet-fg)" font-size="18" font-weight="700" font-family="var(--font-mono)">' +
      centre + "</text>";
    html += '<text x="160" y="174" text-anchor="middle" fill="var(--fg-muted)" font-size="12" font-family="var(--font-mono)">bits</text>';
    svg.setAttribute("aria-label", "Radial clock of commits by hour of day. Hour entropy " +
      (hHour == null ? "unavailable" : centre + " bits") + ".");
    svg.innerHTML = html;
  }

  function drawBars(days) {
    var peak = Math.max.apply(null, days.concat([1]));
    var total = sum(days);
    var root = $("bars");
    root.innerHTML = WEEKDAYS.map(function (name, i) {
      var raw = days[i] || 0;
      var count = Math.round(raw);
      var pct = peak ? (100 * raw / peak) : 0;
      var share = total ? (100 * raw / total) : 0;
      return '<div class="bar-row"><span>' + name + '</span><span class="track"><i style="width:' +
        pct.toFixed(1) + '%"></i></span><span>' + count + " · " + share.toFixed(0) + "%</span></div>";
    }).join("");
  }

  function drawChart() {
    var data = state.data;
    var svg = $("chart");
    var weeks = data.weeks;
    var months = data.months;
    var w = 920, h = 240, x0 = 48, y0 = 18, cw = 850, ch = 180;
    var maxH = HOUR_MAX;
    function yOf(v) { return y0 + ch - (v / maxH) * ch; }
    function dayValue(iso) {
      var parts = String(iso).slice(0, 10).split("-");
      return Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2] || 1));
    }
    var t0 = dayValue(data.window.start);
    var t1 = dayValue(data.window.end);
    function xOf(iso) {
      var span = Math.max(t1 - t0, 1);
      var t = Math.min(Math.max(dayValue(iso), t0), t1);
      return x0 + cw * (t - t0) / span;
    }
    function monthDate(month) {
      var start = month + "-01";
      var windowStart = String(data.window.start).slice(0, 10);
      var windowEnd = String(data.window.end).slice(0, 10);
      if (start < windowStart) return windowStart;
      if (start > windowEnd) return windowEnd;
      return start;
    }
    var html = "";
    html += '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="transparent"/>';
    html += '<line x1="' + x0 + '" y1="' + yOf(maxH) + '" x2="' + (x0 + cw) + '" y2="' + yOf(maxH) +
      '" stroke="var(--magnesium)" stroke-dasharray="4 5" stroke-opacity="0.8"/>';
    html += '<text x="' + (x0 + cw) + '" y="' + (yOf(maxH) + 14) +
      '" text-anchor="end" fill="var(--magnesium-fg)" font-size="12" font-family="var(--font-mono)">max ' +
      fmt(maxH, 3) + " bits</text>";

    function line(series, key) {
      var d = "";
      var drawing = false;
      series.forEach(function (point) {
        if (point.h_hour == null) { drawing = false; return; }
        var x = xOf(point.week_start);
        var y = yOf(point.h_hour);
        d += (drawing ? " L" : " M") + x.toFixed(1) + "," + y.toFixed(1);
        drawing = true;
      });
      return d;
    }

    html += '<path d="' + line(weeks) + '" fill="none" stroke="var(--violet)" stroke-width="2.2" stroke-linejoin="round"/>';

    months.forEach(function (point, i) {
      if (point.h_hour == null) return;
      var x = xOf(monthDate(point.month));
      var y = yOf(point.h_hour);
      html += '<circle class="month-dot" tabindex="0" data-kind="month" data-index="' + i +
        '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) +
        '" r="4.5" fill="var(--mint)" aria-label="Month ' + point.month + ", " +
        fmt(point.h_hour, 3) + ' bits"/>';
    });

    weeks.forEach(function (point, i) {
      var x = xOf(point.week_start);
      var y = point.h_hour == null ? y0 + ch : yOf(point.h_hour);
      var prevEmpty = i === 0 || weeks[i - 1].h_hour == null;
      var nextEmpty = i === weeks.length - 1 || weeks[i + 1].h_hour == null;
      if (point.h_hour != null && prevEmpty && nextEmpty) {
        html += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) +
          '" r="3.2" fill="var(--violet)"/>';
      }
      html += '<circle class="week-hit" tabindex="0" data-kind="week" data-index="' + i +
        '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) +
        '" r="7" fill="transparent" aria-label="Week of ' + point.week_start + ", " +
        (point.h_hour == null ? "no commits" : fmt(point.h_hour, 3) + " bits") + '"/>';
    });

    if (state.mode === "week") {
      var mark = weeks[state.index];
      if (mark) {
        var mx = xOf(mark.week_start);
        html += '<line x1="' + mx.toFixed(1) + '" y1="' + y0 + '" x2="' + mx.toFixed(1) +
          '" y2="' + (y0 + ch) + '" stroke="var(--tangerine)" stroke-opacity="0.7"/>';
      }
    }

    html += '<text x="' + x0 + '" y="' + (h - 8) + '" fill="var(--fg-muted)" font-size="12" font-family="var(--font-mono)">' +
      String(data.window.start).slice(0, 10) + "</text>";
    html += '<text x="' + (x0 + cw) + '" y="' + (h - 8) +
      '" text-anchor="end" fill="var(--fg-muted)" font-size="12" font-family="var(--font-mono)">' +
      String(data.window.end).slice(0, 10) + "</text>";
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML = html;
  }

  function fillTable(slice) {
    var total = slice.n || 0;
    $("hour-table").innerHTML = slice.hour_bins.map(function (count, hour) {
      var share = total ? (100 * count / total) : 0;
      return "<tr><td>" + String(hour).padStart(2, "0") + ":00</td><td>" + count +
        "</td><td>" + share.toFixed(1) + "%</td></tr>";
    }).join("");
  }

  function paint(slice, hours, days) {
    var hHour = slice.n ? shannon(hours) : null;
    var hDay = slice.n ? shannon(days) : null;
    $("window-label").textContent = slice.label;
    $("n-commits").textContent = String(slice.n);
    $("h-hour").textContent = hHour == null ? "n/a" : fmt(hHour, 3);
    $("h-hour-pct").textContent = hHour == null ? "no commits in this window" :
      fmt(100 * hHour / HOUR_MAX, 1) + "% of " + fmt(HOUR_MAX, 3);
    $("h-weekday").textContent = hDay == null ? "n/a" : fmt(hDay, 3);
    $("h-weekday-pct").textContent = hDay == null ? "no commits in this window" :
      fmt(100 * hDay / WEEKDAY_MAX, 1) + "% of " + fmt(WEEKDAY_MAX, 3);
    drawClock(hours, hHour);
    drawBars(days);
    fillTable(slice);
    drawChart();
    setLive(slice.label + ". Hour entropy " + (hHour == null ? "unavailable" : fmt(hHour, 3) + " bits") + ".");
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function morphTo(slice) {
    var targetH = slice.hour_bins.slice();
    var targetD = slice.weekday_bins.slice();
    if (reduceMotion || !state.shownHours) {
      state.shownHours = targetH;
      state.shownDays = targetD;
      paint(slice, targetH, targetD);
      return;
    }
    var fromH = state.shownHours.slice();
    var fromD = state.shownDays.slice();
    var start = performance.now();
    cancelAnimationFrame(state.raf);
    function frame(now) {
      var t = Math.min(1, (now - start) / 320);
      var eased = 1 - Math.pow(1 - t, 3);
      var hours = fromH.map(function (v, i) { return lerp(v, targetH[i], eased); });
      var days = fromD.map(function (v, i) { return lerp(v, targetD[i], eased); });
      paint(slice, hours, days);
      if (t < 1) state.raf = requestAnimationFrame(frame);
      else {
        state.shownHours = targetH;
        state.shownDays = targetD;
      }
    }
    state.raf = requestAnimationFrame(frame);
  }

  function syncControls() {
    var data = state.data;
    $("mode-year").setAttribute("aria-pressed", state.mode === "year" ? "true" : "false");
    $("mode-month").setAttribute("aria-pressed", state.mode === "month" ? "true" : "false");
    $("mode-week").setAttribute("aria-pressed", state.mode === "week" ? "true" : "false");
    var slider = $("scrub");
    if (state.mode === "year") {
      slider.disabled = true;
      slider.min = 0;
      slider.max = 0;
      slider.value = 0;
      $("scrub-label").textContent = "Trailing 12 months";
    } else {
      var series = state.mode === "month" ? data.months : data.weeks;
      slider.disabled = false;
      slider.min = 0;
      slider.max = String(series.length - 1);
      slider.value = String(state.index);
      var point = series[state.index];
      $("scrub-label").textContent = state.mode === "month"
        ? "Month " + point.month
        : "Week of " + point.week_start;
      slider.setAttribute("aria-valuetext", $("scrub-label").textContent);
    }
    $("play").textContent = state.playing ? "Pause" : "Play";
    $("play").disabled = state.mode === "year";
  }

  function show() {
    syncControls();
    morphTo(currentSlice());
  }

  function setMode(mode) {
    stopPlay();
    state.mode = mode;
    if (mode === "month") state.index = state.data.months.length - 1;
    if (mode === "week") state.index = state.data.weeks.length - 1;
    show();
  }

  function stopPlay() {
    state.playing = false;
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = 0;
    }
  }

  function togglePlay() {
    if (state.mode === "year") return;
    if (state.playing) {
      stopPlay();
      syncControls();
      return;
    }
    state.playing = true;
    syncControls();
    var series = state.mode === "month" ? state.data.months : state.data.weeks;
    state.timer = setInterval(function () {
      state.index = (state.index + 1) % series.length;
      show();
    }, reduceMotion ? 1400 : 700);
  }

  function tip(el, text, evt) {
    var box = $("tip");
    box.hidden = false;
    box.textContent = text;
    var wrap = el.closest(".clock-wrap, .chart-wrap") || document.body;
    var rect = wrap.getBoundingClientRect();
    var x = (evt && evt.clientX ? evt.clientX : rect.left + 24) - rect.left + 12;
    var y = (evt && evt.clientY ? evt.clientY : rect.top + 24) - rect.top + 12;
    box.style.left = Math.max(8, x) + "px";
    box.style.top = Math.max(8, y) + "px";
  }

  function hideTip() { $("tip").hidden = true; $("chart-tip").hidden = true; }

  function bindTips() {
    $("clock").addEventListener("pointermove", function (evt) {
      var path = evt.target.closest(".wedge");
      if (!path) { $("tip").hidden = true; return; }
      var hour = path.getAttribute("data-hour");
      tip(path, String(hour).padStart(2, "0") + ":00 · " + path.getAttribute("data-count") +
        " commits · " + path.getAttribute("data-share") + "%", evt);
    });
    $("clock").addEventListener("pointerleave", function () { $("tip").hidden = true; });
    $("clock").addEventListener("focusin", function (evt) {
      var path = evt.target.closest(".wedge");
      if (!path) return;
      tip(path, path.getAttribute("aria-label"));
    });
    $("clock").addEventListener("focusout", function () { $("tip").hidden = true; });

    $("chart").addEventListener("pointermove", function (evt) {
      var node = evt.target.closest("[data-kind]");
      if (!node) { $("chart-tip").hidden = true; return; }
      var kind = node.getAttribute("data-kind");
      var i = Number(node.getAttribute("data-index"));
      var point = kind === "month" ? state.data.months[i] : state.data.weeks[i];
      var label = kind === "month" ? "Month " + point.month : "Week of " + point.week_start;
      var value = point.h_hour == null ? "no commits" : fmt(point.h_hour, 3) + " bits · " + point.n + " commits";
      var box = $("chart-tip");
      box.hidden = false;
      box.textContent = label + " · " + value;
      var wrap = $("chart").parentNode.getBoundingClientRect();
      box.style.left = Math.max(8, evt.clientX - wrap.left + 12) + "px";
      box.style.top = Math.max(8, evt.clientY - wrap.top + 12) + "px";
    });
    $("chart").addEventListener("pointerleave", function () { $("chart-tip").hidden = true; });
    $("chart").addEventListener("click", function (evt) {
      var node = evt.target.closest("[data-kind]");
      if (!node) return;
      state.mode = node.getAttribute("data-kind");
      state.index = Number(node.getAttribute("data-index"));
      stopPlay();
      show();
    });
    $("chart").addEventListener("keydown", function (evt) {
      if (evt.key !== "Enter" && evt.key !== " ") return;
      var node = evt.target.closest("[data-kind]");
      if (!node) return;
      evt.preventDefault();
      node.dispatchEvent(new Event("click", { bubbles: true }));
    });
  }

  function ready(data) {
    state.data = data;
    $("app").hidden = false;
    $("fallback").hidden = true;
    $("generated").textContent = data.generated_at.slice(0, 10);
    $("scope").textContent = data.scope === "public+private" ? "public and private repos" : "public repos";
    bindTips();
    $("mode-year").addEventListener("click", function () { setMode("year"); });
    $("mode-month").addEventListener("click", function () { setMode("month"); });
    $("mode-week").addEventListener("click", function () { setMode("week"); });
    $("scrub").addEventListener("input", function () {
      stopPlay();
      state.index = Number($("scrub").value);
      show();
    });
    $("play").addEventListener("click", togglePlay);
    show();
  }

  function fail() {
    $("fallback").hidden = false;
    $("app").hidden = true;
  }

  fetch("/entropy.json", { cache: "no-store" })
    .then(function (res) {
      if (!res.ok) throw new Error("json");
      return res.json();
    })
    .then(function (data) {
      if (!data.weeks || !data.months || !data.hour_bins) throw new Error("shape");
      ready(data);
    })
    .catch(fail);
})();
