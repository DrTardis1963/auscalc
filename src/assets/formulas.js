// All calculator maths lives here as pure functions, so the pages and the
// test script (tests/check.js) use exactly the same code.
// Yearly refresh: update RATES below, then run `node tests/check.js`.
(function (root) {
  "use strict";

  var RATES = {
    incomeYear: "2026-27",
    checked: "21 November 2026",
    // ATO: Tax rates - Australian resident, 2026-27 (resident, full tax-free threshold)
    brackets: [
      { over: 0, base: 0, rate: 0 },
      { over: 18200, base: 0, rate: 0.15 },
      { over: 45000, base: 4020, rate: 0.30 },
      { over: 135000, base: 31020, rate: 0.37 },
      { over: 190000, base: 51370, rate: 0.45 }
    ],
    // ATO: Low income tax offset
    lito: { max: 700, full: 37500, mid: 45000, midAmount: 325, end: 66667, taper1: 0.05, taper2: 0.015 },
    // ATO: Medicare levy 2%; single low-income thresholds (latest published: 2025-26)
    medicare: { rate: 0.02, lower: 28011, upper: 35013, phaseIn: 0.10, thresholdYear: "2025-26" },
    // ATO: Super guarantee 12% from 1 July 2025
    superGuarantee: 0.12,
    gst: 0.10
  };

  function round2(x) { return Math.round(x * 100) / 100; }

  function incomeTax(taxable) {
    var b = RATES.brackets, t = 0;
    for (var i = b.length - 1; i >= 0; i--) {
      if (taxable > b[i].over) { t = b[i].base + (taxable - b[i].over) * b[i].rate; break; }
    }
    return round2(t);
  }

  function lito(taxable) {
    var L = RATES.lito;
    if (taxable <= L.full) return L.max;
    if (taxable <= L.mid) return round2(L.max - (taxable - L.full) * L.taper1);
    if (taxable <= L.end) return round2(Math.max(0, L.midAmount - (taxable - L.mid) * L.taper2));
    return 0;
  }

  function medicareLevy(taxable) {
    var M = RATES.medicare;
    if (taxable <= M.lower) return 0;
    var full = taxable * M.rate;
    if (taxable <= M.upper) return round2(Math.min(full, (taxable - M.lower) * M.phaseIn));
    return round2(full);
  }

  // Take-home pay for a resident claiming the tax-free threshold.
  function payAfterTax(annualSalary, opts) {
    opts = opts || {};
    var base = opts.includesSuper ? annualSalary / (1 + RATES.superGuarantee) : annualSalary;
    base = round2(base);
    var tax = incomeTax(base);
    var offset = Math.min(tax, lito(base));
    var incomeTaxNet = round2(tax - offset);
    var medicare = medicareLevy(base);
    var totalTax = round2(incomeTaxNet + medicare);
    var net = round2(base - totalTax);
    return {
      gross: base,
      incomeTax: tax,
      lito: offset,
      incomeTaxNet: incomeTaxNet,
      medicare: medicare,
      totalTax: totalTax,
      net: net,
      super: round2(base * RATES.superGuarantee),
      effectiveRate: base > 0 ? totalTax / base : 0,
      marginalRate: marginalRate(base)
    };
  }

  function marginalRate(taxable) {
    var b = RATES.brackets, r = 0;
    for (var i = 0; i < b.length; i++) if (taxable > b[i].over) r = b[i].rate;
    var M = RATES.medicare, L = RATES.lito;
    if (taxable > M.upper) r += M.rate;
    else if (taxable > M.lower) r += M.phaseIn;
    // The low income tax offset shrinking as income rises acts like extra tax.
    if (taxable > L.full && taxable <= L.mid) r += L.taper1;
    else if (taxable > L.mid && taxable <= L.end) r += L.taper2;
    return Math.round(r * 1000) / 1000;
  }

  function gst(amount, mode) {
    var g = RATES.gst;
    if (mode === "remove") {
      var ex = amount / (1 + g);
      return { exGst: round2(ex), gst: round2(amount - ex), incGst: round2(amount) };
    }
    return { exGst: round2(amount), gst: round2(amount * g), incGst: round2(amount * (1 + g)) };
  }

  // Principal-and-interest repayment for a given number of periods.
  function repayment(principal, annualRate, periodsPerYear, years) {
    var n = Math.round(years * periodsPerYear);
    var r = annualRate / periodsPerYear;
    if (n <= 0) return 0;
    if (r === 0) return principal / n;
    var f = Math.pow(1 + r, n);
    return principal * r * f / (f - 1);
  }

  // How many periods it takes to clear a loan paying `payment` each period.
  function periodsToRepay(principal, annualRate, periodsPerYear, payment) {
    var r = annualRate / periodsPerYear;
    if (r === 0) return principal / payment;
    var x = 1 - principal * r / payment;
    if (x <= 0) return Infinity;
    return -Math.log(x) / Math.log(1 + r);
  }

  function mortgage(principal, annualRate, years) {
    var monthly = repayment(principal, annualRate, 12, years);
    var fortnightly = repayment(principal, annualRate, 26, years);
    var weekly = repayment(principal, annualRate, 52, years);
    var totalMonthly = monthly * Math.round(years * 12);
    // "Half the monthly repayment, every fortnight" trick
    var halfMonthly = monthly / 2;
    var acceleratedPeriods = periodsToRepay(principal, annualRate, 26, halfMonthly);
    var acceleratedTotal = halfMonthly * acceleratedPeriods;
    return {
      monthly: round2(monthly),
      fortnightly: round2(fortnightly),
      weekly: round2(weekly),
      interestOnlyMonthly: round2(principal * annualRate / 12),
      totalPaid: round2(totalMonthly),
      totalInterest: round2(totalMonthly - principal),
      accelerated: {
        payment: round2(halfMonthly),
        years: acceleratedPeriods / 26,
        totalInterest: round2(acceleratedTotal - principal),
        interestSaved: round2(totalMonthly - acceleratedTotal)
      }
    };
  }

  function superGuarantee(annualSalary, includesSuper) {
    var sg = RATES.superGuarantee;
    var base = includesSuper ? annualSalary / (1 + sg) : annualSalary;
    var yearly = base * sg;
    return {
      base: round2(base),
      yearly: round2(yearly),
      monthly: round2(yearly / 12),
      fortnightly: round2(yearly / 26),
      weekly: round2(yearly / 52),
      packageTotal: round2(base + yearly)
    };
  }

  // Convert pay between periods. `period` is hour|week|fortnight|month|year.
  function salaryConvert(amount, period, hoursPerWeek) {
    var h = hoursPerWeek > 0 ? hoursPerWeek : 38;
    var perYear = { hour: h * 52, week: 52, fortnight: 26, month: 12, year: 1 }[period] || 1;
    var annual = amount * perYear;
    return {
      hourly: round2(annual / (h * 52)),
      weekly: round2(annual / 52),
      fortnightly: round2(annual / 26),
      monthly: round2(annual / 12),
      annual: round2(annual)
    };
  }

  function casualToPermanent(casualHourly, loading) {
    return round2(casualHourly / (1 + (loading === undefined ? 0.25 : loading)));
  }

  function fuelTrip(km, litresPer100, pricePerLitre, returnTrip, people) {
    var dist = km * (returnTrip ? 2 : 1);
    var litres = dist * litresPer100 / 100;
    var cost = litres * pricePerLitre;
    var p = people > 0 ? people : 1;
    return { distance: dist, litres: round2(litres), cost: round2(cost), perPerson: round2(cost / p) };
  }

  function applianceCost(watts, hoursPerDay, centsPerKwh) {
    var kwhDay = watts * hoursPerDay / 1000;
    var day = kwhDay * centsPerKwh / 100;
    return {
      kwhPerDay: round2(kwhDay),
      perHour: round2(watts / 1000 * centsPerKwh / 100),
      perDay: round2(day),
      perWeek: round2(day * 7),
      perQuarter: round2(day * 91.25),
      perYear: round2(day * 365)
    };
  }

  function evVsPetrol(kmPerYear, litresPer100, pricePerLitre, kwhPer100, centsPerKwh) {
    var petrol100 = litresPer100 * pricePerLitre;
    var ev100 = kwhPer100 * centsPerKwh / 100;
    var petrolYear = petrol100 * kmPerYear / 100;
    var evYear = ev100 * kmPerYear / 100;
    return {
      petrolPer100: round2(petrol100),
      evPer100: round2(ev100),
      petrolPerYear: round2(petrolYear),
      evPerYear: round2(evYear),
      savingPerYear: round2(petrolYear - evYear)
    };
  }

  // Typical average daily yield (kWh per kW of panels per day), north-facing, capital cities.
  var SOLAR_YIELD = {
    Adelaide: 4.2, Brisbane: 4.2, Canberra: 4.3, Darwin: 4.4,
    Hobart: 3.5, Melbourne: 3.6, Perth: 4.4, Sydney: 3.9
  };

  function solarPayback(kw, cost, dailyYield, selfUsePct, tariffCents, feedInCents) {
    var gen = kw * dailyYield * 365;
    var self = gen * selfUsePct / 100;
    var exported = gen - self;
    var saveSelf = self * tariffCents / 100;
    var saveExport = exported * feedInCents / 100;
    var total = saveSelf + saveExport;
    return {
      generation: Math.round(gen),
      selfUsed: Math.round(self),
      exported: Math.round(exported),
      savingSelf: round2(saveSelf),
      savingExport: round2(saveExport),
      savingPerYear: round2(total),
      paybackYears: total > 0 ? cost / total : Infinity
    };
  }

  // Monthly compounding, deposit at the end of each month.
  function compoundSavings(start, monthly, annualRate, years) {
    var n = Math.round(years * 12), r = annualRate / 12;
    var f = Math.pow(1 + r, n);
    var fv = r === 0 ? start + monthly * n : start * f + monthly * (f - 1) / r;
    var contributed = start + monthly * n;
    var series = [];
    for (var y = 1; y <= Math.ceil(years); y++) {
      var m = Math.min(y * 12, n), g = Math.pow(1 + r, m);
      series.push(round2(r === 0 ? start + monthly * m : start * g + monthly * (g - 1) / r));
    }
    return { total: round2(fv), contributed: round2(contributed), interest: round2(fv - contributed), byYear: series };
  }

  // ---- Stamp duty on a car, by state -------------------------------------
  // Rates read from each revenue office on CAR_DUTY.checked; the pages name the URLs.
  // "Per $100 or part" means a part-$100 counts as a whole $100.
  var CAR_DUTY = {
    checked: "21 November 2026",
    // VIC: per $200 or part, one rate on the whole value (from 1 July 2026)
    vicBands: [{ upTo: 80809, rate: 8.40 }, { upTo: 100000, rate: 10.40 }, { upTo: 150000, rate: 14.00 }, { upTo: Infinity, rate: 18.00 }],
    vic: { green: 8.40, primary: 8.40, otherNew: 5.40, otherUsed: 8.40 },
    // QLD light vehicles: [$ per $100 up to $100,000, $ per $100 above], on the whole value
    qld: { ev: [2, 4], c4: [3, 5], c6: [3.5, 5.5], c8: [4, 6] },
    // ACT passenger and light commercial: [$ per $100 under $45,000, $ per $100 from $45,000 to $80,000];
    // $8 per $100 above $80,000 in every category. Used vehicles: AAA, or the "all other" row.
    act: {
      "2025": { AAA: [2.50, 4.00], AA: [2.67, 4.41], A: [2.84, 4.81], B: [3.00, 5.22], C: [3.17, 5.62], D: [4.53, 7.81], NR: [3.17, 5.62], usedOther: [3.17, 5.62] },
      "2027": { AAA: [2.50, 4.00], AA: [2.67, 4.41], A: [2.84, 4.81], B: [3.25, 5.59], C: [3.72, 6.44], D: [4.83, 8.00], NR: [3.72, 6.44], usedOther: [3.72, 6.44] },
      top: 8.00
    },
    ntEvFreeUpTo: 50000
  };

  // Number of whole units in a value, counting a part unit as whole.
  function units(x, unit) {
    x = Math.round(x * 100) / 100;
    return x > 0 ? Math.ceil(x / unit - 1e-9) : 0;
  }

  var carDutyByState = {
    // o.type: "passenger" | "other" (utes, vans, motorcycles)
    NSW: function (v, o) {
      if (o.type === "other" || v < 45000) return { duty: 3 * units(v, 100), how: "$3 per $100" };
      return { duty: 1350 + 5 * units(v - 45000, 100), how: "$1,350 + $5 per $100 over $45,000" };
    },
    // o.type: "passenger" | "green" | "primary" | "otherNew" | "otherUsed"
    VIC: function (v, o) {
      var rate, how;
      if (o.type && o.type !== "passenger") {
        rate = CAR_DUTY.vic[o.type];
        how = "$" + rate.toFixed(2) + " per $200";
      } else {
        var b = CAR_DUTY.vicBands;
        for (var i = 0; i < b.length; i++) if (v <= b[i].upTo) { rate = b[i].rate; break; }
        how = "$" + rate.toFixed(2) + " per $200 on the whole value";
      }
      return { duty: round2(rate * units(v, 200)), how: how };
    },
    // o.engine: "ev" (hybrid or electric) | "c4" | "c6" | "c8"
    QLD: function (v, o) {
      var r = CAR_DUTY.qld[o.engine || "c4"], high = v > 100000, rate = high ? r[1] : r[0];
      return { duty: round2(rate * units(v, 100)), how: "$" + rate.toFixed(2) + " per $100 on the whole value" };
    },
    // o.type: "passenger" (non-commercial) | "other" (commercial: utes, vans)
    SA: function (v, o) {
      var com = o.type === "other";
      if (v <= 1000) return { duty: Math.max(5, units(v, 100)), how: "$1 per $100, minimum $5" };
      if (v <= 2000) return { duty: 10 + 2 * units(v - 1000, 100), how: "$10 + $2 per $100 over $1,000" };
      if (com || v <= 3000) return { duty: 30 + 3 * units(v - 2000, 100), how: "$30 + $3 per $100 over $2,000" };
      return { duty: 60 + 4 * units(v - 3000, 100), how: "$60 + $4 per $100 over $3,000" };
    },
    WA: function (v) {
      var pct;
      if (v <= 25000) pct = 2.75;
      else if (v <= 50000) pct = Math.round((2.75 + (v - 25000) / 6666.66) * 100) / 100;
      else pct = 6.5;
      return { duty: round2(v * pct / 100), how: pct.toFixed(2) + "% of the whole value" };
    },
    // o.type: "passenger" | "other" (utes, vans, motorcycles) | "fleet" (new, manufacturer fleet discount)
    TAS: function (v, o) {
      if (o.type === "other") return { duty: Math.max(20, 3 * units(v, 100)), how: "$3 per $100, minimum $20" };
      if (o.type === "fleet") return { duty: round2(Math.max(20, 3.5 * units(v, 100))), how: "$3.50 per $100, minimum $20" };
      if (v <= 600) return { duty: 20, how: "flat $20" };
      if (v <= 35000) return { duty: 3 * units(v, 100), how: "$3 per $100" };
      if (v <= 40000) return { duty: 1050 + 11 * units(v - 35000, 100), how: "$1,050 + $11 per $100 over $35,000" };
      return { duty: 4 * units(v, 100), how: "$4 per $100 on the whole value" };
    },
    // o.period: "2025" (to 31 Jan 2027) | "2027" (from 1 Feb 2027); o.isNew; o.cat: AAA AA A B C D NR
    ACT: function (v, o) {
      var t = CAR_DUTY.act[o.period || "2025"];
      var cat = o.isNew ? (o.cat || "C") : (o.cat === "AAA" ? "AAA" : "usedOther");
      var r = t[cat];
      var base45 = round2(450 * r[0]), base80 = round2(base45 + 350 * r[1]);
      var $ = function (x) { return "$" + x.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
      if (v < 45000) return { duty: round2(r[0] * units(v, 100)), how: $(r[0]) + " per $100" };
      if (v <= 80000) return { duty: round2(base45 + r[1] * units(v - 45000, 100)), how: $(base45) + " + " + $(r[1]) + " per $100 over $45,000" };
      return { duty: round2(base80 + CAR_DUTY.act.top * units(v - 80000, 100)), how: $(base80) + " + $8.00 per $100 over $80,000" };
    },
    // o.ev: battery electric or plug-in hybrid (concession to 30 June 2027)
    NT: function (v, o) {
      if (o.ev) {
        var over = Math.max(0, v - CAR_DUTY.ntEvFreeUpTo);
        return { duty: 3 * units(over, 100), how: "EV concession: $3 per $100 over $50,000" };
      }
      return { duty: 3 * units(v, 100), how: "$3 per $100" };
    }
  };

  // Stamp duty on registering or transferring a light vehicle in `state`.
  function carDuty(state, value, opts) {
    var v = value > 0 ? value : 0;
    var r = carDutyByState[state](v, opts || {});
    return { duty: round2(r.duty), how: r.how, effectiveRate: v > 0 ? r.duty / v : 0 };
  }

  // ---- QLD vehicle registration duty, with the working shown ------------
  // Dutiable value (qld.gov.au "About vehicle registration duty"):
  //   new car with a list price: list price (incl. GST and LCT) + optional equipment
  //   used car, or no list price: the higher of the total paid (deposit, trade-in
  //   allowance, dealer delivery, warranties, options) and the market value
  //   either way, less the cost of modifications for a person with a disability
  // o: { isNew, listPrice, options, paid, market, disabilityMods }
  function qldDutiableValue(o) {
    var v = o.isNew ? (o.listPrice || 0) + (o.options || 0) : Math.max(o.paid || 0, o.market || 0);
    return Math.max(0, v - (o.disabilityMods || 0));
  }

  // o.engine: "ev" | "c4" | "c6" | "c8"; o.cls: "light" (default) | "heavy" (over 4.5 t GVM) | "special" ($25)
  function qldDuty(value, o) {
    o = o || {};
    var v = value > 0 ? value : 0;
    if (o.cls === "special") return { duty: 25, hundreds: 0, rate: 0, high: false, how: "flat $25" };
    var r = CAR_DUTY.qld[o.engine || "c4"];
    var high = o.cls !== "heavy" && v > 100000;
    var rate = high ? r[1] : r[0], n = units(v, 100);
    // what the same car would pay on the other side of the $100,000 line
    var atLine = r[0] * 1000, justOver = r[1] * 1001;
    return { duty: round2(rate * n), hundreds: n, rate: rate, high: high, atLine: atLine, justOver: justOver,
      how: "$" + rate.toFixed(2) + " per $100 on the whole value" };
  }

  // ---- Registration costs (12 months, private use) -----------------------
  var REGO = {
    checked: "26 November 2026",
    // QLD light vehicles up to 4 t, "cost as at 1 October 2026" (qld.gov.au registration fees)
    qld: {
      rego: { c3: 303.10, c4: 385.45, c6: 610.30, c8: 854.70, c12: 1002.35 },
      concession: { c3: 151.55, c4: 192.75, c6: 305.15, c8: 427.35, c12: 501.20 }, // card from 1 July 1994
      concessionPre1994: 108.60, // any vehicle up to 4 t
      tif: 67.25, ctp: [411.80, 427.80], transfer: 33.65, plates: 36.25
    },
    // SA, 12 months incl. CTP estimate and admin fee, effective 1 July 2026 (sa.gov.au)
    sa: { metro: { c4: 705, c6: 875, c8: 1025 }, country: { c4: 585, c6: 755, c8: 900 } },
    // VIC sedan/wagon/hatch/SUV, annual fee incl. TAC charge (vicroads.vic.gov.au)
    vic: { metro: 958.80, outer: 897.10, rural: 824.60 }
  };

  // QLD 12-month registration. cyl: "c3" (1-3 cylinders or electric) | "c4" | "c6" | "c8" | "c12"
  // concession: "" | "card" (issued from 1 July 1994) | "pre1994"
  function qldRego(cyl, concession) {
    var q = REGO.qld, fee = concession === "pre1994" ? q.concessionPre1994
      : concession === "card" ? q.concession[cyl] : q.rego[cyl];
    return { rego: fee, tif: q.tif, ctpLow: q.ctp[0], ctpHigh: q.ctp[1],
      low: round2(fee + q.tif + q.ctp[0]), high: round2(fee + q.tif + q.ctp[1]) };
  }

  // ---- VIC land transfer duty (State Revenue Office Victoria) ---------------
  // General rates for contracts from 1 July 2021. [from, base, rate on the excess];
  // the $960,000-$2,000,000 band is 5.5% of the WHOLE value (wholeRate).
  var VIC_TRANSFER = {
    general: [[2000000, 110000, 0.065], [960000, 0, 0, 0.055], [130000, 2870, 0.06], [25000, 350, 0.024], [0, 0, 0.014]],
    // Principal place of residence concession, dutiable value up to $550,000.
    ppr: [[440000, 18370, 0.06], [130000, 2870, 0.05], [25000, 350, 0.024], [0, 0, 0.014]],
    pprLimit: 550000,
    firstHome: { exempt: 600000, cap: 750000 },
    fpad: 0.08   // foreign purchaser additional duty, residential property
  };

  function vicBands(bands, v) {
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i];
      if (v > b[0] || b[0] === 0) {
        var duty = b[3] ? v * b[3] : b[1] + (v - b[0]) * b[2];
        return { duty: round2(duty), from: b[0], base: b[1], rate: b[2], wholeRate: b[3] || 0 };
      }
    }
  }

  // use: "investment" | "home" (to live in) | "first" (first home to live in).
  function vicTransferDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), use = o.use || "investment";
    var g = vicBands(VIC_TRANSFER.general, v);
    var r = { value: v, use: use, general: g.duty, bands: g, duty: g.duty, rateUsed: "general", firstHome: "none" };
    if (use !== "investment" && v <= VIC_TRANSFER.pprLimit) {
      r.bands = vicBands(VIC_TRANSFER.ppr, v); r.duty = r.bands.duty; r.rateUsed = "ppr";
    }
    if (use === "first") {
      var f = VIC_TRANSFER.firstHome;
      if (v <= f.exempt) { r.duty = 0; r.firstHome = "exempt"; r.rateUsed = "first"; }
      else if (v < f.cap) r.firstHome = "concession";   // reduced amount: see the SRO calculator
      else r.firstHome = "over";
    }
    r.saving = round2(r.general - r.duty);
    r.fpad = o.foreign ? round2(v * VIC_TRANSFER.fpad) : 0;
    r.total = round2(r.duty + r.fpad);
    r.effectiveRate = v ? r.total / v : 0;
    return r;
  }

  // ---- QLD transfer (stamp) duty on property --------------------------------
  // Queensland Revenue Office, transfer duty rates (updated 25 June 2026) and home concession
  // rates (updated 31 July 2026). Each band: [from, base, rate per $100 or part of $100 over `from`].
  var QLD_TRANSFER = {
    general: [[1000000, 38025, 5.75], [540000, 17325, 4.5], [75000, 1050, 3.5], [5000, 0, 1.5], [0, 0, 0]],
    home: [[1000000, 30850, 5.75], [540000, 10150, 4.5], [350000, 3500, 3.5], [0, 0, 1]],
    // First home concession (contracts from 9 June 2024): deducted from the home concession duty.
    // $17,350 below $710,000, then $1,735 less for each $10,000 step, nil from $800,000.
    firstFull: 17350, firstStep: 1735, firstFrom: 700000, firstTo: 800000,
    afad: 0.08  // additional foreign acquirer duty, on residential land
  };

  function qldBands(bands, v) {
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i];
      if (v > b[0] || b[0] === 0) {
        var lots = Math.ceil(Math.max(0, v - b[0]) / 100 - 1e-9);
        return { duty: round2(b[1] + lots * b[2]), from: b[0], base: b[1], rate: b[2], lots: lots };
      }
    }
  }

  function qldFirstHomeDeduction(v) {
    var q = QLD_TRANSFER;
    if (v >= q.firstTo) return 0;
    if (v < q.firstFrom + 10000) return q.firstFull;
    return q.firstFull - q.firstStep * Math.floor((v - q.firstFrom) / 10000);
  }

  // use: "investment" | "home" | "first" (established first home) | "firstNew" | "firstLand".
  // A foreign buyer gets no concession (transactions from 1 August 2026) and pays AFAD on top.
  function qldTransferDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0);
    var use = o.foreign ? "investment" : (o.use || "investment");
    var general = qldBands(QLD_TRANSFER.general, v);
    var r = { value: v, use: use, general: general.duty, deduction: 0, bands: general };
    if (use === "investment") r.duty = general.duty;
    else if (use === "firstNew" || use === "firstLand") { r.duty = 0; r.bands = null; }
    else {
      var h = qldBands(QLD_TRANSFER.home, v);
      r.bands = h;
      r.homeDuty = h.duty;
      if (use === "first") r.deduction = Math.min(h.duty, qldFirstHomeDeduction(v));
      r.duty = round2(h.duty - r.deduction);
    }
    r.saving = round2(r.general - r.duty);
    r.afad = o.foreign ? round2(v * QLD_TRANSFER.afad) : 0;
    r.total = round2(r.duty + r.afad);
    r.effectiveRate = v ? r.total / v : 0;
    return r;
  }

  // ---- NSW transfer duty (Revenue NSW, 2026-27 thresholds) -----------------
  // [from, base, $ per $100 over `from`]. Duty is worked on the exact amount over the
  // threshold (Revenue NSW's own worked examples), minimum $20.
  var NSW_TRANSFER = {
    year: "2026-27",
    general: [[1290000, 52237, 5.5], [387000, 11602, 4.5], [103000, 1662, 3.5], [38000, 525, 1.75], [18000, 225, 1.5], [0, 0, 1.25]],
    premium: [3870000, 194137, 7.0],   // residential property only
    minimum: 20,
    fsd: 0.09,                         // foreign purchaser surcharge duty, residential land
    // First Home Buyers Assistance Scheme: nil up to the exemption limit, a concessional
    // rate above it and below the cap, full duty from the cap.
    firstHome: { exempt: 800000, cap: 1000000 },
    firstLand: { exempt: 350000, cap: 450000 }
  };

  function nswBands(v, residential) {
    var t = NSW_TRANSFER, b = (residential && v > t.premium[0]) ? t.premium : null;
    if (!b) for (var i = 0; i < t.general.length; i++) if (v > t.general[i][0] || t.general[i][0] === 0) { b = t.general[i]; break; }
    var duty = b[1] + (v - b[0]) * b[2] / 100;
    if (v > 0) duty = Math.max(t.minimum, duty);
    return { duty: round2(duty), from: b[0], base: b[1], rate: b[2], premium: b === t.premium };
  }

  // kind: "home" | "land" (vacant residential land) | "other" (not residential).
  // first: first home buyer (home or land only). foreign: adds the surcharge on residential land.
  function nswTransferDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), kind = o.kind || "home";
    var residential = kind !== "other";
    var g = nswBands(v, residential);
    var r = { value: v, general: g.duty, bands: g, duty: g.duty, firstHome: "none" };
    if (o.first && residential) {
      var lim = kind === "land" ? NSW_TRANSFER.firstLand : NSW_TRANSFER.firstHome;
      if (v <= lim.exempt) { r.duty = 0; r.firstHome = "exempt"; }
      else if (v < lim.cap) r.firstHome = "concession";   // reduced rate: see Revenue NSW
      else r.firstHome = "over";
      r.limits = lim;
    }
    r.saving = round2(r.general - r.duty);
    r.fsd = o.foreign && residential ? round2(v * NSW_TRANSFER.fsd) : 0;
    r.total = round2(r.duty + r.fsd);
    r.effectiveRate = v ? r.total / v : 0;
    return r;
  }

  // ---- WA transfer duty (RevenueWA) -----------------------------------------
  // "$x per $100 or part thereof": the amount over a threshold is rounded UP to a whole $100.
  // [from, base, $ per $100 over `from`]
  var WA_TRANSFER = {
    general: [[725000, 28453, 5.15], [360000, 11115, 4.75], [150000, 3135, 3.80], [120000, 2280, 2.85], [0, 0, 1.90]],
    // Residential rate: principal place of residence (or WA business asset) worth $200,000 or less.
    residential: [[120000, 1800, 4.04], [0, 0, 1.50]], residentialLimit: 200000,
    // First home owner rate, agreements from 7 May 2026: nil up to `nil`, then `rate` per $100 or
    // part over `nil`, up to `cap`; above the cap the general rate applies.
    firstHome: { nil: 600000, cap: 800000, rate: 16.15 },
    firstLand: { nil: 450000, cap: 550000, rate: 20.14 },
    foreign: 0.07   // foreign transfer duty, residential land
  };

  function waLots(over) { return Math.ceil(Math.max(0, over) / 100 - 1e-9); }

  function waBands(bands, v) {
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i];
      if (v > b[0] || b[0] === 0) {
        var lots = waLots(v - b[0]);
        return { duty: round2(b[1] + lots * b[2]), from: b[0], base: b[1], rate: b[2], lots: lots };
      }
    }
  }

  // use: "investment" | "home" (to live in, owned before) | "first" (first home) | "firstLand"
  function waTransferDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), use = o.use || "investment", t = WA_TRANSFER;
    // A sole foreign buyer can't get the first home owner rate (it needs grant eligibility).
    if (o.foreign && (use === "first" || use === "firstLand")) use = "investment";
    var g = waBands(t.general, v);
    var r = { value: v, use: use, general: g.duty, bands: g, duty: g.duty, rateUsed: "general" };
    if (use === "first" || use === "firstLand") {
      var f = use === "firstLand" ? t.firstLand : t.firstHome;
      r.limits = f;
      if (v <= f.nil) { r.duty = 0; r.rateUsed = "firstNil"; r.bands = null; }
      else if (v <= f.cap) {
        var lots = waLots(v - f.nil);
        r.duty = round2(lots * f.rate); r.rateUsed = "first";
        r.bands = { from: f.nil, base: 0, rate: f.rate, lots: lots };
      }
    } else if (use === "home" && v <= t.residentialLimit) {
      r.bands = waBands(t.residential, v); r.duty = r.bands.duty; r.rateUsed = "residential";
    }
    r.saving = round2(r.general - r.duty);
    r.foreignDuty = o.foreign ? round2(v * t.foreign) : 0;
    r.total = round2(r.duty + r.foreignDuty);
    r.effectiveRate = v ? r.total / v : 0;
    return r;
  }

  // ---- SA conveyance stamp duty (RevenueSA) ---------------------------------
  // "$x per $100 or part of $100": the amount over a threshold rounds up to a whole $100.
  var SA_TRANSFER = {
    general: [[500000, 21330, 5.5], [300000, 11330, 5.0], [250000, 8955, 4.75], [200000, 6830, 4.25],
      [100000, 2830, 4.0], [50000, 1080, 3.5], [30000, 480, 3.0], [12000, 120, 2.0], [0, 0, 1.0]],
    surcharge: 0.07   // foreign ownership surcharge, residential land
  };

  // use: "investment" | "home" | "firstNew" (first home buyer: new home, off the plan or vacant land
  // to build on, contracts from 6 June 2024: no duty, no cap) | "firstEstablished" (no relief).
  function saStampDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), use = o.use || "investment", b = null;
    for (var i = 0; i < SA_TRANSFER.general.length; i++) {
      var t = SA_TRANSFER.general[i];
      if (v > t[0] || t[0] === 0) { b = { from: t[0], base: t[1], rate: t[2], lots: Math.ceil(Math.max(0, v - t[0]) / 100 - 1e-9) }; break; }
    }
    var general = round2(b.base + b.lots * b.rate);
    var r = { value: v, use: use, general: general, bands: b, duty: general, relief: false };
    if (use === "firstNew" && !o.foreign) { r.duty = 0; r.relief = true; }
    r.saving = round2(r.general - r.duty);
    r.surcharge = o.foreign ? round2(v * SA_TRANSFER.surcharge) : 0;
    r.total = round2(r.duty + r.surcharge);
    r.effectiveRate = v ? r.total / v : 0;
    return r;
  }

  // SRO Tasmania: property transfer duty, transfers from 21 October 2013. Per $100 or part over
  // the threshold; $50 minimum. First home buyers of established homes were exempt up to $750,000
  // for settlements from 18 Feb 2024 to 30 June 2026; that has ended, so no first home relief here.
  var TAS_TRANSFER = {
    general: [[725000, 27810, 4.5], [375000, 12935, 4.25], [200000, 5935, 4.0], [75000, 1560, 3.5],
      [25000, 435, 2.25], [3000, 50, 1.75]],
    minimum: 50,
    surcharge: 0.08   // foreign investor duty surcharge, residential property (from 1 April 2020)
  };

  function tasTransferDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), b = { from: 0, base: TAS_TRANSFER.minimum, rate: 0, lots: 0 };
    for (var i = 0; i < TAS_TRANSFER.general.length; i++) {
      var t = TAS_TRANSFER.general[i];
      if (v > t[0]) { b = { from: t[0], base: t[1], rate: t[2], lots: Math.ceil((v - t[0]) / 100 - 1e-9) }; break; }
    }
    var duty = round2(Math.max(TAS_TRANSFER.minimum, b.base + b.lots * b.rate));
    var r = { value: v, bands: b, duty: duty, minimum: b.rate === 0 };
    r.surcharge = o.foreign ? round2(v * TAS_TRANSFER.surcharge) : 0;
    r.total = round2(r.duty + r.surcharge);
    r.effectiveRate = v ? r.total / v : 0;
    return r;
  }

  // Territory Revenue Office (NT) conveyance duty. Up to $525,000: D = 0.06571441 V^2 + 15 V, where
  // V is the value in thousands. Then a flat share of the whole value: 4.95% above $525,000, 5.75%
  // from $3m, 5.95% from $5m. The TRO calculator rounds duty down to the nearest 5 cents (checked
  // against it at $350,000, $350,555, $401,234, $500,000, $525,000, $600,000, $3m, $4m, $5m, $6m).
  // House and land packages bought from a builder, contracts 1 Jul 2022 to 30 Jun 2027, are exempt.
  var NT_TRANSFER = {
    a: 0.06571441, b: 15, formulaTop: 525000,
    flat: [[5000000, 5.95], [3000000, 5.75], [525000, 4.95]],
    packageExemptionEnds: "30 June 2027"
  };

  function ntStampDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), raw, how;
    if (v > NT_TRANSFER.formulaTop) {
      for (var i = 0; i < NT_TRANSFER.flat.length; i++) {
        var t = NT_TRANSFER.flat[i];
        if (v >= t[0] || (t[0] === NT_TRANSFER.formulaTop && v > t[0])) { raw = v * t[1] / 100; how = { kind: "flat", rate: t[1] }; break; }
      }
    } else {
      var k = v / 1000;
      raw = NT_TRANSFER.a * k * k + NT_TRANSFER.b * k;
      how = { kind: "formula", v: k };
    }
    var general = Math.floor(raw * 20 + 1e-6) / 20;
    var r = { value: v, general: round2(general), how: how, duty: round2(general), exempt: false };
    if (o.houseAndLand) { r.duty = 0; r.exempt = true; }
    r.saving = round2(r.general - r.duty);
    r.effectiveRate = v ? r.duty / v : 0;
    return r;
  }

  // ACT Revenue Office conveyance duty, non-commercial property, transactions from 1 July 2025 (the
  // table still in force for 2026-27; checked against the ACT calculator for a 23 Dec 2026 contract).
  // Per $100 or part. Over $1,455,000 a flat $4.54 per $100 of the whole value. The Home Buyer
  // Concession Scheme makes duty nil from 1 July 2026 with no income test and no value cap.
  var ACT_TRANSFER = {
    owner: [[1455000, 0, 4.54, true], [1000000, 33958, 6.40], [750000, 19208, 5.90], [500000, 8408, 4.32],
      [300000, 1608, 3.40], [260000, 728, 2.20], [0, 0, 0.28]],
    other: [[1455000, 0, 4.54, true], [1000000, 36950, 6.40], [750000, 22200, 5.90], [500000, 11400, 4.32],
      [300000, 4600, 3.40], [200000, 2400, 2.20], [0, 0, 1.20]]
  };

  // opts: { owner: bool (eligible owner-occupier), hbcs: bool (Home Buyer Concession Scheme) }
  function actStampDuty(value, opts) {
    var o = opts || {}, v = Math.max(0, value || 0), table = o.owner ? ACT_TRANSFER.owner : ACT_TRANSFER.other, b;
    for (var i = 0; i < table.length; i++) {
      var t = table[i];
      if (v > t[0] || t[0] === 0) {
        var over = t[3] ? v : v - t[0];
        b = { from: t[3] ? 0 : t[0], base: t[1], rate: t[2], whole: !!t[3], lots: Math.ceil(Math.max(0, over) / 100 - 1e-9) };
        break;
      }
    }
    var general = round2(b.base + b.lots * b.rate);
    var r = { value: v, owner: !!o.owner, bands: b, general: general, duty: general, concession: false };
    if (o.owner && o.hbcs) { r.duty = 0; r.concession = true; }
    if (!o.owner) {   // what the same purchase would cost as an owner-occupier, for comparison
      r.ownerDuty = actStampDuty(v, { owner: true }).duty;
    }
    r.saving = round2(r.general - r.duty);
    r.effectiveRate = v ? r.duty / v : 0;
    return r;
  }

  // ---- Property stamp duty in every state, for the hub page ------------------
  // buyer: "investment" | "home" (to live in, owned a home before) | "first" (first home buyer,
  // established home) | "firstNew" (first home buyer, new home or off the plan).
  // Each row: { state, duty, upTo (true where the state's reduced amount isn't computed here and
  // duty is the most you'd pay), note }.
  function propertyDutyAllStates(value, buyer) {
    var v = Math.max(0, value || 0), b = buyer || "investment", first = b === "first" || b === "firstNew";
    var rows = [], r;
    r = nswTransferDuty(v, { kind: "home", first: first });
    rows.push({ state: "NSW", duty: r.duty, upTo: r.firstHome === "concession",
      note: r.firstHome === "exempt" ? "first home exemption" : r.firstHome === "concession" ? "first home concession applies" : "" });
    r = vicTransferDuty(v, { use: b === "investment" ? "investment" : first ? "first" : "home" });
    rows.push({ state: "VIC", duty: r.duty, upTo: r.firstHome === "concession",
      note: r.firstHome === "exempt" ? "first home exemption" : r.firstHome === "concession" ? "first home concession applies"
        : r.rateUsed === "ppr" ? "home (PPR) rate" : "" });
    r = qldTransferDuty(v, { use: b === "firstNew" ? "firstNew" : b });
    rows.push({ state: "QLD", duty: r.duty, upTo: false,
      note: b === "firstNew" ? "new first home: no duty" : b === "first" ? "first home concession" : b === "home" ? "home concession" : "" });
    r = waTransferDuty(v, { use: first ? "first" : b });
    rows.push({ state: "WA", duty: r.duty, upTo: false, note: first && r.duty < r.general ? "first home rate" : "" });
    r = saStampDuty(v, { use: b === "firstNew" ? "firstNew" : b === "first" ? "firstEstablished" : b });
    rows.push({ state: "SA", duty: r.duty, upTo: false, note: r.relief ? "new first home: no duty" : "" });
    r = tasTransferDuty(v);
    rows.push({ state: "TAS", duty: r.duty, upTo: false, note: "" });
    r = ntStampDuty(v);
    rows.push({ state: "NT", duty: r.duty, upTo: false,
      note: b === "firstNew" ? "nil if it's a house and land package from a builder" : "" });
    r = actStampDuty(v, { owner: b !== "investment", hbcs: first });
    rows.push({ state: "ACT", duty: r.duty, upTo: false,
      note: r.concession ? "Home Buyer Concession: no duty" : b === "home" ? "owner-occupier rate" : "" });
    return rows;
  }

  // ---- Redundancy pay, notice and the tax-free part ----------------------------
  // Fair Work Ombudsman, National Employment Standards: redundancy pay by whole years of continuous
  // service ([at least years, weeks]) and minimum notice ([more than years, weeks]; 1 week for a
  // year or less), plus a week's notice for over-45s with at least 2 years. ATO genuine
  // redundancy tax-free limit: base + an amount per complete year of service, indexed each 1 July.
  var REDUNDANCY = {
    pay: [[10, 12], [9, 16], [8, 14], [7, 13], [6, 11], [5, 10], [4, 8], [3, 7], [2, 6], [1, 4]],
    notice: [[5, 4], [3, 3], [1, 2]],
    taxFree: { "2026-27": { base: 13598, perYear: 6801 }, "2025-26": { base: 13100, perYear: 6552 } }
  };

  // o: { years, months, weeklyPay (base rate for ordinary hours), over45, smallBusiness (fewer than
  //      15 employees), underPensionAge, noticePaid (paid out instead of worked; default true), year }
  function redundancy(o) {
    var years = Math.max(0, Math.floor(o.years || 0)), months = Math.max(0, Math.min(11, Math.floor(o.months || 0)));
    var service = years + months / 12, weekly = Math.max(0, o.weeklyPay || 0), i;
    var payWeeks = 0;
    if (!o.smallBusiness) {
      for (i = 0; i < REDUNDANCY.pay.length; i++) if (years >= REDUNDANCY.pay[i][0]) { payWeeks = REDUNDANCY.pay[i][1]; break; }
    }
    var noticeWeeks = 1;
    for (i = 0; i < REDUNDANCY.notice.length; i++) if (service > REDUNDANCY.notice[i][0]) { noticeWeeks = REDUNDANCY.notice[i][1]; break; }
    var extraWeek = !!o.over45 && service >= 2;
    if (extraWeek) noticeWeeks += 1;
    var payAmount = round2(payWeeks * weekly), noticeAmount = round2(noticeWeeks * weekly);
    var lim = REDUNDANCY.taxFree[o.year || "2026-27"];
    var genuine = payWeeks > 0 && o.underPensionAge !== false;
    var taxFreeLimit = genuine ? lim.base + lim.perYear * years : 0;
    // Pay in lieu of notice counts towards the tax-free part; notice that is worked is ordinary wages.
    var counted = round2(payAmount + (o.noticePaid === false ? 0 : noticeAmount));
    var taxFree = genuine ? Math.min(counted, taxFreeLimit) : 0;
    return { years: years, service: service, payWeeks: payWeeks, payAmount: payAmount, noticeWeeks: noticeWeeks,
      extraWeek: extraWeek, noticeAmount: noticeAmount, total: counted, genuine: genuine,
      taxFreeLimit: taxFreeLimit, taxFree: round2(taxFree), etp: round2(counted - taxFree) };
  }

  // ---- Capital gains tax (sales up to 30 June 2027) -----------------------------
  // ATO: capital gain = capital proceeds less the cost base; capital losses come off first, then
  // individuals who are Australian residents and owned the asset for at least 12 months halve
  // what's left (the CGT discount). The net capital gain is added to taxable income, so the tax
  // on it is the difference in income tax (after LITO) plus Medicare levy with and without it.
  // From 1 July 2027 the discount is replaced by indexation for gains accruing after that date.
  function residentTax(taxable) {
    var t = incomeTax(taxable);
    return round2(t - Math.min(t, lito(taxable)) + medicareLevy(taxable));
  }

  // o: { sale, sellCosts, cost (purchase price), buyCosts (stamp duty, legal, improvements),
  //      losses (capital losses to use), held12 (owned at least 12 months), resident, otherIncome }
  function cgt(o) {
    var proceeds = (o.sale || 0) - (o.sellCosts || 0);
    var costBase = (o.cost || 0) + (o.buyCosts || 0);
    var gain = round2(proceeds - costBase);
    var losses = Math.max(0, o.losses || 0);
    var r = { proceeds: round2(proceeds), costBase: round2(costBase), gain: gain, lossesUsed: 0, discount: 0,
      net: 0, carryForward: 0, discountApplies: !!o.held12 && o.resident !== false };
    if (gain <= 0) {
      r.carryForward = round2(losses - gain);   // a loss adds to losses carried forward
    } else {
      r.lossesUsed = Math.min(losses, gain);
      r.carryForward = round2(losses - r.lossesUsed);
      var left = gain - r.lossesUsed;
      r.discount = r.discountApplies ? round2(left / 2) : 0;
      r.net = round2(left - r.discount);
    }
    var other = Math.max(0, o.otherIncome || 0);
    r.taxBefore = residentTax(other);
    r.taxAfter = residentTax(other + r.net);
    r.tax = round2(r.taxAfter - r.taxBefore);
    r.profitAfterTax = round2(gain - r.tax);
    r.effectiveRate = gain > 0 ? r.tax / gain : 0;
    return r;
  }

  // ---- Rental property cash flow and negative gearing --------------------------------
  // A rental loss (deductions over rent) comes off other income, cutting tax. Budget 2026-27: from
  // 1 July 2027 that is kept for new builds and for property held before 7:30pm AEST 12 May 2026;
  // established housing bought after then can only offset other residential property income and
  // carries the rest forward. Tax uses the 2026-27 resident rates in both cases.
  // o: { weeklyRent, vacantWeeks, expenses (rates, insurance, agent, repairs, strata: yearly),
  //      loan, rate (% interest, interest-only), depreciation, otherIncome,
  //      kind: "held" (owned before 12 May 2026) | "new" (new build) | "established" (bought after),
  //      from2027 (income years from 1 July 2027) }
  function rentalCashFlow(o) {
    var rent = round2(Math.max(0, o.weeklyRent || 0) * Math.max(0, 52 - (o.vacantWeeks || 0)));
    var interest = round2((o.loan || 0) * (o.rate || 0) / 100);
    var expenses = round2(o.expenses || 0), depreciation = round2(o.depreciation || 0);
    var cashCosts = round2(interest + expenses);
    var taxResult = round2(rent - cashCosts - depreciation);   // negative = rental loss
    var other = Math.max(0, o.otherIncome || 0);
    var lossAllowed = taxResult >= 0 || !(o.from2027 && o.kind === "established");
    var taxChange, carried = 0;
    if (taxResult >= 0) taxChange = round2(residentTax(other + taxResult) - residentTax(other));
    else if (lossAllowed) taxChange = round2(residentTax(Math.max(0, other + taxResult)) - residentTax(other));
    else { taxChange = 0; carried = -taxResult; }
    var cashBeforeTax = round2(rent - cashCosts);
    var cashAfterTax = round2(cashBeforeTax - taxChange);
    return { rent: rent, interest: interest, expenses: expenses, depreciation: depreciation, cashCosts: cashCosts,
      taxResult: taxResult, negative: taxResult < 0, lossAllowed: lossAllowed, carried: round2(carried),
      taxChange: taxChange, cashBeforeTax: cashBeforeTax, cashAfterTax: cashAfterTax,
      weeklyAfterTax: round2(cashAfterTax / 52) };
  }

  // ---- Drive-away price for a new car --------------------------------------
  // o: { state, price, options, delivery, dutyOnDelivery, dutyOpts, rego (12 months incl. CTP), other }
  function driveaway(o) {
    var dutiable = (o.price || 0) + (o.options || 0) + (o.dutyOnDelivery ? (o.delivery || 0) : 0);
    var d = carDuty(o.state, dutiable, o.dutyOpts);
    var total = (o.price || 0) + (o.options || 0) + (o.delivery || 0) + d.duty + (o.rego || 0) + (o.other || 0);
    return { dutiable: dutiable, duty: d.duty, how: d.how, total: round2(total) };
  }

  // ATO: Study and training support loans (HELP, VSL, SSL, ABSTUDY SSL, AASL, SFSS) compulsory
  // repayment thresholds. Marginal system from 2025-26: the repayment is a share of repayment
  // income above the first threshold, then 10% of all repayment income at the top band.
  var HELP = {
    "2026-27": { min: 69528, mid: 129717, midBase: 9028, top: 186050 },
    "2025-26": { min: 67000, mid: 125000, midBase: 8700, top: 179285 },
    lowRate: 0.15, midRate: 0.17, topRate: 0.10, checked: "21 December 2026"
  };

  // Compulsory repayment for one income year. `balance` (optional) caps it.
  function helpRepayment(income, year, balance) {
    var t = HELP[year || "2026-27"], due, band, marginal;
    income = Math.max(0, income || 0);
    if (income <= t.min) { due = 0; band = "Below the threshold: no compulsory repayment"; marginal = 0; }
    else if (income <= t.mid) {
      due = (income - t.min) * HELP.lowRate; marginal = HELP.lowRate;
      band = "15c for each $1 over $" + t.min.toLocaleString("en-AU");
    } else if (income <= t.top) {
      due = t.midBase + (income - t.mid) * HELP.midRate; marginal = HELP.midRate;
      band = "$" + t.midBase.toLocaleString("en-AU") + " plus 17c for each $1 over $" + t.mid.toLocaleString("en-AU");
    } else { due = income * HELP.topRate; marginal = HELP.topRate; band = "10% of your whole repayment income"; }
    due = round2(due);
    var capped = isFinite(balance) && balance >= 0 && due > balance;
    if (capped) due = round2(balance);
    return { repayment: due, band: band, marginalRate: marginal, capped: capped,
      share: income > 0 ? due / income : 0, perFortnight: round2(due / 26), perWeek: round2(due / 52) };
  }

  var api = {
    RATES: RATES, SOLAR_YIELD: SOLAR_YIELD, CAR_DUTY: CAR_DUTY, carDuty: carDuty,
    VIC_TRANSFER: VIC_TRANSFER, vicTransferDuty: vicTransferDuty,
    WA_TRANSFER: WA_TRANSFER, waTransferDuty: waTransferDuty,
    SA_TRANSFER: SA_TRANSFER, saStampDuty: saStampDuty,
    TAS_TRANSFER: TAS_TRANSFER, tasTransferDuty: tasTransferDuty,
    NT_TRANSFER: NT_TRANSFER, ntStampDuty: ntStampDuty,
    ACT_TRANSFER: ACT_TRANSFER, actStampDuty: actStampDuty,
    propertyDutyAllStates: propertyDutyAllStates,
    REDUNDANCY: REDUNDANCY, redundancy: redundancy,
    residentTax: residentTax, cgt: cgt, rentalCashFlow: rentalCashFlow,
    REGO: REGO, qldDutiableValue: qldDutiableValue, qldDuty: qldDuty, qldRego: qldRego, driveaway: driveaway,
    QLD_TRANSFER: QLD_TRANSFER, qldTransferDuty: qldTransferDuty, qldFirstHomeDeduction: qldFirstHomeDeduction,
    NSW_TRANSFER: NSW_TRANSFER, nswTransferDuty: nswTransferDuty,
    incomeTax: incomeTax, lito: lito, medicareLevy: medicareLevy, payAfterTax: payAfterTax,
    marginalRate: marginalRate, gst: gst, repayment: repayment, mortgage: mortgage,
    superGuarantee: superGuarantee, salaryConvert: salaryConvert, casualToPermanent: casualToPermanent,
    fuelTrip: fuelTrip, applianceCost: applianceCost, evVsPetrol: evVsPetrol,
    solarPayback: solarPayback, compoundSavings: compoundSavings,
    HELP: HELP, helpRepayment: helpRepayment
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Calc = api;
})(this);
