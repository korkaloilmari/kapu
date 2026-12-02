// Sade, lehdet, köynnökset ja saniaiset taustalle. Pisaroita on kolmella syvyydellä, ja tuuli sekä sateen voimakkuus vaihtelevat.
// Maahan osuessaan pisarat tekevät renkaita ja roiskeita. Kulmien lehdet heiluvat tuulessa,
// notkahtavat kun pisara osuu niihin, ja kun lehdelle on kertynyt vettä, sen kärjestä tippuu iso tippa.
// Yöllä lentää tulikärpäsiä, ja poutapäivänä morfoperhoset käyvät köynnösten kukilla.
(() => {
    const kangas = document.createElement("canvas");
    kangas.id = "sade";
    document.body.prepend(kangas);
    const ctx = kangas.getContext("2d");

    // Jos käyttäjä on pyytänyt vähemmän liikettä, lehdet piirretään paikallaan eikä sadetta tule
    const vahemmanLiiketta = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Päivä vai yö (index.html asettaa <html data-aika="paiva|yo">). paivaOsuus liukuu
    // kohti tavoitetta, jotta lehdet vaalenevat samassa tahdissa kuin taustan värit.
    const onPaiva = () => document.documentElement.dataset.aika === "paiva";
    let paivaOsuus = onPaiva() ? 1 : 0;
    // Sadenappi (index.html) asettaa <html data-sade="pois">, kun sade on lopetettu
    const sataa = () => document.documentElement.dataset.sade !== "pois";
    let tuuliNyt = 0.12; // tuulen voima tällä hetkellä, köynnökset ja saniaiset taipuvat sen mukaan

    let leveys, korkeus;
    function koko() {
        const dpr = window.devicePixelRatio || 1;
        leveys = innerWidth;
        korkeus = innerHeight;
        kangas.width = leveys * dpr;
        kangas.height = korkeus * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (vahemmanLiiketta) piirraKasvit();
    }

    // ---------- Lehdet ----------

    // "#rrggbb" -> [r, g, b]
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

    // Kulma asteina ja pituus 420 yksikön ruudussa. Takimmaiset (tummemmat) ensin.
    // Jokaisella lehdellä on yö- ja päiväväri.
    function lehti(puoli, kulma, pituus, yoVari, paivaVari) {
        return {
            puoli, kulma, pituus,
            yoVari: rgb(yoVari),
            paivaVari: rgb(paivaVari),
            taipuma: 0,          // kuinka paljon lehti on kääntynyt lepoasennosta (radiaaneina)
            nopeus: 0,           // taipuman muutosnopeus
            vesi: Math.random(), // lehdelle kertynyt vesi; täynnä kärkeen syntyy tippa
            vaihe: Math.random() * Math.PI * 2,
            kiilto: 0,           // märkä kiilto osuman jälkeen
            tippa: null,         // kärjessä roikkuva tippa
        };
    }
    const lehdet = [
        lehti("vasen", 8, 375, "#123222", "#2a5f3e"),
        lehti("vasen", 38, 330, "#123222", "#2a5f3e"),
        lehti("vasen", 70, 360, "#123222", "#2a5f3e"),
        lehti("vasen", 22, 270, "#1a4430", "#3a7a4f"),
        lehti("vasen", 54, 255, "#1a4430", "#3a7a4f"),
        lehti("vasen", 84, 225, "#1a4430", "#3a7a4f"),
        lehti("oikea", 4, 360, "#102c1e", "#275a3a"),
        lehti("oikea", 32, 390, "#102c1e", "#275a3a"),
        lehti("oikea", 62, 315, "#102c1e", "#275a3a"),
        lehti("oikea", 18, 285, "#17402c", "#357248"),
        lehti("oikea", 47, 270, "#17402c", "#357248"),
        lehti("oikea", 80, 255, "#17402c", "#357248"),
    ];

    // Lehden kiinnityskohta, lepokulma ja pituus pikseleinä nykyisellä ikkunan koolla
    function mitat(l) {
        if (l.puoli === "vasen") {
            const s = Math.min(leveys * 0.45, 420) / 420;
            return { ax: 0, ay: 0, kulma: (l.kulma * Math.PI) / 180, L: l.pituus * s };
        }
        const s = Math.min(leveys * 0.5, 480) / 420;
        return { ax: leveys, ay: korkeus, kulma: (l.kulma * Math.PI) / 180 + Math.PI, L: l.pituus * s };
    }

    // Piste lehdellä: u = matka ruotia pitkin, v = sivuttain. Kärki taipuu enemmän kuin tyvi.
    function piste(l, m, u, v) {
        const k = m.kulma + l.taipuma * (u / m.L);
        const c = Math.cos(k), s = Math.sin(k);
        return [m.ax + u * c - v * s, m.ay + u * s + v * c];
    }

    // Väri yön ja päivän väliltä. kerroin > 1 vaalentaa, < 1 tummentaa.
    function savy(yo, paiva, kerroin = 1, alfa = 1) {
        const c = yo.map((v, i) => Math.round(Math.min(255, (v + (paiva[i] - v) * paivaOsuus) * kerroin)));
        return `rgba(${c}, ${alfa})`;
    }

    // Lehden puolikas leveys kohdassa u (sama muoto kuin ääriviivan Bézier-käyrissä, likimäärin)
    const puoliLeveys = (u, L) => 0.115 * L * Math.sin((Math.PI * u) / L);

    function piirraLehdet() {
        for (const l of lehdet) {
            const m = mitat(l);
            const L = m.L;
            const p = (u, v) => piste(l, m, u, v);
            const [x0, y0] = p(0, 0), [x1, y1] = p(L, 0);

            // Lehti on hieman taittunut keskiruodin kohdalta: toinen puolisko on valossa, toinen varjossa.
            // Kumpikin puolisko on tyvestä tummempi ja vaalenee kärkeä kohti.
            for (const puoli of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(x0, y0);
                ctx.bezierCurveTo(...p(0.233 * L, puoli * 0.16 * L), ...p(0.7 * L, puoli * 0.147 * L), x1, y1);
                for (let i = 9; i >= 0; i--) ctx.lineTo(...p((i / 10) * L, 0));
                const valo = puoli < 0 ? 1.18 : 0.88;
                const liuku = ctx.createLinearGradient(x0, y0, x1, y1);
                liuku.addColorStop(0, savy(l.yoVari, l.paivaVari, valo * 0.72));
                liuku.addColorStop(0.6, savy(l.yoVari, l.paivaVari, valo));
                liuku.addColorStop(1, savy(l.yoVari, l.paivaVari, valo * 1.1));
                ctx.fillStyle = liuku;
                ctx.fill();
            }
            if (l.kiilto > 0.01) {
                ctx.beginPath();
                ctx.moveTo(x0, y0);
                ctx.bezierCurveTo(...p(0.233 * L, -0.16 * L), ...p(0.7 * L, -0.147 * L), x1, y1);
                ctx.bezierCurveTo(...p(0.7 * L, 0.147 * L), ...p(0.233 * L, 0.16 * L), x0, y0);
                ctx.fillStyle = `rgba(160, 225, 185, ${0.12 * l.kiilto})`;
                ctx.fill();
            }

            // Sivusuonet haarautuvat keskiruodista vinosti kohti reunaa
            ctx.beginPath();
            for (let i = 1; i <= 7; i++) {
                const u = (i / 8.5) * L;
                const u2 = Math.min(u + 0.12 * L, 0.96 * L);
                for (const puoli of [-1, 1]) {
                    ctx.moveTo(...p(u, 0));
                    ctx.quadraticCurveTo(
                        ...p(u + 0.05 * L, puoli * puoliLeveys(u2, L) * 0.45),
                        ...p(u2, puoli * puoliLeveys(u2, L) * 0.85));
                }
            }
            ctx.strokeStyle = savy(l.yoVari, l.paivaVari, 1.5, 0.3);
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Keskiruoti
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            for (let i = 1; i <= 10; i++) ctx.lineTo(...p((i / 10) * 0.98 * L, 0));
            ctx.strokeStyle = savy(l.yoVari, l.paivaVari, 1.6, 0.55);
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }
    }

    // ---------- Köynnökset ja saniaiset ----------

    // Pieni soikea lehti kohdassa (x, y), kärki suuntaan kulma
    function pikkulehti(x, y, kulma, pituus, leveys, vari) {
        const c = Math.cos(kulma), s = Math.sin(kulma);
        const pt = (u, v) => [x + u * c - v * s, y + u * s + v * c];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(...pt(pituus * 0.45, -pituus * leveys), ...pt(pituus, 0));
        ctx.quadraticCurveTo(...pt(pituus * 0.45, pituus * leveys), x, y);
        ctx.fillStyle = vari;
        ctx.fill();
    }

    // Kukkien värit: [yöllä, päivällä]
    const kukkaVarit = [
        [rgb("#5a2440"), rgb("#e8548c")], // vaaleanpunainen orkidea
        [rgb("#5c3418"), rgb("#f28a2e")], // oranssi
        [rgb("#4a2a5c"), rgb("#b36be0")], // violetti
    ];

    // Köynnökset roikkuvat ylhäältä. x = kohta leveydestä, pituus = osuus korkeudesta.
    const koynnokset = [
        { x: 0.3, pituus: 0.3 },
        { x: 0.56, pituus: 0.18 },
        { x: 0.71, pituus: 0.42 },
        { x: 0.86, pituus: 0.28 },
        { x: 0.95, pituus: 0.5 },
    ].map(k => ({
        ...k,
        vaihe: Math.random() * Math.PI * 2,
        lehtiKoot: Array.from({ length: 24 }, () => 8 + Math.random() * 8),
        kukka: Math.random() < 0.7 ? kukkaVarit[Math.floor(Math.random() * kukkaVarit.length)] : null,
    }));

    const varsiYo = rgb("#1e2e18"), varsiPaiva = rgb("#5a6e38");
    const koynnosYo = rgb("#173a26"), koynnosPaiva = rgb("#3f8a52");
    const keltainenYo = rgb("#5a5020"), keltainenPaiva = rgb("#ffd84a");

    function piirraKoynnokset() {
        for (const k of koynnokset) {
            const pituus = k.pituus * korkeus;
            const osia = k.lehtiKoot.length;
            // Köynnöksen alapää heilahtelee tuulessa, yläpää pysyy kiinni
            const heilahdus = Math.sin(aika * 0.7 + k.vaihe) * 10 + tuuliNyt * 60;
            const pisteet = [];
            for (let i = 0; i <= osia; i++) {
                const t = i / osia;
                pisteet.push([
                    k.x * leveys + heilahdus * t * t + Math.sin(t * 9 + k.vaihe) * 4,
                    t * pituus,
                ]);
            }
            ctx.beginPath();
            ctx.moveTo(...pisteet[0]);
            for (const piste of pisteet) ctx.lineTo(...piste);
            ctx.strokeStyle = savy(varsiYo, varsiPaiva);
            ctx.lineWidth = 2;
            ctx.stroke();

            // Lehdet vuorotellen kummallekin puolelle, vinosti alaspäin
            for (let i = 1; i < osia; i++) {
                const puoli = i % 2 ? 1 : -1;
                const [x, y] = pisteet[i];
                const kulma = Math.PI / 2 - puoli * (0.9 + 0.2 * Math.sin(aika + i)) ;
                const vaaleus = 0.85 + 0.3 * ((i * 7) % 5) / 5;
                pikkulehti(x, y, kulma, k.lehtiKoot[i], 0.42, savy(koynnosYo, koynnosPaiva, vaaleus));
            }

            // Kukka köynnöksen päässä
            if (k.kukka) {
                const [x, y] = pisteet[osia];
                for (let t = 0; t < 5; t++) {
                    const kulma = (t / 5) * Math.PI * 2 + k.vaihe;
                    pikkulehti(x, y, kulma, 11, 0.5, savy(k.kukka[0], k.kukka[1]));
                }
                ctx.beginPath();
                ctx.arc(x, y, 3, 0, Math.PI * 2);
                ctx.fillStyle = savy(keltainenYo, keltainenPaiva);
                ctx.fill();
                k.kukkaPaikka = [x, y]; // perhoset osaavat lentää kukalle
            }
        }
    }

    // Saniaiset kasvavat alareunasta: x = kohta leveydestä, kulma = kallistus pystystä (radiaaneina)
    const saniaiset = [
        { x: 0.02, kulma: 0.55, pituus: 190 },
        { x: 0.05, kulma: -0.1, pituus: 230 },
        { x: 0.09, kulma: 0.25, pituus: 200 },
        { x: 0.13, kulma: 0.7, pituus: 160 },
        { x: 0.4, kulma: -0.55, pituus: 130 },
        { x: 0.42, kulma: 0.05, pituus: 150 },
        { x: 0.45, kulma: 0.6, pituus: 125 },
        { x: 0.64, kulma: -0.45, pituus: 140 },
        { x: 0.66, kulma: 0.35, pituus: 150 },
    ].map(s => ({ ...s, vaihe: Math.random() * Math.PI * 2, vaaleus: 0.85 + Math.random() * 0.35 }));

    const saniainenYo = rgb("#163a24"), saniainenPaiva = rgb("#468c52");

    function piirraSaniaiset() {
        const mittakaava = Math.min(1, leveys / 1000) * 0.6 + 0.4;
        for (const s of saniaiset) {
            const L = s.pituus * mittakaava;
            const osia = 16;
            const askel = L / osia;
            // Lehtiruoti kaartuu kallistuksen suuntaan ja huojuu tuulessa
            const kaari = Math.sign(s.kulma || 1) * 1.2 + Math.sin(aika * 0.8 + s.vaihe) * 0.08 + tuuliNyt * 0.4;
            const vari = savy(saniainenYo, saniainenPaiva, s.vaaleus);
            let x = s.x * leveys, y = korkeus + 4;
            ctx.beginPath();
            ctx.moveTo(x, y);
            const pisteet = [];
            for (let i = 1; i <= osia; i++) {
                const t = i / osia;
                const suunta = -Math.PI / 2 + s.kulma + kaari * t * t;
                x += Math.cos(suunta) * askel;
                y += Math.sin(suunta) * askel;
                ctx.lineTo(x, y);
                pisteet.push([x, y, suunta, t]);
            }
            ctx.strokeStyle = vari;
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Lehdykät ovat pisimpiä keskellä ja pienenevät kärkeä kohti
            for (const [px, py, suunta, t] of pisteet) {
                if (t > 0.97) continue;
                const lehdykka = 0.24 * L * Math.sin(Math.PI * (0.15 + 0.85 * t)) * (1 - 0.4 * t);
                for (const puoli of [-1, 1]) {
                    pikkulehti(px, py, suunta + puoli * 1.15, lehdykka, 0.22, vari);
                }
            }
        }
    }

    function piirraKasvit() {
        piirraKoynnokset();
        piirraSaniaiset();
        piirraLehdet();
    }

    // Osuuko pisara johonkin lehteen? Tarkistetaan etummaiset lehdet ensin.
    function osumaLehteen(x, y) {
        for (let i = lehdet.length - 1; i >= 0; i--) {
            const l = lehdet[i];
            const m = mitat(l);
            const k = m.kulma + l.taipuma * 0.6;
            const dx = x - m.ax, dy = y - m.ay;
            const u = dx * Math.cos(k) + dy * Math.sin(k);
            const v = -dx * Math.sin(k) + dy * Math.cos(k);
            if (u > 0 && u < m.L && Math.abs(v) < 0.11 * m.L * Math.sin((Math.PI * u) / m.L)) {
                return { l, m, u };
            }
        }
        return null;
    }

    function liikutaLehtia(dt, tuulenVoima) {
        for (const l of lehdet) {
            const m = mitat(l);
            // Tuuli painaa lehteä sivulle, ja jokainen lehti lepattaa omaan tahtiinsa
            const tavoite = -Math.sin(m.kulma) * tuulenVoima * 0.25
                + 0.018 * Math.sin(aika * (0.9 + l.vaihe * 0.1) + l.vaihe);
            // Jousi: lehti palaa kohti tavoitetta ja heilahtaa vähän yli
            const kiihtyvyys = -25 * (l.taipuma - tavoite) - 2.5 * l.nopeus;
            l.nopeus += kiihtyvyys * dt;
            l.taipuma = Math.max(-0.35, Math.min(0.35, l.taipuma + l.nopeus * dt));
            l.kiilto *= Math.exp(-2.5 * dt);
            if (sataa()) l.vesi += 0.02 * dt;

            // Kun vettä on kertynyt tarpeeksi, kärkeen alkaa kasvaa tippa
            if (l.vesi >= 1 && !l.tippa) {
                l.vesi = 0;
                l.tippa = {
                    lehti: l,
                    kohta: 0.92 + Math.random() * 0.05,
                    x: 0, y: 0, vy: 0, r: 0, ika: 0,
                    kasvuaika: 0.6 + Math.random() * 1.2,
                    maa: 0,
                };
                tipat.push(l.tippa);
            }
        }
    }

    // ---------- Tulikärpäset (vain yöllä) ----------

    const karpaset = Array.from({ length: 26 }, () => ({
        x: Math.random() * innerWidth,
        y: innerHeight * (0.3 + Math.random() * 0.65),
        suunta: Math.random() * Math.PI * 2,
        nopeus: 8 + Math.random() * 14,
        vaihe: Math.random() * Math.PI * 2,
        tahti: 0.25 + Math.random() * 0.35, // välähdyksiä sekunnissa
    }));

    function piirraKarpaset(dt, nakyvyys) {
        for (const k of karpaset) {
            // Lentää verkkaisesti ja kääntyilee vähän kerrallaan; reunoilta se tulee toiselta puolelta
            k.suunta += (Math.random() - 0.5) * 3 * dt;
            k.x = (k.x + Math.cos(k.suunta) * k.nopeus * dt + leveys) % leveys;
            k.y = (k.y + Math.sin(k.suunta) * k.nopeus * 0.6 * dt + korkeus) % korkeus;
            if (nakyvyys < 0.01) continue;

            // Lyhyt välähdys, pitkä pimeä tauko
            const valo = Math.max(0, Math.sin(aika * k.tahti * Math.PI * 2 + k.vaihe)) ** 4 * nakyvyys;
            if (valo < 0.01) continue;
            ctx.fillStyle = `rgba(210, 255, 120, ${0.12 * valo})`;
            ctx.beginPath();
            ctx.arc(k.x, k.y, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(235, 255, 170, ${0.9 * valo})`;
            ctx.beginPath();
            ctx.arc(k.x, k.y, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // ---------- Morfoperhoset (vain päivällä, kun ei sada) ----------
    // Siniset morfoperhoset lepattavat metsässä ja käyvät istumassa köynnösten kukilla.
    // Sateen alkaessa tai yön tullessa ne lentävät piiloon, ja hiiren lähestyessä ne säikähtävät.

    const perhoset = Array.from({ length: 3 }, (_, i) => ({
        x: -100, y: 0, vx: 0, vy: 0,
        tila: "piilossa",   // piilossa, lentaa, istuu tai lahtee (piiloon)
        kukka: null,        // köynnös, jonka kukalle perhonen lentää tai jolla se istuu
        kohde: null,        // muuten [x, y], jota kohti se lentää
        siipi: Math.random() * Math.PI * 2,
        suunta: 0,          // pää osoittaa tähän suuntaan (0 = ylös)
        koko: 1 + Math.random() * 0.4,
        odota: 1.5 + i * 3 + Math.random() * 2, // sekunteja ennen esiin tuloa tai kukalta lähtöä
        saikky: 0,          // säikähtäneenä perhonen lentää hetken kovempaa
    }));

    // Missä hiiri tai sormi viimeksi liikkui (perhoset säikähtävät vain liikettä)
    const hiiri = { x: -999, y: -999, aika: -99 };
    for (const tapahtuma of ["pointermove", "pointerdown"]) {
        addEventListener(tapahtuma, e => { hiiri.x = e.clientX; hiiri.y = e.clientY; hiiri.aika = aika; });
    }

    // Uusi kohde: useimmiten vapaa kukka, muuten satunnainen paikka ilmassa
    function valitseKohde(p) {
        const vapaat = koynnokset.filter(k => k.kukka && k.kukkaPaikka && !perhoset.some(q => q.kukka === k));
        p.tila = "lentaa";
        p.kukka = null;
        if (vapaat.length && Math.random() < 0.6) {
            p.kukka = vapaat[Math.floor(Math.random() * vapaat.length)];
        } else {
            p.kohde = [leveys * (0.1 + Math.random() * 0.8), korkeus * (0.1 + Math.random() * 0.55)];
        }
    }

    function lennaPiiloon(p) {
        p.tila = "lahtee";
        p.kukka = null;
        p.kohde = [p.x < leveys / 2 ? -80 : leveys + 80, p.y - 100 - Math.random() * 150];
    }

    function liikutaPerhosia(dt) {
        const sopivaSaa = onPaiva() && !sataa();
        for (const p of perhoset) {
            // Istuessaan perhonen avaa ja sulkee siipiään hitaasti, lentäessään räpyttää nopeasti
            p.siipi += dt * (p.tila === "istuu" ? 1.8 : 17);

            if (p.tila === "piilossa") {
                if (!sopivaSaa || (p.odota -= dt) > 0) continue;
                p.x = Math.random() < 0.5 ? -40 : leveys + 40;
                p.y = korkeus * (0.15 + Math.random() * 0.5);
                p.vx = p.vy = 0;
                valitseKohde(p);
            }
            if (!sopivaSaa && p.tila !== "lahtee") lennaPiiloon(p);

            // Säikähtää, jos hiiri liikkuu lähellä: syöksähtää poispäin ja etsii uuden paikan
            const hx = p.x - hiiri.x, hy = p.y - hiiri.y;
            const hiireen = Math.hypot(hx, hy);
            if (p.tila !== "lahtee" && aika - hiiri.aika < 0.3 && hiireen < 70) {
                valitseKohde(p);
                p.kukka = null;
                p.kohde = [
                    Math.max(20, Math.min(leveys - 20, p.x + (hx / hiireen) * 250)),
                    Math.max(20, Math.min(korkeus * 0.8, p.y + (hy / hiireen) * 250 - 60)),
                ];
                p.vx = (hx / hiireen) * 260;
                p.vy = (hy / hiireen) * 260 - 80;
                p.saikky = 1.2;
            }

            if (p.tila === "istuu") {
                // Kukka heiluu köynnöksen mukana, ja perhonen pysyy sen päällä
                [p.x, p.y] = p.kukka.kukkaPaikka;
                const asento = Math.sin(aika * 0.4 + p.koko * 9) * 0.3;
                p.suunta += Math.atan2(Math.sin(asento - p.suunta), Math.cos(asento - p.suunta)) * Math.min(1, dt * 2);
                if ((p.odota -= dt) <= 0) valitseKohde(p);
                continue;
            }

            // Lentää kohdetta kohti, mutta jokainen siiveniskun nostaa vähän: lento on poukkoilevaa
            const [tx, ty] = p.kukka ? p.kukka.kukkaPaikka : p.kohde;
            const dx = tx - p.x, dy = ty - p.y;
            const matka = Math.hypot(dx, dy) || 1;
            p.saikky = Math.max(0, p.saikky - dt);
            const vauhti = p.tila === "lahtee" || p.saikky > 0 ? 200 : Math.min(95, 25 + matka);
            p.vx += ((dx / matka) * vauhti - p.vx) * Math.min(1, dt * 2.2);
            p.vy += ((dy / matka) * vauhti - p.vy) * Math.min(1, dt * 2.2);
            p.vy += Math.sin(p.siipi) * 320 * dt;
            p.x += (p.vx + tuuliNyt * 40) * dt;
            p.y += p.vy * dt;

            // Pää kääntyy pehmeästi lentosuuntaan
            const haluttu = Math.atan2(p.vy, p.vx) + Math.PI / 2;
            p.suunta += Math.atan2(Math.sin(haluttu - p.suunta), Math.cos(haluttu - p.suunta)) * Math.min(1, dt * 4);

            if (p.tila === "lahtee") {
                if (p.x < -50 || p.x > leveys + 50 || p.y < -50) {
                    p.tila = "piilossa";
                    p.odota = 2 + Math.random() * 6;
                }
            } else if (p.kukka && matka < 6) {
                p.tila = "istuu";
                p.odota = 3 + Math.random() * 7;
            } else if (!p.kukka && matka < 25) {
                valitseKohde(p);
            }
        }
    }

    // Yksi siipipari (etu- ja takasiipi) oikealle puolelle, pää ylöspäin
    function siipienMuoto() {
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.bezierCurveTo(6, -15, 20, -17, 22, -10);
        ctx.bezierCurveTo(22, -3, 12, 1, 0, 1);
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(12, -1, 19, 6, 15, 12);
        ctx.bezierCurveTo(11, 18, 3, 13, 0, 6);
    }

    function piirraPerhonen(p) {
        // cos > 0: siipien sininen yläpinta näkyy, cos < 0: ruskea alapinta silmätäplineen.
        // Morfoperhonen välkkyy lentäessään juuri näin sinisen ja ruskean välillä.
        const avautuma = Math.cos(p.siipi);
        const kapeus = Math.max(0.06, Math.abs(avautuma));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.suunta);
        ctx.scale(p.koko, p.koko);

        for (const puoli of [-1, 1]) {
            ctx.save();
            ctx.scale(puoli * kapeus, 1);
            siipienMuoto();
            if (avautuma > 0) {
                const hohde = ctx.createRadialGradient(4, -2, 1, 4, -2, 22);
                hohde.addColorStop(0, "#9be3ff");
                hohde.addColorStop(0.35, "#2f95f5");
                hohde.addColorStop(0.75, "#1452c0");
                hohde.addColorStop(1, "#0b1a30");
                ctx.fillStyle = hohde;
                ctx.fill();
                // Valkoiset pilkut siipien tummassa reunassa
                ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
                for (const [x, y] of [[20, -10], [18, -6], [14, 12]]) {
                    ctx.beginPath();
                    ctx.arc(x, y, 0.9, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else {
                ctx.fillStyle = "#6b4a2c";
                ctx.fill();
                for (const [x, y] of [[12, -7], [10, 8]]) {
                    ctx.beginPath();
                    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
                    ctx.fillStyle = "#e6c26a";
                    ctx.fill();
                    ctx.beginPath();
                    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
                    ctx.fillStyle = "#2a1a10";
                    ctx.fill();
                }
            }
            ctx.restore();
        }

        // Ruumis, pää ja tuntosarvet
        ctx.fillStyle = "#1c1610";
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.4, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -8.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1c1610";
        ctx.lineWidth = 0.7;
        for (const puoli of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, -9.5);
            ctx.quadraticCurveTo(puoli * 2, -15, puoli * 4.5, -17);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(puoli * 4.5, -17, 0.9, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function piirraPerhoset(dt) {
        liikutaPerhosia(dt);
        for (const p of perhoset) if (p.tila !== "piilossa") piirraPerhonen(p);
    }

    // ---------- Sade ----------

    const pisarat = [];
    const renkaat = [];
    const roiskeet = [];
    const tipat = [];
    let aika = 0;

    // Tuuli kääntyy hitaasti puolelta toiselle, välillä pieni puuska
    function tuuli(t) {
        return 0.12 + 0.1 * Math.sin(t * 0.07) + 0.05 * Math.sin(t * 0.23 + 1);
    }

    // Sade voimistuu ja heikkenee aaltoina
    function pisaroitaTavoite(t) {
        const pohja = (leveys * korkeus) / (1920 * 1080) * 320;
        const aalto = 0.5 + 0.5 * Math.sin(t * 0.045);
        const varina = 0.5 + 0.5 * Math.sin(t * 0.17 + 2);
        return pohja * (0.35 + 0.5 * aalto + 0.15 * varina);
    }

    function uusiPisara(mihinVain) {
        const z = Math.random() ** 1.6; // kaukaisia pisaroita on enemmän kuin läheisiä
        return {
            x: Math.random() * (leveys + 300) - 150,
            y: mihinVain ? Math.random() * korkeus : -30 - Math.random() * 120,
            z,
            nopeus: (380 + z * 820) * (0.9 + Math.random() * 0.2),
            pituus: 7 + z * 28,
            maa: korkeus * (0.8 + Math.random() * 0.28),
        };
    }

    function roiskeita(x, y, z, maara, voima) {
        for (let i = 0; i < maara; i++) {
            roiskeet.push({
                x, y, z, ika: 0,
                vx: (Math.random() - 0.5) * 120 * z * voima,
                vy: -(60 + Math.random() * 120) * z * voima,
            });
        }
    }

    function roiskahda(x, y, z) {
        renkaat.push({ x, y, z, ika: 0, kesto: 0.5 + z * 0.7, koko: 5 + z * 16 });
        roiskeita(x, y, z, z > 0.7 ? 3 : z > 0.45 ? 2 : 0, 1);
    }

    function piirra(nyt) {
        const dt = Math.max(0, Math.min((nyt - edellinen) / 1000, 0.05));
        edellinen = nyt;
        aika += dt;
        ctx.clearRect(0, 0, leveys, korkeus);
        paivaOsuus += ((onPaiva() ? 1 : 0) - paivaOsuus) * Math.min(1, dt * 2.5);

        const w = tuuli(aika);
        tuuliNyt = w;
        // Kun sade lopetetaan, ilmassa olevat pisarat putoavat loppuun eikä uusia tule
        const tavoite = sataa() ? pisaroitaTavoite(aika) : 0;
        liikutaLehtia(dt, w);

        // Pisarat piirretään ennen lehtiä, joten kaukaiset pisarat näkyvät lehtien takana
        ctx.lineCap = "round";
        for (let i = pisarat.length - 1; i >= 0; i--) {
            const p = pisarat[i];
            p.y += p.nopeus * dt;
            p.x += p.nopeus * w * dt;

            // Läheiset pisarat voivat osua lehteen
            let loppui = false;
            if (p.z > 0.4) {
                const osuma = osumaLehteen(p.x, p.y);
                if (osuma) {
                    const { l, m, u } = osuma;
                    // Pisara painaa lehteä alaspäin, sitä enemmän mitä lähempänä kärkeä se osuu
                    l.nopeus += Math.cos(m.kulma) * 0.6 * p.z * (u / m.L);
                    l.kiilto = Math.min(1, l.kiilto + 0.25 * p.z);
                    l.vesi += 0.06 * p.z;
                    roiskeita(p.x, p.y, p.z, 2, 0.7);
                    loppui = true;
                }
            }
            if (!loppui && p.y > p.maa) {
                if (p.z > 0.3 && p.maa < korkeus) roiskahda(p.x, p.maa, p.z);
                loppui = true;
            }
            if (loppui) {
                if (pisarat.length > tavoite) pisarat.splice(i, 1);
                else pisarat[i] = uusiPisara(false);
                continue;
            }

            ctx.strokeStyle = `rgba(200, 235, 215, ${0.07 + p.z * 0.3})`;
            ctx.lineWidth = 0.5 + p.z * 1.3;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - w * p.pituus, p.y - p.pituus);
            ctx.stroke();
        }
        // Sateen voimistuessa lisätään pisaroita vähitellen
        for (let n = 0; n < 4 && pisarat.length < tavoite; n++) pisarat.push(uusiPisara(false));

        // Renkaat maassa (litteitä soikioita, kuin lätäkössä), lehtien takana
        ctx.lineWidth = 1;
        for (let i = renkaat.length - 1; i >= 0; i--) {
            const r = renkaat[i];
            r.ika += dt;
            const osuus = r.ika / r.kesto;
            if (osuus >= 1) { renkaat.splice(i, 1); continue; }
            const sade = r.koko * (0.2 + 0.8 * Math.sqrt(osuus));
            ctx.strokeStyle = `rgba(190, 230, 205, ${(1 - osuus) * 0.32 * r.z})`;
            ctx.beginPath();
            ctx.ellipse(r.x, r.y, sade, sade * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        piirraKasvit();
        piirraKarpaset(dt, 1 - paivaOsuus);
        piirraPerhoset(dt);

        // Pienet roiskeet, jotka hyppäävät ylös ja putoavat takaisin
        for (let i = roiskeet.length - 1; i >= 0; i--) {
            const s = roiskeet[i];
            s.ika += dt;
            if (s.ika > 0.45) { roiskeet.splice(i, 1); continue; }
            s.vy += 900 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            ctx.fillStyle = `rgba(210, 240, 220, ${(1 - s.ika / 0.45) * 0.4 * s.z})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 0.6 + s.z * 0.7, 0, Math.PI * 2);
            ctx.fill();
        }

        // Tipat: kasvavat lehden kärjessä ja heiluvat sen mukana,
        // irtoavat kun ovat valmiita tai kun lehti heilahtaa kovaa
        for (let i = tipat.length - 1; i >= 0; i--) {
            const t = tipat[i];
            t.ika += dt;
            if (t.lehti) {
                const l = t.lehti;
                const m = mitat(l);
                [t.x, t.y] = piste(l, m, t.kohta * m.L, 0);
                t.r = 2.6 * Math.min(1, t.ika / t.kasvuaika);
                if (t.ika >= t.kasvuaika || Math.abs(l.nopeus) > 0.5) {
                    t.lehti = null;
                    l.tippa = null;
                    t.r = Math.max(t.r, 1.4);
                    t.maa = Math.max(t.y + 40, korkeus * (0.85 + Math.random() * 0.2));
                }
            } else {
                t.vy += 1100 * dt;
                t.y += t.vy * dt;
                if (t.y > t.maa) {
                    roiskahda(t.x, t.maa, 1);
                    roiskahda(t.x, t.maa, 0.8);
                    tipat.splice(i, 1);
                    continue;
                }
            }
            // Vauhdissa tippa venyy hieman ja jättää himmeän vanan
            const venyma = Math.min(t.vy / 400, 2.5);
            if (venyma > 0.3) {
                ctx.strokeStyle = "rgba(200, 235, 215, 0.18)";
                ctx.lineWidth = t.r * 0.8;
                ctx.beginPath();
                ctx.moveTo(t.x, t.y);
                ctx.lineTo(t.x, t.y - t.r * 6 * venyma);
                ctx.stroke();
            }
            ctx.fillStyle = "rgba(215, 242, 225, 0.55)";
            ctx.beginPath();
            ctx.ellipse(t.x, t.y + t.r, t.r, t.r * (1 + venyma * 0.3), 0, 0, Math.PI * 2);
            ctx.fill();
            // Pieni valopilkku tekee tipasta kiiltävän
            ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
            ctx.beginPath();
            ctx.arc(t.x - t.r * 0.35, t.y + t.r * 0.6, t.r * 0.3, 0, Math.PI * 2);
            ctx.fill();
        }

        requestAnimationFrame(piirra);
    }

    addEventListener("resize", koko);
    koko();
    if (vahemmanLiiketta) {
        // Ilman animaatiota lehdet piirretään uudestaan heti, kun päivä ja yö vaihtuvat
        new MutationObserver(() => {
            paivaOsuus = onPaiva() ? 1 : 0;
            ctx.clearRect(0, 0, leveys, korkeus);
            piirraKasvit();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-aika"] });
        return;
    }

    if (sataa()) for (let i = 0; i < pisaroitaTavoite(0); i++) pisarat.push(uusiPisara(true));
    let edellinen = performance.now();
    requestAnimationFrame(piirra);
})();
