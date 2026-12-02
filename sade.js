// Sade taustalle: pisaroita kolmella syvyydellä, vaihtuva tuuli ja sateen voimakkuus,
// renkaat ja roiskeet maahan osuessa, sekä isoja tippoja jotka valuvat kulmien lehdiltä.
(() => {
    const kangas = document.createElement("canvas");
    kangas.id = "sade";
    document.body.prepend(kangas);
    const ctx = kangas.getContext("2d");

    // Jos käyttäjä on pyytänyt vähemmän liikettä, sadetta ei piirretä
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let leveys, korkeus;
    function koko() {
        const dpr = window.devicePixelRatio || 1;
        leveys = innerWidth;
        korkeus = innerHeight;
        kangas.width = leveys * dpr;
        kangas.height = korkeus * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    addEventListener("resize", koko);
    koko();

    const pisarat = [];
    const renkaat = [];
    const roiskeet = [];
    const tipat = [];
    let aika = 0;
    let seuraavaTippa = 1;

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

    function roiskahda(x, y, z) {
        renkaat.push({ x, y, z, ika: 0, kesto: 0.5 + z * 0.7, koko: 5 + z * 16 });
        const maara = z > 0.7 ? 3 : z > 0.45 ? 2 : 0;
        for (let i = 0; i < maara; i++) {
            roiskeet.push({
                x, y, z, ika: 0,
                vx: (Math.random() - 0.5) * 120 * z,
                vy: -(60 + Math.random() * 120) * z,
            });
        }
    }

    // Lehtien keskiruodit (kulma ja pituus samat kuin lehdet-*.svg -kuvissa, 420 yksikön ruudussa)
    const vasenLehdet = [[8, 375], [38, 330], [70, 360], [22, 270], [54, 255], [84, 225]];
    const oikeaLehdet = [[4, 360], [32, 390], [62, 315], [18, 285], [47, 270], [80, 255]];

    function uusiTippa() {
        const vasemmalta = Math.random() < 0.65;
        const lehdet = vasemmalta ? vasenLehdet : oikeaLehdet;
        const [kulma, pituus] = lehdet[Math.floor(Math.random() * lehdet.length)];
        const mittakaava = vasemmalta
            ? Math.min(leveys * 0.45, 420) / 420
            : Math.min(leveys * 0.5, 480) / 420;
        const matka = pituus * (0.55 + Math.random() * 0.4) * mittakaava;
        const a = (kulma * Math.PI) / 180;
        const x = vasemmalta ? Math.cos(a) * matka : leveys - Math.cos(a) * matka;
        const y = vasemmalta ? Math.sin(a) * matka : korkeus - Math.sin(a) * matka;
        tipat.push({
            x, y, vy: 0, r: 0,
            kasvuaika: 0.8 + Math.random() * 1.6,
            ika: 0,
            // Tippa osuu maahan aina lähtökohtansa alapuolella
            maa: Math.max(y + 40, korkeus * (0.85 + Math.random() * 0.2)),
        });
    }

    for (let i = 0; i < pisaroitaTavoite(0); i++) pisarat.push(uusiPisara(true));

    let edellinen = performance.now();
    function piirra(nyt) {
        const dt = Math.max(0, Math.min((nyt - edellinen) / 1000, 0.05));
        edellinen = nyt;
        aika += dt;
        ctx.clearRect(0, 0, leveys, korkeus);

        const w = tuuli(aika);
        const tavoite = pisaroitaTavoite(aika);

        // Pisarat
        ctx.lineCap = "round";
        for (let i = pisarat.length - 1; i >= 0; i--) {
            const p = pisarat[i];
            p.y += p.nopeus * dt;
            p.x += p.nopeus * w * dt;
            if (p.y > p.maa) {
                if (p.z > 0.3 && p.maa < korkeus) roiskahda(p.x, p.maa, p.z);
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

        // Renkaat maassa (litteitä soikioita, kuin lätäkössä)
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

        // Tipat lehdiltä: kasvavat ensin lehden reunalla ja irtoavat sitten
        seuraavaTippa -= dt;
        if (seuraavaTippa <= 0) {
            uusiTippa();
            seuraavaTippa = 1.2 + Math.random() * 3.5;
        }
        for (let i = tipat.length - 1; i >= 0; i--) {
            const t = tipat[i];
            t.ika += dt;
            if (t.ika < t.kasvuaika) {
                t.r = 2.6 * (t.ika / t.kasvuaika);
            } else {
                t.vy += 1100 * dt;
                t.y += t.vy * dt;
            }
            if (t.y > t.maa) {
                roiskahda(t.x, t.maa, 1);
                roiskahda(t.x, t.maa, 0.8);
                tipat.splice(i, 1);
                continue;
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
    requestAnimationFrame(piirra);
})();
