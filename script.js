(() => {
  const $ = (id) => document.getElementById(id);
  const screens = [...document.querySelectorAll(".screen")];
  let currentUser = null;
  let audioContext = null, masterGain = null, musicTimer = null, musicOn = false;
  let noteIndex = 0;

  function showScreen(id) {
    screens.forEach(s => s.classList.toggle("active", s.id === id));
    window.scrollTo({top:0, behavior:"smooth"});
    $("systemStatus").textContent = id === "ending" ? "TRANSMISSION COMPLETE" : "SYSTEM ONLINE";
  }

  function normalize(value) {
    return value.trim().toLocaleLowerCase("ru-RU").replace(/ё/g,"е").replace(/\s+/g," ");
  }

  function findUser(name) {
    const exact = USERS.find(u => normalize(u.name) === normalize(name));
    if (exact) return exact;
    const partial = USERS.filter(u => normalize(u.name).startsWith(normalize(name)));
    return partial.length === 1 ? partial[0] : null;
  }

  function getUserFromUrl() {
    const id = new URLSearchParams(location.search).get("user");
    return id ? USERS.find(u => u.id === id) : null;
  }

  function beginInitialization(user) {
    currentUser = user;
    $("initMessage").textContent = `Подготавливаем персональное сообщение для ${user.name}...`;
    $("progressFill").style.width = "0%";
    $("progressPercent").textContent = "00%";
    $("initLog").innerHTML = "<div><span>›</span> Запуск протокола...</div>";
    showScreen("initialization");

    const lines = [
      "Устанавливаем персональное соединение...",
      "Синхронизируем временную линию...",
      "Загружаем новогоднее сообщение...",
      "Формируем прогноз на 2027 год...",
      "Проверяем координаты подарка...",
      "Персональная передача подготовлена."
    ];
    let progress = 0, lineIndex = 0;
    const interval = setInterval(() => {
      progress = Math.min(100, progress + Math.floor(Math.random()*8)+4);
      $("progressFill").style.width = progress + "%";
      $("progressPercent").textContent = String(progress).padStart(2,"0") + "%";
      const targetLine = Math.min(lines.length-1, Math.floor(progress/17));
      while (lineIndex <= targetLine) {
        const div = document.createElement("div");
        div.innerHTML = `<span>›</span> ${lines[lineIndex]}`;
        $("initLog").appendChild(div);
        lineIndex++;
      }
      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(showPersonalMessage, 850);
      }
    }, 310);
  }

  function showPersonalMessage() {
    $("greetingTitle").innerHTML = `ЭТО ТВОЙ <span>МОМЕНТ</span>`;
    $("profileCode").textContent = `USER // ${currentUser.id.toUpperCase()}`;
    $("personalMessage").textContent = currentUser.greeting;
    $("forecast").textContent = currentUser.forecast;
    $("wish").textContent = currentUser.wish;
    showScreen("message");
  }

  function showGift() {
    $("giftImage").src = currentUser.giftImage || "assets/gifts/placeholder.svg";
    $("giftImage").alt = `Подарок ${currentUser.name}`;
    $("giftNumber").textContent = `№ ${currentUser.giftNumber}`;
    $("endingName").textContent = currentUser.name.toLocaleUpperCase("ru-RU");
    $("giftImage").onerror = () => { $("giftImage").src = "assets/gifts/placeholder.svg"; };
    showScreen("gift");
  }

  $("startBtn").addEventListener("click", () => {
    startMusic();
    const urlUser = getUserFromUrl();
    if (urlUser) beginInitialization(urlUser);
    else showScreen("identification");
  });

  $("nameForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("userName").value.trim();
    const user = findUser(name);
    if (!user) {
      $("nameHint").textContent = "Не удалось найти это имя. Проверьте написание или обратитесь к организатору.";
      $("nameHint").style.color = "#ff82ce";
      return;
    }
    $("nameHint").style.color = "";
    beginInitialization(user);
  });

  $("toGiftBtn").addEventListener("click", showGift);
  $("finishBtn").addEventListener("click", () => showScreen("ending"));
  $("restartBtn").addEventListener("click", () => {
    currentUser = null;
    $("userName").value = "";
    showScreen("welcome");
  });

  // Оригинальный процедурный фон: мягкий synth pad + редкие стеклянные колокольчики.
  // Запуск звука происходит только после действия пользователя (ограничение браузеров).
  function startMusic() {
    if (musicOn) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext = audioContext || new AudioCtx();
      audioContext.resume();
      if (!masterGain) {
        masterGain = audioContext.createGain();
        masterGain.gain.value = 0.0001;
        masterGain.connect(audioContext.destination);
      }
      masterGain.gain.cancelScheduledValues(audioContext.currentTime);
      masterGain.gain.setTargetAtTime(0.17, audioContext.currentTime, 1.2);
      musicOn = true;
      $("soundLabel").textContent = "ЗВУК ВКЛ.";
      $("soundToggle").classList.add("is-on");
      if (!musicTimer) {
        playAmbientChord();
        musicTimer = setInterval(playAmbientChord, 5200);
      }
    } catch (e) {
      console.warn("Audio is unavailable", e);
    }
  }

  function stopMusic() {
    if (!audioContext || !masterGain) return;
    masterGain.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.25);
    musicOn = false;
    $("soundLabel").textContent = "ЗВУК ВЫКЛ.";
    $("soundToggle").classList.remove("is-on");
  }

  function playTone(freq, start, duration, type, volume, detune=0) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.detune.setValueAtTime(detune, start);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(type === "sine" ? 2200 : 850, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(filter); filter.connect(gain); gain.connect(masterGain);
    osc.start(start); osc.stop(start + duration + 0.1);
  }

  function playAmbientChord() {
    if (!audioContext || !musicOn) return;
    const now = audioContext.currentTime;
    const chords = [
      [110, 164.81, 220, 329.63],
      [98, 146.83, 196, 293.66],
      [130.81, 196, 261.63, 392],
      [87.31, 130.81, 174.61, 261.63]
    ];
    const chord = chords[noteIndex++ % chords.length];
    chord.forEach((f,i) => playTone(f, now + i*0.045, 4.7, "sine", i===0 ? 0.075 : 0.035, i%2 ? 5 : -4));
    // Звонкие редкие ноты напоминают ледяные колокольчики.
    const bells = [659.25, 783.99, 987.77, 880, 1174.66];
    const bell = bells[(noteIndex*2) % bells.length];
    playTone(bell, now + 0.9, 2.4, "sine", 0.035);
    playTone(bell*1.5, now + 1.65, 2.1, "sine", 0.018);
  }

  $("soundToggle").addEventListener("click", () => musicOn ? stopMusic() : startMusic());

  // Лёгкие фоновые частицы.
  const canvas = $("particles"), ctx = canvas.getContext("2d");
  let particles = [];
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth*dpr; canvas.height = innerHeight*dpr;
    canvas.style.width = innerWidth+"px"; canvas.style.height = innerHeight+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    particles = Array.from({length: Math.min(75, Math.floor(innerWidth/15))}, () => ({
      x:Math.random()*innerWidth, y:Math.random()*innerHeight,
      r:Math.random()*1.5+.3, v:Math.random()*.28+.08, a:Math.random()*.55+.12,
      hue:Math.random()>.72 ? 315 : 190
    }));
  }
  function animateParticles() {
    ctx.clearRect(0,0,innerWidth,innerHeight);
    particles.forEach(p => {
      p.y -= p.v;
      if (p.y < -5) { p.y=innerHeight+5; p.x=Math.random()*innerWidth; }
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle=`hsla(${p.hue},100%,75%,${p.a})`; ctx.shadowBlur=10; ctx.shadowColor=`hsla(${p.hue},100%,65%,.8)`; ctx.fill();
    });
    requestAnimationFrame(animateParticles);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas(); animateParticles();

  // QR-ссылка с ?user=id автоматически направляет участника к его инициализации.
  // Для обычного входа оставляем приветственный экран.
})();