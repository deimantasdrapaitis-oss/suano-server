

// ============================================
// Spectrum analyzer animacija
// ============================================
// Spektro analizatorius (tikras garsas)
// Spektro analizatorius (animacija)
const barsContainer = document.getElementById("bars");
const bars = [];
let spectrumRunning = false;

for (let i = 0; i < 60; i++) {
    const bar = document.createElement("div");
    bar.className = "bar";
    barsContainer.appendChild(bar);
    bars.push(bar);
}
    
    // <-- šito trūko

let spectrumPhase = 0; // 0 = banga dešinėn, 1 = kairėn, 2 = normali


function animateFakeSpectrum() {
    if (!spectrumRunning) return;

    const time = Date.now() / 1000;

    bars.forEach((bar, i) => {
        let height;

        if (spectrumPhase === 0) {
            // Banga iš dešinės į kairę
            const pos = (bars.length - i) / bars.length;
            height = 5 + Math.sin(time * 4 + pos * 8) * 30 + 20;
        } else if (spectrumPhase === 1) {
            // Banga iš kairės į dešinę
            const pos = i / bars.length;
            height = 5 + Math.sin(time * 4 + pos * 8) * 30 + 20;
        } else {
            // Normali animacija
            const speed = 3.2 + (i % 5) * 0.7;
            const offset = i * 0.35;
            const burst = Math.pow(Math.abs(Math.sin(time * speed + offset)), 2.0);
            const random = 0.6 + Math.sin(time * 6.5 + i * 1.7) * 0.4;
            height = 5 + burst * random * 65;
        }

        bar.style.height = Math.max(4, height) + "px";
    });

    requestAnimationFrame(animateFakeSpectrum);
}

function startSpectrum() {
    document.getElementById("orbitStage")?.classList.add("playing");
    if (spectrumRunning) return;
    spectrumRunning = true;
    spectrumPhase = 0;

    // Po 2 sek. – banga kita kryptimi
    setTimeout(() => { spectrumPhase = 1; }, 2000);
    // Po 4 sek. – normali animacija
    setTimeout(() => { spectrumPhase = 2; }, 4000);

    animateFakeSpectrum();
}


function stopSpectrum() {
    document.getElementById("orbitStage")?.classList.remove("playing");
    spectrumRunning = false;
    bars.forEach(bar => bar.style.height = "4px");
}

// Paleidžiame spektrą, kai prasideda grojimas


// ============================================
// Play / Pause mygtukas
// ============================================


const playBtn = document.getElementById("playBtn");
const player = document.getElementById("radioPlayer");
const onairStatus = document.getElementById("onairStatus");
let playing = false;

function updateOnAirStatus() {
    if (playing) {
        onairStatus.classList.remove("stopped");
        onairStatus.classList.add("playing");
    } else {
        onairStatus.classList.remove("playing");
        onairStatus.classList.add("stopped");
    }
}

playBtn.addEventListener("click", () => {
    if (!playing) {
        player.play();
        playBtn.innerHTML = "⏸";
        playing = true;
        startSpectrum();
    } else {
        player.pause();
        playBtn.innerHTML = "▶";
        playing = false;
        stopSpectrum();
    }
    updateOnAirStatus();
});

// Pradžioje – raudona
updateOnAirStatus();


// Autoplay spektras
setTimeout(() => {
    if (!player.paused) {
        playing = true;
        playBtn.innerHTML = "⏸";
        updateOnAirStatus();
        startSpectrum();
    }
}, 1500);

// ============================================
// Dabartinė daina + balsavimo kontrolė
// ============================================
let currentSong = {
    artist: "Nežinomas",
    title: "Nežinoma daina"
};

let lastVotedSong = null;   // Atsimename, už kurią dainą jau balsavome

const INTERNAL_SHOW_NAMES = new Set([
    "vakarinis seansas",
    "rytinė tyla",
    "horizontas",
    "dienos horizontas",
    "klausomi",
    "suano fonas",
    "naktinis",
    "nauji kuriniai",
    "deimantas drapaitis",
    "deimantas_drapaitis"
]);

function normalizeArtist(artist) {
    const clean = String(artist || "").trim();
    if (!clean || INTERNAL_SHOW_NAMES.has(clean.toLowerCase())) {
        return "Suano FM";
    }
    return clean;
}

function displaySong(artist, title) {
    const cleanTitle = String(title || "").trim();
    const cleanArtist = normalizeArtist(artist);
    return cleanTitle ? `${cleanArtist} - ${cleanTitle}` : cleanArtist;
}


// ============================================
// Zeno metadata – realiu laiku atnaujina dainą
// ============================================
function updateNowPlaying() {
    const es = new EventSource(
        "https://api.zeno.fm/mounts/metadata/subscribe/lustr3bpsafuv"
    );

    es.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            const fullTitle = data.streamTitle || "Nežinoma daina";

            let artist = "Nežinomas";
            let title = fullTitle;

            if (fullTitle.includes(" - ")) {
                const parts = fullTitle.split(" - ");
                artist = normalizeArtist(parts[0]);
                title = parts.slice(1).join(" - ").trim();
            }

            const newSongKey = artist + "|" + title;
            const oldSongKey = currentSong.artist + "|" + currentSong.title;

            // Jei daina pasikeitė
            if (newSongKey !== oldSongKey) {
                currentSong = { artist, title };

                const songTitleEl = document.getElementById("songTitle");
                if (songTitleEl) {
                    songTitleEl.textContent = displaySong(artist, title);
                }

                    // Viršelis
                    const coverImg = document.querySelector(".cover-box img");
                    if (data.cover && coverImg) {
                        coverImg.src = data.cover;
                    } else if (coverImg) {
                        coverImg.src = "assets/suano-logo.png";
                    }

                // Atblokuojame mygtukus, jei dar nebalsavome už šitą dainą
                if (lastVotedSong !== newSongKey) {
                    enableVoteButtons();
                }

                console.log("Daina pasikeitė:", fullTitle);
            }
        } catch (err) {
            console.error("Nepavyko apdoroti metadata:", err);
        }
    };

    es.onerror = (err) => {
        console.warn("SSE ryšys nutrūko, bandome iš naujo...", err);
        es.close();
        setTimeout(updateNowPlaying, 5000);
    };
}


// ============================================
// Balsavimo mygtukų valdymas
// ============================================
function enableVoteButtons() {
    document.querySelectorAll(".votes button").forEach(btn => {
        btn.disabled = false;
        btn.style.boxShadow = "";

        if (btn.classList.contains("good")) btn.innerHTML = "👍 GERAS";
        if (btn.classList.contains("mid"))  btn.innerHTML = "😐 ŠIAIP SAU";
        if (btn.classList.contains("bad"))  btn.innerHTML = "👎 BLOGAS";
    });
}

function disableVoteButtons() {
    document.querySelectorAll(".votes button").forEach(btn => {
        btn.disabled = true;
    });
}


// ============================================
// Balsavimas
// ============================================
async function vote(btn, scoreType) {
    const songKey = currentSong.artist + "|" + currentSong.title;

    // Jei jau balsavome už šitą dainą – nieko nedarome
    if (lastVotedSong === songKey) {
        return;
    }

    disableVoteButtons();

    btn.style.boxShadow = "0 0 20px #00e5ff";
    btn.innerHTML = "✓ AČIŪ";

    lastVotedSong = songKey;

    try {
        await fetch("https://suano-server.onrender.com/api/vote", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                artist: currentSong.artist,
                title: currentSong.title,
                type: scoreType
            })
        });

        loadTop();  // <-- pridėk šitą eilutę

        console.log("Balsas išsiųstas:", currentSong, scoreType);
    } catch (err) {
        console.error("Balsavimo klaida:", err);
        // Jei klaida – atblokuojame atgal
        lastVotedSong = null;
        enableVoteButtons();
    }
}


// ============================================
// TOP 5 sąrašas
// ============================================
async function loadTop() {
    try {
    const res = await fetch("https://suano-server.onrender.com/api/vote/top");
        const data = await res.json();

        const ol = document.querySelector(".top-panel ol");
        if (!ol) return;

               ol.innerHTML = data.slice(0, 10).map(item => `
            <li>
                <span class="song-title">${displaySong(item.artist, item.title)}</span>
                <span class="score">${item.score} 👍</span>
            </li>
        `).join("");
    } catch (err) {
        console.error("TOP klaida:", err);
    }
}

// Užkrauname iš karto
loadTop();

async function loadWeeklyStats() {
    try {
        const res = await fetch("stats.json", { cache: "no-store" });
        const data = await res.json();
        const textEl = document.getElementById("weeklyStatsText");
        const updatedEl = document.getElementById("weeklyStatsUpdated");
        if (!textEl || !updatedEl) return;

        if (data.sessions) {
            textEl.textContent = `Per paskutines 7 dienas: ${data.sessions} sesijų.`;
            updatedEl.textContent = `Atnaujinta: ${data.updated}. Kitas atnaujinimas: ${data.nextUpdate} 18:00.`;
        } else {
            textEl.textContent = "Klausomumo duomenys atnaujinami šeštadieniais 18:00.";
            updatedEl.textContent = data.nextUpdate ? `Kitas atnaujinimas: ${data.nextUpdate} 18:00.` : "";
        }
    } catch (err) {
        console.error("Savaitės statistikos klaida:", err);
    }
}

loadWeeklyStats();



// ============================================
// Socket.io – vienas prisijungimas viskam
// ============================================

function getListenerWord(count) {
    const n = Math.abs(count) % 100;
    const n1 = n % 10;

    if (n1 === 1 && n !== 11) return "klausytojas";
    if (n1 >= 2 && n1 <= 9 && (n < 10 || n > 20)) return "klausytojai";
    return "klausytojų";
}



if (typeof io !== "undefined") {
const socket = io("https://suano-server.onrender.com", {
    transports: ["websocket", "polling"],
    forceNew: true
});

    socket.on("connect", () => {
        console.log("Prisijungta prie serverio");
    });

// Gyvas svetainės klausytojų skaičius viešai nerodomas:
// jis neatspindi visų radijo klausytojų per Zeno, TuneIn ir kitas programėles.

socket.on("refresh", loadTop);



// Paleidžiame metadata
updateNowPlaying();





// ============================================
// Laikas (SPECTRUM ANALYZER)
// ============================================
function updateTime() {
    const timerEl = document.getElementById("timer");
    if (!timerEl) return;

    const now = new Date();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");

    timerEl.textContent = `${hours}:${minutes}:${seconds}`;
}

// Atnaujiname kas sekundę
setInterval(updateTime, 1000);
updateTime(); // iš karto


document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        console.log("Programėlė pabudo");
        setTimeout(() => {
            loadTop();
            updateNowPlaying();
        }, 1000);
        
        if (playing && player.paused) {
            player.play().catch(e => console.log("Play klaida:", e));
        }
    }
});

document.addEventListener("DOMContentLoaded", async () => {
    try {
        const { NativeAudio } = window.Capacitor?.Plugins || {};
        if (NativeAudio) {
            await NativeAudio.preload({
                assetId: "radio",
                assetPath: "https://stream.zeno.fm/lustr3bpsafuv",
                audioChannelNum: 1,
                isUrl: true
            });
            console.log("Native audio paruoštas");
        }
    } catch (e) {
        console.log("Native audio klaida:", e);
    }
});

// Gradientas pagal aukštį
function updateBarColors() {
    const bars = document.querySelectorAll(".bar");
    bars.forEach(bar => {
        const height = parseInt(bar.style.height) || 0;
        const ratio = Math.min(height / 50, 1);
        
        const r = Math.floor(255 * (1 - ratio));
        const g = Math.floor(255 * ratio);
        const b = 100;
        
        bar.style.setProperty("background", `rgb(${r}, ${g}, ${b})`, "important");
    });
}

setInterval(updateBarColors, 100);

}
