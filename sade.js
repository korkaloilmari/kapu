// Sade ja lehdet taustalle. Pisaroita on kolmella syvyydellä, ja tuuli sekä sateen voimakkuus vaihtelevat.
// Maahan osuessaan pisarat tekevät renkaita ja roiskeita. Kulmien lehdet heiluvat tuulessa,
// notkahtavat kun pisara osuu niihin, ja kun lehdelle on kertynyt vettä, sen kärjestä tippuu iso tippa.
(() => {
    const kangas = document.createElement("canvas");
    kangas.id = "sade";
    document.body.prepend(kangas);
    const ctx = kangas.getContext("2d");

    // Jos käyttäjä on pyytänyt vähemmän liikettä, lehdet piirretään paikallaan eikä sadetta tule
    const vahemmanLiiketta = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let leveys, korkeus;
    function koko() {
        const dpr = window.devicePixelRatio || 1;
        leveys = innerWidth;
        korkeus = innerHeight;
        kangas.width = leveys * dpr;
        kangas.height = korkeus * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (vahemmanLiiketta) piirraLehdet();
    }

    // ---------- Lehdet ----------

    // Kulma asteina ja pituus 420 yksikön ruudussa. Takimmaiset (tummemmat) ensin.
    function lehti(puoli, kulma, pituus, vari) {
        return {
            puoli, kulma, pituus, vari,
            taipuma: 0,          // kuinka paljon lehti on kääntynyt lepoasennosta (radiaaneina)
            nopeus: 0,           // taipuman muutosnopeus
            vesi: Math.random(), // lehdelle kertynyt vesi; täynnä kärkeen syntyy tippa
            vaihe: Math.random() * Math.PI * 2,
            kiilto: 0,           // märkä kiilto osuman jälkeen
            tippa: null,         // kärjessä roikkuva tippa
        };
    }
    const lehdet = [
        lehti("vasen", 8, 375, "#123222"),
        lehti("vasen", 38, 330, "#123222"),
        lehti("vasen", 70, 360, "#123222"),
        lehti("vasen", 22, 270, "#1a4430"),
        lehti("vasen", 54, 255, "#1a4430"),
        lehti("vasen", 84, 225, "#1a4430"),
        lehti("oikea", 4, 360, "#102c1e"),
        lehti("oikea", 32, 390, "#102c1e"),
        lehti("oikea", 62, 315, "#102c1e"),
        lehti("oikea", 18, 285, "#17402c"),
        lehti("oikea", 47, 270, "#17402c"),
        lehti("oikea", 80, 255, "#17402c"),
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

    function piirraLehdet() {
        for (const l of lehdet) {
            const m = mitat(l);
            const L = m.L;
            const p = (u, v) => piste(l, m, u, v);
            // Sama lehden muoto kuin aiemmissa SVG-kuvissa
            ctx.beginPath();
            ctx.moveTo(...p(0, 0));
            ctx.bezierCurveTo(...p(0.233 * L, -0.16 * L), ...p(0.7 * L, -0.147 * L), ...p(L, 0));
            ctx.bezierCurveTo(...p(0.7 * L, 0.147 * L), ...p(0.233 * L, 0.16 * L), ...p(0, 0));
            ctx.fillStyle = l.vari;
            ctx.fill();
            if (l.kiilto > 0.01) {
                ctx.fillStyle = `rgba(160, 225, 185, ${0.12 * l.kiilto})`;
                ctx.fill();
            }
            // Keskiruoti
            ctx.beginPath();
            ctx.moveTo(...p(0, 0));
            for (let i = 1; i <= 10; i++) ctx.lineTo(...p((i / 10) * 0.98 * L, 0));
            ctx.strokeStyle = "rgba(47, 107, 71, 0.5)";
            ctx.lineWidth = 1.2;
            ctx.stroke();
        }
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
            l.vesi += 0.02 * dt;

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

        const w = tuuli(aika);
        const tavoite = pisaroitaTavoite(aika);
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

        piirraLehdet();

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
    if (vahemmanLiiketta) return;

    for (let i = 0; i < pisaroitaTavoite(0); i++) pisarat.push(uusiPisara(true));
    let edellinen = performance.now();
    requestAnimationFrame(piirra);
})();
