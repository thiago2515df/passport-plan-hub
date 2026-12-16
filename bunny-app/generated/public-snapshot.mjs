//#region src/lib/hotels.ts
var e = (e) => /\bcaldas\s+novas?\b/i.test(e), t = (e) => btoa(unescape(encodeURIComponent(JSON.stringify(e)))), n = (e) => {
	try {
		let t = JSON.parse(decodeURIComponent(escape(atob(e))));
		return Array.isArray(t?.hotels) ? t : null;
	} catch {
		return null;
	}
}, r = {
	hotel: {
		kind: "fixed",
		value: 0
	},
	air: {
		kind: "fixed",
		value: 0
	},
	bus: {
		kind: "fixed",
		value: 0
	}
}, i = (e, t) => e.transport?.mode === "air" ? t.air : e.transport?.mode === "bus" ? t.bus : t.hotel, a = (e) => Math.round((e + 2 ** -52) * 100) / 100, o = (e, t) => 110 * (e + t.filter((e) => e > 5).length);
function s(t) {
	if (!t.transport || t.transport.mode === "none") return 0;
	if (t.transport.mode === "bus" && e(t.destino)) {
		let e = t.childAges ?? [], n = Number(t.hospedes.match(/(\d+)\s*hóspede/)?.[1] ?? t.hospedes.match(/^\d+$/)?.[0] ?? 2);
		return o(t.adults ?? Math.max(0, n - e.length), e);
	}
	return t.transport.price ?? 0;
}
function c(e, t, n = r) {
	let o = a(e + s(t) + (t.extras ?? []).reduce((e, t) => e + t.cost, 0)), c = i(t, n), l = a(c.kind === "percent" ? o * c.value / 100 : c.value);
	return {
		cost: o,
		commission: l,
		total: a(o + l)
	};
}
//#endregion
//#region src/lib/customer-proposal.ts
function l(e, t) {
	let n = e.s, r = (e) => ({
		company: e.company,
		departure: e.departure,
		arrival: e.arrival,
		ticket: e.ticket,
		from: e.from ?? "",
		to: e.to ?? "",
		duration: e.duration ?? "",
		stops: e.stops ?? "",
		airline: e.airline,
		flightNumber: e.flightNumber,
		departureDate: e.departureDate,
		arrivalDate: e.arrivalDate,
		fareCategory: e.fareCategory,
		connections: e.connections,
		connectionDetails: e.connectionDetails,
		baggage: e.baggage
	}), i = (e) => ({
		id: e.id,
		airline: e.airline,
		flightNumber: e.flightNumber,
		from: e.from,
		to: e.to,
		departure: e.departure,
		arrival: e.arrival,
		duration: e.duration,
		stops: e.stops,
		travelClass: e.travelClass,
		bags: e.bags,
		departureDate: e.departureDate,
		arrivalDate: e.arrivalDate,
		fareCategory: e.fareCategory,
		connections: e.connections,
		connectionDetails: e.connectionDetails,
		baggage: e.baggage
	});
	return {
		s: {
			...n.blackFriday === !0 ? { blackFriday: !0 } : {},
			destino: n.destino,
			checkin: n.checkin,
			checkout: n.checkout,
			hospedes: n.hospedes,
			cliente: n.cliente ?? "",
			origem: n.origem ?? "",
			paymentRules: n.paymentRules,
			...n.interestFreeInstallments === void 0 ? {} : { interestFreeInstallments: n.interestFreeInstallments },
			rooms: n.rooms ?? 1,
			adults: n.adults ?? 2,
			childAges: n.childAges ?? [],
			...n.roomOccupancies ? { roomOccupancies: n.roomOccupancies } : {},
			rav: 0,
			extras: (n.extras ?? []).map((e) => ({
				name: e.name,
				cost: 0
			})),
			...n.transport ? { transport: {
				mode: n.transport.mode,
				outbound: r(n.transport.outbound),
				inbound: r(n.transport.inbound),
				travelClass: n.transport.travelClass ?? "",
				bags: n.transport.bags ?? ""
			} } : {},
			...n.selectedFlightOptions ? { selectedFlightOptions: {
				out: (n.selectedFlightOptions.out ?? []).map(i),
				back: (n.selectedFlightOptions.back ?? []).map(i)
			} } : {},
			...n.multiHotelStays?.length ? { multiHotelStays: n.multiHotelStays.map((e, t) => ({
				checkin: e.checkin,
				checkout: e.checkout,
				...e.hotel ? { hotel: {
					id: `multi-public-${t}`,
					name: e.hotel.name,
					address: e.hotel.address,
					stars: e.hotel.stars,
					room: e.hotel.room ?? "",
					image: e.hotel.image,
					images: e.hotel.images ?? [],
					...e.hotel.provider ? { provider: e.hotel.provider } : {},
					...e.hotel.hotelId === void 0 ? {} : { hotelId: e.hotel.hotelId },
					...e.hotel.rating === void 0 ? {} : { rating: e.hotel.rating },
					...e.hotel.reviewCount === void 0 ? {} : { reviewCount: e.hotel.reviewCount },
					...e.hotel.publicDetails ? { publicDetails: e.hotel.publicDetails } : {},
					nightly: 0,
					total: 0,
					x: 50,
					y: 50
				} } : {}
			})) } : {}
		},
		hotels: e.hotels.map((e) => {
			let r = n.multiHotelStays?.length ? n.extras ?? [] : e.extras ?? n.extras ?? [];
			return {
				name: e.name,
				address: e.address,
				stars: e.stars,
				room: e.room ?? "",
				image: e.image,
				...e.hotelId === void 0 ? {} : { hotelId: e.hotelId },
				...e.provider === "airbnb" || e.provider === "trivago" || e.provider === "booking" ? {
					provider: e.provider,
					...e.providerListingId && e.provider !== "booking" ? { providerListingId: e.providerListingId } : {},
					...e.sourceUrl && e.provider !== "booking" ? { sourceUrl: e.sourceUrl } : {},
					...e.rating == null ? {} : { rating: e.rating },
					...e.reviewCount == null ? {} : { reviewCount: e.reviewCount },
					images: e.images ?? [],
					...e.publicDetails ? { publicDetails: e.publicDetails } : {},
					...e.totalEstimated ? { totalEstimated: !0 } : {}
				} : {},
				extras: r.map((e) => ({
					name: e.name,
					cost: 0
				})),
				nightly: 0,
				total: c(e.total, {
					...n,
					extras: r
				}, t).total
			};
		})
	};
}
//#endregion
//#region node_modules/zod/v4/core/util.js
function u(e) {
	let t = Object.values(e).filter((e) => typeof e == "number");
	return Object.entries(e).filter(([e, n]) => t.indexOf(+e) === -1).map(([e, t]) => t);
}
function d(e, t = "|") {
	return e.map((e) => me(e)).join(t);
}
function f(e, t) {
	return typeof t == "bigint" ? t.toString() : t;
}
var p = class {
	constructor(e) {
		this._getter = e, this._value = void 0;
	}
	get value() {
		let e = this._getter;
		return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
	}
};
function m(e) {
	return new p(e);
}
function h(e) {
	return e == null;
}
function ee(e) {
	let t = +!!e.startsWith("^"), n = e.endsWith("$") ? e.length - 1 : e.length;
	return e.slice(t, n);
}
function te(e, t) {
	let n = e / t, r = Math.round(n), i = 4 * 2 ** -52 * Math.max(Math.abs(n), 1);
	return Math.abs(n - r) < i ? 0 : n - r;
}
function g(e, t, n) {
	Object.defineProperty(e, t, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
}
function ne(e) {
	let t = Object.getOwnPropertyDescriptor(e, "shape");
	return t?.get ? t.get.raw : t?.value;
}
function _(e) {
	return ne(e._zod.def) ?? e._zod.def.shape;
}
function re(e, t, n) {
	Object.defineProperty(e, t, {
		get() {
			let e = n();
			return g(this, t, e), e;
		},
		enumerable: !0,
		configurable: !0
	});
}
function ie(e, t, n) {
	t in e ? g(e, t, n) : e[t] = n;
}
function v(e, t, n, r) {
	let i = _(t);
	for (let a of n) {
		let n = Object.getOwnPropertyDescriptor(i, a);
		n.enumerable && (n.get ? re(e, a, () => {
			let e = t._zod.def.shape[a];
			return r ? r(e, a) : e;
		}) : ie(e, a, r ? r(n.value, a) : n.value));
	}
}
function ae(e, t) {
	for (let n of Reflect.ownKeys(t)) {
		let r = Object.getOwnPropertyDescriptor(t, n);
		r.enumerable && (r.get ? re(e, n, () => t[n]) : ie(e, n, r.value));
	}
}
function y(...e) {
	let t = {};
	for (let n of e) {
		let e = Object.getOwnPropertyDescriptors(n);
		Object.assign(t, e);
	}
	return Object.defineProperties({}, t);
}
function oe(e) {
	return JSON.stringify(e);
}
function se(e) {
	return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var ce = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {};
function le(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
var ue = /* @__PURE__*/ m(() => {
	if (M.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare")) return !1;
	try {
		return Function(""), !0;
	} catch {
		return !1;
	}
});
function b(e) {
	if (le(e) === !1) return !1;
	let t = e.constructor;
	if (t === void 0 || typeof t != "function") return !0;
	let n = t.prototype;
	return le(n) !== !1 && Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") !== !1;
}
function de(e) {
	return b(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
var fe = /* @__PURE__*/ new Set([
	"string",
	"number",
	"symbol"
]);
function pe(e) {
	return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function x(e, t, n) {
	let r = new e._zod.constr(t ?? e._zod.def);
	return (!t || n?.parent) && (r._zod.parent = e), r;
}
function S(e) {
	let t = e;
	if (!t) return {};
	if (typeof t == "string") return { error: () => t };
	if (t?.message !== void 0) {
		if (t?.error !== void 0) throw Error("Cannot specify both `message` and `error` params");
		t.error = t.message;
	}
	return delete t.message, typeof t.error == "string" ? {
		...t,
		error: () => t.error
	} : t;
}
function me(e) {
	return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function he(e) {
	return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
var ge = {
	safeint: [-(2 ** 53 - 1), 2 ** 53 - 1],
	int32: [-2147483648, 2147483647],
	uint32: [0, 4294967295],
	float32: [-34028234663852886e22, 34028234663852886e22],
	float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, _e = {
	int64: [/* @__PURE__*/ BigInt("-9223372036854775808"), /* @__PURE__*/ BigInt("9223372036854775807")],
	uint64: [/* @__PURE__*/ BigInt(0), /* @__PURE__*/ BigInt("18446744073709551615")]
};
function ve(e, t) {
	let n = e._zod.def, r = n.checks;
	if (r && r.length > 0) throw Error(".pick() cannot be used on object schemas containing refinements");
	let i = {};
	return v(i, e, ye(e, t)), x(e, y(n, {
		shape: i,
		checks: []
	}));
}
function ye(e, t) {
	let n = _(e), r = [];
	for (let e of Reflect.ownKeys(t)) {
		if (!Object.getOwnPropertyDescriptor(n, e)?.enumerable) throw Error(`Unrecognized key: "${String(e)}"`);
		t[e] && r.push(e);
	}
	return r;
}
function be(e, t) {
	let n = e._zod.def, r = n.checks;
	if (r && r.length > 0) throw Error(".omit() cannot be used on object schemas containing refinements");
	let i = new Set(ye(e, t)), a = {};
	return v(a, e, Reflect.ownKeys(_(e)).filter((e) => !i.has(e))), x(e, y(n, {
		shape: a,
		checks: []
	}));
}
function xe(e, t) {
	if (!b(t)) throw Error("Invalid input to extend: expected a plain object");
	let n = e._zod.def.checks;
	if (n && n.length > 0) {
		let n = _(e);
		for (let e of Reflect.ownKeys(t)) if (Object.getOwnPropertyDescriptor(n, e) !== void 0) throw Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
	}
	return x(e, y(e._zod.def, { shape: Se(e, t) }));
}
function Se(e, t) {
	let n = {};
	return v(n, e, Reflect.ownKeys(_(e))), ae(n, t), n;
}
function Ce(e, t) {
	if (!b(t)) throw Error("Invalid input to safeExtend: expected a plain object");
	return x(e, y(e._zod.def, { shape: Se(e, t) }));
}
function we(e, t) {
	if (!t?._zod?.def) throw Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
	if (e._zod.def.checks?.length) throw Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
	let n = {};
	return v(n, e, Reflect.ownKeys(_(e))), v(n, t, Reflect.ownKeys(_(t))), x(e, y(e._zod.def, {
		shape: n,
		get catchall() {
			return t._zod.def.catchall;
		},
		checks: t._zod.def.checks ?? []
	}));
}
function Te(e, t, n, r = "partial") {
	let i = t._zod.def.checks;
	if (i && i.length > 0) throw Error(`.${r}() cannot be used on object schemas containing refinements`);
	let a = n ? new Set(ye(t, n)) : void 0, o = {};
	return v(o, t, Reflect.ownKeys(_(t)), e && ((t, n) => a && !a.has(n) ? t : new e({
		type: "optional",
		innerType: t
	}))), x(t, y(t._zod.def, {
		shape: o,
		checks: []
	}));
}
function Ee(e, t, n) {
	let r = n ? new Set(ye(t, n)) : void 0, i = {};
	return v(i, t, Reflect.ownKeys(_(t)), (t, n) => r && !r.has(n) ? t : new e({
		type: "nonoptional",
		innerType: t
	})), x(t, y(t._zod.def, { shape: i }));
}
function C(e, t = 0) {
	if (e.aborted === !0) return !0;
	for (let n = t; n < e.issues.length; n++) if (e.issues[n]?.continue !== !0) return !0;
	return !1;
}
function De(e, t = 0) {
	if (e.aborted === !0) return !0;
	for (let n = t; n < e.issues.length; n++) if (e.issues[n]?.continue === !1) return !0;
	return !1;
}
function Oe(e, t) {
	return t.map((t) => {
		var n;
		return (n = t).path ?? (n.path = []), t.path.unshift(e), t;
	});
}
function w(e) {
	return typeof e == "string" ? e : e?.message;
}
function ke(e) {
	let t = [];
	for (let n of e ?? []) {
		let e = n._zod.def;
		if (!/_(length|size)$|_equals$/.test(e.check)) break;
		let r = e.maximum ?? e.length ?? e.size;
		r >= 0 && t.push([r, n]);
	}
	return t;
}
function Ae(e, t, n) {
	var r;
	for (let i = t; i < e.length; i++) (r = e[i]).schema ?? (r.schema = n);
}
function T(e, t, n) {
	var r;
	let i = e.inst?._zod?.traits;
	i?.has("$ZodType") && (i.has("$ZodCheck") ? (r = e).schema ?? (r.schema = e.inst) : e.schema = e.inst);
	let a = e.schema === e.inst ? void 0 : e.schema?._zod.def?.error, o = e.message ? e.message : w(e.inst?._zod.def?.error?.(e)) ?? w(a?.(e)) ?? w(t?.error?.(e)) ?? w(n.customError?.(e)) ?? w(n.localeError?.(e)) ?? "Invalid input", s = {};
	for (let t of Object.keys(e)) t !== "inst" && t !== "schema" && t !== "continue" && t !== "input" && t !== "__proto__" && (s[t] = e[t]);
	return s.path ??= [], s.message = o, t?.reportInput && (s.input = e.input), s;
}
var je = /[\uD800-\uDBFF]/;
function Me(e) {
	let t = e.length;
	if (!je.test(e)) return t;
	let n = t;
	for (let r = 0; r < t - 1; r++) (e.charCodeAt(r) & 64512) == 55296 && (e.charCodeAt(r + 1) & 64512) == 56320 && (n--, r++);
	return n;
}
function Ne(e) {
	return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function Pe(e) {
	let t = typeof e;
	switch (t) {
		case "number": return Number.isNaN(e) ? "nan" : "number";
		case "object": {
			if (e === null) return "null";
			if (Array.isArray(e)) return "array";
			let t = e;
			if (t && Object.getPrototypeOf(t) !== Object.prototype && "constructor" in t && t.constructor) return t.constructor.name;
		}
	}
	return t;
}
function E(...e) {
	let [t, n, r] = e;
	return typeof t == "string" ? {
		message: t,
		code: "custom",
		input: n,
		inst: r
	} : { ...t };
}
function Fe(e, t) {
	for (let n in t) {
		let r = Object.getOwnPropertyDescriptor(t, n);
		r.get ? Object.defineProperty(e, n, {
			...r,
			enumerable: !1
		}) : Re(e, n, r.value);
	}
}
function D(e, t, n, r = !0) {
	return Object.defineProperty(e, t, {
		configurable: !0,
		writable: !0,
		enumerable: r,
		value: n
	}), n;
}
function Ie(e, t, n) {
	return D(e, t, n, !1);
}
function Le(e, t) {
	for (let n in e) {
		let r = e[n];
		Object.defineProperty(t, n, {
			configurable: !0,
			enumerable: !0,
			get() {
				return D(this, n, r(this));
			},
			set(e) {
				D(this, n, e);
			}
		});
	}
	return t;
}
function Re(e, t, n) {
	Object.defineProperty(e, t, {
		configurable: !0,
		get() {
			return this == null ? n : D(this, t, n.bind(this));
		},
		set(e) {
			D(this, t, e);
		}
	});
}
function ze(e, t) {
	let n = Object.getPrototypeOf(e);
	return t in n ? void 0 : n;
}
var Be, O = !1, Ve = {
	configurable: !0,
	get() {
		O = !0;
	}
};
function k(e, t, n) {
	let r = Object.getPrototypeOf(e._zod);
	if (t in r && Be !== e._zod) {
		Be = void 0;
		return;
	}
	Be = e._zod, Object.defineProperty(r, t, {
		configurable: !0,
		get() {
			Object.defineProperty(this, t, Ve);
			let e = O;
			O = !1;
			try {
				let r = n(this);
				return O ? delete this[t] : Object.defineProperty(this, t, {
					configurable: !0,
					writable: !0,
					value: r
				}), O ||= e, r;
			} catch (n) {
				throw delete this[t], O ||= e, n;
			}
		},
		set(e) {
			Object.defineProperty(this, t, {
				configurable: !0,
				writable: !0,
				value: e
			});
		}
	});
}
function He(e, t, n, r) {
	let i = ze(e, t);
	i && Object.defineProperty(i, t, {
		configurable: !0,
		get() {
			let e = {
				configurable: !0,
				writable: !0,
				enumerable: r,
				value: void 0
			};
			return Object.defineProperty(this, t, e), e.value = n(this), Object.defineProperty(this, t, e), e.value;
		},
		set(e) {
			Object.defineProperty(this, t, {
				configurable: !0,
				writable: !0,
				enumerable: r,
				value: e
			});
		}
	});
}
var Ue = "~constantCatch";
function We(e) {
	let t = () => e;
	return t[Ue] = !0, t;
}
//#endregion
//#region node_modules/zod/v4/core/core.js
var Ge, Ke = {
	value: void 0,
	enumerable: !1
}, qe = "captureStackTrace" in Error ? Error : null;
function Je(e) {
	let t = qe;
	if (t) {
		let n = t.stackTraceLimit;
		if (typeof n == "number") {
			try {
				t.stackTraceLimit = 0;
			} catch {
				return qe = null, new e();
			}
			try {
				return new e();
			} finally {
				t.stackTraceLimit = n;
			}
		}
	}
	return new e();
}
function A(e, t, n, r) {
	let i = {};
	function a(e) {
		this.def = e, this.constr = d, this.traits = /* @__PURE__ */ new Set();
	}
	a.prototype = i;
	let o = n, s = o && /* @__PURE__ */ new WeakSet();
	function c(n, r) {
		if (!n._zod) {
			Ke.value = new a(r);
			try {
				Object.defineProperty(n, "_zod", Ke);
			} finally {
				Ke.value = void 0;
			}
		} else if (n._zod.traits.has(e)) return;
		if (n._zod.traits.add(e), t(n, r), s) {
			let e = Object.getPrototypeOf(n), t = n._zod.constr.prototype, r = e;
			for (; r && r !== t;) r = Object.getPrototypeOf(r);
			let i = r ?? e;
			s.has(i) || (s.add(i), Fe(i, o));
		}
		let i = d.prototype;
		for (let e in i) Object.prototype.hasOwnProperty.call(i, e) && (e in n || (n[e] = i[e].bind(n)));
	}
	let l = r?.Parent ?? Object;
	class u extends l {}
	Object.defineProperty(u, "name", { value: e });
	function d(e) {
		let t = r?.Parent ? Je(u) : this;
		c(t, e);
		let n = t._zod.deferred;
		if (n) {
			for (let e of n) e();
			t._zod.deferred = void 0;
		}
		let i = globalThis.__zod_globalConfig?.postProcessor;
		return i && i(t), t;
	}
	return Object.defineProperty(d, "init", { value: c }), Object.defineProperty(d, Symbol.hasInstance, { value: (t) => r?.Parent && t instanceof r.Parent ? !0 : t?._zod?.traits?.has(e) }), Object.defineProperty(d, "name", { value: e }), d;
}
var j = class extends Error {
	constructor() {
		super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
	}
}, Ye = class extends Error {
	constructor(e) {
		super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
	}
};
(Ge = globalThis).__zod_globalConfig ?? (Ge.__zod_globalConfig = {});
var M = globalThis.__zod_globalConfig;
function N(e) {
	return e && Object.assign(M, e), M;
}
//#endregion
//#region node_modules/zod/v4/core/errors.js
function Xe() {
	let e = this._zod;
	return e.message ??= JSON.stringify(e.def, f, 2), e.message;
}
function Ze(e) {
	this._zod.message = e;
}
var Qe = {
	get: Xe,
	set: Ze,
	enumerable: !0,
	configurable: !0
}, $e = {
	value: void 0,
	enumerable: !1
}, et = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), tt = (e, t) => {
	e.name = "$ZodError", $e.value = t, Object.defineProperty(e, "issues", $e), $e.value = void 0, Object.defineProperty(e, "message", Qe);
	let n = Object.getPrototypeOf(e);
	et.has(n) || (et.add(n), Object.defineProperty(n, "toString", {
		configurable: !0,
		enumerable: !1,
		get() {
			let e = () => this.message;
			return Object.defineProperty(this, "toString", {
				value: e,
				configurable: !0,
				writable: !0
			}), e;
		},
		set(e) {
			Object.defineProperty(this, "toString", {
				value: e,
				configurable: !0,
				writable: !0
			});
		}
	}));
}, nt = A("$ZodError", tt);
A("$ZodError", tt, void 0, { Parent: Error });
function rt(e, t, n) {
	return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, {
		value: n(),
		writable: !0,
		enumerable: !0,
		configurable: !0
	}) : e[t] = n()), e[t];
}
function it(e, t = (e) => e.message) {
	let n = {}, r = [];
	for (let i of e.issues) i.path.length > 0 ? rt(n, i.path[0], () => []).push(t(i)) : r.push(t(i));
	return {
		formErrors: r,
		fieldErrors: n
	};
}
function at(e, t = (e) => e.message) {
	let n = { _errors: [] }, r = (e, i = []) => {
		for (let a of e.issues) if (a.code === "invalid_union" && a.errors.length) a.errors.map((e) => r({ issues: e }, [...i, ...a.path]));
		else if (a.code === "invalid_key") r({ issues: a.issues }, [...i, ...a.path]);
		else if (a.code === "invalid_element") r({ issues: a.issues }, [...i, ...a.path]);
		else {
			let e = [...i, ...a.path];
			if (e.length === 0) n._errors.push(t(a));
			else {
				let r = n, i = 0;
				for (; i < e.length;) {
					let n = e[i], o = i === e.length - 1;
					if (n === "_errors") {
						o && r._errors.push(t(a)), i++;
						continue;
					}
					Object.prototype.hasOwnProperty.call(r, n) || Object.defineProperty(r, n, {
						value: { _errors: [] },
						enumerable: !0,
						writable: !0,
						configurable: !0
					});
					let s = r[n];
					o && s._errors.push(t(a)), r = s, i++;
				}
			}
		}
	};
	return r(e), n;
}
//#endregion
//#region node_modules/zod/v4/core/parse.js
function ot(e, t) {
	return {
		callee: t?.callee ?? e,
		Err: t?.Err
	};
}
var st = (e) => {
	let t = (n, r, i, a) => {
		let o = i ? {
			...i,
			async: !1
		} : { async: !1 }, s = n._zod.run({
			value: r,
			issues: []
		}, o);
		if (s instanceof Promise) throw new j();
		if (s.issues.length) {
			let n = new ((a?.Err) ?? e)(s.issues.map((e) => T(e, o, N())));
			throw ce(n, a?.callee ?? t), n;
		}
		return s.value;
	};
	return t;
}, ct = (e) => {
	let t = async (n, r, i, a) => {
		let o = i ? {
			...i,
			async: !0
		} : { async: !0 }, s = n._zod.run({
			value: r,
			issues: []
		}, o);
		if (s instanceof Promise && (s = await s), s.issues.length) {
			let n = new ((a?.Err) ?? e)(s.issues.map((e) => T(e, o, N())));
			throw ce(n, a?.callee ?? t), n;
		}
		return s.value;
	};
	return t;
}, lt = (e) => (t, n, r) => {
	let i = r ? {
		...r,
		async: !1
	} : { async: !1 }, a = t._zod.run({
		value: n,
		issues: []
	}, i);
	if (a instanceof Promise) throw new j();
	return a.issues.length ? ut(e, a.issues, i) : {
		success: !0,
		data: a.value
	};
};
function ut(e, t, n) {
	let r;
	return {
		success: !1,
		get error() {
			return r || (r = new e(t.map((e) => T(e, n, N()))), t = void 0, n = void 0), r;
		},
		set error(e) {
			r = e, t = void 0, n = void 0;
		}
	};
}
var dt = (e) => async (t, n, r) => {
	let i = r ? {
		...r,
		async: !0
	} : { async: !0 }, a = t._zod.run({
		value: n,
		issues: []
	}, i);
	return a instanceof Promise && (a = await a), a.issues.length ? ut(e, a.issues, i) : {
		success: !0,
		data: a.value
	};
}, ft = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), pt = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), mt = ((e, t, n) => {
	let r = e._zod.bag.validator;
	if (r !== void 0) {
		if (r(t) !== ft) return !0;
		if (r.definite === !0 && n === void 0) return !1;
	}
	return ht(e, t, n);
});
function ht(e, t, n) {
	let r = n ? {
		...n,
		async: !1,
		abortEarly: !0
	} : {
		async: !1,
		abortEarly: !0
	}, i = e._zod.bag.fallbackRun, a;
	if (i ? (r[pt] = !0, a = i({
		value: t,
		issues: []
	}, r)) : a = e._zod.run({
		value: t,
		issues: []
	}, r), a instanceof Promise) throw new j();
	return a.issues.length === 0;
}
var gt = async (e, t, n) => {
	let r = n ? {
		...n,
		async: !0,
		abortEarly: !0
	} : {
		async: !0,
		abortEarly: !0
	}, i = e._zod.run({
		value: t,
		issues: []
	}, r);
	return i instanceof Promise && (i = await i), i.issues.length === 0;
}, _t = (e) => {
	let t = st(e), n = (e, r, i, a) => {
		let o = i ? {
			...i,
			direction: "backward"
		} : { direction: "backward" };
		return t(e, r, o, ot(n, a));
	};
	return n;
}, vt = (e) => {
	let t = st(e), n = (e, r, i, a) => t(e, r, i, ot(n, a));
	return n;
}, yt = (e) => {
	let t = ct(e), n = async (e, r, i, a) => {
		let o = i ? {
			...i,
			direction: "backward"
		} : { direction: "backward" };
		return await t(e, r, o, ot(n, a));
	};
	return n;
}, bt = (e) => {
	let t = ct(e), n = async (e, r, i, a) => await t(e, r, i, ot(n, a));
	return n;
}, xt = (e) => (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return lt(e)(t, n, i);
}, St = (e) => (t, n, r) => lt(e)(t, n, r), Ct = (e) => async (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return dt(e)(t, n, i);
}, wt = (e) => async (t, n, r) => dt(e)(t, n, r), Tt = /^[cC][0-9a-z]{6,}$/, Et = /^[0-9a-z]+$/, Dt = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Ot = /^[0-9a-vA-V]{20}$/, kt = /^[A-Za-z0-9]{27}$/, At = /^[a-zA-Z0-9_-]{21}$/;
function jt(e) {
	return RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
var Mt = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Nt = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Pt = (e) => e ? RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Ft = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, It = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Lt() {
	return new RegExp(It, "u");
}
var Rt = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, zt = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Bt = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Vt = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Ht = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Ut = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Wt = /^https?$/, Gt = /^\+[1-9]\d{6,14}$/, Kt = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function qt(e) {
	return RegExp(`^${e}$`);
}
var Jt = /*@__PURE__*/ qt(Kt);
function Yt(e) {
	let t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
	return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Xt(e) {
	return RegExp(`^${Yt(e)}$`);
}
function Zt(e) {
	let t = ["Z"];
	e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
	let n = `${Yt({
		precision: e.precision,
		seconds: !0
	})}(?:${t.join("|")})`, r = e.local ? `${n}|${Yt({ precision: e.precision })}` : n;
	return RegExp(`^${Kt}T(?:${r})$`);
}
var Qt = /^[\s\S]{0,}$/, $t = /^-?\d+(?:\.\d+)?$/, en = /^(?:true|false)$/i, tn = /^[^A-Z]*$/, nn = /^[^a-z]*$/, P = /*@__PURE__*/ A("$ZodCheck", (e, t) => {
	var n;
	e._zod ??= {}, e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), rn = (e) => {
	let t = e.value;
	return !h(t) && t.length !== void 0;
}, an = {
	number: "number",
	bigint: "bigint",
	object: "date"
}, on = /*@__PURE__*/ A("$ZodCheckLessThan", (e, t) => {
	P.init(e, t);
	let n = an[typeof t.value];
	e._zod.check = (r) => {
		(t.inclusive ? r.value <= t.value : r.value < t.value) || r.issues.push({
			origin: an[typeof r.value] ?? n,
			code: "too_big",
			maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
			input: r.value,
			inclusive: t.inclusive,
			inst: e,
			continue: !t.abort
		});
	};
}), sn = /*@__PURE__*/ A("$ZodCheckGreaterThan", (e, t) => {
	P.init(e, t);
	let n = an[typeof t.value];
	e._zod.check = (r) => {
		(t.inclusive ? r.value >= t.value : r.value > t.value) || r.issues.push({
			origin: an[typeof r.value] ?? n,
			code: "too_small",
			minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
			input: r.value,
			inclusive: t.inclusive,
			inst: e,
			continue: !t.abort
		});
	};
}), cn = /*@__PURE__*/ A("$ZodCheckMultipleOf", (e, t) => {
	P.init(e, t), e._zod.check = (n) => {
		if (typeof n.value != typeof t.value) throw Error("Cannot mix number and bigint in multiple_of check.");
		(typeof n.value == "bigint" ? t.value !== BigInt(0) && n.value % t.value === BigInt(0) : te(n.value, t.value) === 0) || n.issues.push({
			origin: typeof n.value,
			code: "not_multiple_of",
			divisor: t.value,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), ln = /*@__PURE__*/ A("$ZodCheckNumberFormat", (e, t) => {
	P.init(e, t), t.format = t.format || "float64";
	let n = t.format?.includes("int"), r = n ? "int" : "number", [i, a] = ge[t.format];
	e._zod.check = (o) => {
		let s = o.value;
		if (n) {
			if (!Number.isInteger(s)) {
				o.issues.push({
					expected: r,
					format: t.format,
					code: "invalid_type",
					continue: !1,
					input: s,
					inst: e
				});
				return;
			}
			if (!Number.isSafeInteger(s)) {
				s > 0 ? o.issues.push({
					input: s,
					code: "too_big",
					maximum: 2 ** 53 - 1,
					note: "Integers must be within the safe integer range.",
					inst: e,
					origin: r,
					inclusive: !0,
					continue: !t.abort
				}) : o.issues.push({
					input: s,
					code: "too_small",
					minimum: -(2 ** 53 - 1),
					note: "Integers must be within the safe integer range.",
					inst: e,
					origin: r,
					inclusive: !0,
					continue: !t.abort
				});
				return;
			}
		}
		s < i && o.issues.push({
			origin: "number",
			input: s,
			code: "too_small",
			minimum: i,
			inclusive: !0,
			inst: e,
			continue: !t.abort
		}), s > a && o.issues.push({
			origin: "number",
			input: s,
			code: "too_big",
			maximum: a,
			inclusive: !0,
			inst: e,
			continue: !t.abort
		});
	};
}), un = /*@__PURE__*/ A("$ZodCheckMaxLength", (e, t) => {
	var n;
	P.init(e, t), (n = e._zod.def).when ?? (n.when = rn), e._zod.check = (n) => {
		let r = n.value, i = r.length;
		if ((typeof r == "string" && i > t.maximum ? Me(r) : i) <= t.maximum) return;
		let a = Ne(r);
		n.issues.push({
			origin: a,
			code: "too_big",
			maximum: t.maximum,
			inclusive: !0,
			input: r,
			inst: e,
			continue: !t.abort
		});
	};
}), dn = /*@__PURE__*/ A("$ZodCheckMinLength", (e, t) => {
	var n;
	P.init(e, t), (n = e._zod.def).when ?? (n.when = rn), e._zod.check = (n) => {
		let r = n.value, i = r.length;
		if ((typeof r == "string" && i >= t.minimum && i < t.minimum * 2 ? Me(r) : i) >= t.minimum) return;
		let a = Ne(r);
		n.issues.push({
			origin: a,
			code: "too_small",
			minimum: t.minimum,
			inclusive: !0,
			input: r,
			inst: e,
			continue: !t.abort
		});
	};
}), fn = /*@__PURE__*/ A("$ZodCheckLengthEquals", (e, t) => {
	var n;
	P.init(e, t), (n = e._zod.def).when ?? (n.when = rn), e._zod.check = (n) => {
		let r = n.value, i = r.length, a = typeof r == "string" && i >= t.length && i <= t.length * 2 ? Me(r) : i;
		if (a === t.length) return;
		let o = Ne(r), s = a > t.length;
		n.issues.push({
			origin: o,
			...s ? {
				code: "too_big",
				maximum: t.length
			} : {
				code: "too_small",
				minimum: t.length
			},
			inclusive: !0,
			exact: !0,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), pn = /*@__PURE__*/ A("$ZodCheckStringFormat", (e, t) => {
	var n, r;
	P.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (n) => {
		t.pattern.lastIndex = 0, !t.pattern.test(n.value) && n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: t.format,
			input: n.value,
			...t.pattern ? { pattern: t.pattern.toString() } : {},
			inst: e,
			continue: !t.abort
		});
	}) : (r = e._zod).check ?? (r.check = () => {});
}), mn = /*@__PURE__*/ A("$ZodCheckRegex", (e, t) => {
	pn.init(e, t), e._zod.check = (n) => {
		t.pattern.lastIndex = 0, !t.pattern.test(n.value) && n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "regex",
			input: n.value,
			pattern: t.pattern.toString(),
			inst: e,
			continue: !t.abort
		});
	};
}), hn = /*@__PURE__*/ A("$ZodCheckLowerCase", (e, t) => {
	t.pattern ??= tn, pn.init(e, t);
}), gn = /*@__PURE__*/ A("$ZodCheckUpperCase", (e, t) => {
	t.pattern ??= nn, pn.init(e, t);
}), _n = /*@__PURE__*/ A("$ZodCheckIncludes", (e, t) => {
	P.init(e, t);
	let n = pe(t.includes);
	t.pattern = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n), e._zod.check = (n) => {
		n.value.includes(t.includes, t.position) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "includes",
			includes: t.includes,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), vn = /*@__PURE__*/ A("$ZodCheckStartsWith", (e, t) => {
	P.init(e, t);
	let n = RegExp(`^${pe(t.prefix)}.*`);
	t.pattern ??= n, e._zod.check = (n) => {
		n.value.startsWith(t.prefix) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "starts_with",
			prefix: t.prefix,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), yn = /*@__PURE__*/ A("$ZodCheckEndsWith", (e, t) => {
	P.init(e, t);
	let n = RegExp(`.*${pe(t.suffix)}$`);
	t.pattern ??= n, e._zod.check = (n) => {
		n.value.endsWith(t.suffix) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "ends_with",
			suffix: t.suffix,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), bn = /*@__PURE__*/ A("$ZodCheckOverwrite", (e, t) => {
	P.init(e, t), e._zod.check = (e) => {
		e.value = t.tx(e.value);
	};
}), xn = class {
	constructor(e = [], t = {}) {
		this.content = [], this.indent = 0, this.args = e, this.closed = t;
	}
	indented(e) {
		this.indent += 1;
		try {
			e(this);
		} finally {
			--this.indent;
		}
	}
	write(e) {
		if (typeof e == "function") {
			e(this, { execution: "sync" }), e(this, { execution: "async" });
			return;
		}
		let t = e.split("\n").filter((e) => e), n = Math.min(...t.map((e) => e.length - e.trimStart().length)), r = t.map((e) => e.slice(n)).map((e) => " ".repeat(this.indent * 2) + e);
		for (let e of r) this.content.push(e);
	}
	compile() {
		let e = Function, t = this?.content ?? [""];
		return new e(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {\n${t.join("\n")}\n};`)(...Object.values(this.closed));
	}
}, Sn = {
	major: 4,
	minor: 6,
	patch: 7
}, F = /*@__PURE__*/ A("$ZodType", (e, t) => {
	var n;
	e ??= {}, e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Sn;
	let r = e._zod.def.checks, i = e._zod.traits.has("$ZodCheck") ? [e, ...r ?? []] : r?.length ? [...r] : [];
	for (let t of i) for (let n of t._zod.onattach) n(e);
	if (i.length === 0) (n = e._zod).deferred ?? (n.deferred = []), e._zod.deferred?.push(() => {
		e._zod.run = e._zod.parse;
	});
	else {
		let t = (t, n, r) => {
			if (t.memo) return t;
			let i = C(t), a;
			for (let o of n) {
				if (o._zod.def.when) {
					if (De(t) || !o._zod.def.when(t)) continue;
				} else if (i) continue;
				let n = t.issues.length, s = o._zod.check(t);
				if (s instanceof Promise && r?.async === !1) throw new j();
				if (a || s instanceof Promise) a = (a ?? Promise.resolve()).then(async () => {
					await s, t.issues.length !== n && (Ae(t.issues, n, e), i ||= C(t, n));
				});
				else {
					if (t.issues.length === n) continue;
					Ae(t.issues, n, e), i ||= C(t, n);
				}
			}
			return a ? a.then(() => t) : t;
		}, n = (n, r, a) => {
			if (C(n)) return n.aborted = !0, n;
			let o = t(r, i, a);
			if (o instanceof Promise) {
				if (a.async === !1) throw new j();
				return o.then((t) => e._zod.parse(t, a));
			}
			return e._zod.parse(o, a);
		};
		e._zod.run = (r, a) => {
			if (a.skipChecks) return e._zod.parse(r, a);
			if (a.direction === "backward") {
				let t = e._zod.parse({
					value: r.value,
					issues: []
				}, {
					...a,
					skipChecks: !0
				});
				return t instanceof Promise ? t.then((e) => n(e, r, a)) : n(t, r, a);
			}
			let o = e._zod.parse(r, a);
			if (o instanceof Promise) {
				if (a.async === !1) throw new j();
				return o.then((e) => t(e, i, a));
			}
			return t(o, i, a);
		};
	}
}, {
	get "~standard"() {
		return Ie(this, "~standard", Tn(this));
	},
	set "~standard"(e) {
		D(this, "~standard", e);
	}
}), Cn = (e, t) => e.issues.length ? { issues: e.issues.map((e) => T(e, t, N())) } : { value: e.value };
async function wn(e, t) {
	let n = { async: !0 };
	return Cn(await e._zod.run({
		value: t,
		issues: []
	}, n), n);
}
function Tn(e) {
	return {
		validate: (t) => {
			let n = { async: !1 };
			try {
				let r = e._zod.run({
					value: t,
					issues: []
				}, n);
				if (!(r instanceof Promise)) return Cn(r, n);
			} catch {}
			return wn(e, t);
		},
		vendor: "zod",
		version: 1
	};
}
var En = /*@__PURE__*/ A("$ZodString", (e, t) => {
	F.init(e, t), e._zod.pattern = t.pattern ?? Qt, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = String(n.value);
		} catch {}
		return typeof n.value == "string" || n.issues.push({
			expected: "string",
			code: "invalid_type",
			input: n.value,
			inst: e
		}), n;
	};
}), I = /*@__PURE__*/ A("$ZodStringFormat", (e, t) => {
	pn.init(e, t), En.init(e, t);
}), Dn = /*@__PURE__*/ A("$ZodGUID", (e, t) => {
	t.pattern ??= Nt, I.init(e, t);
}), On = /*@__PURE__*/ A("$ZodUUID", (e, t) => {
	if (t.version) {
		let e = {
			v1: 1,
			v2: 2,
			v3: 3,
			v4: 4,
			v5: 5,
			v6: 6,
			v7: 7,
			v8: 8
		}[t.version];
		if (e === void 0) throw Error(`Invalid UUID version: "${t.version}"`);
		t.pattern ??= Pt(e);
	} else t.pattern ??= Pt();
	I.init(e, t);
}), kn = /*@__PURE__*/ A("$ZodEmail", (e, t) => {
	t.pattern ??= Ft, I.init(e, t);
});
function An(e) {
	try {
		return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
	} catch {
		return !1;
	}
}
function jn(e, t) {
	return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? An(e) || 2 : Mn(e, t);
}
function Mn(e, t) {
	if (!t.normalize && t.protocol?.source === Wt.source && !/^https?:\/\//i.test(e)) return 1;
	try {
		if (typeof URL < "u") {
			let t = URL;
			if (typeof t.parse == "function") return t.parse(e) ?? 2;
		}
		return new URL(e);
	} catch {
		return 2;
	}
}
var Nn = /[\t\n\r]/g;
function Pn(e) {
	return e.replace(Nn, "");
}
function Fn(e, t) {
	return t.lastIndex = 0, t.test(e.hostname);
}
function In(e, t) {
	return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
var Ln = /*@__PURE__*/ A("$ZodURL", (e, t) => {
	I.init(e, t), e._zod.check = (n) => {
		try {
			let r = n.value.trim(), i = jn(r, t);
			if (i === 1) {
				n.issues.push({
					code: "invalid_format",
					format: "url",
					note: "Invalid URL format",
					input: n.value,
					inst: e,
					continue: !t.abort
				});
				return;
			}
			if (i === 2) {
				n.issues.push({
					code: "invalid_format",
					format: "url",
					input: n.value,
					inst: e,
					continue: !t.abort
				});
				return;
			}
			if (i === !0) {
				n.value = Pn(r);
				return;
			}
			t.hostname && !Fn(i, t.hostname) && n.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid hostname",
				pattern: t.hostname.source,
				input: n.value,
				inst: e,
				continue: !t.abort
			}), t.protocol && !In(i, t.protocol) && n.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid protocol",
				pattern: t.protocol.source,
				input: n.value,
				inst: e,
				continue: !t.abort
			}), n.value = t.normalize ? i.href : Pn(r);
			return;
		} catch {
			n.issues.push({
				code: "invalid_format",
				format: "url",
				input: n.value,
				inst: e,
				continue: !t.abort
			});
		}
	};
}), Rn = /*@__PURE__*/ A("$ZodEmoji", (e, t) => {
	t.pattern ??= Lt(), I.init(e, t);
}), zn = /*@__PURE__*/ A("$ZodNanoID", (e, t) => {
	if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1)) throw Error(`Invalid nanoid length: ${t.length}`);
	t.pattern ??= t.length === void 0 ? At : jt(t.length), I.init(e, t);
}), Bn = /*@__PURE__*/ A("$ZodCUID", (e, t) => {
	t.pattern ??= Tt, I.init(e, t);
}), Vn = /*@__PURE__*/ A("$ZodCUID2", (e, t) => {
	t.pattern ??= Et, I.init(e, t);
}), Hn = /*@__PURE__*/ A("$ZodULID", (e, t) => {
	t.pattern ??= Dt, I.init(e, t);
}), Un = /*@__PURE__*/ A("$ZodXID", (e, t) => {
	t.pattern ??= Ot, I.init(e, t);
}), Wn = /*@__PURE__*/ A("$ZodKSUID", (e, t) => {
	t.pattern ??= kt, I.init(e, t);
}), Gn = /*@__PURE__*/ A("$ZodISODateTime", (e, t) => {
	t.pattern ??= Zt(t), I.init(e, t);
}), Kn = /*@__PURE__*/ A("$ZodISODate", (e, t) => {
	t.pattern ??= Jt, I.init(e, t);
}), qn = /*@__PURE__*/ A("$ZodISOTime", (e, t) => {
	t.pattern ??= Xt(t), I.init(e, t);
}), Jn = /*@__PURE__*/ A("$ZodISODuration", (e, t) => {
	t.pattern ??= Mt, I.init(e, t);
}), Yn = /*@__PURE__*/ A("$ZodIPv4", (e, t) => {
	t.pattern ??= Rt, I.init(e, t);
}), Xn = /^[0-9a-fA-F:.]+$/;
function Zn(e) {
	return Xn.test(e) ? An(`http://[${e}]`) : !1;
}
var Qn = /*@__PURE__*/ A("$ZodIPv6", (e, t) => {
	t.pattern ??= zt, I.init(e, t), e._zod.check = (n) => {
		Zn(n.value) || n.issues.push({
			code: "invalid_format",
			format: "ipv6",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), $n = /*@__PURE__*/ A("$ZodCIDRv4", (e, t) => {
	t.pattern ??= Bt, I.init(e, t);
});
function er(e) {
	let t = e.split("/");
	if (t.length !== 2) return !1;
	let [n, r] = t;
	if (!r) return !1;
	let i = Number(r);
	return `${i}` !== r || i < 0 || i > 128 ? !1 : Zn(n);
}
var tr = /*@__PURE__*/ A("$ZodCIDRv6", (e, t) => {
	t.pattern ??= Vt, I.init(e, t), e._zod.check = (n) => {
		er(n.value) || n.issues.push({
			code: "invalid_format",
			format: "cidrv6",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
});
function nr(e) {
	if (e === "") return !0;
	if (/\s/.test(e) || e.length % 4 != 0) return !1;
	try {
		return atob(e), !0;
	} catch {
		return !1;
	}
}
var rr = /^[0-9a-zA-Z+/]*={0,2}$/, ir = /*@__PURE__*/ A("$ZodBase64", (e, t) => {
	t.pattern ??= rr, I.init(e, t), e._zod.check = (n) => {
		nr(n.value) || n.issues.push({
			code: "invalid_format",
			format: "base64",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), ar = /^[A-Za-z0-9_-]*$/;
function or(e) {
	if (!ar.test(e)) return !1;
	let t = e.replace(/[-_]/g, (e) => e === "-" ? "+" : "/");
	return nr(t.padEnd(Math.ceil(t.length / 4) * 4, "="));
}
var sr = /*@__PURE__*/ A("$ZodBase64URL", (e, t) => {
	t.pattern ??= ar, I.init(e, t), e._zod.check = (n) => {
		or(n.value) || n.issues.push({
			code: "invalid_format",
			format: "base64url",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), cr = /*@__PURE__*/ A("$ZodE164", (e, t) => {
	t.pattern ??= Gt, I.init(e, t);
});
function lr(e, t = null) {
	try {
		let n = e.split(".");
		if (n.length !== 3) return !1;
		let [r] = n;
		if (!r) return !1;
		let i = JSON.parse(atob(r));
		return !("typ" in i && i?.typ !== "JWT" || !i.alg || t && (!("alg" in i) || i.alg !== t));
	} catch {
		return !1;
	}
}
var ur = /*@__PURE__*/ A("$ZodJWT", (e, t) => {
	I.init(e, t), e._zod.check = (n) => {
		lr(n.value, t.alg) || n.issues.push({
			code: "invalid_format",
			format: "jwt",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), dr = /*@__PURE__*/ A("$ZodNumber", (e, t) => {
	F.init(e, t), e._zod.pattern = $t, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = Number(n.value);
		} catch {}
		let i = n.value;
		if (typeof i == "number" && !Number.isNaN(i) && Number.isFinite(i)) return n;
		let a = typeof i == "number" ? Number.isNaN(i) ? "NaN" : Number.isFinite(i) ? void 0 : String(i) : void 0;
		return n.issues.push({
			expected: "number",
			code: "invalid_type",
			input: i,
			inst: e,
			...a ? { received: a } : {}
		}), n;
	};
}), fr = /*@__PURE__*/ A("$ZodNumberFormat", (e, t) => {
	ln.init(e, t), dr.init(e, t);
}), pr = /*@__PURE__*/ A("$ZodBoolean", (e, t) => {
	F.init(e, t), e._zod.pattern = en, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = !!n.value;
		} catch {}
		let i = n.value;
		return typeof i == "boolean" || n.issues.push({
			expected: "boolean",
			code: "invalid_type",
			input: i,
			inst: e
		}), n;
	};
}), mr = /*@__PURE__*/ A("$ZodUnknown", (e, t) => {
	F.init(e, t), e._zod.parse = (e) => e;
}), hr = /*@__PURE__*/ A("$ZodNever", (e, t) => {
	F.init(e, t), e._zod.parse = (t, n) => (t.issues.push({
		expected: "never",
		code: "invalid_type",
		input: t.value,
		inst: e
	}), t);
});
function gr(e, t) {
	let n = ke(e._zod.def.checks);
	if (!n.length) return;
	let r = Math.min(...n.map((e) => e[0])), i = e._zod.parse;
	e._zod.parse = (n, a) => {
		let o = t(n.value);
		if (o > r && !a?.skipChecks && a?.direction !== "backward") {
			for (let [t, r] of ke(e._zod.def.checks)) if (o > t && r._zod.def.when(n)) {
				let t = n.issues.length;
				return r._zod.check(n), n.issues[t].continue = !1, Ae(n.issues, t, e), n;
			}
		}
		return i(n, a);
	};
}
var _r = (e) => Array.isArray(e) ? e.length : -1;
function vr(e, t, n) {
	e.issues.length && t.issues.push(...Oe(n, e.issues)), t.value[n] = e.value;
}
var yr = /*@__PURE__*/ A("$ZodArray", (e, t) => {
	F.init(e, t);
	let n = M.memoizer;
	n?.attach(e), e._zod.parse = (r, i) => {
		let a = r.value;
		if (!Array.isArray(a)) return r.issues.push({
			expected: "array",
			code: "invalid_type",
			input: a,
			inst: e
		}), r;
		r.value = n ? n.alloc(e, r, Array(a.length), i) : Array(a.length);
		let o = [], s = i?.abortEarly;
		for (let e = 0; e < a.length; e++) {
			let n = a[e], c = t.element._zod.run({
				value: n,
				issues: []
			}, i);
			if (c instanceof Promise) o.push(c.then((t) => vr(t, r, e)));
			else if (vr(c, r, e), s && c.issues.length !== 0 && C(c)) break;
		}
		return o.length ? Promise.all(o).then(() => r) : r;
	}, gr(e, _r);
});
function br(e, t, n, r, i, a) {
	let o = n in r, s = a === "optional";
	if (!(!o && s && i === "optional")) {
		if (e.issues.length) {
			if (i !== void 0 && s && !o) return;
			t.issues.push(...Oe(n, e.issues));
		}
		if (!o && i === void 0) {
			e.issues.length || t.issues.push({
				code: "invalid_type",
				expected: "nonoptional",
				input: void 0,
				path: [n]
			});
			return;
		}
		e.value === void 0 ? (o || i === "defaulted" && !s) && (t.value[n] = void 0) : t.value[n] = e.value;
	}
}
var xr = [];
function Sr(e) {
	let t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), r = n.length ? n : xr, i = r.length ? [...t, ...r] : t;
	for (let t of i) if (!e.shape?.[t]?._zod?.traits?.has("$ZodType")) throw Error(`Invalid element at key "${String(t)}": expected a Zod schema`);
	let a = he(e.shape);
	return {
		...e,
		allKeys: i,
		symbolKeys: r,
		keySet: new Set(t),
		numKeys: t.length,
		optionalKeys: new Set(a)
	};
}
function Cr(e, t, n, r, i, a, o) {
	let s = [], c = i.keySet, l = i.catchall._zod, u = l.def.type, d = l.optin, f = l.optout, p = 0;
	for (let i in t) {
		if (o && n.issues.length !== p) {
			if (C(n, p)) break;
			p = n.issues.length;
		}
		if (c.has(i)) continue;
		if (i === "__proto__") {
			u === "never" && s.push(i);
			continue;
		}
		if (u === "never") {
			s.push(i);
			continue;
		}
		let a = l.run({
			value: t[i],
			issues: []
		}, r);
		a instanceof Promise ? e.push(a.then((e) => br(e, n, i, t, d, f))) : br(a, n, i, t, d, f);
	}
	return s.length && n.issues.push({
		code: "unrecognized_keys",
		keys: s,
		input: t,
		inst: a,
		continue: !0
	}), e.length ? Promise.all(e).then(() => n) : n;
}
var wr = /*@__PURE__*/ A("$ZodObject", (e, t) => {
	F.init(e, t);
	let n = Object.getOwnPropertyDescriptor(t, "shape"), r = n?.get ? n.get.raw : t.shape ?? {};
	if (r) {
		let e = () => {
			let n = { ...r };
			return Object.defineProperty(t, "shape", { value: n }), e.raw = n, n;
		};
		e.raw = r, Object.defineProperty(t, "shape", { get: e });
	}
	let i = m(() => Sr(t));
	k(e, "propValues", (e) => {
		let t = e.def.shape, n = {};
		for (let e in t) {
			let r = t[e]._zod;
			if (r.values) {
				Object.prototype.hasOwnProperty.call(n, e) || g(n, e, /* @__PURE__ */ new Set());
				for (let t of r.values) n[e].add(t);
				r.optin !== void 0 && n[e].add(void 0);
			}
		}
		return n;
	});
	let a = le, o = t.catchall, s, c = M.memoizer;
	c?.attach(e), e._zod.parse = (t, n) => {
		s ??= i.value;
		let r = t.value;
		if (!a(r)) return t.issues.push({
			expected: "object",
			code: "invalid_type",
			input: r,
			inst: e
		}), t;
		t.value = c ? c.alloc(e, t, {}, n) : {};
		let l = [], u = s.shape, d = n?.abortEarly, f = t.issues.length;
		for (let e of s.allKeys) {
			if (d && t.issues.length !== f) {
				if (C(t, f)) break;
				f = t.issues.length;
			}
			if (e === "__proto__") continue;
			let i = u[e], a = i._zod.optin, o = i._zod.optout, s = i._zod.run({
				value: r[e],
				issues: []
			}, n);
			s instanceof Promise ? l.push(s.then((n) => br(n, t, e, r, a, o))) : br(s, t, e, r, a, o);
		}
		return o ? Cr(l, r, t, n, i.value, e, d === !0) : l.length ? Promise.all(l).then(() => t) : t;
	};
}), Tr = /*@__PURE__*/ A("$ZodObjectJIT", (e, t) => {
	wr.init(e, t);
	let n = e._zod.parse, r = m(() => Sr(t)), i = M.memoizer, a = (t) => {
		let n = r.value, a = n.symbolKeys, o = new xn(["payload", "ctx"], {
			shape: t,
			inst: e,
			memo: i,
			syms: a
		}), s = (e) => `shape[${e}]._zod.run({ value: input[${e}], issues: [] }, ctx)`, c = (e, t) => `
          let ${e}_ab = false;
          for (let i = 0; i < ${e}.issues.length; i++) {
            const iss = ${e}.issues[i];
            iss.path = iss.path ? [${t}, ...iss.path] : [${t}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${e}_ab = true;
          }
          if (${e}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
		o.write("const input = payload.value;");
		let l = Object.create(null), u = 0;
		for (let e of n.allKeys) l[e] = `key_${u++}`;
		o.write(i ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
		for (let e of n.allKeys) {
			if (e === "__proto__") continue;
			let n = l[e], r = typeof e == "symbol" ? `syms[${a.indexOf(e)}]` : oe(e), i = `${r} in input`, u = t[e], d = u?._zod?.optin, f = d !== void 0, p = u?._zod?.optout === "optional";
			if (o.write(`const ${n} = ${s(r)};`), f && p) {
				let e = d === "optional" ? `${n}_present` : `${n}.value !== undefined || ${n}_present`;
				o.write(`
        const ${n}_present = ${i};
        if (!${n}.issues.length || ${n}_present) {
          if (${n}.issues.length) {${c(n, r)}
          }

          if (${e}) {
            newResult[${r}] = ${n}.value;
          }
        }

      `);
			} else f ? (o.write(`
        if (${n}.issues.length) {${c(n, r)}
        }
      `), d === "defaulted" ? o.write(`newResult[${r}] = ${n}.value;`) : o.write(`
        if (${n}.value !== undefined || ${i}) {
          newResult[${r}] = ${n}.value;
        }
      `)) : o.write(`
        const ${n}_present = ${i};
        if (${n}.issues.length) {${c(n, r)}
        }
        if (!${n}_present && !${n}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${r}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${n}_present) {
          newResult[${r}] = ${n}.value;
        }

      `);
		}
		return o.write("payload.value = newResult;"), o.write("return payload;"), o.compile();
	}, o, s = le, c = !M.jitless, l = c && ue.value, u = t.catchall, d;
	e._zod.parse = (i, f) => {
		d ??= r.value;
		let p = i.value;
		return s(p) ? c && l && f?.async === !1 && f.jitless !== !0 ? (o ||= a(t.shape), i = o(i, f), u ? Cr([], p, i, f, d, e, f?.abortEarly === !0) : i) : n(i, f) : (i.issues.push({
			expected: "object",
			code: "invalid_type",
			input: p,
			inst: e
		}), i);
	};
});
function Er(e, t, n, r) {
	for (let n of e) if (n.issues.length === 0) return t.value = n.value, t;
	let i = e.filter((e) => !C(e));
	return i.length === 1 ? (t.value = i[0].value, i[0]) : (t.issues.push({
		code: "invalid_union",
		input: t.value,
		inst: n,
		errors: e.map((e) => e.issues.map((e) => T(e, r, N())))
	}), t);
}
var Dr = /*@__PURE__*/ A("$ZodUnion", (e, t) => {
	F.init(e, t), k(e, "optin", (e) => e.def.options.some((e) => e._zod.optin === "defaulted") ? "defaulted" : e.def.options.some((e) => e._zod.optin !== void 0) ? "optional" : void 0), k(e, "optout", (e) => e.def.options.some((e) => e._zod.optout === "optional") ? "optional" : void 0), k(e, "values", (e) => {
		if (e.def.options.every((e) => e._zod.values)) return new Set(e.def.options.flatMap((e) => Array.from(e._zod.values)));
	}), k(e, "pattern", (e) => {
		if (e.def.options.every((e) => e._zod.pattern)) {
			let t = e.def.options.map((e) => e._zod.pattern);
			return RegExp(`^(${t.map((e) => ee(e.source)).join("|")})$`);
		}
	});
	let n = t.options.length === 1 ? t.options[0]._zod.run : null;
	e._zod.parse = (r, i) => {
		if (n) return n(r, i);
		let a = !1, o = [];
		for (let e of t.options) {
			let t = e._zod.run({
				value: r.value,
				issues: []
			}, i);
			if (t instanceof Promise) o.push(t), a = !0;
			else {
				if (t.issues.length === 0) return t;
				o.push(t);
			}
		}
		return a ? Promise.all(o).then((t) => Er(t, r, e, i)) : Er(o, r, e, i);
	};
}), Or = /*@__PURE__*/ A("$ZodIntersection", (e, t) => {
	F.init(e, t), e._zod.parse = (e, n) => {
		let r = e.value, i = t.left._zod.run({
			value: r,
			issues: []
		}, n), a = t.right._zod.run({
			value: r,
			issues: []
		}, n);
		return i instanceof Promise || a instanceof Promise ? Promise.all([i, a]).then(([t, n]) => Ar(e, t, n)) : Ar(e, i, a);
	};
});
function kr(e, t) {
	if (e === t || e instanceof Date && t instanceof Date && +e == +t) return {
		valid: !0,
		data: e
	};
	if (b(e) && b(t)) {
		let n = Object.keys(t), r = Object.keys(e).filter((e) => n.indexOf(e) !== -1), i = {
			...e,
			...t
		};
		Object.prototype.hasOwnProperty.call(i, "__proto__") && delete i.__proto__;
		for (let n of r) {
			if (n === "__proto__") continue;
			let r = kr(e[n], t[n]);
			if (!r.valid) return {
				valid: !1,
				mergeErrorPath: [n, ...r.mergeErrorPath]
			};
			i[n] = r.data;
		}
		return {
			valid: !0,
			data: i
		};
	}
	if (Array.isArray(e) && Array.isArray(t)) {
		if (e.length !== t.length) return {
			valid: !1,
			mergeErrorPath: []
		};
		let n = [];
		for (let r = 0; r < e.length; r++) {
			let i = e[r], a = t[r], o = kr(i, a);
			if (!o.valid) return {
				valid: !1,
				mergeErrorPath: [r, ...o.mergeErrorPath]
			};
			n.push(o.data);
		}
		return {
			valid: !0,
			data: n
		};
	}
	return {
		valid: !1,
		mergeErrorPath: []
	};
}
function Ar(e, t, n) {
	let r = /* @__PURE__ */ new Map(), i, a = /* @__PURE__ */ new Map(), o = (e, t) => {
		let n;
		if (e.code === "unrecognized_keys" && !e.path?.length) i ??= e, n = e.keys;
		else if (e.code === "invalid_key" && e.origin === "record" && e.path?.length === 1) {
			let t = String(e.path[0]);
			a.has(t) || a.set(t, e), n = [t];
		} else return !1;
		for (let e of n) r.has(e) || r.set(e, {}), r.get(e)[t] = !0;
		return !0;
	};
	for (let n of t.issues) o(n, "l") || e.issues.push(n);
	for (let t of n.issues) o(t, "r") || e.issues.push(t);
	let s = [...r].filter(([, e]) => e.l && e.r).map(([e]) => e);
	if (s.length) {
		let t = i ? s.filter((e) => i.keys.includes(e)) : [];
		t.length && e.issues.push({
			...i,
			keys: t
		});
		for (let n of s) !t.includes(n) && a.has(n) && e.issues.push(a.get(n));
	}
	let c = kr(t.value, n.value);
	if (!c.valid) {
		if (C(e)) return e;
		throw Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
	}
	return e.value = c.data, e;
}
var jr = /*@__PURE__*/ A("$ZodEnum", (e, t) => {
	F.init(e, t);
	let n = u(t.entries), r = new Set(n);
	e._zod.values = r, k(e, "pattern", (e) => {
		let t = u(e.def.entries).filter((e) => fe.has(typeof e));
		return RegExp(t.length ? `^(${t.map((e) => pe(e.toString())).join("|")})$` : "^[^\\s\\S]$");
	}), e._zod.parse = (t, i) => {
		let a = t.value;
		return r.has(a) || t.issues.push({
			code: "invalid_value",
			values: n,
			input: a,
			inst: e
		}), t;
	};
}), Mr = /*@__PURE__*/ A("$ZodTransform", (e, t) => {
	F.init(e, t), e._zod.optin = "optional", M.memoizer?.guard(e), e._zod.parse = (n, r) => {
		if (r.direction === "backward") throw new Ye(e.constructor.name);
		let i = t.transform(n.value, n);
		if (r.async) return (i instanceof Promise ? i : Promise.resolve(i)).then((e) => (n.value = e, n));
		if (i instanceof Promise) throw new j();
		return n.value = i, n;
	};
});
function Nr(e, t) {
	return e.value = t.issues.length ? void 0 : t.value, e;
}
var Pr = /*@__PURE__*/ A("$ZodOptional", (e, t) => {
	F.init(e, t), k(e, "optin", (e) => e.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", k(e, "values", (e) => {
		let t = e.def.innerType._zod.values;
		return t ? /* @__PURE__ */ new Set([...t, void 0]) : void 0;
	}), k(e, "pattern", (e) => {
		let t = e.def.innerType._zod.pattern;
		return t ? RegExp(`^(${ee(t.source)})?$`) : void 0;
	}), e._zod.parse = (e, n) => {
		if (e.value === void 0) {
			if (t.innerType._zod.optin !== "defaulted") return e;
			let r = t.innerType._zod.run({
				value: e.value,
				issues: []
			}, n);
			return r instanceof Promise ? r.then((t) => Nr(e, t)) : Nr(e, r);
		}
		return t.innerType._zod.run(e, n);
	};
}), Fr = /*@__PURE__*/ A("$ZodExactOptional", (e, t) => {
	Pr.init(e, t), k(e, "values", (e) => e.def.innerType._zod.values), k(e, "pattern", (e) => e.def.innerType._zod.pattern), e._zod.parse = (e, n) => t.innerType._zod.run(e, n);
}), Ir = /*@__PURE__*/ A("$ZodNullable", (e, t) => {
	F.init(e, t), k(e, "optin", (e) => e.def.innerType._zod.optin), k(e, "optout", (e) => e.def.innerType._zod.optout), k(e, "pattern", (e) => {
		let t = e.def.innerType._zod.pattern;
		return t ? RegExp(`^(${ee(t.source)}|null)$`) : void 0;
	}), k(e, "values", (e) => e.def.innerType._zod.values ? /* @__PURE__ */ new Set([...e.def.innerType._zod.values, null]) : void 0), e._zod.parse = (e, n) => e.value === null ? e : t.innerType._zod.run(e, n);
}), Lr = /*@__PURE__*/ A("$ZodDefault", (e, t) => {
	F.init(e, t), e._zod.optin = "defaulted", k(e, "values", (e) => e.def.innerType._zod.values), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		if (e.value === void 0) return e.value = t.defaultValue, e;
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then((e) => Rr(e, t)) : Rr(r, t);
	};
});
function Rr(e, t) {
	return e.value === void 0 && (e.value = t.defaultValue), e;
}
var zr = /*@__PURE__*/ A("$ZodPrefault", (e, t) => {
	F.init(e, t), e._zod.optin = "defaulted", k(e, "values", (e) => e.def.innerType._zod.values), e._zod.parse = (e, n) => (n.direction === "backward" || e.value === void 0 && (e.value = t.defaultValue), t.innerType._zod.run(e, n));
}), Br = /*@__PURE__*/ A("$ZodNonOptional", (e, t) => {
	F.init(e, t), k(e, "values", (e) => {
		let t = e.def.innerType._zod.values;
		return t ? new Set([...t].filter((e) => e !== void 0)) : void 0;
	}), e._zod.parse = (n, r) => {
		let i = t.innerType._zod.run(n, r);
		return i instanceof Promise ? i.then((t) => Vr(t, e)) : Vr(i, e);
	};
});
function Vr(e, t) {
	return !e.issues.length && e.value === void 0 && e.issues.push({
		code: "invalid_type",
		expected: "nonoptional",
		input: e.value,
		inst: t
	}), e;
}
function Hr(e, t, n, r) {
	return t.issues.length ? (e.value = n.catchValue({
		...t,
		value: e.value,
		error: { issues: t.issues.map((e) => T(e, r, N())) },
		input: e.value
	}), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
var Ur = /*@__PURE__*/ A("$ZodCatch", (e, t) => {
	F.init(e, t), k(e, "optin", (e) => e.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), k(e, "optout", (e) => e.def.innerType._zod.optout), k(e, "values", (e) => e.def.innerType._zod.values), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		let r = t.innerType._zod.run({
			value: e.value,
			issues: []
		}, n);
		return r instanceof Promise ? r.then((r) => Hr(e, r, t, n)) : Hr(e, r, t, n);
	};
}), Wr = /*@__PURE__*/ A("$ZodPipe", (e, t) => {
	F.init(e, t), k(e, "values", (e) => e.def.in._zod.values), k(e, "optin", (e) => e.def.in._zod.optin), k(e, "optout", (e) => e.def.out._zod.optout), k(e, "propValues", (e) => e.def.in._zod.propValues), e._zod.parse = (e, n) => {
		if (n.direction === "backward") {
			let r = t.out._zod.run(e, n);
			return r instanceof Promise ? r.then((e) => Gr(e, t.in, n)) : Gr(r, t.in, n);
		}
		let r = t.in._zod.run(e, n);
		return r instanceof Promise ? r.then((e) => Gr(e, t.out, n)) : Gr(r, t.out, n);
	};
});
function Gr(e, t, n) {
	return e.issues.some((e) => e.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({
		value: e.value,
		issues: e.issues
	}, n);
}
var Kr = /*@__PURE__*/ A("$ZodReadonly", (e, t) => {
	F.init(e, t), k(e, "propValues", (e) => e.def.innerType._zod.propValues), k(e, "values", (e) => e.def.innerType._zod.values), k(e, "optin", (e) => e.def.innerType?._zod?.optin), k(e, "optout", (e) => e.def.innerType?._zod?.optout), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then(qr) : qr(r);
	};
});
function qr(e) {
	return e.memo || (e.value = Object.freeze(e.value)), e;
}
var Jr = /*@__PURE__*/ A("$ZodCustom", (e, t) => {
	P.init(e, t), F.init(e, t), e._zod.parse = (e, t) => e, e._zod.check = (n) => {
		let r = n.value, i = t.fn(r);
		if (i instanceof Promise) return i.then((t) => Yr(t, n, r, e));
		Yr(i, n, r, e);
	};
});
function Yr(e, t, n, r) {
	if (!e) {
		let e = {
			code: "custom",
			input: n,
			inst: r,
			path: [...r._zod.def.path ?? []],
			continue: !r._zod.def.abort
		};
		r._zod.def.params && (e.params = r._zod.def.params), t.issues.push(E(e));
	}
}
//#endregion
//#region node_modules/zod/v4/core/memoizer.js
var Xr = class extends Error {
	constructor() {
		super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
	}
}, Zr = "~memo", Qr = [];
function $r(e) {
	return typeof e == "object" && !!e;
}
function ei(e) {
	return e.map((e) => e.path ? {
		...e,
		path: e.path.slice()
	} : { ...e });
}
var ti = /*@__PURE__*/ new WeakMap(), L = 0, ni = 1, R = 2;
function ri(e, t, n) {
	let r = ti.get(e);
	if (r !== void 0) return r ? R : L;
	if (t.has(e)) return R;
	t.add(e);
	let i = L, a = (e) => {
		if (i !== R && e?._zod) {
			let r = ri(e, t, n);
			r > i && (i = r);
		}
	}, o = (e, r) => {
		let i = L;
		for (let a of Reflect.ownKeys(e)) {
			let o = Object.getOwnPropertyDescriptor(e, a);
			if (r && !o.enumerable) continue;
			let s = o.get ? ni : o.value?._zod ? ri(o.value, t, n) : L;
			s > i && (i = s);
		}
		return i;
	}, s = (e) => {
		e > i && (i = e);
	}, c = e._zod.def;
	switch (c.type) {
		case "object": {
			let e = ne(c);
			s(e ? o(e, !0) : ni), a(c.catchall);
			break;
		}
		case "array":
			a(c.element);
			break;
		case "tuple":
			for (let e of c.items) a(e);
			a(c.rest);
			break;
		case "record":
		case "map":
			a(c.keyType), a(c.valueType);
			break;
		case "set":
			a(c.valueType);
			break;
		case "union":
			for (let e of c.options) a(e);
			break;
		case "intersection":
			a(c.left), a(c.right);
			break;
		case "optional":
		case "nullable":
		case "default":
		case "prefault":
		case "catch":
		case "readonly":
		case "nonoptional":
		case "promise":
		case "success":
			a(c.innerType);
			break;
		case "pipe":
			a(c.in), a(c.out);
			break;
		case "function":
			a(c.input), a(c.output);
			break;
		case "lazy": {
			let r = c._cachedInner ?? (n ? e._zod.innerType : void 0);
			s(r ? ri(r, t, !1) : ni);
			break;
		}
		case "template_literal":
		case "string":
		case "number":
		case "int":
		case "boolean":
		case "bigint":
		case "symbol":
		case "undefined":
		case "null":
		case "void":
		case "never":
		case "any":
		case "unknown":
		case "date":
		case "nan":
		case "enum":
		case "literal":
		case "file":
		case "transform":
		case "custom": break;
		default: for (let e in c) {
			let t = Object.getOwnPropertyDescriptor(c, e);
			if (!t || t.get) continue;
			let n = t.value;
			if (!(!n || typeof n != "object")) {
				if (n._zod) a(n);
				else if (Array.isArray(n)) for (let e of n) a(e);
			}
		}
	}
	return t.delete(e), ii(e, i);
}
function ii(e, t) {
	return t !== ni && ti.set(e, t === R), t;
}
function ai(e, t) {
	let n = e.buckets.get(t);
	return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
var oi, si = [], ci = {
	alloc(e, t, n) {
		let r = oi;
		if (!r) return n;
		oi = void 0;
		let i = {
			value: n,
			issues: null
		};
		return r.set(t.value, i), si.push(i), n;
	},
	guard(e) {
		var t;
		(t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
			let t = e._zod.parse, n = (e, n) => {
				if (n.direction !== "backward" && ui(n, e.value)) throw new Xr();
				return t(e, n);
			};
			e._zod.parse = n, e._zod.run === t && (e._zod.run = n);
		});
	},
	attach(e) {
		var t;
		let n, r = !1, i, a;
		(t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
			let t = e._zod.parse, o = (s, c) => {
				if (n === void 0) {
					let i = ri(e, /* @__PURE__ */ new Set(), !1);
					if (i === L) return e._zod.parse = t, e._zod.run === o && (e._zod.run = t), t(s, c);
					i === R || r ? n = !0 : r = !0;
				}
				let l = s.value;
				if (!$r(l)) return t(s, c);
				let u = c[Zr];
				u || (u = {
					buckets: /* @__PURE__ */ new WeakMap(),
					backEdges: void 0
				}, c[Zr] = u);
				let d;
				i === c ? d = a : (d = ai(u, e), i = c, a = d);
				let f = d.get(l);
				if (f) return s.value = f.value, f.issues ? f.issues.length && s.issues.push(...ei(f.issues)) : (s.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), s;
				oi = d;
				let p = si.length, m = t(s, c);
				oi = void 0;
				let h = si.length > p ? si.pop() : void 0;
				return m instanceof Promise ? m.then((e) => (h && (h.issues = e.issues.length ? ei(e.issues) : Qr), e)) : (h && (h.issues = m.issues.length ? ei(m.issues) : Qr), m);
			};
			e._zod.parse = o, e._zod.run === t && (e._zod.run = o);
		});
	}
};
function li() {
	return ci;
}
function ui(e, t) {
	let n = e[Zr]?.backEdges;
	return n !== void 0 && $r(t) && n.has(t);
}
//#endregion
//#region node_modules/zod/v4/locales/en.js
var di = () => {
	let e = {
		string: {
			unit: "characters",
			verb: "to have"
		},
		file: {
			unit: "bytes",
			verb: "to have"
		},
		array: {
			unit: "items",
			verb: "to have"
		},
		set: {
			unit: "items",
			verb: "to have"
		},
		map: {
			unit: "entries",
			verb: "to have"
		}
	};
	function t(t) {
		return e[t] ?? null;
	}
	let n = {
		regex: "input",
		email: "email address",
		url: "URL",
		emoji: "emoji",
		uuid: "UUID",
		uuidv4: "UUIDv4",
		uuidv6: "UUIDv6",
		nanoid: "nanoid",
		guid: "GUID",
		cuid: "cuid",
		cuid2: "cuid2",
		ulid: "ULID",
		xid: "XID",
		ksuid: "KSUID",
		datetime: "ISO datetime",
		date: "ISO date",
		time: "ISO time",
		duration: "ISO duration",
		ipv4: "IPv4 address",
		ipv6: "IPv6 address",
		mac: "MAC address",
		cidrv4: "IPv4 range",
		cidrv6: "IPv6 range",
		base64: "base64-encoded string",
		base64url: "base64url-encoded string",
		json_string: "JSON string",
		e164: "E.164 number",
		currency_code: "currency code",
		credit_card: "credit card number",
		iban: "IBAN",
		jwt: "JWT",
		template_literal: "input"
	}, r = { nan: "NaN" };
	function i(e, t) {
		return e === "number" && typeof t == "number" && !Number.isFinite(t) ? String(t) : r[e] ?? e;
	}
	return (e) => {
		switch (e.code) {
			case "invalid_type": return `Invalid input: expected ${i(e.expected)}, received ${i(Pe(e.input), e.input)}`;
			case "invalid_value": return e.values.length === 1 ? `Invalid input: expected ${me(e.values[0])}` : `Invalid option: expected one of ${d(e.values, "|")}`;
			case "too_big": {
				let n = e.exact ? "exactly " : e.inclusive ? "<=" : "<", r = t(e.origin);
				return r ? `Too big: expected ${e.origin ?? "value"} to have ${n}${e.maximum.toString()} ${r.unit ?? "elements"}` : `Too big: expected ${e.origin ?? "value"} to be ${n}${e.maximum.toString()}`;
			}
			case "too_small": {
				let n = e.exact ? "exactly " : e.inclusive ? ">=" : ">", r = t(e.origin);
				return r ? `Too small: expected ${e.origin} to have ${n}${e.minimum.toString()} ${r.unit}` : `Too small: expected ${e.origin} to be ${n}${e.minimum.toString()}`;
			}
			case "invalid_format": {
				let t = e;
				return t.format === "starts_with" ? `Invalid string: must start with "${t.prefix}"` : t.format === "ends_with" ? `Invalid string: must end with "${t.suffix}"` : t.format === "includes" ? `Invalid string: must include "${t.includes}"` : t.format === "regex" ? `Invalid string: must match pattern ${t.pattern}` : `Invalid ${n[t.format] ?? e.format}`;
			}
			case "not_multiple_of": return `Invalid number: must be a multiple of ${e.divisor}`;
			case "unrecognized_keys": return `Unrecognized key${e.keys.length > 1 ? "s" : ""}: ${d(e.keys, ", ")}`;
			case "invalid_key": return `Invalid key in ${e.origin}`;
			case "invalid_union": return e.options && Array.isArray(e.options) && e.options.length > 0 ? `Invalid discriminator value. Expected ${e.options.map((e) => `'${e}'`).join(" | ")}` : e.inclusive === !1 ? "Invalid input: more than one option matched" : "Invalid input";
			case "invalid_element": return `Invalid value in ${e.origin}`;
			default: return "Invalid input";
		}
	};
};
function fi() {
	return { localeError: di() };
}
//#endregion
//#region node_modules/zod/v4/core/registries.js
var pi, mi = class {
	constructor() {
		this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
	}
	add(e, ...t) {
		let n = t[0];
		return this._map.set(e, n), n && typeof n == "object" && "id" in n && this._idmap.set(n.id, e), this;
	}
	clear() {
		return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
	}
	remove(e) {
		let t = this._map.get(e);
		return t && typeof t == "object" && "id" in t && this._idmap.delete(t.id), this._map.delete(e), this;
	}
	get(e) {
		let t = e._zod.parent;
		if (t) {
			let n = { ...this.get(t) ?? {} };
			delete n.id;
			let r = {
				...n,
				...this._map.get(e)
			};
			return Object.keys(r).length ? r : void 0;
		}
		return this._map.get(e);
	}
	has(e) {
		return this._map.has(e);
	}
};
function hi() {
	return new mi();
}
(pi = globalThis).__zod_globalRegistry ?? (pi.__zod_globalRegistry = hi());
var z = globalThis.__zod_globalRegistry;
//#endregion
//#region node_modules/zod/v4/core/api.js
function gi(e) {
	return e.checks &&= [...e.checks], e;
}
// @__NO_SIDE_EFFECTS__
function _i(e, t) {
	return new e(gi({
		type: "string",
		...S(t)
	}));
}
// @__NO_SIDE_EFFECTS__
function vi(e, t) {
	return new e({
		type: "string",
		format: "email",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function yi(e, t) {
	return new e({
		type: "string",
		format: "guid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function bi(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function xi(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		version: "v4",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Si(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		version: "v6",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ci(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		version: "v7",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function wi(e, t) {
	return new e({
		type: "string",
		format: "url",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ti(e, t) {
	return new e({
		type: "string",
		format: "emoji",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ei(e, t) {
	return new e({
		type: "string",
		format: "nanoid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Di(e, t) {
	return new e({
		type: "string",
		format: "cuid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Oi(e, t) {
	return new e({
		type: "string",
		format: "cuid2",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function ki(e, t) {
	return new e({
		type: "string",
		format: "ulid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ai(e, t) {
	return new e({
		type: "string",
		format: "xid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function ji(e, t) {
	return new e({
		type: "string",
		format: "ksuid",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Mi(e, t) {
	return new e({
		type: "string",
		format: "ipv4",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ni(e, t) {
	return new e({
		type: "string",
		format: "ipv6",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Pi(e, t) {
	return new e({
		type: "string",
		format: "cidrv4",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Fi(e, t) {
	return new e({
		type: "string",
		format: "cidrv6",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ii(e, t) {
	return new e({
		type: "string",
		format: "base64",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Li(e, t) {
	return new e({
		type: "string",
		format: "base64url",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ri(e, t) {
	return new e({
		type: "string",
		format: "e164",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function zi(e, t) {
	return new e({
		type: "string",
		format: "jwt",
		check: "string_format",
		abort: !1,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Bi(e, t) {
	return new e({
		type: "string",
		format: "datetime",
		check: "string_format",
		offset: !1,
		local: !1,
		precision: null,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Vi(e, t) {
	return new e({
		type: "string",
		format: "date",
		check: "string_format",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Hi(e, t) {
	return new e({
		type: "string",
		format: "time",
		check: "string_format",
		precision: null,
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ui(e, t) {
	return new e({
		type: "string",
		format: "duration",
		check: "string_format",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Wi(e, t) {
	return new e(gi({
		type: "number",
		checks: [],
		...S(t)
	}));
}
// @__NO_SIDE_EFFECTS__
function Gi(e, t) {
	return new e({
		type: "number",
		check: "number_format",
		abort: !1,
		format: "safeint",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ki(e, t) {
	return new e({
		type: "boolean",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function qi(e) {
	return new e({ type: "unknown" });
}
// @__NO_SIDE_EFFECTS__
function Ji(e, t) {
	return new e({
		type: "never",
		...S(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Yi(e, t) {
	return new on({
		check: "less_than",
		...S(t),
		value: e,
		inclusive: !1
	});
}
// @__NO_SIDE_EFFECTS__
function Xi(e, t) {
	return new on({
		check: "less_than",
		...S(t),
		value: e,
		inclusive: !0
	});
}
// @__NO_SIDE_EFFECTS__
function Zi(e, t) {
	return new sn({
		check: "greater_than",
		...S(t),
		value: e,
		inclusive: !1
	});
}
// @__NO_SIDE_EFFECTS__
function Qi(e, t) {
	return new sn({
		check: "greater_than",
		...S(t),
		value: e,
		inclusive: !0
	});
}
// @__NO_SIDE_EFFECTS__
function $i(e, t) {
	return new cn({
		check: "multiple_of",
		...S(t),
		value: e
	});
}
// @__NO_SIDE_EFFECTS__
function ea(e, t) {
	return new un({
		check: "max_length",
		...S(t),
		maximum: e
	});
}
// @__NO_SIDE_EFFECTS__
function ta(e, t) {
	return new dn({
		check: "min_length",
		...S(t),
		minimum: e
	});
}
// @__NO_SIDE_EFFECTS__
function na(e, t) {
	return new fn({
		check: "length_equals",
		...S(t),
		length: e
	});
}
// @__NO_SIDE_EFFECTS__
function ra(e, t) {
	return new mn({
		check: "string_format",
		format: "regex",
		...S(t),
		pattern: e
	});
}
// @__NO_SIDE_EFFECTS__
function ia(e) {
	return new hn({
		check: "string_format",
		format: "lowercase",
		...S(e)
	});
}
// @__NO_SIDE_EFFECTS__
function aa(e) {
	return new gn({
		check: "string_format",
		format: "uppercase",
		...S(e)
	});
}
// @__NO_SIDE_EFFECTS__
function oa(e, t) {
	return new _n({
		check: "string_format",
		format: "includes",
		...S(t),
		includes: e
	});
}
// @__NO_SIDE_EFFECTS__
function sa(e, t) {
	return new vn({
		check: "string_format",
		format: "starts_with",
		...S(t),
		prefix: e
	});
}
// @__NO_SIDE_EFFECTS__
function ca(e, t) {
	return new yn({
		check: "string_format",
		format: "ends_with",
		...S(t),
		suffix: e
	});
}
// @__NO_SIDE_EFFECTS__
function B(e) {
	return new bn({
		check: "overwrite",
		tx: e
	});
}
// @__NO_SIDE_EFFECTS__
function la(e) {
	return /* @__PURE__ */ B((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function ua() {
	return /* @__PURE__ */ B((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function da() {
	return /* @__PURE__ */ B((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function fa() {
	return /* @__PURE__ */ B((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function pa() {
	return /* @__PURE__ */ B((e) => se(e));
}
// @__NO_SIDE_EFFECTS__
function ma(e, t, n) {
	return new e({
		type: "array",
		element: t,
		...S(n)
	});
}
// @__NO_SIDE_EFFECTS__
function ha(e, t, n) {
	return new e({
		type: "custom",
		check: "custom",
		fn: t,
		...S(n)
	});
}
// @__NO_SIDE_EFFECTS__
function ga(e, t) {
	let n = /* @__PURE__ */ _a((t) => (t.addIssue = (e) => {
		if (typeof e == "string") t.issues.push(E(e, t.value, n._zod.def));
		else {
			let r = e;
			r.fatal && (r.continue = !1), r.code ??= "custom", "input" in r || (r.input = t.value), r.inst ??= n, r.continue ??= !n._zod.def.abort, t.issues.push(E(r));
		}
	}, e(t.value, t)), t);
	return n;
}
// @__NO_SIDE_EFFECTS__
function _a(e, t) {
	let n = new P({
		check: "custom",
		...S(t)
	});
	return n._zod.check = e, n;
}
//#endregion
//#region node_modules/zod/v4/core/to-json-schema.js
function V(e, ...t) {
	for (let n of t) for (let t of Reflect.ownKeys(n)) Object.prototype.propertyIsEnumerable.call(n, t) && g(e, t, n[t]);
	return e;
}
function va(e) {
	let t = e?.target ?? "draft-2020-12";
	return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
		processors: e.processors ?? {},
		metadataRegistry: e?.metadata ?? z,
		target: t,
		unrepresentable: e?.unrepresentable ?? "throw",
		override: e?.override ?? (() => {}),
		io: e?.io ?? "output",
		counter: 0,
		seen: /* @__PURE__ */ new Map(),
		sharedDefsExtractedFor: void 0,
		sharedEmitDoneFor: void 0,
		cycles: e?.cycles ?? "ref",
		reused: e?.reused ?? "inline",
		intersections: [],
		deferred: [],
		external: e?.external ?? void 0
	};
}
function H(e, t, n, r, i) {
	let a = typeof t.unrepresentable == "function" ? t.unrepresentable({
		zodSchema: e,
		path: r.path,
		message: i
	}) : t.unrepresentable;
	if (a === "any") return !1;
	if (a === void 0 || a === "throw") throw Error(i);
	return Object.assign(n, a), !0;
}
function U(e, t, n = {
	path: [],
	schemaPath: []
}) {
	var r;
	let i = e._zod.def, a = t.seen.get(e);
	if (a) return a.count++, n.schemaPath.includes(e) && (a.cycle = n.path), a.schema;
	let o = {
		schema: {},
		count: 1,
		cycle: void 0,
		path: n.path
	};
	t.seen.set(e, o), t.sharedDefsExtractedFor = void 0, t.sharedEmitDoneFor = void 0;
	let s = e._zod.toJSONSchema?.();
	if (s) o.schema = s;
	else {
		let r = {
			...n,
			schemaPath: [...n.schemaPath, e],
			path: n.path
		};
		if (e._zod.processJSONSchema) e._zod.processJSONSchema(t, o.schema, r);
		else {
			let n = o.schema, a = t.processors[i.type];
			if (!a) throw Error(`[toJSONSchema]: Non-representable type encountered: ${i.type}`);
			a(e, t, n, r);
		}
		let a = e._zod.parent;
		a && (o.ref ||= a, U(a, t, r), t.seen.get(a).isParent = !0);
	}
	let c = t.metadataRegistry.get(e);
	return c && V(o.schema, c), t.io === "input" && W(e) && (delete o.schema.examples, delete o.schema.default), t.io === "input" && "_prefault" in o.schema && ((r = o.schema).default ?? (r.default = o.schema._prefault)), delete o.schema._prefault, t.seen.get(e).schema;
}
function ya(e) {
	return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function ba(e, t) {
	let n = e.seen.get(t);
	if (!n) throw Error("Unprocessed schema. This is a bug in Zod.");
	if (e.external && e.sharedDefsExtractedFor === e.external) return;
	let r = /* @__PURE__ */ new Map();
	for (let t of e.seen.entries()) {
		let n = e.metadataRegistry.get(t[0])?.id;
		if (n) {
			let e = r.get(n);
			if (e && e !== t[0]) throw Error(`Duplicate schema id "${n}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
			r.set(n, t[0]);
		}
	}
	let i = (t) => {
		let r = e.target === "draft-2020-12" ? "$defs" : "definitions";
		if (e.external) {
			let n = e.external.registry.get(t[0])?.id, i = e.external.uri ?? ((e) => e);
			if (n) return { ref: i(n) };
			let a = t[1].defId ?? t[1].schema.id ?? `schema${e.counter++}`;
			return t[1].defId = a, {
				defId: a,
				ref: `${i("__shared")}#/${r}/${ya(a)}`
			};
		}
		let i = `#/${r}/`;
		if (t[1] === n && !t[1].schema.id) return { ref: "#" };
		let a = t[1].schema.id ?? `__schema${e.counter++}`;
		return {
			defId: a,
			ref: i + ya(a)
		};
	}, a = (e) => {
		if (e[1].schema.$ref) return;
		let t = e[1], { ref: n, defId: r } = i(e);
		t.def = { ...t.schema }, r && (t.defId = r);
		let a = t.schema;
		for (let e in a) delete a[e];
		a.$ref = n;
	};
	if (e.cycles === "throw") for (let t of e.seen.entries()) {
		let e = t[1];
		if (e.cycle) throw Error(`Cycle detected: #/${e.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
	}
	for (let n of e.seen.entries()) {
		let r = n[1];
		if (t === n[0]) {
			a(n);
			continue;
		}
		if (e.external) {
			let r = e.external.registry.get(n[0])?.id;
			if (t !== n[0] && r) {
				a(n);
				continue;
			}
		}
		if (e.metadataRegistry.get(n[0])?.id) {
			a(n);
			continue;
		}
		if (r.cycle) {
			a(n);
			continue;
		}
		r.count > 1 && e.reused === "ref" && a(n);
	}
	e.external && (e.sharedDefsExtractedFor = e.external);
}
function xa(e) {
	let t = e.anyOf;
	if (!Array.isArray(t) || t.length === 0 || e.type !== void 0) return;
	let n = [];
	for (let e of t) {
		if (!e || typeof e != "object") return;
		xa(e);
		let t = Object.keys(e);
		if (t.length !== 1 || t[0] !== "type") return;
		let r = e.type;
		for (let e of Array.isArray(r) ? r : [r]) {
			if (typeof e != "string") return;
			n.includes(e) || n.push(e);
		}
	}
	delete e.anyOf, e.type = n.length === 1 ? n[0] : n;
}
var Sa = /* @__PURE__ */ new Set([
	"type",
	"properties",
	"required",
	"additionalProperties"
]), Ca = ["oneOf", "anyOf"];
function wa(e) {
	let t = e.additionalProperties;
	return t === void 0 || t === !1 || typeof t != "object" || !t ? null : Object.keys(t).length ? t : null;
}
function Ta(e) {
	let t = [];
	for (let n of e) {
		if (typeof n != "object" || n.type !== "object") return null;
		for (let e in n) if (!Sa.has(e)) return null;
		t.push(n);
	}
	let n = {}, r = /* @__PURE__ */ new Set();
	for (let e of t) {
		for (let r in e.properties) {
			if (Object.prototype.hasOwnProperty.call(n, r)) continue;
			let e = [];
			for (let n of t) {
				let t = n.properties?.[r] ?? wa(n);
				t != null && (e.some((e) => JSON.stringify(e) === JSON.stringify(t)) || e.push(t));
			}
			g(n, r, e.length === 1 ? e[0] : Ta(e) ?? { allOf: e });
		}
		for (let t of e.required ?? []) r.add(t);
	}
	let i = {
		type: "object",
		properties: n
	};
	if (r.size && (i.required = [...r]), t.every((e) => e.additionalProperties === !1)) i.additionalProperties = !1;
	else {
		let e = [];
		for (let n of t) {
			let t = wa(n);
			t && !e.some((e) => JSON.stringify(e) === JSON.stringify(t)) && e.push(t);
		}
		e.length === 1 ? i.additionalProperties = e[0] : e.length > 1 && (i.additionalProperties = { allOf: e });
	}
	return i;
}
function Ea(e) {
	let t = e.allOf;
	if (!Array.isArray(t) || t.length < 2) return;
	for (let t of Sa) if (t in e) return;
	let n = t.filter((e) => Ca.some((t) => Array.isArray(e[t]))), r = null;
	if (!n.length) r = Ta(t);
	else {
		let e = n[0], i = Ca.find((t) => Array.isArray(e[t]));
		if (Object.keys(e).length !== 1) return;
		let a = t.filter((t) => t !== e), o = e[i].map((e) => Ta([...a, e]));
		if (o.some((e) => !e)) return;
		r = { [i]: o };
	}
	r && (delete e.allOf, V(e, r));
}
function Da(e, t) {
	let n = e.seen.get(t);
	if (!n) throw Error("Unprocessed schema. This is a bug in Zod.");
	let r = (t) => {
		let n = e.seen.get(t);
		if (n.ref === null) return;
		let i = n.def ?? n.schema, a = { ...i }, o = n.ref;
		if (n.ref = null, o) {
			r(o);
			let n = e.seen.get(o), s = n.schema;
			if (s.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (i.allOf = i.allOf ?? [], i.allOf.push(s)) : V(i, s), V(i, a), t._zod.parent === o) for (let e in i) e !== "$ref" && e !== "allOf" && (e in a || delete i[e]);
			if (s.$ref && n.def) for (let e in i) e !== "$ref" && e !== "allOf" && e in n.def && JSON.stringify(i[e]) === JSON.stringify(n.def[e]) && delete i[e];
		}
		let s = t._zod.parent;
		if (s && s !== o) {
			r(s);
			let t = e.seen.get(s);
			if (t?.schema.$ref && (i.$ref = t.schema.$ref, t.def)) for (let e in i) e !== "$ref" && e !== "allOf" && e in t.def && JSON.stringify(i[e]) === JSON.stringify(t.def[e]) && delete i[e];
		}
		e.override({
			zodSchema: t,
			jsonSchema: i,
			path: n.path ?? []
		});
	};
	if (!e.external || e.sharedEmitDoneFor !== e.external) {
		for (let t of [...e.seen.entries()].reverse()) r(t[0]);
		if (e.target !== "openapi-3.0") for (let t of e.seen.entries()) xa(t[1].def ?? t[1].schema);
		for (let t of e.deferred) t();
		if (e.intersections.length) {
			let t = /* @__PURE__ */ new Map();
			for (let n of e.seen.values()) for (let e of [n.schema, n.def]) {
				let n = e?.allOf;
				if (!Array.isArray(n)) continue;
				let r = t.get(n);
				r ? r.push(e) : t.set(n, [e]);
			}
			for (let n of e.intersections) for (let e of t.get(n) ?? []) Ea(e);
		}
	}
	let i = {};
	if (e.target === "draft-2020-12" ? i.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? i.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? i.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
		let n = e.external.registry.get(t)?.id;
		if (!n) throw Error("Schema is missing an `id` property");
		i.$id = e.external.uri(n);
	}
	V(i, n.defId ? n.schema : n.def ?? n.schema);
	let a = e.metadataRegistry.get(t)?.id;
	a !== void 0 && i.id === a && delete i.id;
	let o = e.external?.defs ?? {};
	if (!e.external || e.sharedEmitDoneFor !== e.external) for (let t of e.seen.entries()) {
		let e = t[1];
		e.def && e.defId && (e.def.id === e.defId && delete e.def.id, g(o, e.defId, e.def));
	}
	e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(o).length > 0 && (e.target === "draft-2020-12" ? i.$defs = o : i.definitions = o);
	try {
		let n = JSON.parse(JSON.stringify(i));
		return Object.defineProperty(n, "~standard", {
			value: {
				...t["~standard"],
				jsonSchema: {
					input: ka(t, "input", e.processors),
					output: ka(t, "output", e.processors)
				}
			},
			enumerable: !1,
			writable: !1
		}), n;
	} catch {
		throw Error("Error converting schema to JSON.");
	}
}
function W(e, t) {
	let n = t ?? { seen: /* @__PURE__ */ new Set() };
	if (n.seen.has(e)) return !1;
	n.seen.add(e);
	let r = e._zod.def;
	if (r.type === "transform") return !0;
	if (r.type === "array") return W(r.element, n);
	if (r.type === "set") return W(r.valueType, n);
	if (r.type === "lazy") return W(r.getter(), n);
	if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault" || r.type === "catch") return W(r.innerType, n);
	if (r.type === "intersection") return W(r.left, n) || W(r.right, n);
	if (r.type === "record" || r.type === "map") return W(r.keyType, n) || W(r.valueType, n);
	if (r.type === "pipe") return e._zod.traits.has("$ZodCodec") ? !0 : W(r.in, n) || W(r.out, n);
	if (r.type === "object") {
		for (let e in r.shape) if (W(r.shape[e], n)) return !0;
		return !1;
	}
	if (r.type === "union") {
		for (let e of r.options) if (W(e, n)) return !0;
		return !1;
	}
	if (r.type === "tuple") {
		for (let e of r.items) if (W(e, n)) return !0;
		return !!(r.rest && W(r.rest, n));
	}
	return !1;
}
var Oa = (e, t = {}) => (n) => {
	let r = va({
		...n,
		processors: t
	});
	return U(e, r), ba(r, e), Da(r, e);
}, ka = (e, t, n = {}) => (r) => {
	let { libraryOptions: i, target: a } = r ?? {}, o = va({
		...i ?? {},
		target: a,
		io: t,
		processors: n
	});
	return U(e, o), ba(o, e), Da(o, e);
}, G = (e, t, n) => {
	(e[t] === void 0 || n > e[t]) && (e[t] = n);
}, K = (e, t, n) => {
	(e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Aa = (e, t) => {
	G(e, "minimum", t), K(e, "maximum", t);
}, ja = (e, t) => {
	e.multipleOf ??= [], e.multipleOf.includes(t) || e.multipleOf.push(t);
}, Ma = (e, t) => {
	e.patterns ??= /* @__PURE__ */ new Set(), e.patterns.add(t);
}, Na = (e, t) => {
	e.mime = e.mime ? e.mime.filter((e) => t.includes(e)) : [...t];
}, Pa = (e, t) => {
	e.format = t, t.includes("int") && (e.isInt = !0);
}, Fa = (e, t) => G(e, "minimum", t.minimum), Ia = (e, t) => K(e, "maximum", t.maximum), La = (e) => (t, n) => {
	Pa(t, n.format);
	let [r, i] = e[n.format];
	G(t, "minimum", r), K(t, "maximum", i);
}, Ra = {
	greater_than: (e, t) => G(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
	less_than: (e, t) => K(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
	multiple_of: (e, t) => ja(e, t.value),
	number_format: La(ge),
	bigint_format: La(_e),
	min_length: Fa,
	max_length: Ia,
	length_equals: (e, t) => Aa(e, t.length),
	min_size: Fa,
	max_size: Ia,
	size_equals: (e, t) => Aa(e, t.size),
	string_format: (e, t) => {
		Pa(e, t.format), t.pattern && Ma(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
	},
	mime_type: (e, t) => Na(e, t.mime)
};
function q(e) {
	let t = {}, n = e._zod.def, r = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
	for (let e of r) Ra[e._zod.def.check]?.(t, e._zod.def);
	let i = e._zod.bag;
	i.minimum !== void 0 && G(t, "minimum", i.minimum), i.exclusiveMinimum !== void 0 && G(t, "exclusiveMinimum", i.exclusiveMinimum), i.maximum !== void 0 && K(t, "maximum", i.maximum), i.exclusiveMaximum !== void 0 && K(t, "exclusiveMaximum", i.exclusiveMaximum), i.multipleOf !== void 0 && ja(t, i.multipleOf), i.format !== void 0 && (t.format ??= i.format, i.format.includes("int") && (t.isInt = !0)), i.mime && Na(t, i.mime);
	for (let e of i.patterns ?? []) Ma(t, e);
	return t;
}
var za = {
	guid: "uuid",
	url: "uri",
	datetime: "date-time",
	json_string: "json-string",
	regex: ""
}, Ba = /* @__PURE__ */ new Map([[rr, Ht], [ar, Ut]]), Va = (e) => Ba.get(e) ?? e, Ha = (e, t, n, r) => {
	let i = n;
	i.type = "string";
	let { minimum: a, maximum: o, format: s, patterns: c, contentEncoding: l, laxFormat: u } = q(e);
	if (typeof a == "number" && (i.minLength = a), typeof o == "number" && (i.maxLength = o), s && (i.format = za[s] ?? s, i.format === "" && delete i.format, (s === "time" || u) && delete i.format), l && (i.contentEncoding = l), c && c.size > 0) {
		let e = [...c].map(Va);
		e.length === 1 ? i.pattern = e[0].source : e.length > 1 && (i.allOf = [...e.map((e) => ({
			...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
			pattern: e.source
		}))]);
	}
}, Ua = (e, t, n, r) => {
	let i = n, { minimum: a, maximum: o, multipleOf: s, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = q(e);
	i.type = u ? "integer" : "number";
	let d = typeof l == "number" && l >= (a ?? -Infinity), f = typeof c == "number" && c <= (o ?? Infinity), p = t.target === "draft-04" || t.target === "openapi-3.0";
	if (d ? p ? (i.minimum = l, i.exclusiveMinimum = !0) : i.exclusiveMinimum = l : typeof a == "number" && (i.minimum = a), f ? p ? (i.maximum = c, i.exclusiveMaximum = !0) : i.exclusiveMaximum = c : typeof o == "number" && (i.maximum = o), s) {
		let n = /* @__PURE__ */ new Set();
		for (let a of s) Number.isFinite(a) && a !== 0 ? n.add(Math.abs(a)) : H(e, t, i, r, `A multipleOf divisor of ${a} cannot be represented in JSON Schema`);
		let [a, ...o] = n;
		a !== void 0 && (i.multipleOf = a), o.length && (i.allOf = [...i.allOf ?? [], ...o.map((e) => ({ multipleOf: e }))]);
	}
}, Wa = (e, t, n, r) => {
	n.type = "boolean";
}, Ga = (e, t, n, r) => {
	n.not = {};
}, Ka = (e, t, n, r) => {
	let i = e._zod.def, a = u(i.entries);
	if (a.length === 0) {
		n.not = {};
		return;
	}
	a.every((e) => typeof e == "number") && (n.type = "number"), a.every((e) => typeof e == "string") && (n.type = "string"), n.enum = a;
}, qa = (e, t, n, r) => {
	H(e, t, n, r, "Custom types cannot be represented in JSON Schema");
}, Ja = (e, t, n, r) => {
	H(e, t, n, r, "Transforms cannot be represented in JSON Schema");
}, Ya = (e, t, n, r) => {
	let i = n, a = e._zod.def, { minimum: o, maximum: s } = q(e);
	typeof o == "number" && (i.minItems = o), typeof s == "number" && (i.maxItems = s), i.type = "array", i.items = U(a.element, t, {
		...r,
		path: [...r.path, "items"]
	});
};
function Xa(e) {
	let t = e._zod.def;
	return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? Xa(t.out) : t.type === "catch" ? Xa(t.innerType) : e._zod.optin;
}
var Za = (e, t, n, r) => {
	let i = n, a = e._zod.def, o = a.shape;
	if (Object.getOwnPropertySymbols(o).length && H(e, t, i, r, "Symbol keys cannot be represented in JSON Schema")) return;
	i.type = "object", i.properties = {};
	for (let e in o) g(i.properties, e, U(o[e], t, {
		...r,
		path: [
			...r.path,
			"properties",
			e
		]
	}));
	let s = [];
	for (let e of Object.keys(o)) {
		let n = a.shape[e];
		(t.io === "input" ? Xa(n) === void 0 : n._zod.optout === void 0) && s.push(e);
	}
	s.length > 0 && (i.required = s), a.catchall?._zod.def.type === "never" ? i.additionalProperties = !1 : a.catchall ? a.catchall && (i.additionalProperties = U(a.catchall, t, {
		...r,
		path: [...r.path, "additionalProperties"]
	})) : t.io === "output" && (i.additionalProperties = !1);
}, Qa = (e, t, n, r) => {
	let i = e._zod.def, a = i.inclusive === !1, o = i.options.map((e, n) => U(e, t, {
		...r,
		path: [
			...r.path,
			a ? "oneOf" : "anyOf",
			n
		]
	}));
	a ? n.oneOf = o : n.anyOf = o;
}, $a = (e, t, n, r) => {
	let i = e._zod.def, a = U(i.left, t, {
		...r,
		path: [
			...r.path,
			"allOf",
			0
		]
	}), o = U(i.right, t, {
		...r,
		path: [
			...r.path,
			"allOf",
			1
		]
	}), s = (e) => "allOf" in e && Object.keys(e).length === 1, c = [...s(a) ? a.allOf : [a], ...s(o) ? o.allOf : [o]];
	n.allOf = c, t.intersections.push(c);
}, eo = (e, t, n, r) => {
	let i = e._zod.def, a = U(i.innerType, t, r), o = t.seen.get(e);
	t.target === "openapi-3.0" ? (o.ref = i.innerType, n.nullable = !0) : n.anyOf = [a, { type: "null" }];
}, to = (e, t, n, r) => {
	let i = e._zod.def;
	U(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
}, no = Symbol();
function ro(e, t, n, r, i) {
	let a = !1, o = JSON.stringify(e, (e, t) => typeof t == "bigint" ? (a = !0, null) : t);
	return a ? (H(t, n, r, i, "BigInt defaults cannot be represented in JSON Schema"), no) : JSON.parse(o);
}
var io = (e, t, n, r) => {
	let i = e._zod.def;
	U(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
	let o = ro(i.defaultValue, e, t, n, r);
	o !== no && (n.default = o);
}, ao = (e, t, n, r) => {
	let i = e._zod.def;
	U(i.innerType, t, r);
	let a = t.seen.get(e);
	if (a.ref = i.innerType, t.io !== "input") return;
	let o = ro(i.defaultValue, e, t, n, r);
	o !== no && (n._prefault = o);
}, oo = (e, t, n, r) => {
	let i = e._zod.def;
	U(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
	let o;
	try {
		o = i.catchValue(void 0);
	} catch {
		H(e, t, n, r, "Dynamic catch values are not supported in JSON Schema");
		return;
	}
	n.default = o;
}, so = (e, t, n, r) => {
	let i = e._zod.def, a = i.in._zod.traits.has("$ZodTransform"), o = t.io === "input" ? a ? i.out : i.in : i.out;
	U(o, t, r);
	let s = t.seen.get(e);
	s.ref = o;
}, co = (e, t, n, r) => {
	let i = e._zod.def;
	U(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType, n.readOnly = !0;
}, lo = (e, t, n, r) => {
	let i = e._zod.def;
	U(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
}, uo = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function fo(e, t, n) {
	Object.defineProperty(e, t, {
		configurable: !0,
		enumerable: !1,
		get() {
			let e = n(this);
			return Object.defineProperty(this, t, {
				value: e,
				configurable: !0,
				writable: !0
			}), e;
		},
		set(e) {
			Object.defineProperty(this, t, {
				value: e,
				configurable: !0,
				writable: !0
			});
		}
	});
}
var J = /*@__PURE__*/ A("ZodError", (e, t) => {
	nt.init(e, t), e.name = "ZodError";
	let n = Object.getPrototypeOf(e);
	uo.has(n) || (uo.add(n), fo(n, "format", (e) => (t) => at(e, t)), fo(n, "flatten", (e) => (t) => it(e, t)), fo(n, "addIssue", (e) => (t) => {
		e.issues.push(t), e.message = JSON.stringify(e.issues, f, 2);
	}), fo(n, "addIssues", (e) => (t) => {
		e.issues.push(...t), e.message = JSON.stringify(e.issues, f, 2);
	}), Object.defineProperty(n, "isEmpty", {
		configurable: !0,
		enumerable: !1,
		get() {
			return this.issues.length === 0;
		}
	}));
}, void 0, { Parent: Error }), po = /* @__PURE__ */ st(J), mo = /* @__PURE__ */ ct(J), ho = /* @__PURE__ */ lt(J), go = /* @__PURE__ */ dt(J), _o = /* @__PURE__ */ _t(J), vo = /* @__PURE__ */ vt(J), yo = /* @__PURE__ */ yt(J), bo = /* @__PURE__ */ bt(J), xo = /* @__PURE__ */ xt(J), So = /* @__PURE__ */ St(J), Co = /* @__PURE__ */ Ct(J), wo = /* @__PURE__ */ wt(J);
//#endregion
//#region node_modules/zod/v4/classic/schemas.js
function To() {
	M.localeError || N(fi());
}
function Eo() {
	M.memoizer || N({ memoizer: li() });
}
var Y = /*@__PURE__*/ A("ZodType", (e, t) => (To(), F.init(e, t), e.def = t, e.type = t.type, e), {
	check(...e) {
		let t = this.def;
		return this.clone(y(t, { checks: [...t.checks ?? [], ...e.map((e) => typeof e == "function" ? { _zod: {
			check: e,
			def: { check: "custom" },
			onattach: []
		} } : e)] }), { parent: !0 });
	},
	with(...e) {
		return this.check(...e);
	},
	clone(e, t) {
		return x(this, e, t);
	},
	brand() {
		return this;
	},
	register(e, t) {
		return e.add(this, t), this;
	},
	refine(e, t) {
		return this.check(zs(e, t));
	},
	superRefine(e, t) {
		return this.check(Bs(e, t));
	},
	overwrite(e) {
		return this.check(/* @__PURE__ */ B(e));
	},
	optional() {
		return xs(this);
	},
	exactOptional() {
		return Cs(this);
	},
	nullable() {
		return Ts(this);
	},
	nullish() {
		return xs(Ts(this));
	},
	nonoptional(e) {
		return js(this, e);
	},
	array() {
		return ls(this);
	},
	or(e) {
		return ps([this, e]);
	},
	and(e) {
		return hs(this, e);
	},
	transform(e) {
		return Fs(this, ys(e));
	},
	default(e) {
		return Ds(this, e);
	},
	prefault(e) {
		return ks(this, e);
	},
	catch(e) {
		return Ns(this, e);
	},
	pipe(e) {
		return Fs(this, e);
	},
	readonly() {
		return Ls(this);
	},
	describe(e) {
		let t = this.clone();
		return z.add(t, { description: e }), t;
	},
	meta(...e) {
		if (e.length === 0) return z.get(this);
		let t = this.clone();
		return z.add(t, e[0]), t;
	},
	isOptional() {
		return this.safeParse(void 0).success;
	},
	isNullable() {
		return this.safeParse(null).success;
	},
	apply(e, ...t) {
		return t.length === 0 ? e(this) : e(this, ...t);
	},
	get "~standard"() {
		return Ie(this, "~standard", {
			...Tn(this),
			jsonSchema: {
				input: ka(this, "input"),
				output: ka(this, "output")
			}
		});
	},
	set "~standard"(e) {
		D(this, "~standard", e);
	},
	parse: function e(t, n) {
		return po(this, t, n, { callee: e });
	},
	parseAsync: async function e(t, n) {
		return await mo(this, t, n, { callee: e });
	},
	safeParse(e, t) {
		return ho(this, e, t);
	},
	async safeParseAsync(e, t) {
		return go(this, e, t);
	},
	get spa() {
		return this?.safeParseAsync;
	},
	set spa(e) {
		D(this, "spa", e);
	},
	validate(e, t) {
		return mt(this, e, t);
	},
	validateAsync(e, t) {
		return gt(this, e, t);
	},
	encode: function e(t, n) {
		return _o(this, t, n, { callee: e });
	},
	decode: function e(t, n) {
		return vo(this, t, n, { callee: e });
	},
	encodeAsync: async function e(t, n) {
		return await yo(this, t, n, { callee: e });
	},
	decodeAsync: async function e(t, n) {
		return await bo(this, t, n, { callee: e });
	},
	safeEncode(e, t) {
		return xo(this, e, t);
	},
	safeDecode(e, t) {
		return So(this, e, t);
	},
	async safeEncodeAsync(e, t) {
		return Co(this, e, t);
	},
	async safeDecodeAsync(e, t) {
		return wo(this, e, t);
	},
	toJSONSchema(e) {
		return Oa(this, {})(e);
	},
	get description() {
		return z.get(this)?.description;
	},
	get _def() {
		return this._zod.def;
	}
}), Do = /*@__PURE__*/ A("_ZodString", (e, t) => {
	En.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ha(e, t, n, r);
}, /*@__PURE__*/ Le({
	format: (e) => q(e).format ?? null,
	minLength: (e) => q(e).minimum ?? null,
	maxLength: (e) => q(e).maximum ?? null
}, {
	regex(...e) {
		return this.check(/* @__PURE__ */ ra(...e));
	},
	includes(...e) {
		return this.check(/* @__PURE__ */ oa(...e));
	},
	startsWith(...e) {
		return this.check(/* @__PURE__ */ sa(...e));
	},
	endsWith(...e) {
		return this.check(/* @__PURE__ */ ca(...e));
	},
	min(...e) {
		return this.check(/* @__PURE__ */ ta(...e));
	},
	max(...e) {
		return this.check(/* @__PURE__ */ ea(...e));
	},
	length(...e) {
		return this.check(/* @__PURE__ */ na(...e));
	},
	nonempty(...e) {
		return this.check(/* @__PURE__ */ ta(1, ...e));
	},
	lowercase(e) {
		return this.check(/* @__PURE__ */ ia(e));
	},
	uppercase(e) {
		return this.check(/* @__PURE__ */ aa(e));
	},
	trim() {
		return this.check(/* @__PURE__ */ ua());
	},
	normalize(...e) {
		return this.check(/* @__PURE__ */ la(...e));
	},
	toLowerCase() {
		return this.check(/* @__PURE__ */ da());
	},
	toUpperCase() {
		return this.check(/* @__PURE__ */ fa());
	},
	slugify() {
		return this.check(/* @__PURE__ */ pa());
	}
})), Oo = /*@__PURE__*/ A("ZodString", (e, t) => {
	En.init(e, t), Do.init(e, t);
}, {
	email(e) {
		return this.check(/* @__PURE__ */ vi(Po, e));
	},
	url(e) {
		return this.check(/* @__PURE__ */ wi(Lo, e));
	},
	jwt(e) {
		return this.check(/* @__PURE__ */ zi(Qo, e));
	},
	emoji(e) {
		return this.check(/* @__PURE__ */ Ti(Ro, e));
	},
	guid(e) {
		return this.check(/* @__PURE__ */ yi(Fo, e));
	},
	uuid(e) {
		return this.check(/* @__PURE__ */ bi(Io, e));
	},
	uuidv4(e) {
		return this.check(/* @__PURE__ */ xi(Io, e));
	},
	uuidv6(e) {
		return this.check(/* @__PURE__ */ Si(Io, e));
	},
	uuidv7(e) {
		return this.check(/* @__PURE__ */ Ci(Io, e));
	},
	nanoid(e) {
		return this.check(/* @__PURE__ */ Ei(zo, e));
	},
	cuid(e) {
		return this.check(/* @__PURE__ */ Di(Bo, e));
	},
	cuid2(e) {
		return this.check(/* @__PURE__ */ Oi(Vo, e));
	},
	ulid(e) {
		return this.check(/* @__PURE__ */ ki(Ho, e));
	},
	base64(e) {
		return this.check(/* @__PURE__ */ Ii(Yo, e));
	},
	base64url(e) {
		return this.check(/* @__PURE__ */ Li(Xo, e));
	},
	xid(e) {
		return this.check(/* @__PURE__ */ Ai(Uo, e));
	},
	ksuid(e) {
		return this.check(/* @__PURE__ */ ji(Wo, e));
	},
	ipv4(e) {
		return this.check(/* @__PURE__ */ Mi(Go, e));
	},
	ipv6(e) {
		return this.check(/* @__PURE__ */ Ni(Ko, e));
	},
	cidrv4(e) {
		return this.check(/* @__PURE__ */ Pi(qo, e));
	},
	cidrv6(e) {
		return this.check(/* @__PURE__ */ Fi(Jo, e));
	},
	e164(e) {
		return this.check(/* @__PURE__ */ Ri(Zo, e));
	},
	datetime(e) {
		return this.check(/* @__PURE__ */ Bi(Ao, e));
	},
	date(e) {
		return this.check(/* @__PURE__ */ Vi(jo, e));
	},
	time(e) {
		return this.check(/* @__PURE__ */ Hi(Mo, e));
	},
	duration(e) {
		return this.check(/* @__PURE__ */ Ui(No, e));
	}
});
function ko(e) {
	return /* @__PURE__ */ _i(Oo, e);
}
var X = /*@__PURE__*/ A("ZodStringFormat", (e, t) => {
	I.init(e, t), Do.init(e, t);
}), Ao = /*@__PURE__*/ A("ZodISODateTime", (e, t) => {
	Gn.init(e, t), X.init(e, t);
}), jo = /*@__PURE__*/ A("ZodISODate", (e, t) => {
	Kn.init(e, t), X.init(e, t);
}), Mo = /*@__PURE__*/ A("ZodISOTime", (e, t) => {
	qn.init(e, t), X.init(e, t);
}), No = /*@__PURE__*/ A("ZodISODuration", (e, t) => {
	Jn.init(e, t), X.init(e, t);
}), Po = /*@__PURE__*/ A("ZodEmail", (e, t) => {
	kn.init(e, t), X.init(e, t);
}), Fo = /*@__PURE__*/ A("ZodGUID", (e, t) => {
	Dn.init(e, t), X.init(e, t);
}), Io = /*@__PURE__*/ A("ZodUUID", (e, t) => {
	On.init(e, t), X.init(e, t);
}), Lo = /*@__PURE__*/ A("ZodURL", (e, t) => {
	Ln.init(e, t), X.init(e, t);
}), Ro = /*@__PURE__*/ A("ZodEmoji", (e, t) => {
	Rn.init(e, t), X.init(e, t);
}), zo = /*@__PURE__*/ A("ZodNanoID", (e, t) => {
	zn.init(e, t), X.init(e, t);
}), Bo = /*@__PURE__*/ A("ZodCUID", (e, t) => {
	Bn.init(e, t), X.init(e, t);
}), Vo = /*@__PURE__*/ A("ZodCUID2", (e, t) => {
	Vn.init(e, t), X.init(e, t);
}), Ho = /*@__PURE__*/ A("ZodULID", (e, t) => {
	Hn.init(e, t), X.init(e, t);
}), Uo = /*@__PURE__*/ A("ZodXID", (e, t) => {
	Un.init(e, t), X.init(e, t);
}), Wo = /*@__PURE__*/ A("ZodKSUID", (e, t) => {
	Wn.init(e, t), X.init(e, t);
}), Go = /*@__PURE__*/ A("ZodIPv4", (e, t) => {
	Yn.init(e, t), X.init(e, t);
}), Ko = /*@__PURE__*/ A("ZodIPv6", (e, t) => {
	Qn.init(e, t), X.init(e, t);
}), qo = /*@__PURE__*/ A("ZodCIDRv4", (e, t) => {
	$n.init(e, t), X.init(e, t);
}), Jo = /*@__PURE__*/ A("ZodCIDRv6", (e, t) => {
	tr.init(e, t), X.init(e, t);
}), Yo = /*@__PURE__*/ A("ZodBase64", (e, t) => {
	ir.init(e, t), X.init(e, t);
}), Xo = /*@__PURE__*/ A("ZodBase64URL", (e, t) => {
	sr.init(e, t), X.init(e, t);
}), Zo = /*@__PURE__*/ A("ZodE164", (e, t) => {
	cr.init(e, t), X.init(e, t);
}), Qo = /*@__PURE__*/ A("ZodJWT", (e, t) => {
	ur.init(e, t), X.init(e, t);
}), $o = /*@__PURE__*/ A("ZodNumber", (e, t) => {
	dr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ua(e, t, n, r), e.isFinite = !0;
}, /*@__PURE__*/ Le({
	minValue: (e) => {
		let { minimum: t, exclusiveMinimum: n } = q(e);
		return Math.max(t ?? -Infinity, n ?? -Infinity);
	},
	maxValue: (e) => {
		let { maximum: t, exclusiveMaximum: n } = q(e);
		return Math.min(t ?? Infinity, n ?? Infinity);
	},
	isInt: (e) => {
		let { isInt: t, multipleOf: n } = q(e);
		return !!t || !!n?.some(Number.isSafeInteger);
	},
	format: (e) => q(e).format ?? null
}, {
	gt(e, t) {
		return this.check(/* @__PURE__ */ Zi(e, t));
	},
	gte(e, t) {
		return this.check(/* @__PURE__ */ Qi(e, t));
	},
	min(e, t) {
		return this.check(/* @__PURE__ */ Qi(e, t));
	},
	lt(e, t) {
		return this.check(/* @__PURE__ */ Yi(e, t));
	},
	lte(e, t) {
		return this.check(/* @__PURE__ */ Xi(e, t));
	},
	max(e, t) {
		return this.check(/* @__PURE__ */ Xi(e, t));
	},
	int(e) {
		return this.check(ts(e));
	},
	safe(e) {
		return this.check(ts(e));
	},
	positive(e) {
		return this.check(/* @__PURE__ */ Zi(0, e));
	},
	nonnegative(e) {
		return this.check(/* @__PURE__ */ Qi(0, e));
	},
	negative(e) {
		return this.check(/* @__PURE__ */ Yi(0, e));
	},
	nonpositive(e) {
		return this.check(/* @__PURE__ */ Xi(0, e));
	},
	multipleOf(e, t) {
		return this.check(/* @__PURE__ */ $i(e, t));
	},
	step(e, t) {
		return this.check(/* @__PURE__ */ $i(e, t));
	},
	finite() {
		return this;
	}
}));
function Z(e) {
	return /* @__PURE__ */ Wi($o, e);
}
var es = /*@__PURE__*/ A("ZodNumberFormat", (e, t) => {
	fr.init(e, t), $o.init(e, t);
});
function ts(e) {
	return /* @__PURE__ */ Gi(es, e);
}
var ns = /*@__PURE__*/ A("ZodBoolean", (e, t) => {
	pr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Wa(e, t, n, r);
});
function rs(e) {
	return /* @__PURE__ */ Ki(ns, e);
}
var is = /*@__PURE__*/ A("ZodUnknown", (e, t) => {
	mr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (e, t, n) => void 0;
});
function as() {
	return /* @__PURE__ */ qi(is);
}
var os = /*@__PURE__*/ A("ZodNever", (e, t) => {
	hr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ga(e, t, n, r);
});
function ss(e) {
	return /* @__PURE__ */ Ji(os, e);
}
var cs = /*@__PURE__*/ A("ZodArray", (e, t) => {
	Eo(), yr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ya(e, t, n, r), e.element = t.element;
}, {
	min(e, t) {
		return this.check(/* @__PURE__ */ ta(e, t));
	},
	nonempty(e) {
		return this.check(/* @__PURE__ */ ta(1, e));
	},
	max(e, t) {
		return this.check(/* @__PURE__ */ ea(e, t));
	},
	length(e, t) {
		return this.check(/* @__PURE__ */ na(e, t));
	},
	unwrap() {
		return this.element;
	}
});
function ls(e, t) {
	return /* @__PURE__ */ ma(cs, e, t);
}
var us = /*@__PURE__*/ A("ZodObject", (e, t) => {
	Eo(), Tr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Za(e, t, n, r), He(e, "shape", (e) => e._zod.def.shape, !1);
}, {
	keyof() {
		return _s(Object.keys(this._zod.def.shape));
	},
	catchall(e) {
		return this.clone(y(this._zod.def, { catchall: e }));
	},
	passthrough() {
		return this.clone(y(this._zod.def, { catchall: as() }));
	},
	loose() {
		return this.clone(y(this._zod.def, { catchall: as() }));
	},
	strict() {
		return this.clone(y(this._zod.def, { catchall: ss() }));
	},
	strip() {
		return this.clone(y(this._zod.def, { catchall: void 0 }));
	},
	extend(e) {
		return xe(this, e);
	},
	safeExtend(e) {
		return Ce(this, e);
	},
	merge(e) {
		return we(this, e);
	},
	pick(e) {
		return ve(this, e);
	},
	omit(e) {
		return be(this, e);
	},
	partial(...e) {
		return Te(bs, this, e[0]);
	},
	exactPartial(...e) {
		return Te(Ss, this, e[0], "exactPartial");
	},
	required(...e) {
		return Ee(As, this, e[0]);
	}
});
function ds(e, t) {
	return new us({
		type: "object",
		shape: e ?? {},
		...S(t)
	});
}
var fs = /*@__PURE__*/ A("ZodUnion", (e, t) => {
	Dr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Qa(e, t, n, r), e.options = t.options;
});
function ps(e, t) {
	return new fs({
		type: "union",
		options: e,
		...S(t)
	});
}
var ms = /*@__PURE__*/ A("ZodIntersection", (e, t) => {
	Or.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => $a(e, t, n, r);
});
function hs(e, t) {
	return new ms({
		type: "intersection",
		left: e,
		right: t
	});
}
var gs = /*@__PURE__*/ A("ZodEnum", (e, t) => {
	jr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ka(e, t, n, r), e.enum = t.entries, e.options = [...e._zod.values];
	let n = new Set(Object.keys(t.entries));
	e.extract = (e, r) => {
		let i = {};
		for (let r of e) if (n.has(r)) i[r] = t.entries[r];
		else throw Error(`Key ${r} not found in enum`);
		return new gs({
			...t,
			checks: [],
			...S(r),
			entries: i
		});
	}, e.exclude = (e, r) => {
		let i = { ...t.entries };
		for (let t of e) if (n.has(t)) delete i[t];
		else throw Error(`Key ${t} not found in enum`);
		return new gs({
			...t,
			checks: [],
			...S(r),
			entries: i
		});
	};
});
function _s(e, t) {
	return new gs({
		type: "enum",
		entries: Array.isArray(e) ? Object.fromEntries(e.map((e) => [e, e])) : e,
		...S(t)
	});
}
var vs = /*@__PURE__*/ A("ZodTransform", (e, t) => {
	Eo(), Mr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ja(e, t, n, r), e._zod.parse = (n, r) => {
		if (r.direction === "backward") throw new Ye(e.constructor.name);
		n.addIssue = (r) => {
			if (typeof r == "string") n.issues.push(E(r, n.value, t));
			else {
				let t = r;
				t.fatal && (t.continue = !1), t.code ??= "custom", "input" in t || (t.input = n.value), t.inst ??= e, n.issues.push(E(t));
			}
		};
		let i = t.transform(n.value, n);
		return i instanceof Promise ? i.then((e) => (n.value = e, n)) : (n.value = i, n);
	};
});
function ys(e) {
	return new vs({
		type: "transform",
		transform: e
	});
}
var bs = /*@__PURE__*/ A("ZodOptional", (e, t) => {
	Pr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => lo(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function xs(e) {
	return new bs({
		type: "optional",
		innerType: e
	});
}
var Ss = /*@__PURE__*/ A("ZodExactOptional", (e, t) => {
	Fr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => lo(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Cs(e) {
	return new Ss({
		type: "optional",
		innerType: e
	});
}
var ws = /*@__PURE__*/ A("ZodNullable", (e, t) => {
	Ir.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => eo(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Ts(e) {
	return new ws({
		type: "nullable",
		innerType: e
	});
}
var Es = /*@__PURE__*/ A("ZodDefault", (e, t) => {
	Lr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => io(e, t, n, r), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function Ds(e, t) {
	return new Es({
		type: "default",
		innerType: e,
		get defaultValue() {
			return typeof t == "function" ? t() : de(t);
		}
	});
}
var Os = /*@__PURE__*/ A("ZodPrefault", (e, t) => {
	zr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => ao(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function ks(e, t) {
	return new Os({
		type: "prefault",
		innerType: e,
		get defaultValue() {
			return typeof t == "function" ? t() : de(t);
		}
	});
}
var As = /*@__PURE__*/ A("ZodNonOptional", (e, t) => {
	Br.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => to(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function js(e, t) {
	return new As({
		type: "nonoptional",
		innerType: e,
		...S(t)
	});
}
var Ms = /*@__PURE__*/ A("ZodCatch", (e, t) => {
	Ur.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => oo(e, t, n, r), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Ns(e, t) {
	return new Ms({
		type: "catch",
		innerType: e,
		catchValue: typeof t == "function" ? t : We(t)
	});
}
var Ps = /*@__PURE__*/ A("ZodPipe", (e, t) => {
	Wr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => so(e, t, n, r), e.in = t.in, e.out = t.out;
});
function Fs(e, t) {
	return new Ps({
		type: "pipe",
		in: e,
		out: t
	});
}
var Is = /*@__PURE__*/ A("ZodReadonly", (e, t) => {
	Kr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => co(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Ls(e) {
	return new Is({
		type: "readonly",
		innerType: e
	});
}
var Rs = /*@__PURE__*/ A("ZodCustom", (e, t) => {
	Jr.init(e, t), Y.init(e, t), e._zod.processJSONSchema = (t, n, r) => qa(e, t, n, r);
});
function zs(e, t = {}) {
	return /* @__PURE__ */ ha(Rs, e, t);
}
function Bs(e, t) {
	return /* @__PURE__ */ ga(e, t);
}
//#endregion
//#region src/lib/payment-rules.ts
var Vs = ls(Z().finite().min(0).max(50)).length(12), Hs = ds({
	card: ds({
		enabled: rs(),
		embeddedFeePercent: Z().finite().min(0).max(50).default(8.69),
		visaMaster: Vs,
		otherBrands: Vs
	}),
	pix: ds({
		enabled: rs(),
		discountPercent: Z().finite().min(0).max(50),
		note: ko().trim().max(160)
	}),
	boleto: ds({
		enabled: rs(),
		maxInstallments: Z().int().min(1).max(12),
		fees: Vs,
		note: ko().trim().max(160)
	})
}), Us = {
	card: {
		enabled: !0,
		embeddedFeePercent: 8.69,
		visaMaster: [
			3.89,
			5.67,
			6.51,
			7.02,
			7.9,
			8.69,
			9.48,
			9.97,
			11.02,
			11.98,
			12.9,
			13.44
		],
		otherBrands: [
			4.5,
			5.87,
			6.57,
			7.28,
			7.98,
			8.68,
			9.58,
			10.28,
			11.02,
			11.98,
			12.9,
			13.5
		]
	},
	pix: {
		enabled: !0,
		discountPercent: 8.9,
		note: "Pix à vista com desconto."
	},
	boleto: {
		enabled: !0,
		maxInstallments: 1,
		fees: [
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0
		],
		note: "Condições e vencimentos sujeitos à confirmação da agência."
	}
}, Ws = (e, t) => !Number.isFinite(e) || e < 0 || !Number.isFinite(t) || t < 0 || t >= 100 ? null : Math.round((e / (1 - t / 100) + 2 ** -52) * 100) / 100, Gs = (e, t) => {
	if (t === 0) return 0;
	let n = Math.max(1, Math.min(12, Math.floor(t || 6)));
	return e.card.visaMaster[n - 1] ?? e.card.embeddedFeePercent;
}, Ks = (e, t) => Ws(e, t);
function qs(e) {
	let t = Hs.safeParse(e), n = t.success ? t.data : Us;
	if (n.pix.enabled && n.pix.discountPercent === 0 && n.pix.note === "Pagamento à vista via Pix." && (n = {
		...n,
		pix: {
			...n.pix,
			discountPercent: 8.9,
			note: "Pix à vista com desconto."
		}
	}), n.card.visaMaster.slice(0, 6).every((e) => e === 0)) {
		let e = [
			3.89,
			5.67,
			6.51,
			7.02,
			7.9,
			8.69,
			...n.card.visaMaster.slice(6)
		];
		n = {
			...n,
			card: {
				...n.card,
				visaMaster: e,
				otherBrands: [...e]
			}
		};
	}
	return n;
}
//#endregion
//#region src/lib/extra-services.ts
function Js(e, t = "a proposta") {
	return (e ?? []).flatMap((e, n) => {
		let r = typeof e?.name == "string" ? e.name.trim() : "", i = e?.cost;
		if (typeof i != "number" || !Number.isFinite(i) || i < 0) throw Error(`Informe um valor válido para o serviço ${n + 1} de ${t}.`);
		if (!r) {
			if (i === 0) return [];
			throw Error(`Preencha o nome do serviço adicional ${n + 1} de ${t} (valor de R$ ${i.toFixed(2).replace(".", ",")}).`);
		}
		if (r.length > 120) throw Error(`O serviço adicional ${n + 1} de ${t} deve ter até 120 caracteres.`);
		return [{
			name: r,
			cost: i
		}];
	});
}
//#endregion
//#region src/lib/bunny-public-snapshot.ts
var Ys = 1e11, Q = (e) => typeof e == "number" && Number.isFinite(e) && e >= 0 && e <= Ys / 100, $ = (e) => {
	if (!e) return "";
	try {
		let t = new URL(e);
		return t.protocol === "https:" && !t.username && !t.password ? t.href : "";
	} catch {
		return "";
	}
}, Xs = (e) => {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(e)) return !1;
	let t = /* @__PURE__ */ new Date(e + "T00:00:00Z");
	return Number.isFinite(t.getTime()) && t.toISOString().slice(0, 10) === e;
};
function Zs(e, r, i) {
	let a = n(e);
	if (!a || !a.s.destino?.trim() || !Xs(a.s.checkin) || !Xs(a.s.checkout) || a.s.checkout <= a.s.checkin || !a.hotels.length || a.hotels.length > 60 || a.hotels.some((e) => typeof e.name != "string" || !e.name.trim() || !Q(e.total)) || !Q(a.s.transport?.price ?? 0)) throw Error("Dados incompletos para compartilhar.");
	for (let e of Object.values(r)) if (!Q(e.value) || !["fixed", "percent"].includes(e.kind) || e.kind === "percent" && e.value > 100) throw Error("Comissões inválidas.");
	if ([a.s.extras, ...a.hotels.map((e) => e.extras)].flatMap((e) => e ?? []).some((e) => !Q(e.cost))) throw Error("Adicionais inválidos.");
	let o = l({
		...a,
		s: {
			...a.s,
			extras: Js(a.s.extras, "proposta")
		},
		hotels: a.hotels.map((e) => ({
			...e,
			extras: Js(e.extras, e.name)
		}))
	}, r), s = qs(i), c = a.s.interestFreeInstallments ?? 6;
	if (!Number.isInteger(c) || c < 0 || c > 12) throw Error("Parcelamento inválido.");
	let u = Gs(s, c);
	o.s.paymentRules = {
		...s,
		card: {
			...s.card,
			embeddedFeePercent: u
		},
		pix: {
			...s.pix,
			discountPercent: u
		}
	}, o.s.interestFreeInstallments = c, o.s.transport && (delete o.s.transport.outbound.ticket, delete o.s.transport.inbound.ticket);
	for (let e of o.s.multiHotelStays ?? []) e.hotel && (e.hotel.image = $(e.hotel.image), e.hotel.images = e.hotel.images?.map($).filter(Boolean), delete e.hotel.publicDetails);
	for (let e of o.hotels) {
		e.image = $(e.image), e.images = e.images?.map($).filter(Boolean), delete e.publicDetails, delete e.sourceUrl, delete e.providerListingId;
		let t = Ks(e.total, u);
		if (t === null || !Q(t) || t <= 0) throw Error("Preço final inválido.");
		e.total = t;
	}
	return {
		payload: t(o),
		cents: o.hotels.map((e) => Math.round(e.total * 100))
	};
}
//#endregion
export { Zs as makePublicSnapshot };
