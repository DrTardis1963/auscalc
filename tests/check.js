// Checks the formulas against hand-worked figures, including every worked
// example printed on the pages. Run: node tests/check.js
"use strict";
const C = require("../src/assets/formulas.js");

let fails = 0;
function ok_(label, cond) { if (!cond) { fails++; console.log(`FAIL ${label}`); } }
function eq(label, got, want, tol = 0.01) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${got}, want ${want}`); }
}

// nsw transfer duty page (Revenue NSW 2026-27 worked examples and band edges)
const nsw = (v, o) => C.nswTransferDuty(v, o);
eq("nsw 1.35m (revenue nsw example)", nsw(1350000).duty, 55537);
eq("nsw 4m premium (revenue nsw example)", nsw(4000000).duty, 203237);
eq("nsw 450k (revenue nsw example)", nsw(450000).duty, 14437);
eq("nsw 4m commercial (no premium)", nsw(4000000, { kind: "other" }).duty, 52237 + (4000000 - 1290000) * 0.055);
eq("nsw 18k", nsw(18000).duty, 225); eq("nsw 38k", nsw(38000).duty, 525);
eq("nsw 103k", nsw(103000).duty, 1662.5); eq("nsw 387k", nsw(387000).duty, 11602);
eq("nsw 1.29m", nsw(1290000).duty, 52237); eq("nsw 3.87m", nsw(3870000).duty, 194137);
eq("nsw minimum", nsw(1000).duty, 20); eq("nsw zero", nsw(0).duty, 0);
eq("nsw 750k", nsw(750000).duty, 27937);
eq("nsw 750k first home", nsw(750000, { first: true }).duty, 0);
eq("nsw 750k first home saving", nsw(750000, { first: true }).saving, 27937);
eq("nsw 800k first home exempt", nsw(800000, { first: true }).duty, 0);
ok_("nsw 900k first home concession flag", nsw(900000, { first: true }).firstHome === "concession");
eq("nsw 1m first home pays full", nsw(1000000, { first: true }).duty, 39187);
eq("nsw 1.2m", nsw(1200000).duty, 48187);
eq("nsw 900k foreign page figures", nsw(900000, { foreign: true }).duty, 34687);
eq("nsw land 340k first", nsw(340000, { kind: "land", first: true }).duty, 0);
ok_("nsw land 400k first concession", nsw(400000, { kind: "land", first: true }).firstHome === "concession");
eq("nsw 900k foreign total", nsw(900000, { foreign: true }).total, 11602 + 513000 * 0.045 + 81000);
eq("nsw commercial foreign no fsd", nsw(900000, { kind: "other", foreign: true }).fsd, 0);

// Income tax brackets (ATO 2026-27)
eq("tax 18200", C.incomeTax(18200), 0);
eq("tax 45000", C.incomeTax(45000), 4020);
eq("tax 135000", C.incomeTax(135000), 31020);
eq("tax 190000", C.incomeTax(190000), 51370);
eq("tax 200000", C.incomeTax(200000), 55870);

// LITO (ATO)
eq("lito 37500", C.lito(37500), 700);
eq("lito 45000", C.lito(45000), 325);
eq("lito 66667", C.lito(66667), 0, 0.02);
eq("lito 70000", C.lito(70000), 0);

// Medicare low-income (ATO example: $29,000 -> $98.90)
eq("medicare 28011", C.medicareLevy(28011), 0);
eq("medicare 29000", C.medicareLevy(29000), 98.9);
eq("medicare 80000", C.medicareLevy(80000), 1600);

// pay-after-tax page
let p = C.payAfterTax(80000);
eq("pay 80k net", p.net, 63880); eq("pay 80k tax", p.incomeTax, 14520); eq("pay 80k super", p.super, 9600);
eq("pay 80k fortnight", Math.round(p.net / 26 * 100) / 100, 2456.92);
eq("pay 80k marginal", p.marginalRate, 0.32);
p = C.payAfterTax(35000);
eq("pay 35k net", p.net, 32481.1); eq("pay 35k medicare", p.medicare, 698.9);
eq("pay 35k avg", Math.round(p.effectiveRate * 1000) / 1000, 0.072, 0.001);
eq("pay 18000 net", C.payAfterTax(18000).net, 18000);

// vic land transfer duty page (SRO general and principal place of residence rates)
const vic = (v, o) => C.vicTransferDuty(v, o);
eq("vic 25k", vic(25000).duty, 350); eq("vic 130k", vic(130000).duty, 2870);
eq("vic 500k general", vic(500000).duty, 25070);
eq("vic 500k home (ppr)", vic(500000, { use: "home" }).duty, 21970);
eq("vic 440k ppr edge", vic(440000, { use: "home" }).duty, 18370);
eq("vic 550k ppr", vic(550000, { use: "home" }).duty, 24970);
eq("vic 550k general", vic(550000).duty, 28070);
eq("vic 551k home gets general", vic(551000, { use: "home" }).duty, 2870 + 421000 * 0.06);
eq("vic 800k", vic(800000).duty, 43070);
eq("vic 960k", vic(960000).duty, 52670);
eq("vic 1.2m (5.5% of whole)", vic(1200000).duty, 66000);
eq("vic 2m", vic(2000000).duty, 110000);
eq("vic 2.5m", vic(2500000).duty, 142500);
eq("vic 550k first home", vic(550000, { use: "first" }).duty, 0);
eq("vic 600k first home", vic(600000, { use: "first" }).duty, 0);
eq("vic 600k first home saving", vic(600000, { use: "first" }).saving, 31070);
eq("vic 700k first home flagged", vic(700000, { use: "first" }).firstHome === "concession" ? 1 : 0, 1);
eq("vic 750k first home full", vic(750000, { use: "first" }).duty, 40070);
eq("vic 800k foreign", vic(800000, { foreign: true }).total, 43070 + 64000);
eq("vic 10k", vic(10000).duty, 140);

// wa transfer duty page (RevenueWA rates, first home owner rate from 7 May 2026)
const wa = (v, o) => C.waTransferDuty(v, o);
eq("wa 120k", wa(120000).duty, 2280); eq("wa 150k", wa(150000).duty, 3135);
eq("wa 360k", wa(360000).duty, 11115); eq("wa 725k (rounded base)", wa(725000).duty, 28452.5, 0.6);
eq("wa 650k", wa(650000).duty, 24890);
eq("wa 650,050 rounds up a $100", wa(650050).duty, 24890 + 4.75);
eq("wa 900k", wa(900000).duty, 37465.5);
eq("wa 650k first home", wa(650000, { use: "first" }).duty, 8075);
eq("wa 650k first home saving", wa(650000, { use: "first" }).saving, 16815);
eq("wa 600k first home nil", wa(600000, { use: "first" }).duty, 0);
eq("wa 800k first home", wa(800000, { use: "first" }).duty, 32300);
eq("wa 800,001 first home general", wa(800001, { use: "first" }).duty, wa(800001).duty);
eq("wa 500k first land", wa(500000, { use: "firstLand" }).duty, 10070);
eq("wa 450k first land nil", wa(450000, { use: "firstLand" }).duty, 0);
eq("wa 180k home residential rate", wa(180000, { use: "home" }).duty, 4224);
eq("wa 180k general", wa(180000).duty, 4275);
eq("wa 250k home general", wa(250000, { use: "home" }).duty, wa(250000).duty);
eq("wa 650k foreign total", wa(650000, { foreign: true }).total, 70390);
eq("wa 400k first home foreign: general + 7%", wa(400000, { use: "first", foreign: true }).total, 13015 + 28000);

// sa stamp duty page (RevenueSA conveyance rates)
const sa = (v, o) => C.saStampDuty(v, o);
[[12000, 120], [30000, 480], [50000, 1080], [100000, 2830], [200000, 6830], [250000, 8955], [300000, 11330], [500000, 21330]]
  .forEach(([v, want]) => eq(`sa ${v}`, sa(v).duty, want));
eq("sa 350k", sa(350000).duty, 13830);
eq("sa 650k", sa(650000).duty, 29580);
eq("sa 650,050 rounds up a $100", sa(650050).duty, 29585.5);
eq("sa 650k first new home", sa(650000, { use: "firstNew" }).duty, 0);
eq("sa 1.2m first new home (no cap)", sa(1200000, { use: "firstNew" }).duty, 0);
eq("sa 650k first established", sa(650000, { use: "firstEstablished" }).duty, 29580);
eq("sa 650k foreign", sa(650000, { foreign: true }).total, 75080);
eq("sa 5k", sa(5000).duty, 50);

// tas transfer duty
const tas = (v, o) => C.tasTransferDuty(v, o);
[[2000, 50], [3000, 50], [25000, 435], [75000, 1560], [200000, 5935], [375000, 12935], [725000, 27810]]
  .forEach(([v, want]) => eq(`tas ${v}`, tas(v).duty, want));
eq("tas 500k", tas(500000).duty, 18247.5);
eq("tas 600k", tas(600000).duty, 22497.5);
eq("tas 600,050 rounds up", tas(600050).duty, 22501.75);
eq("tas 750k", tas(750000).duty, 28935);
eq("tas 800k", tas(800000).duty, 31185);
eq("tas foreign 600k surcharge", tas(600000, { foreign: true }).surcharge, 48000);
eq("tas foreign 600k total", tas(600000, { foreign: true }).total, 70497.5);

// nt stamp duty: every expected value below was read off the Territory Revenue Office's own calculator
const nt = (v, o) => C.ntStampDuty(v, o);
[[350000, 13300], [350555, 13333.85], [401234, 16597.75], [500000, 23928.6], [525000, 25987.5],
  [600000, 29700], [3000000, 172500], [4000000, 230000], [5000000, 297500], [6000000, 357000]]
  .forEach(([v, want]) => eq(`nt ${v}`, nt(v).duty, want, 0.001));
eq("nt 0", nt(0).duty, 0);
eq("nt house and land 600k", nt(600000, { houseAndLand: true }).duty, 0);
eq("nt house and land saving", nt(600000, { houseAndLand: true }).saving, 29700);

// act stamp duty: the 650,050 and 1.6m figures were read off the ACT Revenue Office's calculator
const actP = (v, o) => C.actStampDuty(v, o);
eq("act 650,050 investment", actP(650050).duty, 17884.32);
eq("act 650,050 owner", actP(650050, { owner: true }).duty, 14892.32);
eq("act 1.6m owner", actP(1600000, { owner: true }).duty, 72640);
eq("act 1.6m investment", actP(1600000).duty, 72640);
eq("act 1.6m home buyer concession", actP(1600000, { owner: true, hbcs: true }).duty, 0);
eq("act owner 250k", actP(250000, { owner: true }).duty, 700);
eq("act owner 250,050 rounds up", actP(250050, { owner: true }).duty, 700.28);
// each band meets the next: the top of one band equals the base of the next
[[260000, 728], [300000, 1608], [500000, 8408], [750000, 19208], [1000000, 33958]]
  .forEach(([v, want]) => eq(`act owner ${v}`, actP(v, { owner: true }).duty, want));
[[200000, 2400], [300000, 4600], [500000, 11400], [750000, 22200], [1000000, 36950]]
  .forEach(([v, want]) => eq(`act other ${v}`, actP(v).duty, want));
eq("act owner 1,455,000", actP(1455000, { owner: true }).duty, 63078);
eq("act concession needs owner", actP(800000, { hbcs: true }).duty, actP(800000).duty);

// stamp duty hub: each state's row must equal that state's own calculator
const propHub = (v, b) => Object.fromEntries(C.propertyDutyAllStates(v, b).map(r => [r.state, r]));
const h650 = propHub(650000, "investment");
eq("hub states", Object.keys(h650).length, 8);
[["NSW", 23437], ["VIC", 34070], ["QLD", 22275], ["WA", 24890], ["SA", 29580], ["TAS", 24622.5], ["NT", 32175], ["ACT", 17880]]
  .forEach(([s, want]) => eq(`hub investment 650k ${s}`, h650[s].duty, want));
const f650 = propHub(650000, "first");
[["NSW", 0], ["QLD", 0], ["WA", 8075], ["SA", 29580], ["ACT", 0]].forEach(([s, want]) => eq(`hub first 650k ${s}`, f650[s].duty, want));
ok_("hub vic 650k first is an upper bound", f650.VIC.upTo === true);
eq("hub firstNew 650k SA", propHub(650000, "firstNew").SA.duty, 0);
eq("hub home 650k ACT owner rate", propHub(650000, "home").ACT.duty, C.actStampDuty(650000, { owner: true }).duty);
eq("hub home 650k QLD", propHub(650000, "home").QLD.duty, C.qldTransferDuty(650000, { use: "home" }).duty);

// redundancy pay (Fair Work NES tables, ATO 2026-27 tax-free limit)
const red = o => C.redundancy(Object.assign({ weeklyPay: 1500, underPensionAge: true }, o));
[[0, 0], [1, 4], [2, 6], [3, 7], [4, 8], [5, 10], [6, 11], [7, 13], [8, 14], [9, 16], [10, 12], [25, 12]]
  .forEach(([y, w]) => eq(`redundancy weeks ${y}y`, red({ years: y }).payWeeks, w));
eq("redundancy 11 months: none", red({ years: 0, months: 11 }).payWeeks, 0);
eq("redundancy small business: none", red({ years: 5, smallBusiness: true }).payWeeks, 0);
[[0, 6, 1], [1, 0, 1], [1, 1, 2], [3, 0, 2], [3, 1, 3], [5, 0, 3], [5, 1, 4], [12, 0, 4]]
  .forEach(([y, m, w]) => eq(`notice ${y}y${m}m`, red({ years: y, months: m }).noticeWeeks, w));
eq("notice over 45, 2 years: extra week", red({ years: 2, over45: true }).noticeWeeks, 3);
eq("notice over 45, 1 year: no extra", red({ years: 1, months: 6, over45: true }).noticeWeeks, 2);
const r6 = red({ years: 6, months: 3 });   // 11 weeks pay + 4 weeks notice at $1,500
eq("redundancy 6y pay", r6.payAmount, 16500);
eq("redundancy 6y notice", r6.noticeAmount, 6000);
eq("redundancy 6y tax-free limit", r6.taxFreeLimit, 13598 + 6 * 6801);
eq("redundancy 6y all tax-free", r6.taxFree, 22500);
const r9 = red({ years: 9, weeklyPay: 4000 });   // 16 + 4 weeks = $80,000; limit 13,598 + 9 x 6,801 = 74,807
eq("redundancy 9y limit", r9.taxFreeLimit, 74807);
eq("redundancy 9y tax-free", r9.taxFree, 74807);
eq("redundancy 9y etp", r9.etp, 5193);
eq("redundancy notice worked: not in the payout", red({ years: 6, noticePaid: false }).total, 16500);
eq("redundancy over pension age: no tax-free", red({ years: 5, underPensionAge: false }).taxFree, 0);

// capital gains tax (current rules, sales to 30 June 2027)
eq("residentTax 90k", C.residentTax(90000), 19320);          // 4,020 + 30% x 45,000 + 2% Medicare
eq("residentTax 140k", C.residentTax(140000), 35670);        // 31,020 + 37% x 5,000 + 2,800
const g1 = C.cgt({ sale: 600000, sellCosts: 15000, cost: 450000, buyCosts: 35000, held12: true, resident: true, otherIncome: 90000 });
eq("cgt gain", g1.gain, 100000);
eq("cgt discount", g1.discount, 50000);
eq("cgt net", g1.net, 50000);
eq("cgt extra tax", g1.tax, 16350);
eq("cgt profit after tax", g1.profitAfterTax, 83650);
const g2 = C.cgt({ sale: 600000, cost: 500000, held12: false, resident: true, otherIncome: 90000 });
eq("cgt under 12 months: no discount", g2.net, 100000);
const g3 = C.cgt({ sale: 600000, cost: 500000, losses: 30000, held12: true, resident: true });
eq("cgt losses come off before the discount", g3.net, 35000);
eq("cgt losses used", g3.lossesUsed, 30000);
const g4 = C.cgt({ sale: 400000, cost: 450000, losses: 10000, held12: true });
eq("cgt loss carried forward", g4.carryForward, 60000);
eq("cgt loss: no tax", g4.tax, 0);
eq("cgt foreign resident: no discount", C.cgt({ sale: 200, cost: 100, held12: true, resident: false }).net, 100);

// rental cash flow and negative gearing
const rc = o => C.rentalCashFlow(Object.assign({ weeklyRent: 600, vacantWeeks: 2, expenses: 6000, loan: 500000, rate: 6,
  depreciation: 4000, otherIncome: 100000, kind: "held" }, o));
const rc1 = rc({});
eq("rental rent", rc1.rent, 30000);                 // 600 x 50
eq("rental interest", rc1.interest, 30000);         // 6% of 500,000
eq("rental tax result", rc1.taxResult, -10000);     // 30,000 - 30,000 - 6,000 - 4,000
eq("rental tax saving", rc1.taxChange, C.residentTax(90000) - C.residentTax(100000));
eq("rental tax saving amount", rc1.taxChange, -3200); // 30% + 2% Medicare on 10,000
eq("rental cash before tax", rc1.cashBeforeTax, -6000);
eq("rental cash after tax", rc1.cashAfterTax, -2800);
const rc2 = rc({ kind: "established", from2027: true });
ok_("established bought after budget, from 2027: loss not against wages", rc2.lossAllowed === false);
eq("rental loss carried forward", rc2.carried, 10000);
eq("rental no saving", rc2.taxChange, 0);
eq("rental cash after tax, no saving", rc2.cashAfterTax, -6000);
ok_("new build keeps negative gearing", rc({ kind: "new", from2027: true }).lossAllowed === true);
ok_("before 2027 established keeps it", rc({ kind: "established", from2027: false }).lossAllowed === true);
const rc3 = rc({ weeklyRent: 1000, loan: 200000 });   // rent 50,000 - 12,000 - 6,000 - 4,000 = +28,000
eq("rental profit", rc3.taxResult, 28000);
eq("rental profit tax", rc3.taxChange, C.residentTax(128000) - C.residentTax(100000));

// gst page
eq("gst add", C.gst(250, "add").incGst, 275);
eq("gst remove", C.gst(99, "remove").gst, 9);
eq("gst 1650", C.gst(1650, "remove").exGst, 1500);

// mortgage page
let m = C.mortgage(600000, 0.06, 30);
eq("loan monthly", m.monthly, 3597.30);
eq("loan interest", m.totalInterest, 695029, 1);
eq("loan io", m.interestOnlyMonthly, 3000);
eq("loan fortnightly", m.fortnightly, 1659.50);
eq("loan accel payment", m.accelerated.payment, 1798.65);
eq("loan accel years", m.accelerated.years, 24.5, 0.1);
eq("loan accel saved", m.accelerated.interestSaved, 149000, 1000);
const step = C.mortgage(600000, 0.0625, 30).monthly - m.monthly;
eq("loan +0.25% ~ $100", step, 100, 10);

// super page
let s = C.superGuarantee(90000, false);
eq("sg 90k", s.yearly, 10800); eq("sg 90k fn", s.fortnightly, 415.38);
s = C.superGuarantee(100000, true);
eq("sg pkg base", s.base, 89285.71); eq("sg pkg super", s.yearly, 10714.29);

// salary converter page
let c = C.salaryConvert(35, "hour", 38);
eq("conv week", c.weekly, 1330); eq("conv year", c.annual, 69160); eq("conv month", c.monthly, 5763.33);
eq("casual 40", C.casualToPermanent(40), 32);

// fuel page
let t = C.fuelTrip(880, 7.5, 2.0, true, 3);
eq("fuel litres", t.litres, 132); eq("fuel cost", t.cost, 264); eq("fuel each", t.perPerson, 88);

// appliance page
let a = C.applianceCost(2400, 4, 33);
eq("heater day", a.perDay, 3.17); eq("heater quarter", a.perQuarter, 289, 0.5);
a = C.applianceCost(800, 4, 33);
eq("split day", a.perDay, 1.06); eq("split quarter", a.perQuarter, 96, 0.5);
eq("standby year", C.applianceCost(30, 24, 33).perYear, 87, 0.5);

// ev page
let e = C.evVsPetrol(12000, 7.5, 1.95, 16, 30);
eq("ev petrol yr", e.petrolPerYear, 1755); eq("ev home yr", e.evPerYear, 576); eq("ev save", e.savingPerYear, 1179);
eq("ev offpeak", C.evVsPetrol(12000, 7.5, 1.95, 16, 15).evPerYear, 288);
eq("ev fast", C.evVsPetrol(12000, 7.5, 1.95, 16, 60).evPerYear, 1152);

// solar page
let so = C.solarPayback(6.6, 5500, C.SOLAR_YIELD.Brisbane, 40, 32, 5);
eq("solar gen", so.generation, 10118); eq("solar save", so.savingPerYear, 1599, 1);
eq("solar payback", so.paybackYears, 3.5, 0.1);

// savings page
let sv = C.compoundSavings(5000, 200, 0.045, 10);
eq("save total", sv.total, 38075, 1); eq("save interest", sv.interest, 9075, 1);
eq("save y10 interest", sv.byYear[9] - sv.byYear[8] - 2400, 1615, 1);

// super page claim: $10,800/yr for 30 years at 6% ~ $850k
let fv = 0; for (let y = 0; y < 30; y++) fv = fv * 1.06 + 10800;
eq("super 30y", fv, 850000, 10000);

// ---- car stamp duty pages (rates checked 21 Nov 2026) ----
const d = (s, v, o) => C.carDuty(s, v, o).duty;
// NSW page
eq("nsw 30k", d("NSW", 30000, { type: "passenger" }), 900);
eq("nsw 44,999", d("NSW", 44999, { type: "passenger" }), 1350);
eq("nsw 50k", d("NSW", 50000, { type: "passenger" }), 1600);
eq("nsw 60k", d("NSW", 60000, { type: "passenger" }), 2100);
eq("nsw ute 60k", d("NSW", 60000, { type: "other" }), 1800);
eq("nsw part $100", d("NSW", 30050, { type: "passenger" }), 903);
// VIC page (per $200, whole value)
eq("vic 45k", d("VIC", 45000, { type: "passenger" }), 1890);
eq("vic 80,809", d("VIC", 80809, { type: "passenger" }), 3402);
eq("vic 81k", d("VIC", 81000, { type: "passenger" }), 4212);
eq("vic 90k",d("VIC", 90000, { type: "passenger" }), 4680);
eq("vic 90k green", d("VIC", 90000, { type: "green" }), 3780);
eq("vic 120k", d("VIC", 120000, { type: "passenger" }), 8400);
eq("vic ute new 50k", d("VIC", 50000, { type: "otherNew" }), 1350);
eq("vic ute used 50k", d("VIC", 50000, { type: "otherUsed" }), 2100);
eq("vic part $200", d("VIC", 45001, { type: "passenger" }), 1898.4);
// QLD page (QLD's own calculator: $110,050, 4 cyl -> $5,505)
eq("qld 45k 4cyl", d("QLD", 45000, { engine: "c4" }), 1350);
eq("qld 45k hybrid", d("QLD", 45000, { engine: "ev" }), 900);
eq("qld 45k 6cyl", d("QLD", 45000, { engine: "c6" }), 1575);
eq("qld 80k v8", d("QLD", 80000, { engine: "c8" }), 3200);
eq("qld 110,050 4cyl", d("QLD", 110050, { engine: "c4" }), 5505);
eq("qld 100k ev", d("QLD", 100000, { engine: "ev" }), 2000);
eq("qld 100,100 ev", d("QLD", 100100, { engine: "ev" }), 4004);
// SA page
eq("sa 40k", d("SA", 40000, { type: "passenger" }), 1540);
eq("sa ute 40k", d("SA", 40000, { type: "other" }), 1170);
eq("sa 800", d("SA", 800, { type: "passenger" }), 8);
eq("sa 300 min", d("SA", 300, { type: "passenger" }), 5);
eq("sa 2500", d("SA", 2500, { type: "passenger" }), 45);
eq("sa 15k", d("SA", 15000, { type: "passenger" }), 540);
// WA page
eq("wa 20k", d("WA", 20000), 550);
eq("wa 30k", d("WA", 30000), 1050);
eq("wa 40k", d("WA", 40000), 2000);
eq("wa 60k", d("WA", 60000), 3900);
eq("wa 50k", d("WA", 50000), 3250);
// TAS page
eq("tas 500", d("TAS", 500, { type: "passenger" }), 20);
eq("tas 35k", d("TAS", 35000, { type: "passenger" }), 1050);
eq("tas 38k", d("TAS", 38000, { type: "passenger" }), 1380);
eq("tas 40k", d("TAS", 40000, { type: "passenger" }), 1600);
eq("tas 50k", d("TAS", 50000, { type: "passenger" }), 2000);
eq("tas ute 50k", d("TAS", 50000, { type: "other" }), 1500);
eq("tas fleet 40k", d("TAS", 40000, { type: "fleet" }), 1400);
// ACT page: the built-up bases must match the published table
const act = (v, o) => d("ACT", v, Object.assign({ period: "2025" }, o));
eq("act base45 B 2025", act(45000, { isNew: true, cat: "B" }), 1350);
eq("act base80 B 2025", act(80000, { isNew: true, cat: "B" }), 3177);
eq("act base80 D 2025", act(80000, { isNew: true, cat: "D" }), 4772);
eq("act base80 AA", act(80000, { isNew: true, cat: "AA" }), 2745);
eq("act base80 A", act(80000, { isNew: true, cat: "A" }), 2961.5);
eq("act base80 AAA", act(80000, { isNew: true, cat: "AAA" }), 2525);
eq("act base80 C 2027", act(80000, { isNew: true, cat: "C", period: "2027" }), 3928);
eq("act base80 D 2027", act(80000, { isNew: true, cat: "D", period: "2027" }), 4973.5);
eq("act base80 B 2027", act(80000, { isNew: true, cat: "B", period: "2027" }), 3419);
eq("act new B 50k", act(50000, { isNew: true, cat: "B" }), 1611);
eq("act new B 50k 2027", act(50000, { isNew: true, cat: "B", period: "2027" }), 1742);
eq("act new AAA 50k", act(50000, { isNew: true, cat: "AAA" }), 1325);
eq("act new D 50k", act(50000, { isNew: true, cat: "D" }), 2429);
eq("act used 20k", act(20000, { isNew: false }), 634);
eq("act used 20k 2027", act(20000, { isNew: false, period: "2027" }), 744);
eq("act used EV 20k", act(20000, { isNew: false, cat: "AAA" }), 500);
eq("act 100k AAA", act(100000, { isNew: true, cat: "AAA" }), 4125);
// NT page
eq("nt 50k", d("NT", 50000, {}), 1500);
eq("nt ev 45k", d("NT", 45000, { ev: true }), 0);
eq("nt ev 60k", d("NT", 60000, { ev: true }), 300);
eq("nt 60k", d("NT", 60000, {}), 1800);
// WA page claim: from $55k to $95k WA beats every other state's dearest option (either ACT period)
const dearest = {
  NSW: [{ type: "passenger" }], VIC: [{ type: "passenger" }], QLD: [{ engine: "c8" }], SA: [{ type: "passenger" }],
  TAS: [{ type: "passenger" }], NT: [{}],
  ACT: [{ isNew: true, cat: "D", period: "2025" }, { isNew: true, cat: "D", period: "2027" }]
};
for (let v = 55000; v <= 95000; v += 5000) {
  let top = 0;
  for (const s in dearest) for (const o of dearest[s]) top = Math.max(top, d(s, v, o));
  if (!(d("WA", v) > top)) { fails++; console.log(`FAIL WA not highest at ${v}: ${d("WA", v)} vs ${top}`); }
}
// hub page comparison: $50,000 new petrol / EV, $20,000 used petrol
const hub = {
  NSW: [{ type: "passenger" }, { type: "passenger" }, 1600, 1600, 600],
  VIC: [{ type: "passenger" }, { type: "green" }, 2100, 2100, 840],
  QLD: [{ engine: "c4" }, { engine: "ev" }, 1500, 1000, 600],
  SA: [{ type: "passenger" }, { type: "passenger" }, 1940, 1940, 740],
  WA: [{}, {}, 3250, 3250, 550],
  TAS: [{ type: "passenger" }, { type: "passenger" }, 2000, 2000, 600],
  ACT: [{ isNew: true, cat: "B" }, { isNew: true, cat: "AAA" }, 1611, 1325, 634],
  NT: [{}, { ev: true }, 1500, 0, 600]
};
for (const s in hub) {
  const [po, eo, p50, e50, u20] = hub[s];
  eq(`hub ${s} petrol 50k`, d(s, 50000, po), p50);
  eq(`hub ${s} ev 50k`, d(s, 50000, eo), e50);
  eq(`hub ${s} used 20k`, d(s, 20000, s === "ACT" ? { isNew: false } : po), u20);
}

// QLD page: dutiable value, working and the $100,000 line
const qv = C.qldDutiableValue, qd = (v, e, cls) => C.qldDuty(v, { engine: e, cls }).duty;
eq("qld dv new list+options", qv({ isNew: true, listPrice: 60000, options: 2500 }), 62500);
eq("qld dv new discount ignored", qd(qv({ isNew: true, listPrice: 60000, options: 2500 }), "c4"), 1875);
eq("qld dv used market higher", qv({ isNew: false, paid: 18000, market: 22000 }), 22000);
eq("qld dv used market duty", qd(22000, "c4"), 660);
eq("qld dv trade-in", qd(qv({ isNew: false, paid: 30000 }), "c4"), 900);
eq("qld part-100 rounding", qd(45050, "c4"), 1353);
eq("qld hundreds 45050", C.qldDuty(45050, { engine: "c4" }).hundreds, 451);
eq("qld disability mods", qv({ isNew: true, listPrice: 50000, disabilityMods: 8000 }), 42000);
eq("qld 50k c4", qd(50000, "c4"), 1500);
eq("qld 50k c6", qd(50000, "c6"), 1750);
eq("qld 50k c8", qd(50000, "c8"), 2000);
eq("qld 50k ev", qd(50000, "ev"), 1000);
for (const [e, at, over] of [["ev", 2000, 4004], ["c4", 3000, 5005], ["c6", 3500, 5505.5], ["c8", 4000, 6006]]) {
  eq(`qld line ${e} 100k`, qd(100000, e), at);
  eq(`qld line ${e} 100.1k`, qd(100100, e), over);
  eq(`qld line ${e} justOver`, C.qldDuty(95000, { engine: e }).justOver, over);
  eq(`qld line ${e} atLine`, C.qldDuty(120000, { engine: e }).atLine, at);
}
eq("qld heavy 150k stays low rate", qd(150000, "c4", "heavy"), 4500);
eq("qld special flat", qd(80000, "c4", "special"), 25);
// QLD rego: our sums must equal the official totals (qld.gov.au, as at 1 Oct 2026)
const qr = C.qldRego;
for (const [c, lo, hi] of [["c3", 782.15, 798.15], ["c4", 864.50, 880.50], ["c6", 1089.35, 1105.35], ["c8", 1333.75, 1349.75], ["c12", 1481.40, 1497.40]]) {
  eq(`qld rego ${c} low`, qr(c, "").low, lo); eq(`qld rego ${c} high`, qr(c, "").high, hi);
}
for (const [c, lo, hi] of [["c3", 630.60, 646.60], ["c4", 671.80, 687.80], ["c6", 784.20, 800.20], ["c8", 906.40, 922.40], ["c12", 980.25, 996.25]]) {
  eq(`qld conc ${c} low`, qr(c, "card").low, lo); eq(`qld conc ${c} high`, qr(c, "card").high, hi);
}
eq("qld pre-1994 low", qr("c8", "pre1994").low, 587.65);
eq("qld pre-1994 high", qr("c4", "pre1994").high, 603.65);
eq("qld rego 6 vs 4", qr("c6", "").rego - qr("c4", "").rego, 224.85);
eq("qld rego 8 vs 4", qr("c8", "").rego - qr("c4", "").rego, 469.25);
eq("qld rego EV dearest", qr("c3", "").high, 798.15);
eq("qld rego V8 seniors", qr("c8", "card").low, 906.40);
eq("qld new 4cyl + plates", qr("c4", "").low + C.REGO.qld.plates, 900.75);
// QLD page: government costs on a new $45,000 car
eq("qld gov 45k c4 low", qd(45000, "c4") + qr("c4", "").low + C.REGO.qld.plates, 2250.75);
eq("qld gov 45k c4 high", qd(45000, "c4") + qr("c4", "").high + C.REGO.qld.plates, 2266.75);
eq("qld gov 45k hybrid low", qd(45000, "ev") + qr("c4", "").low + C.REGO.qld.plates, 1800.75);
eq("qld gov 45k hybrid high", qd(45000, "ev") + qr("c4", "").high + C.REGO.qld.plates, 1816.75);
// Drive-away page examples: $45,000 car, $2,000 dealer delivery
const da = (state, dutyOpts, rego) => C.driveaway({ state, price: 45000, delivery: 2000, dutyOpts, rego });
eq("da qld c4", da("QLD", { engine: "c4" }, 900.75).total, 49250.75);
eq("da qld hybrid", da("QLD", { engine: "ev" }, 900.75).total, 48800.75);
eq("da sa metro c4 duty", da("SA", { type: "passenger" }, 705).duty, 1740);
eq("da sa metro c4", da("SA", { type: "passenger" }, C.REGO.sa.metro.c4).total, 49445);
eq("da vic ev duty", da("VIC", { type: "green" }, 0).duty, 1890);
eq("da vic ev metro", da("VIC", { type: "green" }, C.REGO.vic.metro).total, 49848.80);
eq("da gov qld", 1350 + 900.75, 2250.75);
eq("da gov sa", 1740 + 705, 2445);
eq("da gov vic", 1890 + 958.80, 2848.80);
eq("da duty on delivery", C.driveaway({ state: "QLD", price: 45000, delivery: 2000, dutyOnDelivery: true, dutyOpts: { engine: "c4" } }).dutiable, 47000);

// QLD transfer duty page (Queensland Revenue Office rates and its own published figures)
const td = (v, use, foreign) => C.qldTransferDuty(v, { use, foreign });
eq("td qro example 850k investment", td(850000, "investment").duty, 31275);
eq("td 5k nil", td(5000).duty, 0);
eq("td 60k", td(60000).duty, 825);
eq("td 75k", td(75000).duty, 1050);
eq("td 540k", td(540000).duty, 17325);
eq("td 1m", td(1000000).duty, 38025);
eq("td 1.2m", td(1200000).duty, 49525);
eq("td part of $100", td(500050).duty, 15928.5);
eq("td home 350k", td(350000, "home").duty, 3500);
eq("td home 500k", td(500000, "home").duty, 8750);
eq("td home 600k", td(600000, "home").duty, 12850);
eq("td home 1.2m", td(1200000, "home").duty, 42350);
eq("td home saving max (qro $7,175)", td(500000, "home").saving, 7175);
eq("td home saving 1.2m", td(1200000, "home").saving, 7175);
eq("td first 650k", td(650000, "first").duty, 0);
eq("td first 700k", td(700000, "first").duty, 0);
eq("td first saving max (qro $24,525)", td(700000, "first").saving, 24525);
eq("td first 705k", td(705000, "first").duty, 225);
eq("td first 750k", td(750000, "first").duty, 10925);
eq("td first 780k", td(780000, "first").duty, 17480);
eq("td first deduction 780k (qro table)", C.qldFirstHomeDeduction(780000), 3470);
eq("td first deduction 710k (qro table)", C.qldFirstHomeDeduction(710000), 15615);
eq("td first deduction 799,999.99", C.qldFirstHomeDeduction(799999.99), 1735);
eq("td first 800k = home", td(800000, "first").duty, td(800000, "home").duty);
eq("td first 800k", td(800000, "first").duty, 21850);
eq("td general 750k", td(750000).duty, 26775);
eq("td first new 1.5m", td(1500000, "firstNew").duty, 0);
eq("td first new saving 900k", td(900000, "firstNew").saving, 33525);
eq("td first land 400k", td(400000, "firstLand").duty, 0);
eq("td foreign 850k afad", td(850000, "home", true).afad, 68000);
eq("td foreign 850k total (no concession)", td(850000, "home", true).total, 99275);
eq("td home 900k", td(900000, "home").duty, 26350);
eq("td general 900k", td(900000).duty, 33525);
eq("td general 500k", td(500000).duty, 15925);
eq("td general 600k (faq)", td(600000).duty, 20025);
eq("td first 600k (faq)", td(600000, "first").duty, 0);
eq("td home rate 650k", td(650000, "home").duty, 15100);
eq("td home rate 750k", td(750000, "home").duty, 19600);
[[710000, 2185], [720000, 4370], [730000, 6555], [740000, 8740], [750000, 10925],
 [760000, 13110], [770000, 15295], [780000, 17480], [790000, 19665], [800000, 21850]]
  .forEach(([v, want]) => eq(`td first step ${v}`, td(v, "first").duty, want));

// help-repayment page (ATO thresholds 2026-27 and 2025-26)
const h = (i, y, b) => C.helpRepayment(i, y, b).repayment;
eq("help 60k", h(60000), 0);
eq("help at threshold 69528", h(69528), 0);
eq("help 80k", h(80000), 1570.8);
eq("help 100k", h(100000), 4570.8);
eq("help at 129717 (ato base $9,028)", h(129717), 9028.35);
eq("help 140k", h(140000), 10776.11);
eq("help 186050", h(186050), 18604.61);
eq("help 186051 (10% of all)", h(186051), 18605.1);
eq("help 200k", h(200000), 20000);
eq("help 80k 2025-26", h(80000, "2025-26"), 1950);
eq("help 125k 2025-26", h(125000, "2025-26"), 8700);
eq("help 150k 2025-26", h(150000, "2025-26"), 12950);
eq("help 180k 2025-26 (10%)", h(180000, "2025-26"), 18000);
eq("help 100k capped by 3k balance", h(100000, "2026-27", 3000), 3000);
eq("help 100k fortnight", C.helpRepayment(100000).perFortnight, 175.8);

if (fails) { console.log(`${fails} check(s) failed`); process.exit(1); }
console.log("All formula checks passed");
