// Sade, lehdet, köynnökset, saniaiset ja lampi asukkaineen taustalle. Pisaroita on kolmella syvyydellä, ja tuuli sekä sateen voimakkuus vaihtelevat.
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
        if (vahemmanLiiketta) piirraMaisema();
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
        { x: 0.17, kulma: -0.55, pituus: 130 },
        { x: 0.19, kulma: 0.05, pituus: 150 },
        { x: 0.22, kulma: 0.6, pituus: 125 },
        { x: 0.8, kulma: -0.45, pituus: 140 },
        { x: 0.83, kulma: 0.35, pituus: 150 },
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

    // Ilman animaatiota koko maisema piirretään kerran paikallaan
    function piirraMaisema() {
        const L = lampiMitat();
        paivitaLampi(0, L);
        piirraVedenAlla(L);
        piirraPinnalla(L);
        piirraKasvit(); // lentävät hyönteiset jätetään pois, ne näyttäisivät jähmettyneiltä ilmaan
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

    // ---------- Lampi ja sen asukkaat ----------
    // Alareunan keskellä on lampi. Asukkaita on vähän, mutta ne on piirretty huolella: kolme sammakkolajia
    // (punasilmälehtisammakko, sininuolimyrkkysammakko ja vihreä lampisammakko), niiden kutu, nuijapäät ja poikaset,
    // kaksi sudenkorentoa ja muutama kärpänen sammakoiden ruoaksi.
    // Elämänkierto etenee: kutu kuoriutuu nuijapäiksi, nuijapäille kasvaa jalat, ne nousevat vedestä poikasiksi
    // ja kasvavat aikuisiksi, aikuiset laskevat uutta kutua, ja vanhat sammakot loikkivat lopulta pois.

    const TAYSI = Math.PI * 2;
    const satunnaisesti = (a, b) => a + Math.random() * (b - a);
    const valilla = (a, b, t) => a + (b - a) * t;
    // Väripari [yöllä, päivällä]; sv() sekoittaa sen nykyiseen vuorokaudenaikaan
    const pari = (yo, paiva) => [rgb(yo), rgb(paiva)];
    const sv = (p, kerroin = 1, alfa = 1) => savy(p[0], p[1], kerroin, alfa);

    const V = {
        heijastus: pari("#173634", "#a4cfba"),
        vesi: pari("#0b2225", "#3f7f78"),
        syva: pari("#030b0c", "#163c40"),
        muta: pari("#15130b", "#4a3e22"),
        sammal: pari("#11200d", "#4f7d32"),
        kivi: pari("#2a2e30", "#9a9e94"),
        kiviTumma: pari("#0c0e10", "#4a4f48"),
        lumme: pari("#12301e", "#5aa646"),
        lumpeenReuna: pari("#0a1d12", "#2f6a2c"),
        lumpeenSuoni: pari("#1f4a2c", "#a6dc80"),
        kukka: pari("#4a2034", "#ee7fae"),
        kukkaVaalea: pari("#5a4a52", "#fff4f8"),
        hede: pari("#5a5020", "#ffd23a"),
        kaisla: pari("#18281a", "#6c883a"),
        kaislaVaalea: pari("#243a22", "#a4c060"),
        nuija: pari("#22140a", "#6a3c1c"),
        nuijaVaalea: pari("#3a2614", "#a46a36"),
        vesikasvi: pari("#0e2a18", "#2a6a3a"),
        toukka: pari("#0d1610", "#3a3220"),
        toukkaVaalea: pari("#24301e", "#8c7c44"),
    };

    const LAJIT = {
        lehti: { // punasilmälehtisammakko
            selka: pari("#163c1c", "#45bf38"), selkaVaalea: pari("#22542a", "#9ae870"),
            vatsa: pari("#33321e", "#f4ecb8"), kylki: pari("#13213c", "#2e6fd8"), raita: pari("#4a4418", "#f5d23c"),
            jalka: pari("#4a2410", "#ff8a1e"), iiris: pari("#4a0808", "#e8232c"), pupilli: "pysty",
        },
        nuoli: { // sininuolimyrkkysammakko
            selka: pari("#0f2140", "#2f86e8"), selkaVaalea: pari("#1a3460", "#86c8ff"),
            vatsa: pari("#0c1a36", "#1d58b0"), jalka: pari("#0c1a36", "#1f56a8"),
            iiris: pari("#050608", "#0b0d12"), pupilli: null, pilkut: pari("#04060c", "#08101e"),
        },
        lampi: { // vihreä lampisammakko
            selka: pari("#1f3a1c", "#68a848"), selkaVaalea: pari("#2c4a26", "#b0dc80"),
            vatsa: pari("#38382a", "#ece6c4"), jalka: pari("#1c341a", "#5a9440"),
            iiris: pari("#3a2a0e", "#d8a235"), pupilli: "vaaka", pilkut: pari("#14260f", "#2e5420"), juova: pari("#3a4a22", "#d4e890"),
        },
    };

    // Lammen paikka ja koko ikkunan mukaan. s = asukkaiden mittakaava.
    function lampiMitat() {
        const rx = Math.min(leveys * 0.3, 430);
        const ry = rx * 0.3;
        return { cx: leveys / 2, cy: korkeus - ry - Math.max(24, korkeus * 0.045), rx, ry, s: Math.max(0.5, rx / 430) };
    }
    // Lammen koordinaatit (u, v): keskipiste (0, 0), vesiraja suunnilleen kohdassa u² + v² = 1
    const lammella = (L, u, v) => [L.cx + u * L.rx, L.cy + v * L.ry];
    // Suunta lammen koordinaateissa -> suunta ruudulla (lampi on perspektiivissä litteä)
    const ruudunKulma = (L, suunta) => Math.atan2(Math.sin(suunta) * L.ry, Math.cos(suunta) * L.rx);
    // Lyhin kääntö kulmasta toiseen, -π...π
    const kulmaero = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    function kohtiKeskustaa(olio, voima) {
        olio.suunta += kulmaero(olio.suunta, Math.atan2(-olio.v, -olio.u)) * Math.min(1, voima);
    }
    function rengas(x, y, z, koko, kesto = 0.8) {
        renkaat.push({ x, y, z, ika: 0, kesto, koko });
    }

    // Ranta ei ole täydellinen soikio: säde vaihtelee hieman kulman mukaan
    const rannanMuoto = a => 1 + 0.045 * Math.sin(3 * a + 0.8) + 0.03 * Math.sin(5 * a + 2.1) + 0.015 * Math.sin(9 * a + 0.4);
    function lammenPolku(L, kerroin = 1, dy = 0) {
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
            const a = (i / 90) * TAYSI;
            const r = rannanMuoto(a) * kerroin;
            const x = L.cx + Math.cos(a) * L.rx * r, y = L.cy + dy + Math.sin(a) * L.ry * r;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
    }

    // ----- Ranta, vesi ja vesikasvit -----

    const vesikasvit = Array.from({ length: 6 }, (_, i) => ({
        u: Math.cos(i * 1.1 + 0.4) * satunnaisesti(0.2, 0.65),
        v: Math.sin(i * 1.1 + 0.4) * satunnaisesti(0.2, 0.6),
        vaihe: Math.random() * TAYSI,
        varret: Array.from({ length: 4 }, () => [satunnaisesti(-1.2, 1.2), satunnaisesti(20, 38)]),
    }));
    const kimallukset = [];

    function piirraRanta(L) {
        // Kostea maa ja sammal haalistuvat ympäristöön
        ctx.save();
        ctx.translate(L.cx, L.cy + L.ry * 0.1);
        ctx.scale(1, L.ry / L.rx);
        const g = ctx.createRadialGradient(0, 0, L.rx * 0.8, 0, 0, L.rx * 1.4);
        g.addColorStop(0, sv(V.muta, 1, 0.95));
        g.addColorStop(0.3, sv(V.sammal, 0.9, 0.75));
        g.addColorStop(0.65, sv(V.sammal, 0.8, 0.3));
        g.addColorStop(1, sv(V.sammal, 0.8, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, L.rx * 1.4, 0, TAYSI);
        ctx.fill();
        ctx.restore();
        // Märkä, tumma muta aivan vesirajassa
        lammenPolku(L, 1.025, L.ry * 0.035);
        ctx.fillStyle = sv(V.muta, 0.85, 0.85);
        ctx.fill();
    }

    function piirraVesi(L) {
        lammenPolku(L);
        ctx.save();
        ctx.clip();
        // Kaukainen reuna heijastaa latvuston valoa, lähellä vesi on tummaa ja syvää
        const g = ctx.createLinearGradient(0, L.cy - L.ry, 0, L.cy + L.ry);
        g.addColorStop(0, sv(V.heijastus));
        g.addColorStop(0.4, sv(V.vesi));
        g.addColorStop(1, sv(V.syva));
        ctx.fillStyle = g;
        ctx.fillRect(L.cx - L.rx * 1.2, L.cy - L.ry * 1.2, L.rx * 2.4, L.ry * 2.4);

        // Vedenalaiset kasvit huojuvat hämärinä pohjalla
        ctx.lineCap = "round";
        for (const k of vesikasvit) {
            const [x, y] = lammella(L, k.u, k.v);
            ctx.strokeStyle = sv(V.vesikasvi, 1, 0.2);
            ctx.lineWidth = 3.2 * L.s;
            for (const [kallistus, pituus] of k.varret) {
                const h = pituus * L.s;
                const heilu = Math.sin(aika * 0.9 + k.vaihe + kallistus) * 5 * L.s;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.quadraticCurveTo(x + kallistus * h * 0.3, y - h * 0.5, x + kallistus * h * 0.5 + heilu, y - h * 0.9);
                ctx.stroke();
            }
        }

        // Kaislojen peilikuvat
        ctx.globalAlpha = 0.2 + 0.1 * paivaOsuus;
        for (const k of kaislat) {
            const y0 = lammella(L, k.u, k.v)[1];
            ctx.save();
            ctx.translate(0, 1.6 * y0);
            ctx.scale(1, -0.6);
            piirraKaisla(L, k);
            ctx.restore();
        }
        ctx.globalAlpha = 1;

        // Väreilevät valojuovat
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 6; i++) {
            const v = -0.7 + i * 0.25;
            const puoli = Math.sqrt(1 - v * v) * 0.7;
            ctx.strokeStyle = `rgba(225, 248, 238, ${(0.05 + 0.09 * paivaOsuus) * (1 - i * 0.12)})`;
            ctx.beginPath();
            for (let j = 0; j <= 16; j++) {
                const u = -puoli + (j / 16) * puoli * 1.6 + Math.sin(aika * 0.35 + i * 1.9) * 0.08;
                const [x, y] = lammella(L, u, v + Math.sin(u * 9 + aika * 1.3 + i) * 0.012);
                if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            }
            ctx.stroke();
        }

        // Yöllä kuunvalo kiiltää kaukaisella vedellä
        if (paivaOsuus < 0.95) {
            ctx.save();
            ctx.translate(L.cx + L.rx * 0.25, L.cy - L.ry * 0.45);
            ctx.scale(1, 0.25);
            const kuu = ctx.createRadialGradient(0, 0, 0, 0, 0, L.rx * 0.45);
            kuu.addColorStop(0, `rgba(190, 220, 230, ${0.16 * (1 - paivaOsuus)})`);
            kuu.addColorStop(1, "rgba(190, 220, 230, 0)");
            ctx.fillStyle = kuu;
            ctx.beginPath();
            ctx.arc(0, 0, L.rx * 0.45, 0, TAYSI);
            ctx.fill();
            ctx.restore();
        }

        // Rannan varjo lankeaa kaukaiseen reunaan
        const varjo = ctx.createLinearGradient(0, L.cy - L.ry * 1.1, 0, L.cy - L.ry * 0.55);
        varjo.addColorStop(0, "rgba(0, 0, 0, 0.3)");
        varjo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = varjo;
        ctx.fillRect(L.cx - L.rx * 1.2, L.cy - L.ry * 1.2, L.rx * 2.4, L.ry * 0.7);
        ctx.restore();

        // Vesirajan kiilto lähemmässä reunassa
        ctx.save();
        lammenPolku(L);
        ctx.clip();
        lammenPolku(L, 1, -2);
        ctx.strokeStyle = `rgba(200, 235, 220, ${0.12 + 0.18 * paivaOsuus})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
    }

    function piirraKimallukset(L) {
        for (const k of kimallukset) {
            const [x, y] = lammella(L, k.u, k.v);
            const t = k.ika / k.kesto;
            const a = Math.sin(Math.PI * t) * paivaOsuus;
            const r = k.koko * L.s * (0.6 + 0.4 * Math.sin(Math.PI * t));
            ctx.strokeStyle = `rgba(255, 255, 245, ${0.85 * a})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x - r, y);
            ctx.lineTo(x + r, y);
            ctx.moveTo(x, y - r * 0.6);
            ctx.lineTo(x, y + r * 0.6);
            ctx.stroke();
            ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
            ctx.beginPath();
            ctx.arc(x, y, 1.2, 0, TAYSI);
            ctx.fill();
        }
    }

    // ----- Kivet -----

    const kivet = [
        { u: -1.0, v: 0.42, r: 40 },
        { u: 1.0, v: 0.3, r: 34 },
        { u: 0.45, v: 1.05, r: 30 },
    ].map(k => ({ ...k, muoto: Array.from({ length: 12 }, () => satunnaisesti(0.9, 1.08)) }));

    function kivenPolku(x, y, rx, ry, muoto) {
        ctx.beginPath();
        const n = muoto.length;
        for (let i = 0; i <= n; i++) {
            const a = (i / n) * TAYSI;
            const r = muoto[i % n];
            // Kiven alareuna on litteämpi, se on painunut maahan
            const py = Math.sin(a) > 0 ? Math.sin(a) * 0.55 : Math.sin(a);
            const px2 = x + Math.cos(a) * rx * r, py2 = y + py * ry * r;
            if (i) ctx.lineTo(px2, py2); else ctx.moveTo(px2, py2);
        }
        ctx.closePath();
    }

    function piirraKivi(L, k) {
        const [x, y] = lammella(L, k.u, k.v);
        const rx = k.r * L.s, ry = k.r * 0.62 * L.s;
        // Kosteaa varjoa kiven juurella
        ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
        ctx.beginPath();
        ctx.ellipse(x + 3 * L.s, y + ry * 0.45, rx * 1.1, ry * 0.35, 0, 0, TAYSI);
        ctx.fill();
        kivenPolku(x, y, rx, ry, k.muoto);
        const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.6, rx * 0.1, x, y, rx * 1.1);
        g.addColorStop(0, sv(V.kivi, 1.15));
        g.addColorStop(1, sv(V.kiviTumma));
        ctx.fillStyle = g;
        ctx.fill();
        // Sammal kiven päällä
        ctx.save();
        kivenPolku(x, y, rx, ry, k.muoto);
        ctx.clip();
        const s = ctx.createLinearGradient(0, y - ry, 0, y);
        s.addColorStop(0, sv(V.sammal, 1.35, 0.95));
        s.addColorStop(1, sv(V.sammal, 1, 0));
        ctx.fillStyle = s;
        ctx.beginPath();
        ctx.ellipse(x - rx * 0.1, y - ry * 0.85, rx * 0.95, ry * 0.75, 0, 0, TAYSI);
        ctx.fill();
        // Märkä kiilto
        ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + 0.1 * paivaOsuus})`;
        ctx.beginPath();
        ctx.ellipse(x + rx * 0.35, y - ry * 0.2, rx * 0.25, ry * 0.12, -0.4, 0, TAYSI);
        ctx.fill();
        ctx.restore();
    }

    // ----- Lumpeet ja lumpeenkukka -----

    const lumpeet = [
        { u: -0.48, v: 0.18, r: 0.16 },
        { u: 0.16, v: 0.4, r: 0.18, kukka: true },
        { u: 0.56, v: -0.28, r: 0.13, nuppu: true },
        { u: -0.12, v: -0.42, r: 0.11 },
    ].map(l => ({
        ...l,
        kulma: Math.random() * TAYSI,
        keinu: Math.random() * TAYSI,
        painuma: 0,
        pisarat: Array.from({ length: 3 }, () => [Math.random() * TAYSI, satunnaisesti(0.2, 0.75)]),
    }));

    // Lumme keinuu vedessä ja painuu, kun sammakko loikkaa sen päälle
    function lumpeenPaikka(L, l) {
        const [x, y] = lammella(L, l.u, l.v);
        return [x, y + Math.sin(aika * 0.8 + l.keinu) * 0.8 + l.painuma * 3 * L.s];
    }

    function piirraLumme(L, l) {
        const [x, y] = lumpeenPaikka(L, l);
        const r = l.r * L.rx, ry = r * 0.38;
        ctx.fillStyle = "rgba(0, 18, 12, 0.3)";
        ctx.beginPath();
        ctx.ellipse(x + 4 * L.s, y + 5 * L.s, r, ry, 0, 0, TAYSI);
        ctx.fill();
        const polku = dy => {
            ctx.beginPath();
            ctx.moveTo(x, y + dy);
            for (let i = 0; i <= 40; i++) {
                const a = l.kulma + 0.3 + (i / 40) * (TAYSI - 0.6);
                const aalto = 1 + 0.03 * Math.sin(a * 7 + l.keinu);
                ctx.lineTo(x + Math.cos(a) * r * aalto, y + dy + Math.sin(a) * ry * aalto);
            }
            ctx.closePath();
        };
        // Lehden reunan paksuus näkyy
        polku(1.8 * L.s);
        ctx.fillStyle = sv(V.lumpeenReuna);
        ctx.fill();
        polku(0);
        const g = ctx.createRadialGradient(x - r * 0.25, y - ry * 0.4, r * 0.05, x, y, r);
        g.addColorStop(0, sv(V.lumme, 1.3));
        g.addColorStop(0.7, sv(V.lumme));
        g.addColorStop(1, sv(V.lumme, 0.8));
        ctx.fillStyle = g;
        ctx.fill();
        // Suonet säteittäin keskeltä
        ctx.strokeStyle = sv(V.lumpeenSuoni, 1, 0.4);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let i = 0; i < 15; i++) {
            const a = l.kulma + 0.45 + (i / 14) * (TAYSI - 0.9);
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + Math.cos(a + 0.08) * r * 0.5, y + Math.sin(a + 0.08) * ry * 0.5,
                x + Math.cos(a) * r * 0.93, y + Math.sin(a) * ry * 0.93);
        }
        ctx.stroke();
        // Sadepisarat helmeilevät lehdellä
        for (const [a, rr] of l.pisarat) {
            const px = x + Math.cos(a) * r * rr, py = y + Math.sin(a) * ry * rr;
            ctx.fillStyle = "rgba(220, 245, 235, 0.35)";
            ctx.beginPath();
            ctx.ellipse(px, py, 2.4 * L.s, 1.6 * L.s, 0, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
            ctx.beginPath();
            ctx.arc(px - 0.7 * L.s, py - 0.5 * L.s, 0.7 * L.s, 0, TAYSI);
            ctx.fill();
        }
        if (l.kukka) piirraKukka(L, x + r * 0.45, y - ry * 0.1, 1);
        if (l.nuppu) piirraNuppu(L, x - r * 0.5, y + ry * 0.1);
    }

    function teralehti(x, y, kulma, pituus, leveys, sisa, karki) {
        const c = Math.cos(kulma), s = Math.sin(kulma);
        const p = (u, v) => [x + u * c - v * s, y + u * s + v * c];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(...p(pituus * 0.3, -leveys), ...p(pituus * 0.85, -leveys * 0.75), ...p(pituus, 0));
        ctx.bezierCurveTo(...p(pituus * 0.85, leveys * 0.75), ...p(pituus * 0.3, leveys), x, y);
        const g = ctx.createLinearGradient(x, y, ...p(pituus, 0));
        g.addColorStop(0, sisa);
        g.addColorStop(1, karki);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = "rgba(160, 60, 100, 0.25)";
        ctx.lineWidth = 0.5;
        ctx.stroke();
    }

    function piirraKukka(L, x, y, koko) {
        const s = L.s * koko * 1.15;
        const sisa = sv(V.kukkaVaalea), karki = sv(V.kukka);
        // Takimmaiset terälehdet levällään, etummaiset pystympänä
        for (let i = 0; i < 8; i++) teralehti(x, y, -Math.PI / 2 + (i - 3.5) * 0.4, 17 * s, 4.6 * s, sisa, karki);
        for (let i = 0; i < 5; i++) teralehti(x, y, -Math.PI / 2 + (i - 2) * 0.3, 14 * s, 4 * s, sisa, sv(V.kukka, 1.1));
        // Keltaiset heteet
        for (let i = 0; i < 9; i++) {
            const a = -Math.PI / 2 + (i - 4) * 0.22;
            ctx.fillStyle = sv(V.hede, i % 2 ? 1 : 0.85);
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * 6 * s, y - 3 * s + Math.sin(a) * 3 * s, 1.5 * s, 0, TAYSI);
            ctx.fill();
        }
        for (let i = 0; i < 3; i++) teralehti(x, y + 1, -Math.PI / 2 + (i - 1) * 0.55, 10 * s, 3.6 * s, sisa, sv(V.kukka, 0.95));
    }

    function piirraNuppu(L, x, y) {
        const s = L.s * 1.1;
        const h = 18 * s;
        ctx.strokeStyle = sv(V.lumpeenReuna, 1.2);
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - 2 * s, y - h * 0.5, x + Math.sin(aika * 0.7) * s, y - h);
        ctx.stroke();
        const tx = x + Math.sin(aika * 0.7) * s, ty = y - h;
        teralehti(tx, ty + 2 * s, -Math.PI / 2 - 0.12, 13 * s, 3.4 * s, sv(V.lumme, 0.9), sv(V.kukka));
        teralehti(tx, ty + 2 * s, -Math.PI / 2 + 0.12, 13 * s, 3.4 * s, sv(V.lumme, 0.9), sv(V.kukka, 1.1));
        teralehti(tx, ty + 2 * s, -Math.PI / 2, 12 * s, 2.8 * s, sv(V.lumme), sv(V.kukka, 0.9));
    }

    // ----- Kaislat, osmankäämit ja ruohotupsut -----

    const kaislat = [
        { u: -0.93, v: -0.42, h: 125, nuija: true },
        { u: -0.84, v: -0.6, h: 155, nuija: true },
        { u: -0.72, v: -0.74, h: 100 },
        { u: 0.76, v: -0.68, h: 140, nuija: true },
        { u: 0.88, v: -0.5, h: 105 },
        { u: 0.97, v: -0.22, h: 128, nuija: true },
    ].map(k => ({ ...k, vaihe: Math.random() * TAYSI, lehdet: [satunnaisesti(0.5, 0.7), satunnaisesti(0.35, 0.55)] }));

    // Kaislan tyvi, taipuman ohjauspiste ja kärki. Sudenkorennot laskeutuvat kärkeen yöksi.
    function kaislanMuoto(L, k) {
        const [x0, y0] = lammella(L, k.u, k.v);
        const h = k.h * L.s;
        const taipuma = Math.sin(aika * 0.9 + k.vaihe) * 0.05 + tuuliNyt * 0.3;
        return {
            tyvi: [x0, y0],
            ohjaus: [x0, y0 - h * 0.55],
            karki: [x0 + Math.sin(taipuma) * h, y0 - Math.cos(taipuma) * h],
        };
    }
    const bezier = (a, b, c, t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * b[i] + t * t * c[i]);

    function piirraKaisla(L, k) {
        const { tyvi, ohjaus, karki } = kaislanMuoto(L, k);
        const s = L.s;
        // Kapeat lehdet kaartuvat sivuille ja taipuvat tuulessa
        k.lehdet.forEach((osuus, i) => {
            const puoli = i ? 1 : -1;
            const h = k.h * osuus * s;
            const kx = tyvi[0] + puoli * (10 + 8 * i) * s + tuuliNyt * 25 * s, ky = tyvi[1] - h;
            ctx.beginPath();
            ctx.moveTo(tyvi[0] - 2 * s, tyvi[1]);
            ctx.quadraticCurveTo(tyvi[0] + puoli * 2 * s, tyvi[1] - h * 0.6, kx, ky);
            ctx.quadraticCurveTo(tyvi[0] + puoli * 4 * s, tyvi[1] - h * 0.55, tyvi[0] + 2 * s, tyvi[1]);
            ctx.fillStyle = sv(V.kaisla, i ? 0.85 : 1);
            ctx.fill();
        });
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(...tyvi);
        ctx.quadraticCurveTo(...ohjaus, ...karki);
        ctx.strokeStyle = sv(V.kaisla);
        ctx.lineWidth = 2.6 * s;
        ctx.stroke();
        ctx.strokeStyle = sv(V.kaislaVaalea, 1, 0.6);
        ctx.lineWidth = 0.8 * s;
        ctx.stroke();
        if (k.nuija) {
            // Osmankäämin samettinen nuija, valo osuu toiseen kylkeen
            const a = bezier(tyvi, ohjaus, karki, 0.68), b = bezier(tyvi, ohjaus, karki, 0.86);
            ctx.beginPath();
            ctx.moveTo(...a);
            ctx.lineTo(...b);
            ctx.strokeStyle = sv(V.nuija);
            ctx.lineWidth = 7 * s;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(a[0] - 1.4 * s, a[1]);
            ctx.lineTo(b[0] - 1.4 * s, b[1]);
            ctx.strokeStyle = sv(V.nuijaVaalea, 1, 0.8);
            ctx.lineWidth = 2.2 * s;
            ctx.stroke();
        }
    }

    // Ruohotupsuja rannan etureunalla
    const ruohot = Array.from({ length: 11 }, (_, i) => {
        const a = 0.18 * Math.PI + (i / 10) * 0.64 * Math.PI + satunnaisesti(-0.05, 0.05);
        return {
            u: Math.cos(a) * rannanMuoto(a) * 1.07, v: Math.sin(a) * rannanMuoto(a) * 1.12,
            vaihe: Math.random() * TAYSI,
            korret: Array.from({ length: 6 }, () => [satunnaisesti(-0.6, 0.6), satunnaisesti(12, 26), satunnaisesti(0.8, 1.2)]),
        };
    }).filter(r => !kivet.some(k => Math.hypot(k.u - r.u, k.v - r.v) < 0.18));

    function piirraRuohot(L) {
        ctx.lineCap = "round";
        for (const r of ruohot) {
            const [x, y] = lammella(L, r.u, r.v);
            for (const [kallistus, pituus, savy2] of r.korret) {
                const h = pituus * L.s;
                const heilu = (Math.sin(aika * 1.3 + r.vaihe) * 0.08 + tuuliNyt * 0.4) * h;
                ctx.strokeStyle = sv(V.sammal, 1.2 * savy2);
                ctx.lineWidth = 1.4 * L.s;
                ctx.beginPath();
                ctx.moveTo(x + kallistus * 4 * L.s, y);
                ctx.quadraticCurveTo(x + kallistus * h * 0.3, y - h * 0.6, x + kallistus * h * 0.6 + heilu, y - h);
                ctx.stroke();
            }
        }
    }

    // ----- Kutu ja nuijapäät -----

    const kudut = [];
    function uusiKutu(u, v, laji, ika = 0) {
        const munat = Array.from({ length: 30 }, () => {
            const a = Math.random() * TAYSI, r = Math.sqrt(Math.random());
            return [Math.cos(a) * r * 24, Math.sin(a) * r * 12];
        }).sort((a, b) => a[1] - b[1]);
        kudut.push({ u, v, laji, ika, kuoriutuu: satunnaisesti(40, 60), munat });
    }

    function piirraKutu(L, k) {
        const [x, y] = lammella(L, k.u, k.v);
        const valmius = Math.min(1, k.ika / k.kuoriutuu);
        const r = 4.6 * L.s;
        for (const [dx, dy] of k.munat) {
            const mx = x + dx * L.s, my = y + dy * L.s;
            // Läpikuultava hyytelö: reunat kirkkaammat kuin keskusta
            const g = ctx.createRadialGradient(mx - r * 0.2, my - r * 0.2, r * 0.1, mx, my, r);
            g.addColorStop(0, "rgba(230, 245, 235, 0.08)");
            g.addColorStop(0.75, "rgba(210, 235, 225, 0.22)");
            g.addColorStop(1, "rgba(235, 250, 240, 0.5)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(mx, my, r, 0, TAYSI);
            ctx.fill();
            // Alkio kasvaa ja saa pienen hännän ennen kuoriutumista
            ctx.fillStyle = sv(V.toukka, 1, 0.95);
            ctx.beginPath();
            ctx.ellipse(mx, my, (1.4 + 0.6 * valmius) * L.s, 1.4 * L.s, 0.5, 0, TAYSI);
            ctx.fill();
            if (valmius > 0.5) {
                ctx.strokeStyle = sv(V.toukka, 1, 0.8);
                ctx.lineWidth = 0.8 * L.s;
                ctx.beginPath();
                ctx.moveTo(mx - 1.2 * L.s, my + 0.6 * L.s);
                ctx.quadraticCurveTo(mx - 2.6 * L.s, my + 2 * L.s, mx - 1.2 * L.s, my + 2.8 * L.s * valmius);
                ctx.stroke();
            }
            ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
            ctx.beginPath();
            ctx.arc(mx - r * 0.4, my - r * 0.45, 0.9 * L.s, 0, TAYSI);
            ctx.fill();
        }
    }

    const nuijapaat = [];
    function uusiNuijapaa(u, v, laji, ika = 0) {
        const jalat = satunnaisesti(45, 70);
        const n = {
            u, v, laji, ika,
            jalat,                                   // ikä, jolloin takajalat kasvavat
            nousee: jalat + satunnaisesti(30, 45),   // ikä, jolloin se nousee vedestä poikasena
            suunta: Math.random() * TAYSI,
            vaihe: Math.random() * TAYSI,
            tapit: Array.from({ length: 4 }, () => [satunnaisesti(-3, 3), satunnaisesti(-2.5, 2.5)]),
        };
        nuijapaat.push(n);
        return n;
    }

    function piirraNuijapaa(L, n) {
        const [x, y] = lammella(L, n.u, n.v);
        const kasvu = Math.min(1, n.ika / n.nousee);
        const k = L.s * 1.5 * (0.75 + 0.45 * kasvu);
        const takajalat = n.ika > n.jalat, etujalat = n.ika > n.nousee - 15;
        // Häntä lyhenee, kun jalat ovat kasvaneet
        const hanta = 15 * (1 - 0.5 * Math.max(0, (n.ika - n.jalat) / (n.nousee - n.jalat)));
        const kulma = ruudunKulma(L, n.suunta);

        // Varjo lammen pohjalla
        ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
        ctx.beginPath();
        ctx.ellipse(x + 4 * k, y + 5 * k, 6 * k, 3.5 * k, kulma, 0, TAYSI);
        ctx.fill();

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(kulma);
        ctx.scale(k, k);
        // Häntä: keskellä lihas, ympärillä ohut läpikuultava evä, joka aaltoilee
        const keski = [];
        for (let i = 0; i <= 12; i++) {
            const t = i / 12;
            keski.push([-3.8 - t * hanta, Math.sin(aika * 13 + n.vaihe - t * 3.2) * 2.8 * t, t]);
        }
        ctx.beginPath();
        for (const [px, py, t] of keski) ctx.lineTo(px, py - 2.8 * Math.sin(Math.PI * (0.12 + 0.88 * t)));
        for (const [px, py, t] of [...keski].reverse()) ctx.lineTo(px, py + 2.8 * Math.sin(Math.PI * (0.12 + 0.88 * t)));
        ctx.closePath();
        ctx.fillStyle = sv(V.toukkaVaalea, 1, 0.35);
        ctx.fill();
        ctx.lineCap = "round";
        ctx.strokeStyle = sv(V.toukka);
        for (let i = 0; i < keski.length - 1; i++) {
            ctx.lineWidth = 2.4 * (1 - i / keski.length) + 0.3;
            ctx.beginPath();
            ctx.moveTo(keski[i][0], keski[i][1]);
            ctx.lineTo(keski[i + 1][0], keski[i + 1][1]);
            ctx.stroke();
        }
        // Jalat
        ctx.lineWidth = 1.2;
        if (takajalat) {
            for (const p of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(-3.5, p * 2.6);
                ctx.lineTo(-6.5, p * 5);
                ctx.lineTo(-4.2, p * 6.8);
                ctx.stroke();
            }
        }
        if (etujalat) {
            for (const p of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(1.8, p * 3.2);
                ctx.lineTo(3.4, p * 5.4);
                ctx.stroke();
            }
        }
        // Vartalo
        const g = ctx.createRadialGradient(1, -1.2, 0.5, 0, 0, 5.6);
        g.addColorStop(0, sv(V.toukkaVaalea, 1.1));
        g.addColorStop(1, sv(V.toukka));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.4, 4.1, 0, 0, TAYSI);
        ctx.fill();
        // Kultaiset täplät ja silmät
        ctx.fillStyle = "rgba(220, 190, 90, 0.45)";
        for (const [tx, ty] of n.tapit) {
            ctx.beginPath();
            ctx.arc(tx, ty, 0.45, 0, TAYSI);
            ctx.fill();
        }
        for (const p of [-1, 1]) {
            ctx.fillStyle = "#050806";
            ctx.beginPath();
            ctx.arc(3.3, p * 2.5, 0.95, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
            ctx.beginPath();
            ctx.arc(3.6, p * 2.5 - 0.3, 0.35, 0, TAYSI);
            ctx.fill();
        }
        ctx.restore();
    }

    // ----- Sammakot -----

    // Sammakot istuvat lumpeilla ja rannan kivillä
    const paikat = [
        ...lumpeet.map(lumme => ({ lumme, u: lumme.u })),
        ...kivet.map(kivi => ({ kivi, u: kivi.u })),
    ];
    function paikanSijainti(L, p) {
        if (p.lumme) {
            const [x, y] = lumpeenPaikka(L, p.lumme);
            return [x - p.lumme.r * L.rx * 0.18, y - 1];
        }
        if (p.kivi) {
            const [x, y] = lammella(L, p.kivi.u, p.kivi.v);
            return [x, y - p.kivi.r * 0.62 * L.s * 0.85];
        }
        return lammella(L, p.u, p.v);
    }

    const sammakot = [];
    function uusiSammakko(paikka, laji, poikanen) {
        const pilkkuja = laji === "nuoli" ? 9 : laji === "lampi" ? 8 : 0;
        const f = {
            paikka, laji, poikanen,
            ika: 0,
            kasvuaika: satunnaisesti(70, 100),   // poikasesta aikuiseksi
            elinika: satunnaisesti(240, 420),    // tämän jälkeen aikuinen voi loikkia pois
            odota: satunnaisesti(5, 15),         // seuraavaan loikkaan
            nalka: satunnaisesti(1, 5),          // seuraavaan saalistukseen
            hyppy: null, kieli: null,
            pussi: 0,                            // äänipussin pullistus (sekunteja jäljellä)
            rapsays: 0,                          // silmät kiinni (sekunteja jäljellä)
            alfa: 1, lahtee: false,
            suunta: paikka.u < 0 ? 1 : -1,       // katsoo kohti lammen keskustaa
            savy: satunnaisesti(0.92, 1.08),
            pilkut: Array.from({ length: pilkkuja }, () => [satunnaisesti(-18, 20), satunnaisesti(-28, -14), satunnaisesti(1.1, 2.6)]),
            x: 0, y: 0, maaX: 0, maaY: 0,
        };
        sammakot.push(f);
        return f;
    }
    const sammakonKoko = f => (f.poikanen ? 0.42 + 0.58 * Math.min(1, f.ika / f.kasvuaika) : 1);

    function vapaatPaikat() {
        const varatut = new Set(sammakot.map(f => (f.hyppy ? f.hyppy.kohde : f.paikka)));
        return paikat.filter(p => !varatut.has(p));
    }
    // Vapaa paikka läheltä: arvotaan lähimmistä "valinnat" kappaleesta
    function lahinPaikka(L, [x, y], valinnat = 1) {
        const vapaat = vapaatPaikat()
            .map(p => { const [px, py] = paikanSijainti(L, p); return { p, d: Math.hypot(px - x, py - y) }; })
            .sort((a, b) => a.d - b.d);
        if (vapaat.length === 0) return null;
        return vapaat[Math.floor(Math.random() * Math.min(valinnat, vapaat.length))].p;
    }

    function hyppaa(f, kohde, L, [x0, y0]) {
        const [x1, y1] = paikanSijainti(L, kohde);
        const matka = Math.hypot(x1 - x0, y1 - y0);
        f.suunta = x1 >= x0 ? 1 : -1;
        f.hyppy = { x0, y0, kohde, t: 0, kesto: 0.45 + Math.min(matka, 450) / (520 * L.s), korkeus: 16 + Math.min(matka / L.s, 300) * 0.2 };
    }

    function paivitaSijainti(L, f) {
        if (!f.hyppy) {
            [f.x, f.y] = paikanSijainti(L, f.paikka);
            f.maaX = f.x;
            f.maaY = f.y;
            return;
        }
        const h = f.hyppy;
        const t = Math.min(1, h.t);
        const [x1, y1] = paikanSijainti(L, h.kohde);
        f.maaX = h.x0 + (x1 - h.x0) * t;
        f.maaY = h.y0 + (y1 - h.y0) * t;
        f.x = f.maaX;
        f.y = f.maaY - 4 * h.korkeus * L.s * t * (1 - t);
    }

    // Raajojen nivelet istuessa ja hypyssä (sammakon omissa yksiköissä: kuono oikealle, maa y = 0)
    const ISTUU = { lonkka: [-13, -13], polvi: [3, -9], nilkka: [-15, -3], varvas: [1, -0.8], olka: [12, -14], kyynar: [12, -6], ranne: [16, -0.8] };
    const OJENNUS = { lonkka: [-13, -13], polvi: [-29, -11], nilkka: [-44, -9], varvas: [-56, -8], olka: [12, -14], kyynar: [20, -10], ranne: [27, -6] };
    const nivel = (nimi, o) => [valilla(ISTUU[nimi][0], OJENNUS[nimi][0], o), valilla(ISTUU[nimi][1], OJENNUS[nimi][1], o)];

    function raaja(pisteet, leveydet, vari) {
        ctx.strokeStyle = vari;
        ctx.lineCap = "round";
        for (let i = 0; i < pisteet.length - 1; i++) {
            ctx.lineWidth = leveydet[i];
            ctx.beginPath();
            ctx.moveTo(...pisteet[i]);
            ctx.lineTo(...pisteet[i + 1]);
            ctx.stroke();
        }
    }

    // Varpaat viuhkana, kärjissä tarttumatyynyt
    function varpaat(x, y, kulma, pituus, vari, tyyny) {
        ctx.lineWidth = 1.2;
        for (const ero of [-0.6, -0.2, 0.2, 0.6]) {
            const ex = x + Math.cos(kulma + ero) * pituus, ey = Math.min(0.6, y + Math.sin(kulma + ero) * pituus * 0.6);
            ctx.strokeStyle = vari;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.fillStyle = tyyny;
            ctx.beginPath();
            ctx.arc(ex, ey, 1.15, 0, TAYSI);
            ctx.fill();
        }
    }

    function piirraTakajalka(o, vari, jalkaVari, tyyny) {
        const lonkka = nivel("lonkka", o), polvi = nivel("polvi", o), nilkka = nivel("nilkka", o), varvas = nivel("varvas", o);
        raaja([nilkka, varvas], [3.2], jalkaVari);
        varpaat(varvas[0], varvas[1], valilla(0, Math.PI, o), 5, jalkaVari, tyyny);
        raaja([polvi, nilkka], [5.6], vari);
        raaja([lonkka, polvi], [10.5], vari);
        // Reiden kiilto
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(lonkka[0] + 1, lonkka[1] - 3.2);
        ctx.lineTo(valilla(lonkka[0], polvi[0], 0.8), valilla(lonkka[1], polvi[1], 0.8) - 3.2);
        ctx.stroke();
    }

    function piirraEtujalka(o, vari, jalkaVari, tyyny) {
        const olka = nivel("olka", o), kyynar = nivel("kyynar", o), ranne = nivel("ranne", o);
        raaja([olka, kyynar], [4.8], vari);
        raaja([kyynar, ranne], [3.4], vari);
        varpaat(ranne[0], ranne[1], valilla(0.15, 0.5, o), 4.2, jalkaVari, tyyny);
    }

    function vartalonPolku() {
        ctx.beginPath();
        ctx.moveTo(-22, -8);
        ctx.bezierCurveTo(-27, -18, -18, -27, -6, -28);
        ctx.bezierCurveTo(4, -29, 10, -30.5, 16, -29.5);
        ctx.bezierCurveTo(23, -28.5, 28, -23, 28.5, -19);
        ctx.bezierCurveTo(29, -16, 26, -14, 22, -13.5);
        ctx.bezierCurveTo(14, -12, 8, -6, 0, -5);
        ctx.bezierCurveTo(-10, -4, -19, -4, -22, -8);
        ctx.closePath();
    }

    function piirraSammakko(L, f) {
        const laji = LAJIT[f.laji];
        const k = 1.05 * L.s * sammakonKoko(f);
        const t = f.hyppy ? Math.min(1, f.hyppy.t) : 0;
        const o = f.hyppy ? Math.sin(Math.PI * t) ** 0.6 : 0; // kuinka ojennuksessa jalat ovat
        ctx.save();
        ctx.globalAlpha = f.alfa;

        // Varjo jää maahan hypyn ajaksi ja pienenee
        const varjo = ctx.createRadialGradient(f.maaX, f.maaY, 0, f.maaX, f.maaY, 22 * k);
        varjo.addColorStop(0, `rgba(0, 0, 0, ${0.32 * (1 - o * 0.6)})`);
        varjo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = varjo;
        ctx.save();
        ctx.translate(f.maaX, f.maaY);
        ctx.scale(1, 0.2);
        ctx.translate(-f.maaX, -f.maaY);
        ctx.beginPath();
        ctx.arc(f.maaX, f.maaY, 22 * k * (1 - o * 0.3), 0, TAYSI);
        ctx.fill();
        ctx.restore();

        // Kieli singahtaa kärpäseen ja palaa saaliin kanssa takaisin
        if (f.kieli) {
            const ulos = f.kieli.t < 0.5 ? f.kieli.t * 2 : (1 - f.kieli.t) * 2;
            const sx = f.x + f.suunta * 26 * k, sy = f.y - 16 * k;
            const kx = valilla(sx, f.kieli.x, ulos), ky = valilla(sy, f.kieli.y, ulos);
            ctx.strokeStyle = "#e07888";
            ctx.lineCap = "round";
            ctx.lineWidth = 2 * k;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo((sx + kx) / 2, (sy + ky) / 2 - 4 * k, kx, ky);
            ctx.stroke();
            ctx.fillStyle = "#f08a9a";
            ctx.beginPath();
            ctx.arc(kx, ky, 2.4 * k, 0, TAYSI);
            ctx.fill();
            if (f.kieli.saalis) {
                ctx.fillStyle = "#16181a";
                ctx.beginPath();
                ctx.arc(kx, ky, 1.8 * k, 0, TAYSI);
                ctx.fill();
            }
        }

        ctx.translate(f.x, f.y);
        ctx.scale(f.suunta * k * (1 + o * 0.08), k * (1 - o * 0.05));
        // Hypyssä sammakko kallistuu lentoradan mukaan: ensin kuono ylös, sitten alas
        if (f.hyppy) {
            ctx.translate(0, -14);
            ctx.rotate(-0.5 * (1 - 2 * t) * o);
            ctx.translate(0, 14);
        }

        const selka = sv(laji.selka, f.savy);
        const tyyny = laji.kylki ? sv(laji.jalka, 1.1) : sv(laji.selkaVaalea, 0.9);

        // Kauempi takajalka ja etujalka näkyvät vartalon takaa tummempina
        ctx.save();
        ctx.translate(3, -1.5);
        piirraTakajalka(o, sv(laji.selka, f.savy * 0.62), sv(laji.jalka, 0.62), sv(laji.jalka, 0.7));
        piirraEtujalka(o, sv(laji.selka, f.savy * 0.62), sv(laji.jalka, 0.62), sv(laji.jalka, 0.7));
        ctx.restore();

        // Poikasella on vielä hännäntynkä, joka häviää kasvaessa
        const hanta = f.poikanen ? Math.max(0, 1 - f.ika / 25) : 0;
        if (hanta > 0) {
            ctx.fillStyle = selka;
            ctx.beginPath();
            ctx.moveTo(-19, -13);
            ctx.quadraticCurveTo(-26 - 10 * hanta, -12, -22 - 16 * hanta, -9);
            ctx.quadraticCurveTo(-26 - 8 * hanta, -7, -19, -6);
            ctx.fill();
        }

        // Vartalo: selkä valossa, kyljet tummempia
        vartalonPolku();
        const g = ctx.createLinearGradient(0, -31, 0, -4);
        g.addColorStop(0, sv(laji.selkaVaalea, f.savy));
        g.addColorStop(0.4, selka);
        g.addColorStop(1, sv(laji.selka, f.savy * 0.68));
        ctx.fillStyle = g;
        ctx.fill();

        ctx.save();
        vartalonPolku();
        ctx.clip();
        ctx.fillStyle = sv(laji.vatsa);
        ctx.beginPath();
        ctx.ellipse(5, -3.5, 22, 6.5, -0.12, 0, TAYSI);
        ctx.fill();
        if (laji.kylki) {
            // Punasilmälehtisammakon sininen kylki keltaisine juovineen
            ctx.fillStyle = sv(laji.kylki);
            ctx.beginPath();
            ctx.ellipse(-4, -11, 17, 4.4, -0.1, 0, TAYSI);
            ctx.fill();
            ctx.strokeStyle = sv(laji.raita);
            ctx.lineWidth = 1.7;
            ctx.beginPath();
            for (const rx of [-16, -10, -4, 2, 8]) {
                ctx.moveTo(rx, -15.5);
                ctx.lineTo(rx + 1.6, -7.5);
            }
            ctx.stroke();
        }
        if (laji.juova) {
            // Lampisammakon vaalea selkäpoimu
            ctx.strokeStyle = sv(laji.juova, 1, 0.75);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-20, -17);
            ctx.bezierCurveTo(-12, -24, 0, -25, 12, -24.5);
            ctx.stroke();
        }
        if (laji.pilkut) {
            ctx.fillStyle = sv(laji.pilkut);
            for (const [px, py, pr] of f.pilkut) {
                ctx.beginPath();
                ctx.ellipse(px, py, pr * 1.2, pr, 0.3, 0, TAYSI);
                ctx.fill();
            }
        }
        // Märän ihon kiilto
        ctx.fillStyle = `rgba(255, 255, 255, ${0.2 + 0.12 * paivaOsuus})`;
        ctx.beginPath();
        ctx.ellipse(-2, -26, 13, 2.2, -0.06, 0, TAYSI);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(21, -26.5, 4, 1.2, 0.35, 0, TAYSI);
        ctx.fill();
        ctx.restore();
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = sv(laji.selka, 0.45, 0.8);
        vartalonPolku();
        ctx.stroke();

        // Tärykalvo
        if (laji.pupilli) {
            ctx.fillStyle = sv(laji.selka, f.savy * 0.82);
            ctx.strokeStyle = sv(laji.selkaVaalea, 1, 0.5);
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.arc(6, -21.5, 3.4, 0, TAYSI);
            ctx.fill();
            ctx.stroke();
        }

        // Lähempi takajalka ja etujalka
        piirraTakajalka(o, sv(laji.selka, f.savy * 0.95), sv(laji.jalka), tyyny);
        piirraEtujalka(o, sv(laji.selka, f.savy), sv(laji.jalka), tyyny);

        // Suu ja sierain
        ctx.strokeStyle = sv(laji.selka, 0.4, 0.9);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(28.3, -17.4);
        ctx.quadraticCurveTo(22, -15.4, 12.5, -17.6);
        ctx.stroke();
        ctx.fillStyle = sv(laji.selka, 0.35);
        ctx.beginPath();
        ctx.arc(25.4, -23.2, 0.6, 0, TAYSI);
        ctx.fill();

        // Silmä: kuopan kohouma, kiiltävä iiris ja lajille tyypillinen pupilli
        const ex = 16, ey = -30;
        ctx.fillStyle = sv(laji.selka, f.savy * 1.05);
        ctx.beginPath();
        ctx.arc(ex - 0.6, ey + 0.8, 6.6, 0, TAYSI);
        ctx.fill();
        if (f.rapsays > 0) {
            // Luomi kiinni
            ctx.strokeStyle = sv(laji.selka, 0.5);
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.arc(ex + 0.3, ey - 0.8, 4.4, 0.25, Math.PI - 0.25);
            ctx.stroke();
        } else {
            const ig = ctx.createRadialGradient(ex + 1, ey - 1.2, 0.4, ex + 0.3, ey - 0.3, 5.1);
            ig.addColorStop(0, sv(laji.iiris, 1.45));
            ig.addColorStop(0.65, sv(laji.iiris));
            ig.addColorStop(1, sv(laji.iiris, 0.5));
            ctx.fillStyle = ig;
            ctx.beginPath();
            ctx.arc(ex + 0.3, ey - 0.3, 5, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "#050505";
            ctx.beginPath();
            if (laji.pupilli === "pysty") ctx.ellipse(ex + 0.7, ey - 0.3, 1.2, 3.9, 0, 0, TAYSI);
            else if (laji.pupilli === "vaaka") ctx.ellipse(ex + 0.7, ey - 0.3, 3.3, 1.7, 0, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
            ctx.beginPath();
            ctx.arc(ex + 2.1, ey - 2.4, 1.35, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
            ctx.beginPath();
            ctx.arc(ex - 1.4, ey + 1.6, 0.6, 0, TAYSI);
            ctx.fill();
            // Yläluomen reuna
            ctx.strokeStyle = sv(laji.selka, 0.55, 0.8);
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.arc(ex + 0.3, ey - 0.3, 5.1, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
        }

        // Äänipussi pullistuu kolmesti kurnutuksen aikana
        if (f.pussi > 0) {
            const p = Math.abs(Math.sin(((1.2 - f.pussi) / 1.2) * Math.PI * 3));
            const r = 2 + 7 * p;
            const pg = ctx.createRadialGradient(21, -12 - r * 0.3, r * 0.1, 21, -11.5, r);
            pg.addColorStop(0, "rgba(255, 255, 240, 0.95)");
            pg.addColorStop(1, laji.kylki ? "rgba(240, 225, 150, 0.85)" : "rgba(225, 232, 200, 0.85)");
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.arc(21, -11.5, r, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
            ctx.beginPath();
            ctx.ellipse(21 + r * 0.3, -11.5 - r * 0.45, r * 0.3, r * 0.15, 0.4, 0, TAYSI);
            ctx.fill();
        }
        ctx.restore();
    }

    // Äänet soittava koodi (index.html) kertoo kurnutuksesta: lähin sammakko pullistaa äänipussiaan
    addEventListener("kurnutus", e => {
        const kohta = ((e.detail.panorointi + 0.8) / 1.6) * leveys;
        let paras = null;
        for (const f of sammakot) {
            if (f.poikanen || f.hyppy || f.lahtee || f.pussi > 0) continue;
            if (!paras || Math.abs(f.x - kohta) < Math.abs(paras.x - kohta)) paras = f;
        }
        if (paras) paras.pussi = 1.2;
    });

    // ----- Kärpäset (sammakoiden ruokaa) -----

    const ruokakarpaset = Array.from({ length: 3 }, () => ({ x: null, y: 0, vx: 0, vy: 0, kohde: null, vaihda: 0, poissa: 0 }));

    function paivitaKarpaset(dt, L) {
        for (const k of ruokakarpaset) {
            if (k.poissa > 0) {
                k.poissa -= dt;
                if (k.poissa <= 0) k.x = null;
                continue;
            }
            if (k.x === null) {
                // Uusi kärpänen lentää paikalle jostain ylhäältä
                [k.x, k.y] = lammella(L, satunnaisesti(-1.3, 1.3), -1);
                k.y -= 120 * L.s;
                k.vx = k.vy = 0;
            }
            k.vaihda -= dt;
            if (k.vaihda <= 0 || !k.kohde) {
                k.kohde = { u: satunnaisesti(-0.9, 0.9), v: satunnaisesti(-0.6, 0.9), h: satunnaisesti(10, 70) };
                k.vaihda = satunnaisesti(0.3, 1.3);
            }
            const [tx, ty0] = lammella(L, k.kohde.u, k.kohde.v);
            const ty = ty0 - k.kohde.h * L.s;
            // Jousi kohti kohdetta ja vähän sattumaa: kärpäsen lento on poukkoilevaa
            k.vx += ((tx - k.x) * 5 - k.vx * 2.5 + (Math.random() - 0.5) * 900 * L.s) * dt;
            k.vy += ((ty - k.y) * 5 - k.vy * 2.5 + (Math.random() - 0.5) * 900 * L.s) * dt;
            k.x += k.vx * dt;
            k.y += k.vy * dt;
        }
    }

    function lahinKarpanen(x, y, ulottuma) {
        let paras = null, parasEtaisyys = ulottuma;
        for (const k of ruokakarpaset) {
            if (k.poissa > 0 || k.x === null) continue;
            const d = Math.hypot(k.x - x, k.y - y);
            if (d < parasEtaisyys) { paras = k; parasEtaisyys = d; }
        }
        return paras;
    }

    function piirraKarpanen(L, k) {
        const s = 1.7 * L.s;
        ctx.save();
        ctx.translate(k.x, k.y);
        ctx.rotate(Math.atan2(k.vy, k.vx));
        ctx.scale(s, s);
        // Siivet surisevat sumeina
        ctx.fillStyle = `rgba(215, 228, 235, ${0.3 + 0.25 * Math.abs(Math.sin(aika * 70))})`;
        for (const p of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(-1, p * 1.9, 2.6, 1.2, p * 0.5, 0, TAYSI);
            ctx.fill();
        }
        ctx.fillStyle = paivaOsuus > 0.5 ? "#15181a" : "#3a4240";
        ctx.beginPath();
        ctx.ellipse(-0.5, 0, 2.8, 1.5, 0, 0, TAYSI);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(2.4, 0, 1.2, 0, TAYSI);
        ctx.fill();
        ctx.fillStyle = "#8a2a1a";
        ctx.beginPath();
        ctx.arc(2.9, -0.7, 0.55, 0, TAYSI);
        ctx.arc(2.9, 0.7, 0.55, 0, TAYSI);
        ctx.fill();
        ctx.restore();
    }

    // ----- Sudenkorennot -----

    const korennot = [
        { runko: pari("#0f2a3e", "#2a98e6"), runkoVaalea: pari("#1d4a60", "#a8ecff"), rinta: pari("#13301c", "#3aa66a"), kaisla: 1, koko: 1 },
        { runko: pari("#3a0c0c", "#d42e24"), runkoVaalea: pari("#5a1c14", "#ffa078"), rinta: pari("#3a160c", "#b8442a"), kaisla: 3, koko: 0.82 },
    ].map(k => ({ ...k, x: null, y: 0, vx: 0, vy: 0, kulma: 0, kohde: null, odota: Math.random() * 2, lepaa: false, vaihe: Math.random() * TAYSI }));

    function paivitaKorennot(dt, L) {
        // Yöllä sudenkorennot lepäävät kaislojen kärjissä, päivällä ne syöksähtelevät ja leijuvat lammen yllä
        const yo = paivaOsuus < 0.4;
        for (const k of korennot) {
            if (k.x === null) {
                [k.x, k.y] = lammella(L, satunnaisesti(-0.6, 0.6), -1);
                k.y -= 130 * L.s;
            }
            let tx, ty;
            if (yo) {
                [tx, ty] = kaislanMuoto(L, kaislat[k.kaisla]).karki;
            } else {
                if (!k.kohde) k.kohde = { u: satunnaisesti(-1, 1), v: satunnaisesti(-0.7, 0.8), h: satunnaisesti(25, 160) };
                const [x, y] = lammella(L, k.kohde.u, k.kohde.v);
                tx = x;
                ty = y - k.kohde.h * L.s;
            }
            const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
            // Lähestyy nopeasti ja jarruttaa perillä
            const haluttu = Math.min((yo ? 110 : 360) * L.s, d * 4);
            const hvx = d > 0.01 ? (dx / d) * haluttu : 0, hvy = d > 0.01 ? (dy / d) * haluttu : 0;
            k.vx += (hvx - k.vx) * Math.min(1, 6 * dt);
            k.vy += (hvy - k.vy) * Math.min(1, 6 * dt);
            k.x += k.vx * dt;
            k.y += k.vy * dt;
            // Keho kääntyy lentosuuntaan; leijuessa suunta pysyy
            if (Math.hypot(k.vx, k.vy) > 30 * L.s) k.kulma += kulmaero(k.kulma, Math.atan2(k.vy, k.vx)) * Math.min(1, 8 * dt);
            k.lepaa = yo && d < 3;
            if (k.lepaa) {
                k.x = tx;
                k.y = ty;
                k.vx = k.vy = 0;
                k.kulma += kulmaero(k.kulma, Math.cos(k.kulma) >= 0 ? 0 : Math.PI) * Math.min(1, 4 * dt);
            }
            if (!yo && d < 4 && (k.odota -= dt) <= 0) {
                k.kohde = null;
                k.odota = satunnaisesti(0.6, 2.8);
            }
        }
    }

    // Siipi siiven omissa koordinaateissa: tyvi origossa, kärki kohdassa (pituus, 0)
    function siivenPolku(pituus, leveys) {
        ctx.beginPath();
        ctx.moveTo(0, -leveys * 0.15);
        ctx.bezierCurveTo(pituus * 0.35, -leveys * 0.6, pituus * 0.85, -leveys * 0.55, pituus, -leveys * 0.05);
        ctx.bezierCurveTo(pituus * 1.02, leveys * 0.3, pituus * 0.7, leveys * 0.6, pituus * 0.3, leveys * 0.55);
        ctx.quadraticCurveTo(pituus * 0.08, leveys * 0.5, 0, leveys * 0.15);
        ctx.closePath();
    }

    function piirraSiipi(pituus, leveys, alfa) {
        siivenPolku(pituus, leveys);
        const g = ctx.createLinearGradient(0, 0, pituus, 0);
        g.addColorStop(0, `rgba(200, 170, 110, ${0.4 * alfa})`);
        g.addColorStop(0.25, `rgba(225, 240, 250, ${0.22 * alfa})`);
        g.addColorStop(1, `rgba(235, 245, 255, ${0.14 * alfa})`);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = `rgba(30, 45, 55, ${0.5 * alfa})`;
        ctx.lineWidth = 0.45;
        ctx.stroke();
        // Suonet: pitkittäiset ja poikittaiset
        ctx.strokeStyle = `rgba(30, 45, 55, ${0.28 * alfa})`;
        ctx.lineWidth = 0.3;
        ctx.beginPath();
        for (const v of [-0.3, -0.05, 0.22]) {
            ctx.moveTo(0, v * leveys * 0.5);
            ctx.quadraticCurveTo(pituus * 0.5, v * leveys * 1.1, pituus * 0.97, v * leveys * 0.4);
        }
        for (let i = 1; i < 12; i++) {
            const u = (i / 12) * pituus;
            ctx.moveTo(u, -leveys * 0.45);
            ctx.lineTo(u + 0.6, leveys * 0.42);
        }
        ctx.stroke();
        // Siipitäplä kärjen lähellä
        ctx.fillStyle = `rgba(30, 30, 30, ${0.6 * alfa})`;
        ctx.beginPath();
        ctx.ellipse(pituus * 0.86, -leveys * 0.38, 1.6, 0.6, 0, 0, TAYSI);
        ctx.fill();
    }

    function piirraKorento(L, k) {
        const s = L.s * 1.15 * k.koko;
        const lentaa = !k.lepaa;
        ctx.save();
        ctx.translate(k.x, k.y + (lentaa ? Math.sin(aika * 6 + k.vaihe) * 1.5 : 0));
        ctx.rotate(k.kulma);
        ctx.scale(s, s);
        // Siivet: etu- ja takapari lyövät eri tahdissa, lennossa ne näkyvät kahtena sumeana asentona
        const lyonti = lentaa ? Math.sin(aika * 55 + k.vaihe) * 0.25 : 0;
        const asennot = lentaa ? [[lyonti, 0.7], [-lyonti, 0.45]] : [[0, 1]];
        for (const [ero, alfa] of asennot) {
            for (const puoli of [-1, 1]) {
                ctx.save();
                ctx.translate(8.5, 0);
                ctx.rotate(puoli * (Math.PI / 2 - 0.12 + ero));
                piirraSiipi(30, 7, alfa);
                ctx.restore();
                ctx.save();
                ctx.translate(5, 0);
                ctx.rotate(puoli * (Math.PI / 2 + 0.2 - ero));
                piirraSiipi(28, 9, alfa);
                ctx.restore();
            }
        }
        // Takaruumis: kymmenen metallinhohtoista jaoketta
        for (let i = 0; i < 10; i++) {
            const x0 = 3.5 - i * 4.4, w = i < 2 ? 2.3 : i > 7 ? 1.9 : 1.6;
            const g = ctx.createLinearGradient(0, -w, 0, w);
            g.addColorStop(0, sv(k.runko, 0.6));
            g.addColorStop(0.45, sv(k.runkoVaalea));
            g.addColorStop(1, sv(k.runko, 0.5));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(x0 - 2.2, 0, 2.45, w, 0, 0, TAYSI);
            ctx.fill();
            ctx.fillStyle = "rgba(10, 15, 20, 0.55)";
            ctx.fillRect(x0 - 0.35, -w * 0.9, 0.7, w * 1.8);
        }
        // Keskiruumis raitoineen
        const rg = ctx.createLinearGradient(0, -4, 0, 4);
        rg.addColorStop(0, sv(k.rinta, 0.6));
        rg.addColorStop(0.45, sv(k.rinta, 1.3));
        rg.addColorStop(1, sv(k.rinta, 0.55));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.ellipse(7.5, 0, 5.8, 3.8, 0, 0, TAYSI);
        ctx.fill();
        ctx.strokeStyle = "rgba(10, 15, 10, 0.5)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(5, -3.2);
        ctx.lineTo(8, 3.2);
        ctx.moveTo(8.5, -3.4);
        ctx.lineTo(11, 2.8);
        ctx.stroke();
        // Pää: kaksi suurta verkkosilmää
        for (const p of [-1, 1]) {
            const sg = ctx.createRadialGradient(14, p * 2.2 - 0.8, 0.3, 14, p * 2.4, 3.4);
            sg.addColorStop(0, sv(k.runkoVaalea, 1.2));
            sg.addColorStop(1, sv(k.runko, 0.7));
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(14, p * 2.5, 3.3, 0, TAYSI);
            ctx.fill();
        }
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        ctx.beginPath();
        ctx.arc(14.8, -3.4, 0.8, 0, TAYSI);
        ctx.fill();
        ctx.restore();
    }

    // ----- Lammen elämä etenee -----

    function paivitaLampi(dt, L) {
        // Kutu kuoriutuu nuijapäiksi
        for (let i = kudut.length - 1; i >= 0; i--) {
            const k = kudut[i];
            k.ika += dt;
            if (k.ika >= k.kuoriutuu) {
                const maara = Math.min(Math.floor(satunnaisesti(3, 5)), 5 - nuijapaat.length);
                for (let j = 0; j < maara; j++) uusiNuijapaa(k.u + satunnaisesti(-0.05, 0.05), k.v + satunnaisesti(-0.05, 0.05), k.laji);
                kudut.splice(i, 1);
            }
        }

        // Nuijapäät uiskentelevat pyrähdyksittäin, ja kasvettuaan ne nousevat vedestä
        for (let i = nuijapaat.length - 1; i >= 0; i--) {
            const n = nuijapaat[i];
            n.ika += dt;
            n.suunta += (Math.random() - 0.5) * 3 * dt;
            if (n.u * n.u + n.v * n.v > 0.5) kohtiKeskustaa(n, 2 * dt);
            const vauhti = 0.035 + 0.12 * Math.max(0, Math.sin(aika * 1.7 + n.vaihe)) ** 3;
            n.u += Math.cos(n.suunta) * vauhti * dt;
            n.v += Math.sin(n.suunta) * vauhti * dt;
            const r = Math.hypot(n.u, n.v);
            if (r > 0.85) { n.u *= 0.85 / r; n.v *= 0.85 / r; } // ei uida rannalle
            if (n.ika >= n.nousee) {
                const alku = lammella(L, n.u, n.v);
                const kohde = sammakot.length < 4 ? lahinPaikka(L, alku) : null;
                if (kohde) {
                    hyppaa(uusiSammakko(kohde, n.laji, true), kohde, L, alku);
                    rengas(...alku, 0.7, 12 * L.s);
                    nuijapaat.splice(i, 1);
                } else {
                    n.nousee += 15; // ei tilaa, uidaan vielä hetki
                }
            }
        }

        paivitaKarpaset(dt, L);

        // Sammakot loikkivat, saalistavat, räpyttelevät ja kurnuttavat
        const yo = 1 - paivaOsuus;
        for (let i = sammakot.length - 1; i >= 0; i--) {
            const f = sammakot[i];
            f.ika += dt;
            f.pussi = Math.max(0, f.pussi - dt);
            f.rapsays = Math.max(0, f.rapsays - dt);
            if (f.rapsays === 0 && Math.random() < dt * 0.25) f.rapsays = 0.15;
            if (f.poikanen && f.ika >= f.kasvuaika) f.poikanen = false;
            paivitaSijainti(L, f);

            if (f.hyppy) {
                f.hyppy.t += dt / f.hyppy.kesto;
                if (f.lahtee) f.alfa = Math.max(0, 1 - f.hyppy.t);
                if (f.hyppy.t >= 1) {
                    if (f.lahtee) { sammakot.splice(i, 1); continue; }
                    f.paikka = f.hyppy.kohde;
                    f.hyppy = null;
                    paivitaSijainti(L, f);
                    if (f.paikka.lumme) {
                        f.paikka.lumme.painuma = 1;
                        rengas(f.x, f.y + 2, 0.9, 22 * L.s, 1.1);
                    }
                    f.suunta = f.x < L.cx ? 1 : -1;
                    f.odota = satunnaisesti(7, 20);
                }
                continue;
            }

            if (f.kieli) {
                f.kieli.t += dt / 0.3;
                if (f.kieli.t >= 0.5 && f.kieli.kohde) {
                    f.kieli.kohde.poissa = satunnaisesti(3, 8);
                    f.kieli.kohde = null;
                    f.kieli.saalis = true;
                }
                if (f.kieli.t >= 1) {
                    f.kieli = null;
                    f.nalka = satunnaisesti(4, 10);
                }
                continue;
            }

            f.nalka -= dt;
            if (f.nalka <= 0) {
                const k = 1.05 * L.s * sammakonKoko(f);
                const saalis = lahinKarpanen(f.x, f.y - 16 * k, 90 * L.s);
                if (saalis) {
                    f.suunta = saalis.x >= f.x ? 1 : -1;
                    f.kieli = { x: saalis.x, y: saalis.y, t: 0, kohde: saalis, saalis: false };
                    continue;
                }
            }

            // Aikuiset kurnuttavat itsekseenkin, yöllä useammin
            if (!f.poikanen && f.pussi === 0 && Math.random() < dt * (0.01 + 0.05 * yo)) f.pussi = 1.2;

            f.odota -= dt;
            if (f.odota <= 0) {
                if (!f.poikanen && f.ika > f.elinika && sammakot.length > 2) {
                    // Vanha sammakko loikkii pois lammelta
                    f.lahtee = true;
                    hyppaa(f, { u: f.x < L.cx ? -1.9 : 1.9, v: 0.8 }, L, [f.x, f.y]);
                } else {
                    const kohde = lahinPaikka(L, [f.x, f.y], 3);
                    if (kohde) hyppaa(f, kohde, L, [f.x, f.y]);
                    else f.odota = 3;
                }
            }
        }

        // Aikuiset laskevat uutta kutua matalaan rantaveteen
        const aikuiset = sammakot.filter(f => !f.poikanen && !f.lahtee);
        if (aikuiset.length >= 2 && kudut.length === 0 && nuijapaat.length < 3 && Math.random() < dt / 45) {
            const a = Math.random() * TAYSI, r = satunnaisesti(0.45, 0.65);
            const laji = aikuiset[Math.floor(Math.random() * aikuiset.length)].laji;
            uusiKutu(Math.cos(a) * r, Math.sin(a) * r, laji);
            rengas(...lammella(L, Math.cos(a) * r, Math.sin(a) * r), 0.8, 18 * L.s, 1);
        }

        for (const l of lumpeet) l.painuma *= Math.exp(-3 * dt);

        // Auringonvalo kimaltelee vedessä
        for (let i = kimallukset.length - 1; i >= 0; i--) {
            if ((kimallukset[i].ika += dt) >= kimallukset[i].kesto) kimallukset.splice(i, 1);
        }
        if (paivaOsuus > 0.3 && Math.random() < dt * 4) {
            const a = Math.random() * TAYSI, r = Math.sqrt(Math.random()) * 0.85;
            kimallukset.push({ u: Math.cos(a) * r, v: Math.sin(a) * r * 0.9 - 0.1, ika: 0, kesto: satunnaisesti(0.4, 0.9), koko: satunnaisesti(3, 6) });
        }

        paivitaKorennot(dt, L);
    }

    // Lampi piirretään kolmessa kerroksessa: ranta, vesi ja vedenalaiset sateen alle,
    // pinnan asukkaat ja kasvit sateen päälle, ja lentävät hyönteiset kasvien eteen.
    function piirraVedenAlla(L) {
        piirraRanta(L);
        piirraVesi(L);
        lammenPolku(L);
        ctx.save();
        ctx.clip();
        for (const k of kudut) piirraKutu(L, k);
        for (const n of nuijapaat) piirraNuijapaa(L, n);
        ctx.restore();
        piirraKimallukset(L);
    }

    function piirraPinnalla(L) {
        for (const k of kaislat) piirraKaisla(L, k);
        for (const l of lumpeet) piirraLumme(L, l);
        for (const k of kivet) piirraKivi(L, k);
        // Takimmaiset (ylempänä ruudulla) ensin
        for (const f of [...sammakot].sort((a, b) => a.maaY - b.maaY)) piirraSammakko(L, f);
        piirraRuohot(L);
    }

    function piirraLentavat(L) {
        for (const k of ruokakarpaset) if (k.poissa <= 0 && k.x !== null) piirraKarpanen(L, k);
        for (const k of korennot) piirraKorento(L, k);
    }

    // Alkuun lammessa on jokaista elämänvaihetta: kutua, nuijapäitä (osalla jo jalat), poikanen ja kolme aikuista
    uusiKutu(-0.55, -0.15, "lampi", 15);
    uusiNuijapaa(0.2, -0.05, "lehti", 10);
    uusiNuijapaa(-0.25, 0.45, "lampi", 30);
    uusiNuijapaa(0.45, 0.15, "lehti").ika = 70;
    uusiNuijapaa(-0.1, 0.1, "nuoli").ika = 95;
    uusiSammakko(paikat[4], "lehti", false).ika = 40;
    uusiSammakko(paikat[0], "lampi", false).ika = 90;
    const vanhin = uusiSammakko(paikat[5], "nuoli", false);
    vanhin.ika = vanhin.elinika - 120;
    uusiSammakko(paikat[2], "lampi", true).ika = 12;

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
        const L = lampiMitat();
        paivitaLampi(dt, L);
        piirraVedenAlla(L);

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

        piirraPinnalla(L);
        piirraKasvit();
        piirraLentavat(L);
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
            piirraMaisema();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-aika"] });
        return;
    }

    if (sataa()) for (let i = 0; i < pisaroitaTavoite(0); i++) pisarat.push(uusiPisara(true));
    let edellinen = performance.now();
    requestAnimationFrame(piirra);
})();
