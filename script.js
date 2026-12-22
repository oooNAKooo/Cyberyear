(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const screens = ["welcome","identity","scan","message","gift","final"];
  const audio = $("backgroundMusic");
  let currentUser = null;
  let currentTrack = null;
  let audioContext = null;
  let analyser = null;
  let sourceNode = null;
  let visualizerFrame = null;

  function showScreen(name) {
    screens.forEach(s => $("screen-" + s).classList.toggle("active", s === name));
    const status = {
      welcome:"SYSTEM ONLINE", identity:"IDENTIFICATION REQUIRED",
      scan:"SCANNING PROFILE", message:"PRIVATE CHANNEL OPEN",
      gift:"PACKAGE DETECTED", final:"TRANSMISSION COMPLETE"
    };
    $("systemStatus").textContent = status[name] || "SYSTEM ONLINE";
    $("footerMessage").textContent = status[name] || "ALL SYSTEMS NOMINAL";
    window.scrollTo({top:0,behavior:"smooth"});
  }

  function populateTracks() {
    const select = $("trackSelect");
    select.innerHTML = "";
    (typeof MUSIC_TRACKS !== "undefined" ? MUSIC_TRACKS : []).forEach((track,i) => {
      const option = document.createElement("option");
      option.value = String(i);
      option.textContent = track.name;
      select.appendChild(option);
    });
    if (!MUSIC_TRACKS || !MUSIC_TRACKS.length) {
      const option = document.createElement("option");
      option.textContent = "Добавь треки в users.js";
      select.appendChild(option);
    }
  }

  async function setupAnalyser() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext = new AudioCtx();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      sourceNode = audioContext.createMediaElementSource(audio);
      sourceNode.connect(analyser);
      analyser.connect(audioContext.destination);
    }
    if (audioContext.state === "suspended") await audioContext.resume();
    startVisualizer();
  }

  function startVisualizer() {
    if (!analyser || visualizerFrame) return;
    const bars = document.querySelectorAll(".tiny-eq i");
    const data = new Uint8Array(analyser.frequencyBinCount);
    const animate = () => {
      analyser.getByteFrequencyData(data);
      bars.forEach((bar,i) => {
        const value = data[i*2] || 0;
        bar.style.height = (3 + value/255*12) + "px";
      });
      visualizerFrame = requestAnimationFrame(animate);
    };
    animate();
  }

  async function playTrack(index, announce=true) {
    const track = MUSIC_TRACKS?.[index];
    if (!track) { alert("Добавь музыкальные треки в массив MUSIC_TRACKS в файле users.js."); return; }
    currentTrack = index;
    audio.src = track.file;
    audio.volume = 0.38;
    try {
      await setupAnalyser();
      await audio.play();
      $("audioLabel").textContent = "AUDIO ON";
      document.body.classList.add("audio-playing");
      $("soundToggle").classList.add("is-playing");
    } catch (error) {
      $("audioLabel").textContent = "AUDIO BLOCKED";
      if (announce) alert("Не удалось запустить музыку. Проверь путь к файлу и нажми кнопку ещё раз. Браузер разрешает звук после действия пользователя.");
      console.warn("Audio playback failed:", error);
    }
  }

  function stopTrack() {
    audio.pause();
    $("audioLabel").textContent = "AUDIO OFF";
    document.body.classList.remove("audio-playing");
    $("soundToggle").classList.remove("is-playing");
  }

  $("soundToggle").addEventListener("click", async () => {
    if (!audio.paused) { stopTrack(); return; }
    const index = currentTrack ?? Number($("trackSelect").value || 0);
    await playTrack(index);
  });
  $("previewTrack").addEventListener("click", () => playTrack(Number($("trackSelect").value || 0)));
  $("trackSelect").addEventListener("change", async () => {
    if (!audio.paused) await playTrack(Number($("trackSelect").value || 0), false);
  });

  function updateCountdown() {
    const target = new Date("2027-01-01T00:00:00");
    const diff = Math.max(0, target.getTime() - Date.now());
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor(diff / 3600000) % 24;
    const minutes = Math.floor(diff / 60000) % 60;
    const seconds = Math.floor(diff / 1000) % 60;
    $("countdown").innerHTML = `<span>${String(days).padStart(2,"0")}</span><small>D</small><span>${String(hours).padStart(2,"0")}</span><small>H</small><span>${String(minutes).padStart(2,"0")}</span><small>M</small><span>${String(seconds).padStart(2,"0")}</span><small>S</small>`;
  }
  updateCountdown(); setInterval(updateCountdown,1000);

  function normalize(value) { return value.trim().toLocaleLowerCase("ru").replace(/ё/g,"е"); }
  function findUser(value) {
    const key = normalize(value);
    return USERS.find(u => normalize(u.name) === key || normalize(u.id) === key) ||
      USERS.find(u => normalize(u.name).startsWith(key) && key.length >= 3);
  }

  $("startBtn").addEventListener("click", () => showScreen("identity"));
  document.querySelectorAll("[data-go]").forEach(btn => btn.addEventListener("click", () => showScreen(btn.dataset.go)));

  $("identityForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const found = findUser($("nameInput").value);
    if (!found) {
      $("identityError").textContent = "Профиль не найден. Проверь имя или обратись к организатору.";
      return;
    }
    $("identityError").textContent = "";
    currentUser = found;
    runInitialization();
  });

  const logLines = [
    "Establishing secure connection...",
    "Checking recipient database...",
    "Decrypting personal transmission...",
    "Matching gift package...",
    "Access granted. Welcome aboard."
  ];
  function wait(ms) { return new Promise(resolve => setTimeout(resolve,ms)); }
  async function runInitialization() {
    showScreen("scan");
    $("progressFill").style.width = "0%";
    $("progressPercent").textContent = "0%";
    $("terminal").innerHTML = "";
    $("scanTitle").textContent = "АНАЛИЗ ПРОФИЛЯ";
    for (let i=0;i<logLines.length;i++) {
      const line = document.createElement("div");
      line.textContent = logLines[i];
      $("terminal").appendChild(line);
      const percent = Math.round((i+1)/logLines.length*100);
      $("progressFill").style.width = percent + "%";
      $("progressPercent").textContent = percent + "%";
      $("progressLabel").textContent = percent === 100 ? "ACCESS GRANTED" : "INITIALIZING";
      await wait(550);
    }
    loadUser();
    showScreen("message");
  }

  function loadUser() {
    const u = currentUser;
    $("profileName").textContent = u.name.toUpperCase();
    $("avatarInitial").textContent = u.name.charAt(0).toUpperCase();
    $("messageDate").textContent = new Date().toLocaleDateString("ru-RU");
    $("greetingText").textContent = u.greeting;
    $("forecastText").textContent = u.forecast;
    $("wishText").textContent = u.wish;
    $("futureText").textContent = "•••• ••• ••••••• ••••• •••••••••";
    $("futureText").classList.add("locked-message");
    $("decryptBtn").textContent = "РАСШИФРОВАТЬ ПОСЛАНИЕ ↗";
    $("decryptBtn").disabled = false;
    $("luckyNumber").textContent = u.giftNumber;
    $("giftNumber").textContent = "№ " + u.giftNumber;
    $("giftHint").textContent = "Подсказка: " + (u.giftHint || "Твоя посылка уже ждёт.");
    $("giftImage").src = u.giftImage;
    $("giftImage").alt = "Подарок для " + u.name;
    $("giftImage").onerror = () => {
      $("giftImage").src = "assets/gifts/placeholder-gift.svg";
      $("giftCaption").textContent = "IMAGE NOT FOUND // CHECK giftImage IN users.js";
    };
    $("finalGreeting").textContent = u.name + ", пусть 2027 год станет твоим годом.";
    $("sharedMessage").textContent = SHARED_MESSAGE;
    $("giftBox").classList.remove("open");
    $("giftImageWrap").classList.remove("visible");
    $("giftCaption").textContent = "SEALED PACKAGE // WAITING FOR AUTHORIZATION";
    $("revealGiftBtn").disabled = false;
    $("revealGiftBtn").textContent = "РАСКРЫТЬ ПОДАРОК ↗";
  }

  $("decryptBtn").addEventListener("click", () => {
    $("futureText").classList.remove("locked-message");
    $("futureText").textContent = currentUser ? currentUser.futureMessage : "";
    $("decryptBtn").textContent = "ПОСЛАНИЕ РАСШИФРОВАНО ✓";
    $("decryptBtn").disabled = true;
  });

  $("toGiftBtn").addEventListener("click", () => showScreen("gift"));
  $("revealGiftBtn").addEventListener("click", async () => {
    $("revealGiftBtn").disabled = true;
    $("giftCaption").textContent = "AUTHORIZATION ACCEPTED // OPENING...";
    $("giftBox").classList.add("open");
    await wait(700);
    $("giftImageWrap").classList.add("visible");
    $("giftCaption").textContent = "PACKAGE OPENED // THIS ONE IS YOURS";
    $("revealGiftBtn").textContent = "ПОДАРОК РАСКРЫТ ✓";
  });
  $("toFinalBtn").addEventListener("click", () => showScreen("final"));
  $("restartBtn").addEventListener("click", () => {
    currentUser = null;
    $("nameInput").value = "";
    showScreen("welcome");
  });

  $("predictionBtn").addEventListener("click", () => {
    const list = PREDICTIONS || [];
    if (!list.length) return;
    const previous = $("predictionResult").dataset.last;
    let choice = list[Math.floor(Math.random()*list.length)];
    if (list.length > 1) while (choice === previous) choice = list[Math.floor(Math.random()*list.length)];
    $("predictionResult").dataset.last = choice;
    $("predictionResult").textContent = "✦ " + choice;
  });

  function makeCertificate() {
    if (!currentUser) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 800;
    const ctx = canvas.getContext("2d");
    const bg = ctx.createLinearGradient(0,0,1200,800);
    bg.addColorStop(0,"#080d20"); bg.addColorStop(.55,"#171638"); bg.addColorStop(1,"#240f32");
    ctx.fillStyle=bg;ctx.fillRect(0,0,1200,800);
    ctx.strokeStyle="#69f5ff";ctx.lineWidth=3;ctx.strokeRect(35,35,1130,730);
    ctx.strokeStyle="#ff4fb8";ctx.lineWidth=1;ctx.strokeRect(52,52,1096,696);
    ctx.textAlign="center";
    ctx.fillStyle="#69f5ff";ctx.font="24px monospace";ctx.fillText("SYSTEM 2027 // VERIFIED RECIPIENT",600,145);
    ctx.fillStyle="#ffffff";ctx.font="bold 66px sans-serif";ctx.fillText(currentUser.name,600,300);
    ctx.fillStyle="#ff78c7";ctx.font="28px monospace";ctx.fillText("NEW YEAR TRANSMISSION COMPLETE",600,370);
    ctx.fillStyle="#d1d9ef";ctx.font="24px sans-serif";wrapText(ctx,currentUser.wish,600,455,850,40);
    ctx.fillStyle="#69f5ff";ctx.font="22px monospace";ctx.fillText("GIFT PACKAGE № "+currentUser.giftNumber,600,625);
    ctx.fillStyle="#8b96b5";ctx.font="16px monospace";ctx.fillText("MAY THE FUTURE BE KIND TO YOU.",600,700);
    const link=document.createElement("a");
    link.download="SYSTEM_2027_"+currentUser.id+".png";
    link.href=canvas.toDataURL("image/png");link.click();
  }
  function wrapText(ctx,text,x,y,maxWidth,lineHeight){
    const words=String(text).split(" ");let line="",lines=[];
    words.forEach(word=>{const test=line+word+" ";if(ctx.measureText(test).width>maxWidth&&line){lines.push(line.trim());line=word+" ";}else line=test;});
    if(line)lines.push(line.trim());
    const start=y-(lines.length-1)*lineHeight/2;
    lines.forEach((l,i)=>ctx.fillText(l,x,start+i*lineHeight));
  }
  $("certificateBtn").addEventListener("click",makeCertificate);
  $("finalCertificateBtn").addEventListener("click",makeCertificate);

  // QR-переход: ?user=alex автоматически подставляет ID, но человек подтверждает имя.
  const params = new URLSearchParams(location.search);
  const preset = params.get("user");
  if (preset) {
    const found = USERS.find(u => normalize(u.id) === normalize(preset));
    if (found) {
      $("nameInput").value = found.name;
      $("startBtn").textContent = "ПРОДОЛЖИТЬ К СВОЕЙ ПЕРЕДАЧЕ ↗";
    }
  }

  // Атмосферный цифровой снег без внешних библиотек.
  const canvas=$("snowCanvas"),ctx=canvas.getContext("2d");
  let flakes=[];
  function resizeSnow(){canvas.width=innerWidth*devicePixelRatio;canvas.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);flakes=Array.from({length:Math.min(95,Math.floor(innerWidth/13))},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.8+.4,s:Math.random()*.55+.2,a:Math.random()*.55+.2}));}
  function drawSnow(){ctx.clearRect(0,0,innerWidth,innerHeight);flakes.forEach(f=>{ctx.beginPath();ctx.fillStyle=`rgba(151,235,255,${f.a})`;ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();f.y+=f.s;f.x+=Math.sin(f.y/70)*.22;if(f.y>innerHeight+5){f.y=-5;f.x=Math.random()*innerWidth;}});requestAnimationFrame(drawSnow);}
  addEventListener("resize",resizeSnow);resizeSnow();drawSnow();

  populateTracks();
})();
