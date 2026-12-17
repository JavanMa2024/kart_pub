var KartUI = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// libraries/ui-kits/candidates/kartdrift-12/runtime/common.js
	function clamp(value, min, max) {
		if (!Number.isFinite(value)) return min;
		if (value < min) return min;
		if (value > max) return max;
		return value;
	}
	function finiteNumber(value, fallback) {
		return typeof value === "number" && Number.isFinite(value) ? value : fallback;
	}
	function createDisposer() {
		const tasks = [];
		let done = false;
		return {
			add(fn) {
				if (typeof fn !== "function") return;
				if (done) {
					fn();
					return;
				}
				tasks.push(fn);
			},
			listen(target, eventName, handler, options) {
				if (!target || typeof target.addEventListener !== "function") return;
				target.addEventListener(eventName, handler, options);
				this.add(() => target.removeEventListener(eventName, handler, options));
			},
			dispose() {
				if (done) return;
				done = true;
				for (let i = tasks.length - 1; i >= 0; i -= 1) try {
					tasks[i]();
				} catch (_err) {}
				tasks.length = 0;
			}
		};
	}
	function getFocusableElements(container) {
		if (!container) return [];
		return Array.from(container.querySelectorAll("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])")).filter((el) => {
			if (el.hidden) return false;
			if (el.getAttribute("aria-hidden") === "true") return false;
			return el.offsetParent !== null || el.getClientRects().length > 0;
		});
	}
	function createFocusTrap(container) {
		let active = false;
		let previousFocus = null;
		function onKeyDown(event) {
			if (!active || event.key !== "Tab") return;
			const focusables = getFocusableElements(container);
			if (focusables.length === 0) {
				event.preventDefault();
				return;
			}
			const first = focusables[0];
			const last = focusables[focusables.length - 1];
			const doc = container.ownerDocument;
			const current = doc ? doc.activeElement : null;
			if (event.shiftKey) {
				if (current === first || !container.contains(current)) {
					event.preventDefault();
					last.focus();
				}
			} else if (current === last || !container.contains(current)) {
				event.preventDefault();
				first.focus();
			}
		}
		return {
			activate(preferredTarget) {
				const doc = container.ownerDocument;
				if (!active) {
					previousFocus = doc && doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
					if (doc) doc.addEventListener("keydown", onKeyDown, true);
					active = true;
				}
				const target = preferredTarget && !preferredTarget.disabled ? preferredTarget : getFocusableElements(container)[0];
				if (target && typeof target.focus === "function") target.focus();
			},
			deactivate(fallbackTarget) {
				if (!active) return;
				active = false;
				const doc = container.ownerDocument;
				if (doc) doc.removeEventListener("keydown", onKeyDown, true);
				const restore = previousFocus && previousFocus.isConnected && !previousFocus.disabled ? previousFocus : fallbackTarget;
				previousFocus = null;
				if (restore && typeof restore.focus === "function") restore.focus();
			},
			isActive() {
				return active;
			},
			dispose() {
				if (active) {
					active = false;
					const doc = container.ownerDocument;
					if (doc) doc.removeEventListener("keydown", onKeyDown, true);
				}
				previousFocus = null;
			}
		};
	}
	// libraries/ui-kits/candidates/kartdrift-12/runtime/graphics.js
	const sizes = {
		rank: [310, 116],
		lap: [204, 60],
		item: [120, 114],
		map: [210, 180],
		speed: [320, 196],
		boost: [540, 100],
		fruit: [116, 112],
		bolt: [116, 112],
		shield: [116, 112],
		bottle: [116, 112],
		clock: [300, 90],
		lights: [300, 98]
	};
	function setup(canvas, w, h, dpr) {
		const scale = clamp(finiteNumber(dpr, 1), 1, 4);
		const width = Math.round(w * scale);
		const height = Math.round(h * scale);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		const c = canvas.getContext("2d");
		c.setTransform(width / w, 0, 0, height / h, 0, 0);
		c.clearRect(0, 0, w, h);
		c.lineJoin = "round";
		c.lineCap = "round";
		return c;
	}
	function grad(c, y, a, ...colors) {
		const g = c.createLinearGradient(0, y, 0, a);
		colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
		return g;
	}
	function fill(c, path, ink, edge, width = 2) {
		const shape = typeof path === "string" ? new Path2D(path) : path;
		if (ink) {
			c.fillStyle = ink;
			c.fill(shape);
		}
		if (edge) {
			c.strokeStyle = edge;
			c.lineWidth = width;
			c.stroke(shape);
		}
	}
	function disk(c, x, y, r, color, line, width) {
		const p = new Path2D();
		p.arc(x, y, r, 0, Math.PI * 2);
		fill(c, p, color, line, width);
	}
	const navy = "#091b51";
	function enamel(c, path, y, bottom) {
		const rim = grad(c, y, bottom, "#feffff", "#a8bee8", "#fafcff", "#ffbd3d", "#ae5009");
		fill(c, path, "#344372", "#132556", 10);
		fill(c, path, "#14214d", rim, 8);
		fill(c, path, grad(c, y, bottom, "#568cef", "#14368b", "#051959", "#0a1e56", "#193880"), "#f8fcff", 1.5);
	}
	function lettering(c, label, x, y, size, width, gold = false) {
		c.save();
		c.translate(x, y);
		c.transform(1, 0, -.28, 1, 0, 0);
		c.font = "1000 " + size + "px \"Arial Black\", Arial, sans-serif";
		c.textAlign = "center";
		c.scale(width / Math.max(1, c.measureText(String(label)).width), 1);
		function ink(color, w, dy) {
			c.lineWidth = w;
			c.strokeStyle = color;
			c.strokeText(String(label), 0, dy);
		}
		const thick = Math.max(.6, size * (gold ? .018 : .011));
		ink(navy, thick * 4.2, 3);
		ink(gold ? "#ab3f00" : "#7189bd", thick * 2.2, 2);
		ink(gold ? "#fff5a2" : "white", thick * 1.6, -.6);
		c.fillStyle = gold ? grad(c, -size * .76, 1, "#fff483", "#ffef26", "#ffba0c", "#ffa009") : "#f9fcff";
		c.strokeStyle = c.fillStyle;
		c.lineWidth = thick * 1.3;
		c.strokeText(String(label), 0, 0);
		c.fillText(String(label), 0, 0);
		c.restore();
	}
	function checks(c, x, y, cols, size) {
		c.save();
		c.translate(x, y);
		c.transform(1, 0, -.4, 1, 0, 0);
		for (let row = 0; row < 4; row++) for (let col = 0; col < cols; col++) if ((row + col) % 2 === 0) {
			c.fillStyle = "#fff";
			c.fillRect(col * size, row * size, size + .3, size + .3);
		}
		c.restore();
	}
	function wing$1(c, o) {
		const wingPath = "M10 29H112L100 49H28Q20 49 10 29ZM27 54H99L91 70H44Q35 70 27 54ZM45 75H92L86 88H57Q50 88 45 75";
		enamel(c, "M58 30H290Q308 30 293 48L267 79Q262 85 254 85H81Z", 30, 85);
		checks(c, 262, 33, 3, 12);
		fill(c, wingPath, grad(c, 29, 89, "#fff28d", "#ffdf00", "#ff9204"), navy, 6);
		fill(c, wingPath, null, "#ffd457", 1.6);
		lettering(c, o.position ?? 3, 108, 97, 111, 88, true);
		lettering(c, "/ " + (o.total ?? 8), 205, 72, 45, 67);
	}
	function citrus(c, cx, cy, r, ratio = 1, whole = false) {
		const start = whole ? 0 : -2.64;
		const extent = whole ? Math.PI * 2 : 3.3;
		const n = whole ? 9 : 7;
		function slice(a, b, inside, outside) {
			const p = new Path2D();
			p.arc(cx, cy, outside, a, b);
			p.arc(cx, cy, inside, b, a, true);
			p.closePath();
			return p;
		}
		const edge = slice(start - .02, start + extent + .02, r * (whole ? .02 : .5), r);
		fill(c, edge, "#fff9d7", navy, 9);
		fill(c, edge, null, grad(c, cy - r, cy + r, "white", "#8c9cc9", "white"), 7);
		fill(c, slice(start, start + extent, r * (whole ? .04 : .54), r * .94), null, "#ff8b03", 3);
		for (let i = 0; i < n; i++) {
			const a = start + extent * i / n + .025, b = start + extent * (i + 1) / n - .025;
			const active = i + .3 <= ratio * n;
			const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
			g.addColorStop(0, "#ffe475");
			g.addColorStop(.68, "#ffba00");
			g.addColorStop(1, "#ff6d00");
			fill(c, slice(a, b, r * (whole ? .1 : .566), r * .89), active ? g : "#324789", active ? "#ff9a00" : "#6e8dd0", 2);
			for (let j = 0; j < 6; j++) {
				const theta = a + (b - a) * (j + .45) / 6;
				const u = Math.cos(theta) * r, v = Math.sin(theta) * r;
				c.beginPath();
				c.moveTo(cx + u * (whole ? .22 : .6), cy + v * (whole ? .22 : .6));
				c.lineTo(cx + u * (.76 + j % 3 * .045), cy + v * (.76 + j % 3 * .045));
				c.strokeStyle = active ? "#fff69b75" : "#f7ffff35";
				c.lineWidth = 1;
				c.stroke();
			}
		}
	}
	function speed(c, o) {
		const v = Math.round(clamp(finiteNumber(o.speed, 204), 0, 999));
		citrus(c, 199, 115, 104, v / 214);
		enamel(c, "M15 137 L48 86 Q55 74 72 74 H211 Q244 76 236 116 L234 141 L279 168 Q288 183 269 183 H134 L114 166 H26 Q0 166 15 137", 74, 183);
		lettering(c, String(v), 107, 142, 76, v >= 100 ? 162 : v >= 10 ? 116 : 59, true);
		lettering(c, o.unit || "KM/H", 187, 171, 28, 99);
	}
	function bolt(c) {
		const b = "M52 11 L91 11 L66 43 H92 L34 99 L48 58 H24 Z";
		c.save();
		c.translate(1, 3);
		fill(c, b, "#d87300", "#713802", 4);
		c.restore();
		fill(c, b, grad(c, 12, 99, "#fffaa6", "#ffed00", "#ffac00"), "#fffccc", 2.4);
		fill(c, "M28 55L53 14H82L44 43Z", "#fff9c8");
	}
	function shield(c) {
		const p = "M57 10 Q78 22 99 22 L94 57 Q90 83 57 100 Q27 85 22 56 L17 22 Q36 22 57 10Z";
		fill(c, p, grad(c, 10, 100, "white", "#a2c1f2", "#f7fdff", "#6fd8fc"), "#1a4c89", 4);
		fill(c, "M58 21 Q70 29 89 30 L85 58 Q81 74 57 89 Q34 76 31 56 L28 30 Q46 29 58 21", grad(c, 19, 90, "#00eaff", "#0486db", "#34fff8"), "#0483be", 3);
		fill(c, "M57 23 L57 86 Q35 74 33 54L31 33Z", "#26f2ff");
		fill(c, "M33 36L72 30L35 58Z", "#c3fffd8a");
		fill(c, p, null, "#cffeff", 2.5);
	}
	function bottle(c) {
		c.save();
		c.translate(19, -8);
		c.rotate(.39);
		const path = "M42 11H68V28Q83 32 83 46V91Q83 102 73 102H36Q27 102 27 91V45Q27 33 42 28Z";
		fill(c, path, grad(c, 10, 105, "#0c255e", "#4c7ab3", "#05dffa", "#003cd1", "#0aefff"), "#061646", 8);
		fill(c, path, null, "#f4fdff", 3);
		fill(c, "M40 9H70V19H40Z", "#122760", "#d3d6de", 2);
		fill(c, "M36 47V88", null, "#c9fbff96", 4);
		c.translate(20, 30);
		c.scale(.62, .61);
		bolt(c);
		c.restore();
	}
	function item(c, o) {
		c.save();
		c.translate(13, 5);
		c.transform(1, 0, -.09, 1, 0, 0);
		const box = new Path2D();
		box.roundRect(1, 0, 97, 100, 23);
		fill(c, box, grad(c, 0, 105, "#8bcaffeb", "#124bbcda", "#1c5cceca", "#8be4ffdb"), "#173f95", 7);
		fill(c, box, null, "#ffffff", 3.6);
		fill(c, "M9 22 Q14 5 28 5 H74 Q84 7 85 13 L10 50Q4 42 9 22Z", "#ffffff2d");
		fill(c, "M77 6Q90 6 91 18 M10 87 Q16 97 28 96", null, "#ffffffda", 3);
		c.translate(-3, 2);
		c.scale(.91, .91);
		if (o.kind === "shield") shield(c);
		else if (o.kind === "bottle") bottle(c);
		else if (o.kind === "fruit") citrus(c, 56, 55, 44, 1, true);
		else if (o.kind === "empty" || o.kind === "pulse" || o.symbol) {
			if (o.kind === "pulse") disk(c, 57, 52, 42, "#7033da", "#ac89ff", 2);
			c.fillStyle = "#fff";
			c.textAlign = "center";
			c.font = "italic 900 70px Arial";
			c.fillText(o.symbol || (o.kind === "empty" ? "?" : "◎"), 57, 79, 84);
		} else bolt(c);
		c.restore();
	}
	function track$1(c, o) {
		const pts = [
			[122, 18],
			[156, 19],
			[171, 52],
			[192, 74],
			[148, 90],
			[123, 119],
			[86, 161],
			[52, 156],
			[75, 113],
			[51, 91],
			[17, 70],
			[29, 47],
			[82, 48],
			[104, 42]
		];
		function point(t) {
			const n = pts.length;
			const t0 = (t % 1 + 1) % 1 * n, i = Math.floor(t0), u = t0 - i;
			return [0, 1].map((j) => {
				const [a, b, d, e] = [
					-1,
					0,
					1,
					2
				].map((m) => pts[(i + n + m) % n][j]);
				return b + .5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * b - a - 3 * d + e)));
			});
		}
		const p = new Path2D();
		for (let i = 0; i <= 180; i++) {
			const [x, y] = point(i / 180);
			p.lineTo(x, y);
		}
		p.closePath();
		fill(c, p, "#0067ec35", navy, 18);
		fill(c, p, null, "#89aeed", 14);
		fill(c, p, null, "#fff", 10);
		const t = finiteNumber(o.progress, .35);
		[
			"#078bff",
			"#ffbf00",
			"#ff441b"
		].forEach((col, i) => {
			const [x, y] = point(t + (i - 2) * .099);
			disk(c, x, y + 4, 11, navy);
			disk(c, x, y, 10, grad(c, y - 8, y + 8, "#fff", col, col), "#fff", 2.5);
			disk(c, x - 2, y - 5, 2, "#fff");
		});
	}
	function boost(c, o) {
		enamel(c, "M45 32H158L170 40H326L519 26Q537 26 523 48L502 76Q497 85 479 85H18Q4 85 12 72Z", 25, 85);
		lettering(c, "BOOST", 121, 72, 25, 77);
		const charge = 8 * clamp(finiteNumber(o.charge, .75), 0, 1);
		for (let i = 0; i < 8; i++) {
			c.save();
			c.translate(176 + i * 41, 47 - Math.max(0, i - 3) * 2.6);
			c.transform(1, 0, -.42, 1, 0, 0);
			const h = 31 + Math.max(0, i - 3) * 2.6;
			const p = new Path2D();
			p.roundRect(0, 0, 37, h, 3);
			fill(c, p, "#ffffff30", "#abc8f8", 1.4);
			if (i < charge) {
				c.save();
				c.clip(p);
				c.fillStyle = grad(c, 0, h, "#ceffff", "#03f5ff", "#00a9ff", "#0095ff", "#29faff");
				c.fillRect(0, 0, 37 * Math.min(1, charge - i), h);
				c.restore();
				fill(c, p, null, "#9bffff", 1.6);
			}
			c.restore();
		}
		c.save();
		c.translate(20, 2);
		c.scale(.79, .79);
		bottle(c);
		c.restore();
	}
	function lights$1(c, o) {
		enamel(c, "M36 10H274L288 46L266 87H34L12 46Z", 10, 87);
		for (let i = 0; i < 3; i++) {
			const x = 78 + i * 72;
			const active = o.go || o.count == null || i < o.count;
			const color = o.go ? "#00f393" : i === 2 && o.count != null ? "#ffad00" : "#ff4610";
			disk(c, x, 49, 31, "#031947", "#6f91be", 2);
			if (!active) {
				disk(c, x, 49, 24, grad(c, 25, 74, "#546596", "#0b1842"));
				continue;
			}
			disk(c, x, 49, 24, grad(c, 25, 74, "white", color, color, o.go ? "#029c66" : i === 2 && o.count != null ? "#c76600" : "#b21e07"));
			disk(c, x - 7, 39, 5, "#ffffffb3");
		}
	}
	const painters = {
		rank: wing$1,
		map: track$1,
		item,
		speed,
		boost,
		bolt,
		shield,
		bottle,
		lights: lights$1,
		fruit(c) {
			citrus(c, 58, 55, 49, 1, true);
		},
		lap(c, o) {
			enamel(c, "M32 8H188Q200 8 191 23L176 47Q173 52 161 52H18Q6 52 13 41Z", 7, 52);
			lettering(c, (window.Canyon45?.active?"STAGE ":"LAP ") + (o.lap ?? 2) + "/" + (o.laps ?? 3), 99, 40, 27, 131);
		},
		clock(c, o) {
			enamel(c, "M30 12H271Q293 12 282 35L267 65Q263 77 247 77H21Q6 77 12 57Z", 12, 77);
			checks(c, 45, 25, 3, 10);
			lettering(c, o.time || "01:42.08", 170, 60, 39, 159, true);
		}
	};
	function paint(canvas, kind, options = {}) {
		const [w, h] = sizes[kind];
		const c = setup(canvas, w, h, Math.max(2, options.dpr || canvas.ownerDocument.defaultView?.devicePixelRatio || 1));
		c.save();
		painters[kind](c, options);
		c.restore();
	}
	function coursePoint(x, y) {
		return [clamp(finiteNumber(x, 0), 0, 1) * 330, clamp(finiteNumber(y, 0), 0, 1) * 245];
	}
	function compileCourse(paths) {
		return (paths || []).filter((r) => r.points?.length).map((route) => {
			const p = new Path2D();
			for (const xy of route.points) p.lineTo(...coursePoint(...xy));
			if (route.closed) p.closePath();
			return {
				route,
				p
			};
		});
	}
	function drawCourse(canvas, o, course) {
		const c = setup(canvas, 330, 245, o.dpr ?? 2);
		if (!course.length) return;
		for (const { route, p } of course) {
			if (route.branch) {
				fill(c, p, null, route.color || "#00b4c4", 5);
				continue;
			}
			fill(c, p, route.closed ? "#055ed64a" : null, navy, 23);
			fill(c, p, null, "#89aeed", 18);
			fill(c, p, null, route.color || "#fff", 12);
		}
		for (const m of o.markers || []) {
			const [x, y] = coursePoint(m.x, m.y);
			c.save();
			c.translate(x, y);
			if (m.kind === "finish") {
				c.fillStyle = "#fff";
				c.fillRect(-1, -23, 3, 24);
				for (let i = 0; i < 8; i++) {
					c.fillStyle = (i + Math.floor(i / 4)) % 2 ? navy : "#fff";
					c.fillRect(2 + i % 4 * 5, -23 + Math.floor(i / 4) * 5, 5, 5);
				}
			} else if (m.kind === "jump") {
				disk(c, 0, 0, 9, navy, "#ffcc44", 4);
				fill(c, "M-5 3L0 -4L5 3", null, "#ffcc44", 2);
			} else if (m.kind === "player") {
				c.rotate(finiteNumber(m.heading, 0));
				fill(c, "M16 0L-11 -10L-7 0L-11 10Z", m.color || "#ff6628", "#fff", 3);
			} else disk(c, 0, 0, 7, m.color || "#06b9ef", "#fff", 2);
			c.restore();
		}
		if (Number.isFinite(o.progress)) {
			c.fillStyle = navy;
			c.fillRect(27, 227, 276, 6);
			c.fillStyle = "#ffe829";
			c.fillRect(27, 227, 276 * clamp(o.progress, 0, 1), 6);
		}
	}
	// libraries/ui-kits/candidates/kartdrift-12/runtime/styles.js
	const STYLE_ATTR = "data-m12-styles";
	const CSS_TEXT = `
.m12-scope,.m12-scope *{box-sizing:border-box}
.m12-scope[hidden],.m12-scope [hidden],.m12-hud[data-hidden=true]{display:none!important}
.m12-scope{font:700 14px/1.3 "Microsoft YaHei UI",Arial,sans-serif;color:#fff;font-variant-numeric:tabular-nums;--ink:#0a225c;--navy:linear-gradient(175deg,#4374d3,#143d9a 34%,#0b2361 70%,#123884);--shine:0 0 0 2px #172c65,0 4px #08215a,0 7px 14px #02123273,inset 0 2px #ffffff80,inset 0 -4px #06267940;--gold:linear-gradient(#ffffad,#ffe521 28%,#ffb300 82%,#ff8000)}
.m12-scope canvas{display:block}
.m12-scope button,.m12-scope.m12-btn{cursor:pointer;pointer-events:auto;touch-action:none;font:inherit;color:inherit}
.m12-scope :focus-visible,.m12-scope.m12-btn:focus-visible{outline:3px solid #46faff;outline-offset:5px}
.m12-hud,.m12-menu-layer,.m12-recording-layer,.m12-archive-wrap{position:absolute;inset:0;pointer-events:none}
.m12-hud{user-select:none;overflow:hidden;container-type:size;--gap:clamp(16px,3.2cqh,48px)}
.m12-widget,.m12-meter canvas,.m12-title-canvas{filter:drop-shadow(0 5px 3px #04133780)}
.m12-widget canvas,.m12-meter canvas{width:100%;height:auto}
.m12-widget{width:260px;max-width:100%}
.m12-item{display:flex;gap:4px}
.m12-item button{border:0;padding:0;background:none;width:49%;transition:transform .15s}
.m12-item button:hover{transform:translateY(-4px)}
.m12-item button:disabled{opacity:.48;filter:grayscale(1)}
.m12-hud .m12-widget,.m12-menu-title-slot,.m12-menu-column,.m12-menu-deploy,.m12-rec-meter-slot,.m12-pause,.m12-hud-notices{position:absolute}
.m12-hud .m12-rank,.m12-menu-title-slot{left:var(--gap);top:var(--gap)}
.m12-hud .m12-rank{width:26cqw}
.m12-hud .m12-lap{width:15cqw;top:calc(var(--gap) + 9.8cqw);left:calc(var(--gap) + 2cqw)}
.m12-hud .m12-item{width:17cqw;top:var(--gap);left:41.5%}
.m12-hud .m12-map{width:15cqw;top:var(--gap);right:var(--gap)}
.m12-hud .m12-speed{right:var(--gap);bottom:var(--gap);width:24cqw}
.m12-hud[data-shield=true] .m12-rank,.m12-hud[data-turbo=true] .m12-speed{filter:drop-shadow(0 0 12px #05dfff)}
.m12-pause{right:calc(var(--gap) + 16cqw);top:var(--gap)}
.m12-rec-meter-slot{bottom:var(--gap);width:43cqw;left:28%}
.m12-meter{width:min(100%,540px);pointer-events:auto}
.m12-scope .m12-meter-hold{width:100%;background:none;padding:0;border:none;border-radius:25px;display:grid;justify-items:center;gap:3px}
.m12-meter-hint,.m12-menu-readiness{display:flex;align-items:center;justify-content:center;gap:10px;background:#071c4be6;padding:6px 14px;border-radius:18px;border:1px solid #bfdefc;font-size:13px;box-shadow:0 4px 8px #04155070}
.m12-meter-status,.m12-menu-readiness strong{color:#ffe522}.m12-meter .m12-meter-hold:focus-visible{outline:none}.m12-meter-hold:focus-visible .m12-meter-hint{outline:2px solid #77ebff;outline-offset:2px}
.m12-meter-hold[data-holding=true] canvas{filter:drop-shadow(0 0 10px #26dbff)}
.m12-sr-only{position:absolute;clip-path:inset(100%);width:1px;height:1px;overflow:hidden}
.m12-title{width:385px;max-width:100%;margin:14px 0 0 15px;transform:skew(-9deg) rotate(-3deg);border:4px solid white;border-radius:35px 16px;background:var(--navy);box-shadow:var(--shine)}
.m12-title-inner{padding:12px 14px 11px 85px;position:relative}
.m12-title-canvas{position:absolute;left:-26px;top:-8px;width:111px;transform:skew(9deg)}
.m12-title-top{font:italic 1000 30px/1.18 "Arial Black",Arial,sans-serif;text-shadow:0 3px #072864,-1px -1px white;letter-spacing:-1.5px;display:flex;gap:8px}
.m12-title-main{color:#ffda14;text-shadow:0 3px #e56c00,0 5px #0a1b50}
.m12-title-kicker{font-size:13px;display:flex;justify-content:space-between;padding-top:7px}
.m12-title-status{color:#91fdff;font-weight:900}
.m12-menu-column{bottom:calc(var(--gap) + 7px);left:calc(var(--gap) + 10px);width:min(345px,38cqw);display:grid;gap:20px}
.m12-menu-deploy{bottom:calc(var(--gap) + 7px);right:calc(var(--gap) + 10px);display:grid;gap:12px;width:min(295px,39cqw)}
.m12-menu-deploy .m12-speed{bottom:calc(100% + 6px);right:0;width:81%}
.m12-menu-readiness{font:italic 900 13px Arial;letter-spacing:.5px;white-space:nowrap}
.m12-modes{display:grid;gap:12px}
.m12-scope .m12-mode-item,.m12-scope.m12-btn{border:3px solid white;border-radius:21px 11px;background:var(--navy);box-shadow:var(--shine);display:flex;align-items:center;justify-content:center;transform:skew(-8deg);transition:filter .13s,transform .13s;padding:10px 15px;color:#fff}
.m12-scope.m12-btn{padding:9px 15px;min-height:45px}
.m12-scope .m12-mode-item[aria-checked=true],.m12-scope.m12-btn[data-variant=primary]{background:var(--gold);color:var(--ink);box-shadow:0 0 0 2px #95300f,0 4px #b84c0b,0 7px 15px #3a120e55,inset 0 2px white,inset 0 -3px #ff8200}
.m12-scope.m12-btn[data-variant=danger]{background:linear-gradient(#ff8f62,#ff4a27,#cc2327)}
.m12-scope .m12-mode-item:hover,.m12-scope.m12-btn:hover{transform:skew(-8deg) translateY(-2px);filter:brightness(1.12)}
.m12-scope .m12-mode-item:active,.m12-scope.m12-btn:active,.m12-scope.m12-btn[data-pressed=true]{transform:skew(-8deg) translateY(2px)}
.m12-mode-item:disabled,.m12-btn:disabled{opacity:.6;filter:grayscale(.8)}
.m12-mode-inner{width:100%;display:grid;grid-template-columns:24px auto 1fr;gap:3px 10px;align-items:center;text-align:left}
.m12-mode-mark{grid-row:1 / span 2;width:23px;height:23px;background:conic-gradient(#fff 25%,#0a2963 0 50%,white 0 75%,#0a2963 0) 0/12px 12px;border-radius:3px}
.m12-mode-dur{justify-self:end;font:italic 900 18px Arial}
.m12-mode-name{font-size:18px}
.m12-mode-desc{font-size:12px;grid-column:2/-1;opacity:.9}
.m12-btn-inner,.m12-btn-body{display:flex;align-items:center;gap:11px}
.m12-btn-body{flex-direction:column;gap:1px}
.m12-btn-label{font-size:16px;line-height:1.3;font-weight:900}
.m12-btn-sub{font:italic 1000 12px Arial;letter-spacing:.4px}
.m12-btn-chev{margin-left:9px;font:italic 1000 24px Arial;letter-spacing:-3px}
.m12-keyhint{border:1px solid currentColor;padding:2px 6px;border-radius:7px;font-size:11px}
.m12-menu-deploy .m12-btn{width:100%;padding:14px}
.m12-menu-deploy .m12-btn-label{font-size:25px}
.m12-menu-deploy .m12-btn-sub{font-size:15px}
.m12-slip,.m12-modal,.m12-archive{background:linear-gradient(165deg,white,#e9f4ff);color:var(--ink);border:3px solid white;box-shadow:var(--shine);border-radius:23px 14px;overflow:hidden;pointer-events:auto}
.m12-slip-head,.m12-slip-meta,.m12-modal-head,.m12-modal-stats,.m12-archive-top,.m12-archive-row{display:flex;align-items:center;justify-content:space-between;gap:9px}
.m12-slip-head,.m12-modal-head,.m12-archive-top{background:var(--navy);padding:8px 18px;color:#fff;font:italic 900 14px Arial}
.m12-slip-obj,.m12-modal-title,.m12-archive-title,.m12-slip-step,.m12-modal-text{margin:0}
.m12-slip-obj{padding:9px 16px;font-size:18px}
.m12-slip-step,.m12-slip-meta{padding:0 16px 10px;font-size:12px}
.m12-slip[data-status=interrupted] .m12-slip-head{background:#df4311}
.m12-slip[data-status=complete] .m12-slip-head{background:#057782}
.m12-hud-notices{bottom:var(--gap);left:var(--gap);width:24cqw}.m12-hud[data-screen=menu] .m12-hud-notices{top:var(--gap);bottom:auto;left:45cqw}
.m12-notices{display:grid;gap:7px}
.m12-notice{color:#fff;background:var(--navy);border:2px solid #fff;border-radius:16px;padding:8px 12px;display:flex;align-items:center;gap:8px;box-shadow:var(--shine)}
.m12-notice-pip{width:10px;height:10px;flex:none;border-radius:50%;background:#12e6ff}
.m12-notice[data-tone=warning] .m12-notice-pip{background:#ffca00}
.m12-notice[data-tone=urgent] .m12-notice-pip{background:#ff4516}
.m12-notice[data-tone=success] .m12-notice-pip{background:#23ef8d}
.m12-modal-scrim,.m12-archive-wrap{display:grid;place-items:center;padding:18px}
.m12-modal-scrim{position:absolute;inset:0;background:#061438a6;pointer-events:auto;z-index:3}
.m12-modal,.m12-archive{width:min(520px,100%);max-height:100%;overflow:auto}
.m12-modal-head,.m12-archive-top{padding:15px 22px}
.m12-modal-title,.m12-archive-title{font-size:27px}
.m12-archive-stamp{width:138px}
.m12-modal-scrim[data-stage=confirm] .m12-modal-head,.m12-archive[data-outcome=aborted] .m12-archive-top{background:linear-gradient(#ed6317,#c3311c)}
.m12-modal-body,.m12-archive-body{padding:20px;display:grid;gap:16px}
.m12-archive-wave{height:55px;width:100%;background:var(--navy);border-radius:12px;padding:4px 8px}
.m12-modal-stats,.m12-archive-row{padding:8px 10px;border-bottom:1px solid #b2c8e8}
.m12-modal-actions,.m12-archive-actions{display:flex;align-items:stretch;gap:13px;justify-content:center;flex-wrap:wrap;padding-bottom:6px}
.m12-modal-actions .m12-btn,.m12-archive-actions .m12-btn{flex:auto}
.m12-title[data-compact=true],.m12-hud[data-compact=true] .m12-title{width:300px}.m12-title[data-compact=true] .m12-title-top{font-size:22px}.m12-title[data-compact=true] .m12-title-inner{padding-left:60px}.m12-title[data-compact=true] .m12-title-canvas{width:88px}
.m12-hud[data-compact=true] .m12-title-top{font-size:23px}
.m12-hud[data-compact=true] .m12-title-canvas{width:92px}
.m12-hud[data-compact=true] .m12-title-inner{padding-left:60px}
.m12-hud[data-compact=true] .m12-mode-desc,.m12-hud[data-compact=true] .m12-menu-readiness,.m12-hud[data-compact=true] .m12-meter-status{display:none}
.m12-hud[data-compact=true] .m12-pause .m12-keyhint{display:none}
.m12-hud[data-compact=true] .m12-meter-hint{font-size:11px;gap:5px;padding:5px 8px}
@container (max-width:590px){
 .m12-menu-column{width:80cqw;bottom:132px}
 .m12-menu-deploy{width:84cqw}
 .m12-menu-deploy .m12-speed,.m12-menu-layer .m12-map{display:none}
 .m12-rec-meter-slot{left:6cqw;width:83cqw}
 .m12-recording-layer .m12-speed,.m12-hud-notices{bottom:135px;width:42cqw}
 .m12-hud .m12-item{top:105px;width:40cqw;left:30cqw}
 .m12-hud .m12-rank{width:37cqw}
 .m12-hud .m12-lap{top:77px;width:26cqw}
 .m12-hud .m12-map{width:24cqw}
 .m12-pause{right:34cqw}
}

/* Game components. Geometry scales with the font size of their own container. */
.m12-scope{--m12-rim:0 0 0 2px #102963,0 4px #071b50,0 8px 16px #02103f5e,inset 0 2px #ffffff60,inset 0 -3px #08207060;--m12-surface:linear-gradient(155deg,#1d50bfef,#05194bf5 68%,#103790f5);--m12-flag:conic-gradient(#fff 25%,transparent 0 50%,#fff 0 75%,transparent 0) 0 0/1.08em 1.08em}
.m12-garage{min-width:0;width:100%;font-size:var(--m12-scale,14px)}
.m12-band{display:flex;align-items:center;gap:.65em;background:linear-gradient(100deg,#1256ce,#071f65ed 55%,#1241a4e6);border-left:.27em solid #ffda0a;border-radius:.32em;padding:0 .68em 0 .36em;font-size:1.12em;line-height:1.82;transform:skew(-9deg);margin-bottom:.61em;box-shadow:inset 0 1px #a7dcff7d,0 2px 0 #0816439c}
.m12-band:before,.m12-panel-header:after{content:'';width:1.52em;height:1.08em;background:var(--m12-flag);flex:none}
.m12-band span{margin-left:auto;color:#bbe9ff;font:italic 900 .78em Arial,sans-serif;letter-spacing:.07em}
.m12-cards{display:grid;gap:.77em}
.m12-garage .m12-cards button{display:flex;flex-direction:column;align-items:center;min-width:0;position:relative;overflow:hidden;color:white;font-size:1em;text-shadow:0 1px 2px #02174d;border:.16em solid #effaff;border-radius:1.32em .62em;box-shadow:var(--m12-rim);padding:0 0 .38em;background:var(--navy);transform:skew(-4deg);font-weight:900;line-height:1.35}
.m12-cards button:hover{filter:brightness(1.12)}
.m12-cards button:disabled{filter:grayscale(.9);cursor:default}
.m12-cards button[aria-pressed=true]{color:#0a235d;background:var(--gold);border-color:#fffddb;box-shadow:0 0 0 .19em #ffb006,0 0 0 .3em #7d3909,0 .42em .62em #04245d88;text-shadow:none}
.m12-garage:not([data-variant=track]) button[aria-pressed=true]:after{display:grid;place-items:center;content:'✓';position:absolute;top:.22em;right:.23em;background:#ffdf11;color:#08205c;height:1.38em;width:1.38em;border-radius:50%;border:.12em solid white;box-shadow:0 0 0 .11em #08205c}
.m12-media{display:grid;place-items:center;position:relative;overflow:hidden;width:110%;height:4.54em;transform:skew(4deg);margin-bottom:.37em;color:#102a66;background:#e7e5e2}
.m12-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.m12-card-name,.m12-band strong,.m12-band span,.m12-standings strong,.m12-standings small,.m12-slot-label,.m12-driver strong,.m12-driver small{min-width:0;max-width:100%;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.m12-cards small{position:absolute;top:.36em;left:.35em;font-size:.72em;border-radius:.45em;background:#0a235ddd;padding:.15em .44em;color:#fff}
.m12-garage[data-variant=driver] .m12-media{margin:.22em auto .18em;width:4.78em;max-width:86%;height:auto;aspect-ratio:1;border-radius:50%;border:.15em solid #e5f8ff;box-shadow:0 .13em .2em #0a18469c}
.m12-garage[data-variant=driver] img{width:138%;height:auto;inset:-7% -19% auto}
.m12-garage[data-variant=driver] small{display:none}
.m12-garage[data-variant=track] .m12-cards{gap:.61em}
.m12-garage[data-variant=track] .m12-cards button{height:5.85em;font-size:.94em;padding:0}
.m12-garage[data-variant=track] .m12-media{height:100%;margin:0}
.m12-garage[data-variant=track] img{object-fit:cover;object-position:center 55%}
.m12-garage[data-variant=track] small{left:auto;top:0;right:0}
.m12-garage[data-variant=track] .m12-card-name{position:absolute;bottom:0;width:100%;color:white;padding:.96em 0 .26em;background:linear-gradient(transparent,#051d5bea 65%)}
.m12-garage[data-variant=track] [aria-pressed=true] .m12-card-name{color:#fff166}
.m12-driver,.m12-rule{display:flex;align-items:center;justify-content:center;gap:.86em;border:.16em solid white;background:var(--m12-surface);box-shadow:var(--m12-rim);padding:.48em 1.06em;transform:skew(-7deg);border-radius:1.3em .6em;color:#fff}
.m12-driver b{font:italic 1000 2.28em Arial;color:#ffda18;text-shadow:0 .07em #f37800;border-right:1px solid #9cdfff66;padding-right:.35em}
.m12-driver div{min-width:0}
.m12-driver small,.m12-driver strong{display:block}
.m12-driver small{font-size:.8em;color:#b7edff}
.m12-rule{width:100%;background:var(--navy);gap:1.4em;cursor:pointer}
.m12-rule[aria-pressed=true]{color:#ffee52}
.m12-item .m12-slot-face{display:block;position:relative}
.m12-live-slots{width:100%;display:grid;gap:.54em;grid-template-columns:repeat(auto-fit,minmax(min(6em,100%),1fr))}
.m12-live-slots button{min-width:0;width:100%;position:relative;display:grid;justify-items:center;gap:.2em}
.m12-live-slots .m12-slot-face{width:84%}
.m12-live-slots button:disabled{opacity:1;filter:none}
.m12-live-slots button:disabled .m12-slot-face{filter:saturate(.45);opacity:.78}
.m12-live-slots [data-state=active] .m12-slot-face{filter:drop-shadow(0 0 .54em #00faff)!important}
.m12-slot-key{position:absolute;left:-.1em;bottom:.44em;color:#0b2858;font:1000 1.05em/1.53 Arial;background:var(--gold);box-shadow:0 2px 0 #152859;border:2px solid white;min-width:1.62em;transform:skew(-6deg);border-radius:.62em .3em}
.m12-slot-label{width:100%;color:#fff;background:#062265ec linear-gradient(90deg,#59ebe3,#5bc3ff) left bottom no-repeat;border:.12em solid #d7eeff;border-radius:1em .42em;padding:.38em .14em;transform:skew(-5deg);font-size:.89em;box-shadow:0 .15em 0 #071e46}
.m12-race-panel{padding:1.55em 1.8em 1.9em;max-height:94vh;overflow:auto;max-width:100%;text-align:center;color:#fff;background:var(--m12-surface);border:3px solid #fff;border-radius:2em .94em;box-shadow:var(--m12-rim)}
.m12-panel-header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #81c5ff75;padding-bottom:.8em;font-style:italic;color:#dbefff}
.m12-panel-header:after{width:3.3em;transform:skew(-9deg)}
.m12-race-panel .m12-rank{width:51%;margin:1em auto 0}
.m12-race-panel h2{margin:.62em 0 .5em;color:#ffdf1a;font:italic 1000 1.92em/1.22 "Microsoft YaHei",sans-serif;text-shadow:0 2px #f87f00,0 4px #041346;overflow-wrap:anywhere}
.m12-summary{font-size:1em;line-height:1.9;margin:1.12em auto;color:#f0f7ff;background:#061d56c9;border:1px solid #6eb2ff9c;border-radius:1.24em .56em;padding:.73em;overflow-wrap:anywhere}
.m12-panel-actions{display:flex;gap:1em;margin-top:1.6em}
.m12-panel-actions .m12-btn{flex:1;min-width:0;padding:.44em;border-radius:1.2em .65em;font-size:inherit}
.m12-panel-actions .m12-btn-label{font-size:1em}
.m12-standings{list-style:none;margin:0;padding:0;display:grid;gap:.46em;font-size:inherit}
.m12-standings li{display:flex;align-items:center;gap:.66em;padding:.36em .74em;border:2px solid white;border-radius:1.28em .64em;background:var(--navy);transform:skew(-4deg)}
.m12-standings [data-rank="1"]{background:var(--gold);color:var(--ink)}
.m12-standings b{flex:none;min-width:1.6em;line-height:1.6;background:#fff9de;color:#11265f;text-align:center;font:italic 1000 1.24em/1.6 Arial;border-radius:50%}
.m12-standings img{border-radius:50%;width:2.45em;height:2.45em;border:2px solid white;object-fit:cover;object-position:50% 12%}
.m12-standings small{margin-left:auto}
.m12-standings em{flex:none;color:#022257;background:#83ffef;border-radius:.44em;padding:.1em .32em}
.m12-settings{background:var(--m12-surface);border:2px solid white;box-shadow:var(--m12-rim);border-radius:1.25em .62em;padding:.75em 1em}
.m12-settings>div,.m12-settings label{display:flex;align-items:center;gap:.45em}
.m12-settings>div{padding:.68em 0;border-top:1px solid #fff3}
.m12-settings label{width:8.3em;cursor:pointer}
.m12-settings input{accent-color:#ffdb19;margin:0;cursor:pointer}
.m12-settings input[type=range]{min-width:2.5em;flex:1}
.m12-settings output{width:3em;color:#ffea53;text-align:right}
.m12-wipe{position:absolute;inset:0 auto 0 50%;width:2px;translate:-1px 0;pointer-events:none;background:#fff;box-shadow:0 0 4px #10284199}
.m12-wipe .m12-handle{position:absolute;top:var(--m12-handle-y,50%);left:50%;translate:-50% -50%;pointer-events:auto;touch-action:none;cursor:ew-resize;border:2px solid white;border-radius:24px;background:var(--navy);color:#fff;box-shadow:var(--m12-rim);padding:0;width:48px;height:30px;font:900 19px/1 Arial}

.m12-scope[data-reduced-motion=true] *{transition:none!important}
@media(prefers-reduced-motion:reduce){.m12-scope *{transition:none!important}}
`;
	const refCounts = /* @__PURE__ */ new WeakMap();
	function acquireStyles(doc) {
		const targetDoc = doc || document;
		let entry = refCounts.get(targetDoc);
		if (!entry) {
			const el = targetDoc.createElement("style");
			el.setAttribute(STYLE_ATTR, "1");
			el.textContent = CSS_TEXT;
			(targetDoc.head || targetDoc.documentElement).appendChild(el);
			entry = {
				el,
				count: 0
			};
			refCounts.set(targetDoc, entry);
		}
		entry.count += 1;
		let released = false;
		return function release() {
			if (released) return;
			released = true;
			const current = refCounts.get(targetDoc);
			if (!current) return;
			current.count -= 1;
			if (current.count <= 0) {
				if (current.el.parentNode) current.el.parentNode.removeChild(current.el);
				refCounts.delete(targetDoc);
			}
		};
	}
	// libraries/ui-kits/candidates/kartdrift-12/runtime/components.js
	function createScopedRoot(root, tagName, className) {
		const doc = root && root.ownerDocument || document;
		const releaseStyles = acquireStyles(doc);
		const el = doc.createElement(tagName);
		el.className = "m12-scope " + className;
		if (root) root.appendChild(el);
		return {
			doc,
			el,
			releaseStyles
		};
	}
	function createTitleMark(options) {
		const opts = options || {};
		const disposer = createDisposer();
		const { doc, el, releaseStyles } = createScopedRoot(opts.root, "div", "m12-title");
		disposer.add(releaseStyles);
		disposer.add(() => {
			if (el.parentNode) el.parentNode.removeChild(el);
		});
		el.setAttribute("role", "img");
		el.setAttribute("aria-label", "橘湾飞驰 · 卡丁车道具赛");
		const inner = doc.createElement("div");
		inner.className = "m12-title-inner";
		const topRow = doc.createElement("div");
		topRow.className = "m12-title-top m12-display";
		const mainSpan = doc.createElement("span");
		mainSpan.className = "m12-title-main";
		mainSpan.textContent = "CITRUS";
		const subSpan = doc.createElement("span");
		subSpan.className = "m12-title-sub";
		subSpan.textContent = "CIRCUIT";
		topRow.append(mainSpan, subSpan);
		const kicker = doc.createElement("div");
		kicker.className = "m12-title-kicker m12-mono";
		const kLeft = doc.createElement("span");
		kLeft.textContent = "橘湾飞驰 · 卡丁车道具赛";
		const kRight = doc.createElement("span");
		kRight.className = "m12-title-status";
		const kDot = doc.createElement("span");
		kDot.className = "m12-title-status-dot";
		kDot.setAttribute("aria-hidden", "true");
		const kStatus = doc.createElement("span");
		kStatus.textContent = "GP 12";
		kRight.append(kDot, kStatus);
		kicker.append(kLeft, kRight);
		const canvas = doc.createElement("canvas");
		canvas.className = "m12-title-canvas";
		canvas.setAttribute("aria-hidden", "true");
		inner.append(topRow, kicker, canvas);
		el.appendChild(inner);
		let lastDpr = 1;
		let lastCompact = false;
		let lastPulse = .75;
		function update(props) {
			const p = props || {};
			const dpr = finiteNumber(p.dpr, lastDpr);
			const compact = typeof p.compact === "boolean" ? p.compact : lastCompact;
			const pulse = finiteNumber(p.pulse, lastPulse);
			if (typeof p.title === "string" && p.title) mainSpan.textContent = p.title;
			if (typeof p.subtitle === "string" && p.subtitle) subSpan.textContent = p.subtitle;
			if (typeof p.protocol === "string" && p.protocol) kLeft.textContent = p.protocol;
			if (typeof p.statusText === "string" && p.statusText) kStatus.textContent = p.statusText;
			if (typeof p.reducedMotion === "boolean") el.dataset.reducedMotion = p.reducedMotion ? "true" : "false";
			if (lastDpr !== dpr || !canvas.dataset.painted) {
				paint(canvas, "fruit", { dpr });
				canvas.dataset.painted = "true";
			}
			el.dataset.compact = String(compact);
			lastDpr = dpr;
			lastCompact = compact;
			lastPulse = pulse;
		}
		update(opts);
		return {
			element: el,
			update,
			dispose() {
				disposer.dispose();
			}
		};
	}
	function createActionButton(options) {
		const opts = options || {};
		const disposer = createDisposer();
		const { doc, el, releaseStyles } = createScopedRoot(opts.root, "button", "m12-btn");
		disposer.add(releaseStyles);
		disposer.add(() => {
			if (el.parentNode) el.parentNode.removeChild(el);
		});
		el.type = "button";
		const inner = doc.createElement("span");
		inner.className = "m12-btn-inner";
		const indexSpan = doc.createElement("span");
		indexSpan.className = "m12-btn-index m12-mono";
		indexSpan.setAttribute("aria-hidden", "true");
		indexSpan.hidden = true;
		const body = doc.createElement("span");
		body.className = "m12-btn-body";
		const labelSpan = doc.createElement("span");
		labelSpan.className = "m12-btn-label m12-display";
		const subSpan = doc.createElement("span");
		subSpan.className = "m12-btn-sub m12-mono";
		subSpan.hidden = true;
		body.append(labelSpan, subSpan);
		const hintSpan = doc.createElement("span");
		hintSpan.className = "m12-keyhint m12-mono";
		hintSpan.setAttribute("aria-hidden", "true");
		const regDot = doc.createElement("span");
		regDot.className = "m12-btn-dot";
		regDot.setAttribute("aria-hidden", "true");
		regDot.hidden = true;
		inner.append(indexSpan, body, hintSpan, regDot);
		const chevSpan = doc.createElement("span");
		chevSpan.className = "m12-btn-chev m12-mono";
		chevSpan.setAttribute("aria-hidden", "true");
		const chevInner = doc.createElement("span");
		chevInner.textContent = ">>";
		chevSpan.appendChild(chevInner);
		chevSpan.hidden = true;
		el.append(inner, chevSpan);
		let currentProps = {
			label: "开始记录",
			subLabel: "",
			indexNum: "",
			showDot: false,
			chevron: false,
			variant: "default",
			keyHint: "",
			pointerHint: "",
			inputMode: "keyboard",
			disabled: false,
			holdable: false,
			pressed: false,
			cancelled: false,
			ariaLabel: ""
		};
		let activePointerId = null;
		let pointerHolding = false;
		let pointerStartedInside = false;
		function emit(fn, payload) {
			if (typeof fn === "function") fn(payload);
		}
		function endPointerHold(reason) {
			if (!pointerHolding) return;
			pointerHolding = false;
			activePointerId = null;
			el.dataset.pressed = "false";
			if (reason === "cancel") {
				el.dataset.cancelled = "true";
				emit(opts.onCancel, {
					source: "pointer",
					reason
				});
			}
			emit(opts.onHoldEnd, {
				source: "pointer",
				reason
			});
		}
		disposer.listen(el, "pointerdown", (event) => {
			if (currentProps.disabled || event.button !== 0) return;
			el.dataset.cancelled = "false";
			pointerStartedInside = true;
			activePointerId = event.pointerId;
			if (typeof el.setPointerCapture === "function") try {
				el.setPointerCapture(event.pointerId);
			} catch (_err) {}
			el.dataset.pressed = "true";
			if (currentProps.holdable) {
				pointerHolding = true;
				emit(opts.onHoldStart, { source: "pointer" });
			}
		});
		disposer.listen(el, "pointerup", (event) => {
			if (activePointerId !== null && event.pointerId !== activePointerId) return;
			if (currentProps.holdable) {
				endPointerHold("release");
				return;
			}
			const rect = el.getBoundingClientRect();
			const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
			el.dataset.pressed = "false";
			activePointerId = null;
			if (pointerStartedInside && !inside) {
				el.dataset.cancelled = "true";
				emit(opts.onCancel, {
					source: "pointer",
					reason: "drag-out"
				});
			}
			pointerStartedInside = false;
		});
		disposer.listen(el, "pointercancel", () => {
			pointerStartedInside = false;
			el.dataset.pressed = "false";
			if (currentProps.holdable) endPointerHold("cancel");
			else {
				activePointerId = null;
				el.dataset.cancelled = "true";
				emit(opts.onCancel, {
					source: "pointer",
					reason: "pointer-cancel"
				});
			}
		});
		disposer.listen(el, "lostpointercapture", () => {
			if (currentProps.holdable && pointerHolding) endPointerHold("cancel");
		});
		disposer.listen(el, "click", (event) => {
			if (currentProps.disabled || currentProps.holdable) return;
			el.dataset.cancelled = "false";
			emit(opts.onPress, { source: event.detail === 0 ? "keyboard" : "pointer" });
		});
		function update(props) {
			currentProps = Object.assign({}, currentProps, props || {});
			labelSpan.textContent = currentProps.label || "";
			subSpan.textContent = currentProps.subLabel || "";
			subSpan.hidden = !currentProps.subLabel;
			indexSpan.textContent = currentProps.indexNum || "";
			indexSpan.hidden = !currentProps.indexNum;
			regDot.hidden = !currentProps.showDot;
			chevSpan.hidden = !currentProps.chevron;
			el.dataset.variant = currentProps.variant || "default";
			el.disabled = Boolean(currentProps.disabled);
			if (currentProps.ariaLabel) el.setAttribute("aria-label", currentProps.ariaLabel);
			else el.removeAttribute("aria-label");
			if (typeof (props && props.pressed) === "boolean") el.dataset.pressed = props.pressed ? "true" : "false";
			else if (!pointerHolding) el.dataset.pressed = "false";
			if (typeof (props && props.cancelled) === "boolean") el.dataset.cancelled = props.cancelled ? "true" : "false";
			const mode = currentProps.inputMode === "pointer" ? "pointer" : "keyboard";
			const hintText = mode === "pointer" ? currentProps.pointerHint || currentProps.keyHint || "" : currentProps.keyHint || "";
			hintSpan.dataset.inputMode = mode;
			hintSpan.textContent = hintText;
			hintSpan.hidden = !hintText;
		}
		update(opts);
		return {
			element: el,
			update,
			focus() {
				el.focus();
			},
			dispose() {
				pointerHolding = false;
				activePointerId = null;
				disposer.dispose();
			}
		};
	}
	// libraries/ui-kits/candidates/kartdrift-12/runtime/widgets.js
	function add(parent, tag, cls, text) {
		const el = parent.ownerDocument.createElement(tag);
		if (cls) el.className = cls;
		if (text != null) el.textContent = text;
		if (tag === "button") el.type = "button";
		parent.appendChild(el);
		return el;
	}
	function make(opts, name, tag = "div") {
		const el = add(opts.root, tag, "m12-scope m12-" + name);
		const life = createDisposer();
		life.add(acquireStyles(el.ownerDocument));
		life.add(() => el.remove());
		let state = {};
		function connect(render) {
			function update(patch = {}) {
				state = {
					...state,
					...patch
				};
				render(state, patch);
			}
			update(opts);
			return {
				element: el,
				update,
				dispose: () => life.dispose()
			};
		}
		return {
			el,
			life,
			connect
		};
	}
	function widget(opts, kind, label) {
		const { el, connect } = make(opts, "widget m12-" + kind);
		const c = add(el, "canvas");
		el.setAttribute("role", "img");
		let key, course;
		return connect((p, patch) => {
			el.setAttribute("aria-label", p.ariaLabel || label);
			if (kind === "map" && p.paths !== void 0) {
				c.style.aspectRatio = "330 / 245";
				if (!course || "paths" in patch) course = compileCourse(p.paths);
				drawCourse(c, p, course);
				key = void 0;
				return;
			}
			const next = [
				p.dpr,
				p.position,
				p.total,
				p.lap,
				p.laps,
				p.progress,
				p.charge,
				p.speed,
				p.unit,
				p.time,
				p.go,
				p.count
			].join("/");
			if (key !== next) {
				c.style.aspectRatio = sizes[kind].join(" / ");
				paint(c, kind, p);
				key = next;
			}
		});
	}
	function createWingRank(o) {
		return widget(o, "rank", "比赛名次");
	}
	function createRaceMap(o) {
		return widget(o, "map", "橘湾赛道");
	}
	function createCitrusSpeed(o) {
		return widget(o, "speed", "当前时速");
	}
	function createNitroMeter(o) {
		return widget(o, "boost", "氮气存量");
	}
	function createLapTag(o) {
		return widget(o, "lap", (window.Canyon45?.active?"当前赛段":"当前圈数"));
	}
	function createStartLights(o) {
		return widget({
			count: 0,
			...o
		}, "lights", "发车灯");
	}
	function createRaceClock(o) {
		return widget({
			time: "--:--.--",
			...o
		}, "clock", (window.Canyon45?.active?"累计用时":"本圈用时"));
	}
	function createItemSlots(opts) {
		const { el, life, connect } = make(opts, "widget m12-item");
		const cells = [];
		let slots = [], state;
		life.listen(el, "click", (e) => {
			const btn = e.target.closest("button");
			if (!btn || btn.disabled) return;
			const i = Number(btn.dataset.index), s = slots[i];
			if (state.onUseId) state.onUseId(s.id);
			else state.onUse?.(i, s.kind);
			if (state.blurOnUse) btn.blur();
		});
		life.listen(el, "keydown", (e) => {
			if (e.code === "Space" || e.code === "Enter") e.stopPropagation();
		});
		return connect((p) => {
			state = p;
			el.setAttribute("role", "group");
			el.setAttribute("aria-label", p.ariaLabel || "道具栏");
			const rich = Array.isArray(p.slots);
			slots = rich ? p.slots : (p.items || ["bolt", "shield"]).map((kind, i) => ({
				kind,
				id: i,
				state: p.used?.[i] ? "disabled" : "ready",
				label: {
					bolt: "闪电加速",
					shield: "护盾",
					fruit: "能量橙",
					bottle: "加速瓶"
				}[kind] || kind
			}));
			el.classList.toggle("m12-live-slots", rich);
			while (cells.length > slots.length) cells.pop().btn.remove();
			slots.forEach((s, i) => {
				if (!cells[i]) {
					const btn = add(el, "button");
					btn.dataset.index = i;
					const face = add(btn, "span", "m12-slot-face");
					const c = add(face, "canvas");
					const binding = add(face, "span", "m12-slot-key");
					const caption = add(btn, "span", "m12-slot-label");
					cells[i] = {
						btn,
						c,
						binding,
						caption
					};
				}
				const v = cells[i], status = s.state || "ready";
				const kind = status === "empty" ? "empty" : s.kind;
				const key = [
					kind,
					s.symbol,
					p.dpr
				].join("/");
				if (v.key !== key) {
					paint(v.c, "item", {
						kind,
						dpr: p.dpr,
						symbol: s.symbol
					});
					v.key = key;
				}
				v.btn.dataset.state = status;
				v.btn.disabled = Boolean(p.disabled || status !== "ready");
				v.btn.setAttribute("aria-label", [s.binding, s.label || kind].filter(Boolean).join(" "));
				v.binding.hidden = !s.binding;
				v.binding.textContent = s.binding || "";
				v.caption.hidden = !rich || !s.label;
				v.caption.textContent = s.label || "";
				if (s.labelId) v.caption.id = s.labelId;
				else v.caption.removeAttribute("id");
				const left = clamp(finiteNumber(s.remainingMs, 0) / Math.max(1, finiteNumber(s.totalMs, 1)), 0, 1);
				v.caption.style.backgroundSize = (status === "active" ? left : 1 - left) * 100 + "% 3px";
				v.caption.style.color = s.color || "";
			});
		});
	}
	function cover(el, src) {
		if (typeof src !== "string" || !src || /^(?:[a-z]+:|[/\\]{2})/i.test(src)) return;
		const img = add(el, "img");
		img.alt = "";
		img.draggable = false;
		img.onerror = () => img.remove();
		img.src = src;
	}
	function createGarageSelector(opts) {
		const { el, life, connect } = make(opts, "garage");
		const head = add(el, "div", "m12-band");
		const title = add(head, "strong"), code = add(head, "span");
		const grid = add(el, "div", "m12-cards");
		grid.setAttribute("role", "group");
		let state, previousCards;
		life.listen(grid, "click", (e) => {
			const btn = e.target.closest("button");
			if (!btn || btn.disabled) return;
			const row = state.items[Number(btn.dataset.index)];
			if (row.availability === "preview") state.onPreview?.(row.id);
			else state.onSelect?.(row.id);
		});
		life.listen(grid, "keydown", (e) => {
			const delta = {
				ArrowRight: 1,
				ArrowLeft: -1,
				ArrowDown: 1,
				ArrowUp: -1
			}[e.key];
			if (!delta) return;
			e.preventDefault();
			e.stopPropagation();
			const enabled = [...grid.querySelectorAll("button:not(:disabled)")];
			enabled[(enabled.indexOf(e.target) + delta + enabled.length) % enabled.length]?.focus();
		});
		return connect((p) => {
			state = p;
			title.textContent = p.label || "";
			code.textContent = p.code || "";
			head.hidden = !p.label && !p.code;
			grid.setAttribute("aria-label", p.label || "选择");
			const rows = p.items || [];
			el.dataset.variant = p.variant || "kart";
			grid.style.gridTemplateColumns = "repeat(" + Math.max(1, Math.min(rows.length, p.columns || 4)) + ", minmax(0,1fr))";
			const cardKey = JSON.stringify([p.variant, rows]);
			if (cardKey !== previousCards) {
				previousCards = cardKey;
				const active = grid.ownerDocument.activeElement;
				const restore = grid.contains(active) ? active.dataset.key : null;
				grid.replaceChildren();
				rows.forEach((r, i) => {
					const b = add(grid, "button");
					b.dataset.index = i;
					b.dataset.key = String(r.id);
					if (r.controlId) b.id = r.controlId;
					b.disabled = r.availability === "locked";
					b.title = [r.label, r.reason || r.meta].filter(Boolean).join(" · ");
					b.setAttribute("aria-label", b.title);
					cover(add(b, "span", "m12-media", r.symbol || String(r.label || "").slice(0, 1)), r.media);
					add(b, "span", "m12-card-name", r.label);
					const tag = r.availability === "preview" ? "预告" : b.disabled ? "锁定" : r.meta;
					if (tag) add(b, "small", null, tag);
				});
				if (restore != null) Array.from(grid.children).find((b) => b.dataset.key === restore)?.focus();
			}
			rows.forEach((r, i) => grid.children[i].setAttribute("aria-pressed", String(r.id === p.selectedId)));
			if (!rows.length) grid.textContent = p.emptyText || "暂无选项";
		});
	}
	function createRuleSwitch(opts) {
		const { el, life, connect } = make(opts, "rule", "button");
		const label = add(el, "span"), value = add(el, "b");
		add(el, "span", null, "⇄").setAttribute("aria-hidden", "true");
		let next;
		life.listen(el, "click", () => next());
		return connect((p) => {
			const choices = p.options || [];
			const i = choices.findIndex((row) => row.id === p.selectedId);
			label.textContent = p.label || "";
			value.textContent = choices[i]?.label || "—";
			el.disabled = !!p.disabled || choices.length < 2;
			if (choices.length === 2) el.setAttribute("aria-pressed", String(i === 1));
			else el.removeAttribute("aria-pressed");
			next = () => p.onChange?.(choices[(i + 1) % choices.length].id);
		});
	}
	function createDriverPlate(opts) {
		const { el, connect } = make(opts, "driver");
		const number = add(el, "b"), body = add(el, "div");
		const name = add(body, "strong"), info = add(body, "small");
		return connect((p) => {
			number.textContent = p.number ?? "";
			name.textContent = p.name || "";
			info.textContent = p.info || "";
			el.hidden = !!p.hidden;
		});
	}
	function createLeaderboard(opts) {
		const { el, connect } = make(opts, "standings", "ol");
		let previousRows;
		return connect((p) => {
			const key = JSON.stringify([p.localLabel, p.rows]);
			if (key === previousRows) return;
			previousRows = key;
			el.replaceChildren();
			for (const row of p.rows || []) {
				const li = add(el, "li");
				li.dataset.local = !!row.isLocal;
				li.dataset.rank = row.rank;
				add(li, "b", null, row.rank ?? "—");
				if (row.media) cover(li, row.media);
				add(li, "strong", null, row.label);
				if (row.isLocal) add(li, "em", null, p.localLabel || "你");
				add(li, "small", null, row.detail || "");
			}
			el.hidden = !el.children.length;
		});
	}
	function createRacePanel(opts) {
		const { el, life, connect } = make(opts, "race-panel");
		const header = add(el, "div", "m12-panel-header");
		const rank = createWingRank({ root: el });
		const title = add(el, "h2");
		const board = createLeaderboard({ root: el });
		const summary = add(el, "div", "m12-summary");
		const actions = add(el, "div", "m12-panel-actions");
		let state, previousLines;
		const primary = createActionButton({
			root: actions,
			variant: "primary",
			chevron: true,
			onPress: (e) => state.onPrimary?.(e)
		});
		const secondary = createActionButton({
			root: actions,
			onPress: (e) => state.onSecondary?.(e)
		});
		for (const child of [
			rank,
			board,
			primary,
			secondary
		]) life.add(child.dispose);
		if (opts.primaryId) primary.element.id = opts.primaryId;
		if (opts.secondaryId) secondary.element.id = opts.secondaryId;
		const trap = createFocusTrap(el);
		life.add(() => trap.deactivate());
		let focused = false;
		return connect((p) => {
			state = p;
			el.hidden = !!p.hidden;
			el.setAttribute("role", p.modal ? "dialog" : "group");
			el.setAttribute("aria-label", p.title || "比赛");
			if (p.modal) el.setAttribute("aria-modal", "true");
			else el.removeAttribute("aria-modal");
			header.textContent = p.header || "";
			title.textContent = p.title || "";
			rank.element.hidden = !p.position;
			if (p.position) rank.update({
				position: p.position,
				total: p.total ?? p.rows?.length,
				ariaLabel: "第 " + p.position + " 名"
			});
			board.update({
				rows: p.rows || [],
				localLabel: p.localLabel
			});
			const linesKey = JSON.stringify(p.lines);
			if (linesKey !== previousLines) {
				previousLines = linesKey;
				summary.replaceChildren();
				for (const line of p.lines || []) add(summary, "div", null, line);
			}
			summary.hidden = !summary.children.length;
			primary.update({ label: p.primaryLabel || "继续比赛" });
			secondary.update({ label: p.secondaryLabel || "返回主菜单" });
			const wantFocus = p.modal && !p.hidden;
			if (wantFocus && !focused) trap.activate(primary.element);
			if (!wantFocus && focused) trap.deactivate();
			focused = wantFocus;
		});
	}
	function createSettingRows(opts) {
		const { el, life, connect } = make(opts, "settings");
		let state;
		const inputs = /* @__PURE__ */ new Map();
		life.listen(el, "change", (e) => {
			const key = e.target.dataset.check;
			if (key != null) state.onToggle?.(inputs.get(key).id, e.target.checked);
		});
		life.listen(el, "input", (e) => {
			const key = e.target.dataset.unit;
			if (key != null) state.onChange?.(inputs.get(key).id, Number(e.target.value));
		});
		return connect((p) => {
			state = p;
			const fields = p.fields || [];
			const ids = new Set(fields.map((f) => String(f.id)));
			for (const [id, parts] of inputs) if (!ids.has(id)) {
				parts.row.remove();
				inputs.delete(id);
			}
			fields.forEach((f, index) => {
				const id = String(f.id);
				if (!inputs.has(id)) {
					const row = add(el, "div");
					const label = add(row, "label"), box = add(label, "input"), name = add(label, "span");
					box.type = "checkbox";
					box.dataset.check = id;
					const slider = add(row, "input");
					slider.type = "range";
					slider.dataset.unit = id;
					const out = add(row, "output");
					inputs.set(id, {
						row,
						name,
						box,
						slider,
						out
					});
				}
				inputs.get(id).id = f.id;
				const { row, name, box, slider, out } = inputs.get(id);
				if (row !== el.children[index]) el.insertBefore(row, el.children[index] || null);
				name.textContent = f.label;
				slider.setAttribute("aria-label", f.label + (f.valueLabel || "强度"));
				box.checked = f.enabled !== false;
				slider.disabled = box.disabled = !!f.disabled;
				slider.min = f.min ?? 0;
				slider.max = f.max ?? 100;
				slider.step = f.step ?? 1;
				slider.value = String(f.value);
				out.textContent = box.checked ? slider.value + (f.unit ?? "%") : p.offLabel || "关";
			});
		});
	}
	function createCompareSlider(opts) {
		const { el, life, connect } = make(opts, "wipe");
		const handle = add(el, "button", "m12-handle", "‹│›");
		handle.setAttribute("role", "slider");
		handle.setAttribute("aria-orientation", "horizontal");
		handle.setAttribute("aria-valuemin", "5");
		handle.setAttribute("aria-valuemax", "95");
		let state;
		const change = (value) => state.onChange?.(clamp(value, .05, .95));
		const drag = (e) => {
			const r = el.parentElement.getBoundingClientRect();
			if (r.width) change((e.clientX - r.x) / r.width);
		};
		life.listen(handle, "pointerdown", (e) => {
			if (e.button !== 0) return;
			handle.setPointerCapture(e.pointerId);
			drag(e);
		});
		life.listen(handle, "pointermove", (e) => {
			if (handle.hasPointerCapture(e.pointerId)) drag(e);
		});
		life.listen(handle, "dblclick", () => change(.5));
		life.listen(handle, "keydown", (e) => {
			const values = {
				ArrowLeft: state.value - .025,
				ArrowRight: state.value + .025,
				Home: .05,
				End: .95
			};
			if (!Object.hasOwn(values, e.key)) return;
			e.preventDefault();
			e.stopPropagation();
			change(values[e.key]);
		});
		return connect((p) => {
			state = p;
			p.value = clamp(finiteNumber(p.value, .5), .05, .95);
			el.hidden = !!p.hidden;
			el.style.left = p.value * 100 + "%";
			handle.setAttribute("aria-valuenow", String(Math.round(p.value * 100)));
			handle.setAttribute("aria-label", p.label || "左右画面对比");
			handle.title = p.hint || "拖动对比，双击居中";
		});
	}
	// tools/visual-lab/kart/m12.js
	const get = (id) => document.getElementById(id);
	const find = (selector) => document.querySelector(selector);
	function node(parent, tag, cls) {
		const el = document.createElement(tag);
		el.className = cls;
		parent.appendChild(el);
		return el;
	}
	function button(id, label, options = {}) {
		const old = get(id);
		const component = createActionButton({
			label,
			disabled: old.disabled,
			...options
		});
		const el = component.element;
		el.id = id;
		el.hidden = old.hidden;
		old.replaceWith(el);
		return component;
	}
	const menu = get("menu");
	const deck = find("#menu .deck");
	const mark = createTitleMark({
		title: "橘风",
		subtitle: "车队",
		protocol: "ORANGE WIND",
		statusText: "GP  01",
		dpr: 2
	});
	mark.element.setAttribute("aria-label", "橘风车队 · ORANGE WIND");
	deck.prepend(mark.element);
	node(menu, "div", "race-launch").append(find("#menu .actions"), find("#menu .extras"));
	const start = button("start", "加载中", {
		variant: "primary",
		chevron: true,
		keyHint: "ENTER"
	});
	button("tour", "自动试跑", { indexNum: "▶" });
	button("replay", "飞跃回放", { indexNum: "↻" });
	button("backToBay", window.Canyon45?.active?"返回落日峡谷":window.Frost40?.active?"返回霜松湖":"返回灯塔湾", {
		variant: "primary",
		keyHint: "ESC"
	});
	button("exitTour", "退出试跑", { keyHint: "ESC" });
	button("again31", "重播", { indexNum: "↻" });
	const holdButton = button("hold31", "暂停", { variant: "primary" });
	const fragment = () => document.createDocumentFragment();
	const selectors = {};
	for (const [i, grid] of [...deck.querySelectorAll(".choices,.charts")].entries()) {
		const band = grid.previousElementSibling, variant = [
			"driver",
			"kart",
			"track"
		][i];
		const items = Array.from(grid.children, (b, position) => {
			const id = i === 2 ? Number(b.id.slice(5)) : position;
			return {
			id,
			controlId: b.id,
			availability: i === 2 && id === 2 ? "preview" : "available",
			label: b.querySelector("span")?.textContent || [...b.childNodes].find((n) => n.nodeType === 3)?.textContent.trim(),
			meta: i===2&&id!==2 ? (id===3?"峡谷拉力":id?"冰面穿旗":"飞跃连招") : b.querySelector("small")?.textContent,
			media: (b.querySelector("i") || b).style.backgroundImage.slice(5, -2)
		};
		});
		const select = (id) => handlers[variant]?.(id);
		selectors[variant] = createGarageSelector({
			root: fragment(),
			variant,
			items,
			selectedId: 0,
			label: band.firstChild.textContent.trim(),
			code: band.querySelector("span")?.textContent,
			onSelect: select,
			onPreview: select
		});
		band.remove();
		grid.replaceWith(selectors[variant].element);
	}
	let handlers = {};
	function bindGarage(actions) {
		handlers = actions;
	}
	const plate = createDriverPlate({ root: fragment() });
	plate.element.id = "raceDriver";
	get("driverInfo").replaceWith(plate.element);
	const rules = createRuleSwitch({
		root: fragment(),
		label: "比赛难度",
		selectedId: false,
		options: [{
			id: false,
			label: "标准"
		}, {
			id: true,
			label: "高手 · 对手喷射"
		}],
		onChange: (id) => handlers.level?.(id)
	});
	rules.element.id = "level";
	get("level").replaceWith(rules.element);
	function level(expert) {
		rules.update({ selectedId: expert });
	}
	function choose(p, c, name, info) {
		selectors.driver.update({ selectedId: p });
		selectors.kart.update({ selectedId: c });
		plate.update({
			number: "0" + (p + 1),
			name,
			info
		});
	}
	function track(i, name, preview, goal) {
		selectors.track.update({
			selectedId: i,
			code: name + "　·　" + (preview ? "地图预告" : goal)
		});
		plate.update({ hidden: preview });
	}
	function startLabel(preview) {
		start.update({
			disabled: preview,
			label: preview ? "赛道预告" : "开始比赛",
			chevron: !preview,
			keyHint: preview ? "" : "ENTER"
		});
	}
	function hold(paused) {
		holdButton.update({ label: paused ? "继续" : "暂停" });
	}
	const overlay = get("panel");
	overlay.replaceChildren();
	const panel = createRacePanel({
		root: overlay,
		modal: true,
		hidden: true,
		primaryId: "resume",
		secondaryId: "home",
		header: "橘风车队　 /　 "+(window.Canyon45?.active?"落日峡谷":window.Frost40?.active?"霜松湖":"灯塔湾")+"　·　三人赛"
	});
	function hidePanel() {
		panel.update({ hidden: true });
	}
	function result(done, position, time, lines, rows) {
		overlay.dataset.finish = String(done);
		panel.update({
			hidden: false,
			position: done ? position : null,
			total: 3,
			lines,
			rows,
			title: done ? (position === 1 ? (window.Canyon45?.active?"落日峡谷冠军　":window.Frost40?.active?"霜松湖冠军　":"灯塔湾冠军　") : "第 " + position + " 名　") + time : "比赛暂停",
			primaryLabel: done ? "再赛一场" : "继续比赛"
		});
	}
	const hud = get("hud");
	const timing = find("#hud aside");
	node(hud, "div", "race-messages").append(get("alert"), get("route"), get("call"));
	const best = get("best");
	timing.replaceChildren();
	const wing = createWingRank({
		root: timing,
		total: 3
	});
	const lapTag = createLapTag({
		root: timing,
		laps: 3
	});
	const clock = createRaceClock({ root: timing });
	timing.append(best);
	const gauge = createCitrusSpeed({
		root: hud,
		unit: "KM/H"
	});
	get("gauge").remove();
	const nitro = node(hud, "div", "race-nitro");
	const meter = createNitroMeter({ root: nitro });
	nitro.append(get("hint"));
	find("#bar .nitro").remove();
	const bar = get("bar");
	let useItem;
	find("#bar .slots").remove();
	const slots = createItemSlots({
		root: bar,
		slots: [],
		blurOnUse: true,
		onUse: (i) => useItem?.(i)
	});
	const tide = get("tide");
	bar.append(tide);
	tide.setAttribute("role", "button");
	tide.tabIndex = 0;
	tide.addEventListener("click", () => {
		useItem?.(2);
		tide.blur();
	});
	tide.addEventListener("keydown", (e) => {
		if (e.code !== "Enter" && e.code !== "Space") return;
		e.stopPropagation();
		e.preventDefault();
		if (!e.repeat) tide.click();
	});
	function bindItems(handler) {
		useItem = handler;
	}
	const lights = createStartLights({ root: fragment() });
	find("#lights>div").replaceWith(lights.element);
	function signal(n) {
		lights.update({
			count: n + 1,
			go: n === 3,
			ariaLabel: n === 3 ? "出发" : "发车灯 " + (n + 1)
		});
	}
	const map = createRaceMap({
		root: fragment(),
		paths: [],
		ariaLabel: "赛道与车手位置"
	});
	map.element.id = "map";
	get("map").replaceWith(map.element);
	let landmarks = [];
	function course(paths, markers) {
		landmarks = markers;
		map.update({ paths });
	}
	function locate(progress, markers) {
		map.update({
			progress,
			markers: landmarks.concat(markers)
		});
	}
	const props = {
		position: 0,
		lap: 0,
		speed: -1,
		charge: -1,
		slots: "",
		time: "",
		best: ""
	};
	const names = [
		"涡轮冲刺",
		"干扰脉冲",
		"能量补给"
	];
	function race(position, lap, time, record, speed, charge, bag, guard, recharge, live, rejected) {
		if (props.position !== position) {
			wing.update({
				position,
				ariaLabel: "第 " + position + " 名，共 3 名"
			});
			props.position = position;
		}
		if (props.lap !== lap) {
			lapTag.update({
				lap,
				ariaLabel: "第 " + lap + (window.Canyon45?.active?" 段，共 3 段":" 圈，共 3 圈")
			});
			props.lap = lap;
		}
		if (props.speed !== speed) {
			gauge.update({
				speed,
				ariaLabel: speed + " 公里每小时"
			});
			props.speed = speed;
		}
		if (props.time !== time) {
			clock.update({
				time,
				ariaLabel: (window.Canyon45?.active?"累计 ":"本圈 ") + time
			});
			props.time = time;
		}
		if (props.best !== record) {
			best.textContent = (window.Canyon45?.active?"最佳　":"最佳圈　") + record;
			props.best = record;
		}
		const fill = Math.round(charge * 320);
		if (props.charge !== fill) {
			meter.update({
				charge,
				ariaLabel: "喷射能量 " + Math.round(charge * 100) + "%"
			});
			props.charge = fill;
		}
		const remaining = guard > 0 ? guard : recharge;
		const state = guard > 0 ? "active" : recharge > 0 ? "cooldown" : "ready";
		const key = [
			bag,
			state,
			remaining.toFixed(1),
			live,
			rejected
		].join("/");
		if (props.slots !== key) {
			slots.update({
				disabled: !live,
				slots: [{
					id: "item",
					labelId: "stash",
					binding: "E",
					kind: [
						"bottle",
						"pulse",
						"bolt"
					][bag] || "empty",
					label: bag < 0 ? "道具空位" : names[bag],
					state: bag < 0 ? "empty" : "ready",
					color: rejected ? "#ff9787" : ""
				}, {
					id: "defence",
					binding: "Q",
					kind: "shield",
					state,
					remainingMs: remaining * 1e3,
					totalMs: guard > 0 ? 2e3 : 8e3,
					label: remaining > 0 ? (guard > 0 ? "护盾 " : "冷却 ") + remaining.toFixed(1) + " s" : "护盾就绪"
				}]
			});
			props.slots = key;
		}
	}
	race(1, 1, "0:00.00", "--:--.--", 0, 0, -1, 0, 0, false, false);
	exports.bindGarage = bindGarage;
	exports.bindItems = bindItems;
	exports.choose = choose;
	exports.course = course;
	exports.createCompareSlider = createCompareSlider;
	exports.createSettingRows = createSettingRows;
	exports.hidePanel = hidePanel;
	exports.hold = hold;
	exports.level = level;
	exports.locate = locate;
	exports.race = race;
	exports.result = result;
	exports.signal = signal;
	exports.startLabel = startLabel;
	exports.track = track;
	return exports;
})({});
